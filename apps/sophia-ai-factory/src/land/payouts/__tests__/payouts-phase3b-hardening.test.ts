/**
 * Phase 3B Regression Suite — 14-Day Clawback, Commission Ledger, Double-Payout Race,
 * USDT Address Validation, Dual-Rail Tenant Isolation & Circuit Breaker Fail-Closed.
 *
 * Runs against real SQLite-backed fake D1 seeded from canonical migrations.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { memoryCache } from '@/seed/security/circuit-breaker';

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));

vi.mock('@/tree/crypto/encrypt-secret', () => ({
  decryptSecret: vi.fn(),
}));

import { getD1 } from '@/seed/db/client';
import { decryptSecret } from '@/tree/crypto/encrypt-secret';
import { handleClawback } from '../clawback-handler';
import {
  claimLedgerRows,
  markLedgerPaid,
  rollbackPayingRows,
} from '../commission-ledger-mutations';
import { getPayableLedgerIds } from '../commission-ledger-queries';
import { queueBatch } from '../mass/batch-payout';
import { sendSinglePayout } from '../mass/single-payout';
import { executeCryptoRailBatch } from '../dual-rail/crypto-rail-executor';
import { executeFiatRailExport } from '../dual-rail/fiat-rail-executor';
import {
  __setStripeClientForTesting,
  transferToConnectedAccount,
} from '../stripe-connect';

const VALID_TRC20 = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const VALID_ERC20 = '0xdAC17F958D2ee523a2206206994597C13D831ec7';
const ZERO_ERC20 = '0x0000000000000000000000000000000000000000';

function createPayoutsD1() {
  const revSplit = readFileSync(
    resolve(process.cwd(), 'migrations/0106-revenue-split-tables.sql'),
    'utf8',
  );
  const partners = readFileSync(
    resolve(process.cwd(), 'migrations/0282_affiliate_partner_program.sql'),
    'utf8',
  );
  const tenantCol = readFileSync(
    resolve(process.cwd(), 'migrations/0501_affiliate_partners_tenant_isolation.sql'),
    'utf8',
  );
  const payoutSourceCol = readFileSync(
    resolve(process.cwd(), 'migrations/0533_commission_ledger_payout_source.sql'),
    'utf8',
  );
  // Add failed_reason column used by batch-payout-helpers
  const failedReasonCol = `ALTER TABLE payout_batches ADD COLUMN failed_reason TEXT;`;
  return createFakeD1([revSplit, partners, tenantCol, payoutSourceCol, failedReasonCol]);
}

describe('Phase 3B: 14-day clawback boundaries, tenant isolation & atomic idempotency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('enforces exact 14-day boundary, rejects expired and cross-tenant clawbacks, and never throws', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);

    const createdAtSec = 1_700_000_000;
    const fourteenDaysSec = 14 * 86_400;

    await fakeDb
      .prepare(
        `INSERT INTO commission_ledger (
          id, tenant_id, affiliate_id, conversion_event_id, offer_id,
          gross_cents, commission_pct, commission_cents, withheld_cents,
          status, payable_at, created_at, updated_at
        ) VALUES ('ldg_a1', 'tenant_a', 'aff_1', 'conv_a1', 'off_1', 10000, 20, 2000, 0, 'paid', ?, ?, ?)`,
      )
      .bind(createdAtSec + fourteenDaysSec, createdAtSec, createdAtSec)
      .run();

    // 1. Cross-tenant clawback attempt fails closed
    const crossTenant = await handleClawback('conv_a1', 'fraud', {
      tenantId: 'tenant_b',
      nowSeconds: createdAtSec + 100,
    });
    expect(crossTenant.success).toBe(false);

    // 2. Expired clawback (14 days + 1 second) fails closed
    const expired = await handleClawback('conv_a1', 'late refund', {
      tenantId: 'tenant_a',
      nowSeconds: createdAtSec + fourteenDaysSec + 1,
    });
    expect(expired.success).toBe(false);
    if (!expired.success) {
      expect(expired.reason).toMatch(/window expired/i);
    }

    // 3. Exactly at 14-day boundary succeeds and writes negative row
    const exactBoundary = await handleClawback('conv_a1', 'customer refund', {
      tenantId: 'tenant_a',
      nowSeconds: createdAtSec + fourteenDaysSec,
    });
    expect(exactBoundary.success).toBe(true);
    if (exactBoundary.success) {
      expect(exactBoundary.clawbackRowId).toBe('clbk_ldg_a1');
    }

    // 4. Late replay on day 15 (after day-14 clawback already recorded) still returns idempotent success
    const replay = await handleClawback('conv_a1', 'duplicate refund', {
      tenantId: 'tenant_a',
      nowSeconds: createdAtSec + fourteenDaysSec + 86_400,
    });
    expect(replay.success).toBe(true);
    if (replay.success) {
      expect(replay.clawbackRowId).toBe('clbk_ldg_a1');
    }

    const clawbackCount = await fakeDb
      .prepare(`SELECT COUNT(*) AS cnt, SUM(commission_cents) AS total FROM commission_ledger WHERE status = 'clawback'`)
      .first<{ cnt: number; total: number }>();
    expect(clawbackCount?.cnt).toBe(1);
    expect(clawbackCount?.total).toBe(-2000);

    // 5. D1 unavailable returns failure Result (never throws)
    vi.mocked(getD1).mockResolvedValueOnce(null);
    const noDb = await handleClawback('conv_a1', 'refund');
    expect(noDb.success).toBe(false);
  });
});

describe('Phase 3B: Commission ledger tenant isolation & claim safety', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prevents cross-tenant claim/mark/rollback and excludes already-batched rows from getPayableLedgerIds', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    const now = Math.floor(Date.now() / 1000);

    await fakeDb
      .prepare(
        `INSERT INTO commission_ledger (
          id, tenant_id, affiliate_id, conversion_event_id, offer_id,
          gross_cents, commission_pct, commission_cents, withheld_cents,
          payout_source, status, payable_at, payout_batch_id, created_at, updated_at
        ) VALUES
          ('ldg_free', 'tenant_a', 'aff_1', 'c1', 'o1', 10000, 20, 2000, 0, 'sophia_saas_referral', 'payable', ?, NULL, ?, ?),
          ('ldg_external', 'tenant_a', 'aff_1', 'c4', 'o1', 10000, 20, 2000, 0, 'external_network', 'payable', ?, NULL, ?, ?),
          ('ldg_orphan_batch', 'tenant_a', 'aff_1', 'c2', 'o1', 10000, 20, 2000, 0, 'sophia_saas_referral', 'payable', ?, 'stale_batch', ?, ?),
          ('ldg_tenant_b', 'tenant_b', 'aff_1', 'c3', 'o1', 10000, 20, 2000, 0, 'sophia_saas_referral', 'payable', ?, NULL, ?, ?)`,
      )
      .bind(now, now, now, now, now, now, now, now, now, now, now, now)
      .run();

    // getPayableLedgerIds must exclude ldg_external (creator-direct) and ldg_orphan_batch (payout_batch_id IS NOT NULL)
    const ids = await getPayableLedgerIds('tenant_a', 'aff_1');
    expect(ids).toEqual(['ldg_free']);

    // tenant_a attempting to claim tenant_b's row or an external_network row must claim 0 rows
    const crossClaim = await claimLedgerRows(['ldg_tenant_b'], 'batch_a1', 'tenant_a');
    expect(crossClaim).toBe(0);
    const externalClaim = await claimLedgerRows(['ldg_external'], 'batch_a1', 'tenant_a');
    expect(externalClaim).toBe(0);

    // Legitimate claim for tenant_a succeeds once; second claim returns 0
    expect(await claimLedgerRows(['ldg_free'], 'batch_a1', 'tenant_a')).toBe(1);
    expect(await claimLedgerRows(['ldg_free'], 'batch_a2', 'tenant_a')).toBe(0);

    // Cross-tenant rollback does nothing; same-tenant rollback restores payable
    await rollbackPayingRows('batch_a1', 'tenant_b');
    const stillPaying = await fakeDb
      .prepare(`SELECT status FROM commission_ledger WHERE id = 'ldg_free'`)
      .first<{ status: string }>();
    expect(stillPaying?.status).toBe('paying');

    await rollbackPayingRows('batch_a1', 'tenant_a');
    expect(await claimLedgerRows(['ldg_free'], 'batch_a3', 'tenant_a')).toBe(1);
    await markLedgerPaid(['ldg_free'], 'batch_a3', 'tenant_a');
    const paidRow = await fakeDb
      .prepare(`SELECT status FROM commission_ledger WHERE id = 'ldg_free'`)
      .first<{ status: string }>();
    expect(paidRow?.status).toBe('paid');
  });
});

describe('Phase 3B: Double-payout race protection, USDT address validation & ERC20/TRC20 routing', () => {
  const originalKey = process.env.NOWPAYMENTS_API_KEY;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    memoryCache.clear();
    process.env.NOWPAYMENTS_API_KEY = 'np_test_key';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalKey !== undefined) process.env.NOWPAYMENTS_API_KEY = originalKey;
    else delete process.env.NOWPAYMENTS_API_KEY;
  });

  it('prevents double-payout when two concurrent queueBatch calls race on the same batchId', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValue(VALID_TRC20);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ withdrawals: [{ id: 'np_wd_once', status: 'CREATING' }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const input = {
      batchId: 'batch_race_001',
      affiliateId: 'aff_race',
      tenantId: 'tenant_a',
      totalCents: 5000,
      recipientAddrEncrypted: 'enc_trc20',
      network: 'TRC20',
    };

    const [r1, r2] = await Promise.all([queueBatch(input), queueBatch(input)]);

    // Exactly ONE HTTP payout call must be dispatched
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect([r1.externalPaymentId, r2.externalPaymentId].sort()).toEqual([
      'in_progress',
      'np_wd_once',
    ]);
  });

  it('rejects invalid TRC20, zero ERC20, and non-positive cents fail-closed without calling NOWPayments', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    // Non-positive cents
    await expect(
      queueBatch({
        batchId: 'batch_zero',
        affiliateId: 'aff_1',
        totalCents: 0,
        recipientAddrEncrypted: 'enc',
        network: 'TRC20',
      }),
    ).rejects.toThrow(/positive integer/i);

    // Invalid TRC20 address
    vi.mocked(decryptSecret).mockResolvedValueOnce('TInvalidShortAddress');
    await expect(
      queueBatch({
        batchId: 'batch_bad_trc20',
        affiliateId: 'aff_1',
        totalCents: 5000,
        recipientAddrEncrypted: 'enc_bad',
        network: 'TRC20',
      }),
    ).rejects.toThrow(/Invalid TRC20 USDT/i);

    // Zero ERC20 address
    vi.mocked(decryptSecret).mockResolvedValueOnce(ZERO_ERC20);
    await expect(
      queueBatch({
        batchId: 'batch_zero_erc20',
        affiliateId: 'aff_1',
        totalCents: 5000,
        recipientAddrEncrypted: 'enc_zero',
        network: 'ERC20',
      }),
    ).rejects.toThrow(/Invalid ERC20 USDT/i);

    // Unsupported network fails closed before calling NOWPayments
    await expect(
      queueBatch({
        batchId: 'batch_bad_net',
        affiliateId: 'aff_1',
        totalCents: 5000,
        recipientAddrEncrypted: 'enc',
        network: 'BEP20',
      }),
    ).rejects.toThrow(/Unsupported USDT payout network/i);

    // Cross-tenant access to an existing payout_batches row fails closed
    await fakeDb
      .prepare(
        `INSERT INTO payout_batches (
          id, tenant_id, affiliate_id, total_cents, ledger_count,
          status, payment_method, network, recipient_addr_encrypted, created_at
        ) VALUES ('batch_owned_by_b', 'tenant_b', 'aff_b', 5000, 1, 'queued', 'usdt_trc20', 'TRC20', 'enc', 1700000000)`,
      )
      .run();
    await expect(
      queueBatch({
        batchId: 'batch_owned_by_b',
        affiliateId: 'aff_b',
        tenantId: 'tenant_a',
        totalCents: 5000,
        recipientAddrEncrypted: 'enc',
        network: 'TRC20',
      }),
    ).rejects.toThrow(/Cross-tenant/i);

    expect(fetchMock).not.toHaveBeenCalled();

    // Verify failed batches were transitioned to 'failed' (not stuck in 'sending')
    const badRow = await fakeDb
      .prepare(`SELECT status FROM payout_batches WHERE id = 'batch_bad_trc20'`)
      .first<{ status: string }>();
    expect(badRow?.status).toBe('failed');
  });

  it('routes ERC20 payouts with currency usdterc20 instead of hardcoded usdttrc20', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValueOnce(VALID_ERC20);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ withdrawals: [{ id: 'np_erc20_1', status: 'CREATING' }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await queueBatch({
      batchId: 'batch_erc20_ok',
      affiliateId: 'aff_erc',
      tenantId: 'tenant_a',
      totalCents: 7500,
      recipientAddrEncrypted: 'enc_erc20',
      network: 'ERC20',
    });

    expect(res.externalPaymentId).toBe('np_erc20_1');
    const sentBody = JSON.parse(fetchMock.mock.calls[0][1].body as string) as {
      withdrawals: Array<{ currency: string; address: string; amount: number }>;
    };
    expect(sentBody.withdrawals[0]?.currency).toBe('usdterc20');
    expect(sentBody.withdrawals[0]?.address).toBe(VALID_ERC20);
    expect(sentBody.withdrawals[0]?.amount).toBe(75);
  });

  it('executeCryptoRailBatch blocks cross-tenant/inactive partners BEFORE dispatch and prevents double balance decrement on replay', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValue(VALID_TRC20);

    const now = Date.now();
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_active_a', 'u1', 'PA1', 'active', 10000, 'tenant_a', ?, ?),
                ('p_review_a', 'u2', 'PR1', 'under_review', 10000, 'tenant_a', ?, ?),
                ('p_active_b', 'u3', 'PB1', 'active', 10000, 'tenant_b', ?, ?)`,
      )
      .bind(now, now, now, now, now, now)
      .run();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ withdrawals: [{ id: 'np_dual_1', status: 'CREATING' }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const batchItems = [
      {
        affiliateId: 'p_active_a',
        partnerCode: 'PA1',
        amountUsd: 50,
        amountCents: 5000,
        rail: 'USDT' as const,
        usdtAddress: 'enc_addr_a',
        memo: 'test',
      },
      {
        affiliateId: 'p_review_a',
        partnerCode: 'PR1',
        amountUsd: 50,
        amountCents: 5000,
        rail: 'USDT' as const,
        usdtAddress: 'enc_addr_rev',
        memo: 'test',
      },
      {
        affiliateId: 'p_active_b',
        partnerCode: 'PB1',
        amountUsd: 50,
        amountCents: 5000,
        rail: 'USDT' as const,
        usdtAddress: 'enc_addr_b',
        memo: 'test',
      },
    ];

    // Run twice concurrently with same batchId to prove no double-dispatch AND no double-decrement
    await Promise.all([
      executeCryptoRailBatch(fakeDb as unknown as D1Database, batchItems, 'dual_batch_1', {
        tenantId: 'tenant_a',
      }),
      executeCryptoRailBatch(fakeDb as unknown as D1Database, batchItems, 'dual_batch_1', {
        tenantId: 'tenant_a',
      }),
    ]);

    // Only p_active_a (active + tenant_a) was eligible, and only dispatched ONCE across concurrent calls
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const rowA = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_active_a'`)
      .first<{ pending_payout_cents: number }>();
    const rowRev = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_review_a'`)
      .first<{ pending_payout_cents: number }>();
    const rowB = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_active_b'`)
      .first<{ pending_payout_cents: number }>();

    // Decremented ONCE (10000 - 5000 = 5000), NOT twice!
    expect(rowA?.pending_payout_cents).toBe(5000);
    expect(rowRev?.pending_payout_cents).toBe(10000);
    expect(rowB?.pending_payout_cents).toBe(10000);
  });

  it('executeCryptoRailBatch prevents concurrent double-spend across different batchIds via atomic balance reservation', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValue(VALID_TRC20);

    const now = Date.now();
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_race', 'u_race', 'PRACE', 'active', 5000, 'tenant_race', ?, ?)`,
      )
      .bind(now, now)
      .run();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ withdrawals: [{ id: 'np_race_1', status: 'CREATING' }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const batchItems = [
      {
        affiliateId: 'p_race',
        partnerCode: 'PRACE',
        amountUsd: 50,
        amountCents: 5000,
        rail: 'USDT' as const,
        usdtAddress: 'enc_addr_race',
        memo: 'race-test',
      },
    ];

    // Two concurrent requests with DIFFERENT batchIds attempting to withdraw the same $50 balance
    const [res1, res2] = await Promise.all([
      executeCryptoRailBatch(fakeDb as unknown as D1Database, batchItems, 'dual_batch_race_A', {
        tenantId: 'tenant_race',
      }),
      executeCryptoRailBatch(fakeDb as unknown as D1Database, batchItems, 'dual_batch_race_B', {
        tenantId: 'tenant_race',
      }),
    ]);

    // Exactly ONE request reserved the balance and dispatched USDT; the other saw 0 reserved and returned undefined
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const dispatchedResults = [res1, res2].filter((r) => r !== undefined);
    expect(dispatchedResults).toHaveLength(1);
    expect(dispatchedResults[0]?.successCount).toBe(1);

    const row = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_race'`)
      .first<{ pending_payout_cents: number }>();
    expect(row?.pending_payout_cents).toBe(0);
  });

  it('executeCryptoRailBatch restores reserved balance when NOWPayments dispatch fails', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValue(VALID_TRC20);

    const now = Date.now();
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_fail', 'u_fail', 'PFAIL', 'active', 7500, 'tenant_fail', ?, ?)`,
      )
      .bind(now, now)
      .run();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => 'upstream error',
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await executeCryptoRailBatch(
      fakeDb as unknown as D1Database,
      [
        {
          affiliateId: 'p_fail',
          partnerCode: 'PFAIL',
          amountUsd: 50,
          amountCents: 5000,
          rail: 'USDT' as const,
          usdtAddress: 'enc_addr_fail',
          memo: 'fail-test',
        },
      ],
      'dual_batch_fail_1',
      { tenantId: 'tenant_fail' },
    );

    expect(result?.failureCount).toBe(1);
    const row = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_fail'`)
      .first<{ pending_payout_cents: number }>();
    // Reserved 5000 was restored back to 7500 after failed dispatch
    expect(row?.pending_payout_cents).toBe(7500);
  });

  it('executeCryptoRailBatch restores partner 1 balance when D1 throws mid-reservation on partner 2', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValue(VALID_TRC20);

    const now = Date.now();
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_mid_1', 'u_m1', 'PM1', 'active', 8000, 'tenant_mid', ?, ?),
                ('p_mid_2', 'u_m2', 'PM2', 'active', 9000, 'tenant_mid', ?, ?)`,
      )
      .bind(now, now, now, now)
      .run();

    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    // Wrap fakeDb.prepare so the 2nd reservation UPDATE (for p_mid_2) rejects with a D1 error
    let reserveAttempt = 0;
    const realPrepare = fakeDb.prepare.bind(fakeDb);
    const wrappedD1 = {
      ...fakeDb,
      prepare: (sql: string) => {
        const stmt = realPrepare(sql);
        if (sql.includes('pending_payout_cents = pending_payout_cents - ?')) {
          const realBind = stmt.bind.bind(stmt);
          stmt.bind = (...args: unknown[]) => {
            const bound = realBind(...args);
            const realRun = bound.run.bind(bound);
            bound.run = async () => {
              reserveAttempt += 1;
              if (reserveAttempt === 2) {
                throw new Error('D1_ERROR: transient write failure on partner 2');
              }
              return realRun();
            };
            return bound;
          };
        }
        return stmt;
      },
    } as unknown as D1Database;

    const result = await executeCryptoRailBatch(
      wrappedD1,
      [
        {
          affiliateId: 'p_mid_1',
          partnerCode: 'PM1',
          amountUsd: 50,
          amountCents: 5000,
          rail: 'USDT' as const,
          usdtAddress: 'enc_addr_m1',
          memo: 'mid-1',
        },
        {
          affiliateId: 'p_mid_2',
          partnerCode: 'PM2',
          amountUsd: 50,
          amountCents: 5000,
          rail: 'USDT' as const,
          usdtAddress: 'enc_addr_m2',
          memo: 'mid-2',
        },
      ],
      'dual_batch_mid_fail',
      { tenantId: 'tenant_mid' },
    );

    expect(result).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();

    const row1 = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_mid_1'`)
      .first<{ pending_payout_cents: number }>();
    const row2 = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_mid_2'`)
      .first<{ pending_payout_cents: number }>();

    // Partner 1's reserved 5000 MUST be restored back to 8000; partner 2 remains untouched at 9000
    expect(row1?.pending_payout_cents).toBe(8000);
    expect(row2?.pending_payout_cents).toBe(9000);
  });

  it('executeCryptoRailBatch deduplicates duplicate affiliateIds before reserving balances', async () => {
    const fakeDb = createPayoutsD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);
    vi.mocked(decryptSecret).mockResolvedValue(VALID_TRC20);

    const now = Date.now();
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_dup', 'u_dup', 'PDUP', 'active', 10000, 'tenant_dup', ?, ?)`,
      )
      .bind(now, now)
      .run();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ withdrawals: [{ id: 'np_dup_1', status: 'CREATING' }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const dupItem = {
      affiliateId: 'p_dup',
      partnerCode: 'PDUP',
      amountUsd: 50,
      amountCents: 5000,
      rail: 'USDT' as const,
      usdtAddress: 'enc_addr_dup',
      memo: 'dup-test',
    };

    const result = await executeCryptoRailBatch(
      fakeDb as unknown as D1Database,
      [dupItem, { ...dupItem }],
      'dual_batch_dup_1',
      { tenantId: 'tenant_dup' },
    );

    expect(result?.successCount).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const row = await fakeDb
      .prepare(`SELECT pending_payout_cents FROM affiliate_partners WHERE id = 'p_dup'`)
      .first<{ pending_payout_cents: number }>();
    // Only the first occurrence reserved and paid (10000 - 5000 = 5000)
    expect(row?.pending_payout_cents).toBe(5000);
  });

  it('executeFiatRailExport enforces active status and tenant_id parity before generating VietQR CSV', async () => {
    const fakeDb = createPayoutsD1();
    await fakeDb
      .prepare(
        `CREATE TABLE IF NOT EXISTS affiliate_payout_exports (
          id TEXT PRIMARY KEY,
          batch_id TEXT NOT NULL,
          rail TEXT NOT NULL,
          total_amount_usd REAL NOT NULL,
          total_amount_vnd INTEGER NOT NULL,
          item_count INTEGER NOT NULL,
          export_filename TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          created_at INTEGER NOT NULL
        )`,
      )
      .run();

    const now = Date.now();
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_vn_a', 'u1', 'VN_ACTIVE_A', 'active', 10000, 'tenant_a', ?, ?),
                ('p_vn_rev', 'u2', 'VN_REVIEW_A', 'under_review', 10000, 'tenant_a', ?, ?),
                ('p_vn_b', 'u3', 'VN_ACTIVE_B', 'active', 10000, 'tenant_b', ?, ?)`,
      )
      .bind(now, now, now, now, now, now)
      .run();

    const csv = await executeFiatRailExport(
      fakeDb as unknown as D1Database,
      [
        {
          affiliateId: 'p_vn_a',
          partnerCode: 'VN_ACTIVE_A',
          amountUsd: 50,
          amountCents: 5000,
          rail: 'VIETQR',
          bankDetails: { bin: '970422', accountNumber: '111', accountName: 'A', amountVnd: 1272500 },
          memo: 'm1',
        },
        {
          affiliateId: 'p_vn_rev',
          partnerCode: 'VN_REVIEW_A',
          amountUsd: 50,
          amountCents: 5000,
          rail: 'VIETQR',
          bankDetails: { bin: '970422', accountNumber: '222', accountName: 'R', amountVnd: 1272500 },
          memo: 'm2',
        },
        {
          affiliateId: 'p_vn_b',
          partnerCode: 'VN_ACTIVE_B',
          amountUsd: 50,
          amountCents: 5000,
          rail: 'VIETQR',
          bankDetails: { bin: '970422', accountNumber: '333', accountName: 'B', amountVnd: 1272500 },
          memo: 'm3',
        },
      ],
      'batch_fiat_1',
      { tenantId: 'tenant_a' },
    );

    expect(csv).toBeDefined();
    expect(csv).toContain('VN_ACTIVE_A');
    expect(csv).not.toContain('VN_REVIEW_A');
    expect(csv).not.toContain('VN_ACTIVE_B');

    const exportRow = await fakeDb
      .prepare(`SELECT item_count FROM affiliate_payout_exports WHERE batch_id = 'batch_fiat_1'`)
      .first<{ item_count: number }>();
    expect(exportRow?.item_count).toBe(1);
  });
});

describe('Phase 3B: Circuit breaker fail-closed on AUTH_FAILURE (NOWPayments & Stripe Connect)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    memoryCache.clear();
    memoryCache.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    __setStripeClientForTesting(null);
  });

  it('opens NOWPayments breaker immediately on 401 AUTH_FAILURE and blocks subsequent calls', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Invalid API key',
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      sendSinglePayout('bad_key', {
        address: VALID_TRC20,
        currency: 'usdttrc20',
        amountUsdt: 50,
        ipn_callback_url: 'https://example.com/cb',
      }),
    ).rejects.toThrow(/401/);

    await expect(
      sendSinglePayout('bad_key', {
        address: VALID_TRC20,
        currency: 'usdttrc20',
        amountUsdt: 50,
        ipn_callback_url: 'https://example.com/cb',
      }),
    ).rejects.toThrow(/Circuit breaker open/i);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('opens Stripe Connect breaker immediately on 401 AUTH_FAILURE and validates amount/idempotencyKey', async () => {
    const authErr = Object.assign(new Error('Invalid API Key'), { statusCode: 401 });
    const stripeMock = {
      accounts: { create: vi.fn() },
      accountLinks: { create: vi.fn() },
      transfers: { create: vi.fn().mockRejectedValueOnce(authErr) },
      webhooks: { constructEvent: vi.fn() },
    };
    __setStripeClientForTesting(
      stripeMock as unknown as Parameters<typeof __setStripeClientForTesting>[0],
    );

    // Invalid amountCents / empty idempotencyKey fail closed before SDK call
    await expect(
      transferToConnectedAccount({
        destinationAccountId: 'acct_1',
        amountCents: 0,
        idempotencyKey: 'k1',
      }),
    ).rejects.toThrow(/positive integer/i);
    await expect(
      transferToConnectedAccount({
        destinationAccountId: 'acct_1',
        amountCents: 500,
        idempotencyKey: '   ',
      }),
    ).rejects.toThrow(/idempotencyKey/i);
    expect(stripeMock.transfers.create).not.toHaveBeenCalled();

    // 401 opens breaker immediately
    await expect(
      transferToConnectedAccount({
        destinationAccountId: 'acct_1',
        amountCents: 500,
        idempotencyKey: 'k2',
      }),
    ).rejects.toThrow(/Invalid API Key/);

    // Subsequent call blocked by open breaker without hitting Stripe SDK
    await expect(
      transferToConnectedAccount({
        destinationAccountId: 'acct_1',
        amountCents: 500,
        idempotencyKey: 'k3',
      }),
    ).rejects.toThrow(/Circuit breaker open/i);

    expect(stripeMock.transfers.create).toHaveBeenCalledTimes(1);
  });
});
