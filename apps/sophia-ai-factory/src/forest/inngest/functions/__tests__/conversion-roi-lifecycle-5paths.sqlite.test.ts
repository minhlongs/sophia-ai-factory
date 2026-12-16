/**
 * Unified 5-Path Conversion-to-ROI Bridge & Approved-Only Lifecycle Integration Test (SQLite D1)
 *
 * Proves against a real SQLite-backed D1 seeded from real migrations:
 *   1. Approved-only ROI lifecycle:
 *      - pending (external) -> 0 roi_records, 0 commission_ledger
 *      - pending (sophia_saas_referral) -> pending commission_ledger escrow, 0 roi_records
 *      - approved -> roi_records row created; re-delivery is idempotent
 *      - refunded / rejected -> clawback row in roi_records (nets revenue to 0)
 *   2. All 5 conversion ingestion paths emit `conversion.created` with the real
 *      row ID + `sourceTable`, and running `conversionToLedger` creates a
 *      `roi_records` row on `approved`:
 *      - Path 1: Legacy per-network ecommerce (`/api/webhooks/accesstrade`)
 *      - Path 2: Legacy multi-network affiliate (`/api/webhooks/affiliate/accesstrade`)
 *      - Path 3: SaaS/Crypto postback (`/api/webhooks/saas-crypto/partnerstack`)
 *      - Path 4: Canonical edge postback (`/api/postback/tiktok_shop`)
 *      - Path 5: ClickBank INS webhook (`/api/webhooks/clickbank`)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { createFakeD1, type FakeD1 } from '@/seed/testing/fake-d1-sqlite';

function loadMigration(name: string): string {
  return readFileSync(resolve(process.cwd(), 'migrations', name), 'utf8');
}

const state = vi.hoisted(() => ({
  db: null as unknown as FakeD1,
  sentEvents: [] as Array<{ name: string; data: Record<string, unknown> }>,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => state.db as unknown as D1Database),
  createServerClient: vi.fn(() => state.db),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: vi.fn((_cfg: unknown, _trigger: unknown, fn: unknown) => ({ fn })),
    send: vi.fn(async (event: { name: string; data: Record<string, unknown> }) => {
      state.sentEvents.push(event);
      return { ids: [`evt_${state.sentEvents.length}`] };
    }),
  },
}));

vi.mock('@/land/affiliates/credentials', () => ({
  getCredentials: vi.fn(async (_db: unknown, tenantId: string, network: string) => {
    if (tenantId !== 'tenant_5paths') return null;
    return {
      network,
      api_secret: `secret_${network}`,
      clerk_key: `secret_${network}`,
      api_key: `secret_${network}`,
    };
  }),
}));

vi.mock('@/land/affiliates/conversion-attributor', () => ({
  attributeClick: vi.fn(async (cvendthru: string) => {
    if (cvendthru !== 'cb_click_001') return null;
    return {
      clickId: 'cb_click_001',
      campaignId: 'camp_clickbank',
      userId: 'tenant_5paths',
      offerId: 'offer_cb_1',
    };
  }),
}));

vi.mock('@/tree/telegram/sql-rate-limiter', () => ({
  checkRateLimit: vi.fn(async () => ({ allowed: true, remaining: 999 })),
}));

vi.mock('@/app/api/webhooks/clickbank/clickbank-webhook-notify', () => ({
  handlePostInsertNotifications: vi.fn(async () => undefined),
}));

vi.mock('@/land/analytics/tiktok-revenue-ingestion', () => ({
  writeConversionRevenueEvent: vi.fn(async () => ({ ok: true, written: 1 })),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { POST as accesstradePOST } from '@/app/api/webhooks/accesstrade/route';
import { POST as affiliateMultiPOST } from '@/app/api/webhooks/affiliate/[network]/route';
import { POST as saasCryptoPOST } from '@/app/api/webhooks/saas-crypto/[network]/route';
import { POST as canonicalPostbackPOST } from '@/app/api/postback/[network]/route';
import { handleClickBankWebhook } from '@/app/api/webhooks/clickbank/clickbank-webhook-route-handler';
import { conversionToLedger } from '../conversion-to-ledger';
import { normalizeTrackingConversionStatus } from '../conversion-to-ledger-queries';

const EXTRA_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS commission_events (
    event_id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    payload TEXT,
    processed INTEGER NOT NULL DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS commission_ledger (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    affiliate_id TEXT NOT NULL,
    conversion_event_id TEXT NOT NULL UNIQUE,
    offer_id TEXT NOT NULL,
    gross_cents INTEGER NOT NULL,
    commission_pct REAL NOT NULL,
    commission_cents INTEGER NOT NULL,
    withheld_cents INTEGER NOT NULL DEFAULT 0,
    payout_source TEXT NOT NULL DEFAULT 'external_network',
    status TEXT NOT NULL DEFAULT 'pending',
    payout_batch_id TEXT,
    payable_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
  );`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    tier TEXT NOT NULL DEFAULT 'BASIC'
  );`,
  `CREATE TABLE IF NOT EXISTS tenant_settings (
    tenant_id TEXT NOT NULL,
    namespace TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (tenant_id, namespace)
  );`,
  `CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL
  );`,
];

const mockStep = {
  run: async <T,>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
};

const runConversionToLedger = (conversionToLedger as unknown as {
  fn: (ctx: {
    event: { data: Record<string, unknown> };
    step: typeof mockStep;
  }) => Promise<Record<string, unknown>>;
}).fn;

function hmacSha256Hex(secret: string, raw: string): string {
  return createHmac('sha256', secret).update(raw, 'utf8').digest('hex');
}

function hmacSha1Hex(secret: string, raw: string): string {
  return createHmac('sha1', secret).update(raw, 'utf8').digest('hex');
}

function createFullTestD1(): FakeD1 {
  return createFakeD1([
    loadMigration('0022-affiliate-conversions.sql'),
    loadMigration('0035-affiliate-engine.sql'),
    loadMigration('0082-edge-tracking.sql'),
    loadMigration('0244_roi_tracking.sql'),
    loadMigration('0482_opc_affiliate_execution_truth.sql'),
    loadMigration('0487_postback_receipt_idempotency.sql'),
    loadMigration('0489_postback_dead_letter.sql'),
    loadMigration('0527_conversion_events_video_attribution.sql'),
    ...EXTRA_SCHEMA,
  ]);
}

async function seedWorkspace(db: FakeD1, tenantId: string): Promise<void> {
  await db.prepare(`INSERT INTO users (id, tier) VALUES (?, 'PREMIUM')`).bind(tenantId).run();
  await db
    .prepare(`INSERT INTO campaigns (id, user_id, title) VALUES (?, ?, 'ClickBank Campaign')`)
    .bind('camp_clickbank', tenantId)
    .run();
  await db
    .prepare(
      `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
       VALUES (?, ?, ?, ?)`,
    )
    .bind('lnk_5p_1', tenantId, 'https://example.com/offer', 'camp_5paths')
    .run();
}

describe('Conversion-to-ROI Approved-Only Lifecycle & 5-Path Bridge (SQLite D1)', () => {
  const TENANT = 'tenant_5paths';

  beforeEach(async () => {
    state.sentEvents = [];
    state.db = createFullTestD1();
    await seedWorkspace(state.db, TENANT);
    (globalThis as Record<string, unknown>).__env = { DB: state.db };
    (globalThis as Record<string, unknown>).__D1_DB = state.db;
  });

  it('enforces approved-only ROI: pending skips ROI, approved records ROI idempotently, refunded claws back', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const convId = 'conv-lifecycle-uuid-1';

    // 1. Insert pending external conversion
    await state.db
      .prepare(
        `INSERT INTO conversion_events
           (id, tenant_id, link_id, campaign_id, network_transaction_id,
            gross_amount_usd, commission_usd, status, attributed_at)
         VALUES (?, ?, 'lnk_5p_1', 'camp_life', 'accesstrade:txn-life-1', 100, 20, 'pending', ?)`,
      )
      .bind(convId, TENANT, nowSec)
      .run();

    const pendingRes = await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });
    expect(pendingRes).toEqual({ skipped: true, reason: 'Conversion pending approval' });

    const roiAfterPending = await state.db
      .prepare(`SELECT COUNT(*) AS cnt FROM roi_records WHERE workspace_id = ?`)
      .bind(TENANT)
      .first<{ cnt: number }>();
    const ledgerAfterPending = await state.db
      .prepare(`SELECT COUNT(*) AS cnt FROM commission_ledger WHERE tenant_id = ?`)
      .bind(TENANT)
      .first<{ cnt: number }>();
    expect(roiAfterPending?.cnt).toBe(0);
    expect(ledgerAfterPending?.cnt).toBe(0);

    // 2. Transition to approved -> records ROI row, still 0 commission_ledger (creator-direct)
    await state.db
      .prepare(`UPDATE conversion_events SET status = 'approved' WHERE id = ?`)
      .bind(convId)
      .run();

    const approvedRes = await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });
    expect(approvedRes.roiRecorded).toBe(true);
    expect(approvedRes.ledgerSkipped).toBe(true);

    // Re-delivery of approved is idempotent
    await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });

    const roiAfterApproved = await state.db
      .prepare(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(revenue_cents), 0) AS rev
         FROM roi_records WHERE workspace_id = ? AND entity_id = 'camp_life'`,
      )
      .bind(TENANT)
      .first<{ cnt: number; rev: number }>();
    expect(roiAfterApproved?.cnt).toBe(1);
    expect(roiAfterApproved?.rev).toBe(2000);

    // 3. Transition to rejected (persisted refund status) -> records clawback row netting ROI to 0
    await state.db
      .prepare(`UPDATE conversion_events SET status = 'rejected' WHERE id = ?`)
      .bind(convId)
      .run();

    const refundRes = await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });
    expect(refundRes.roiClawbackRecorded).toBe(true);

    // Re-delivery of refund is idempotent
    await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });

    const roiAfterRefund = await state.db
      .prepare(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(revenue_cents), 0) AS rev
         FROM roi_records WHERE workspace_id = ? AND entity_id = 'camp_life'`,
      )
      .bind(TENANT)
      .first<{ cnt: number; rev: number }>();
    expect(roiAfterRefund?.cnt).toBe(2);
    expect(roiAfterRefund?.rev).toBe(0);
  });

  it('preserves pending commission_ledger escrow for sophia_saas_referral without counting pending in roi_records', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const convId = 'conv-saas-ref-1';

    await state.db
      .prepare(
        `INSERT INTO conversion_events
           (id, tenant_id, link_id, campaign_id, network_transaction_id,
            gross_amount_usd, commission_usd, status, attributed_at)
         VALUES (?, ?, 'lnk_5p_1', 'camp_ref', 'accesstrade:ref-1', 100, 30, 'pending', ?)`,
      )
      .bind(convId, TENANT, nowSec)
      .run();

    const res = await runConversionToLedger({
      event: {
        data: {
          conversionEventId: convId,
          tenantId: TENANT,
          payoutSource: 'sophia_saas_referral',
        },
      },
      step: mockStep,
    });
    expect(res.ledgerSkipped).toBe(false);
    expect(res.roiRecorded).toBe(false);

    const ledgerRow = await state.db
      .prepare(`SELECT payout_source, status FROM commission_ledger WHERE conversion_event_id = ?`)
      .bind(convId)
      .first<{ payout_source: string; status: string }>();
    expect(ledgerRow).toEqual({ payout_source: 'sophia_saas_referral', status: 'pending' });

    const roiCount = await state.db
      .prepare(`SELECT COUNT(*) AS cnt FROM roi_records WHERE workspace_id = ?`)
      .bind(TENANT)
      .first<{ cnt: number }>();
    expect(roiCount?.cnt).toBe(0);
  });

  it.each([
    {
      name: '1. Legacy ecommerce per-network (/api/webhooks/accesstrade)',
      expectedSourceTable: 'conversion_events',
      invoke: async () => {
        const body = JSON.stringify({
          conversion_id: 'at-ord-001',
          sub_id: 'lnk_5p_1',
          order_value: 120,
          commission: 18,
          status: 'approved',
        });
        const req = new Request('http://localhost/api/webhooks/accesstrade', {
          method: 'POST',
          body,
          headers: {
            'content-type': 'application/json',
            'x-accesstrade-signature': hmacSha256Hex('secret_accesstrade', body),
          },
        });
        const res = await accesstradePOST(req as unknown as NextRequest);
        expect(res.status).toBe(200);
      },
    },
    {
      name: '2. Legacy multi-network affiliate (/api/webhooks/affiliate/accesstrade)',
      expectedSourceTable: 'conversion_events',
      invoke: async () => {
        const body = JSON.stringify({
          conversion_id: 'aff-multi-001',
          sub_id: 'lnk_5p_1',
          order_value: 200,
          commission: 25,
          status: 'approved',
        });
        const req = new Request('http://localhost/api/webhooks/affiliate/accesstrade', {
          method: 'POST',
          body,
          headers: {
            'content-type': 'application/json',
            'x-accesstrade-signature': hmacSha256Hex('secret_accesstrade', body),
          },
        });
        const res = await affiliateMultiPOST(req as unknown as NextRequest, {
          params: Promise.resolve({ network: 'accesstrade' }),
        });
        expect(res.status).toBe(200);
      },
    },
    {
      name: '3. SaaS/Crypto postback (/api/webhooks/saas-crypto/partnerstack)',
      expectedSourceTable: 'workspace_external_commissions',
      invoke: async () => {
        const body = JSON.stringify({
          id: 'ps-txn-001',
          sub_id: 'lnk_5p_1',
          campaign_key: 'camp_saas_ps',
          status: 'approved',
          sale_amount_cents: 10000,
          reward_amount_cents: 3000,
          currency: 'USD',
        });
        const req = new Request('http://localhost/api/webhooks/saas-crypto/partnerstack', {
          method: 'POST',
          body,
          headers: {
            'content-type': 'application/json',
            'x-partnerstack-signature': hmacSha256Hex('secret_partnerstack', body),
          },
        });
        const res = await saasCryptoPOST(req as unknown as NextRequest, {
          params: Promise.resolve({ network: 'partnerstack' }),
        });
        expect(res.status).toBe(200);
      },
    },
    {
      name: '4. Canonical edge postback (/api/postback/tiktok_shop)',
      expectedSourceTable: 'tracking_conversions',
      invoke: async () => {
        const body = JSON.stringify({
          link_id: 'lnk_5p_1',
          external_id: 'tt-edge-001',
          amount_usd: 45,
          commission_usd: 9,
          status: 'approved',
        });
        const req = new Request('http://localhost/api/postback/tiktok_shop', {
          method: 'POST',
          body,
          headers: {
            'content-type': 'application/json',
            'x-tiktok-signature': hmacSha256Hex('secret_tiktok_shop', body),
          },
        });
        const res = await canonicalPostbackPOST(req as unknown as NextRequest, {
          params: Promise.resolve({ network: 'tiktok_shop' }),
        });
        expect(res.status).toBe(200);
      },
    },
    {
      name: '5. ClickBank INS webhook (/api/webhooks/clickbank)',
      expectedSourceTable: 'affiliate_conversions',
      invoke: async () => {
        const body = new URLSearchParams({
          receipt: 'CB-RCPT-001',
          transactionType: 'SALE',
          amount: '100',
          currency: 'USD',
          cvendthru: 'cb_click_001',
        }).toString();
        const req = new Request('http://localhost/api/webhooks/clickbank', {
          method: 'POST',
          body,
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            'x-clickbank-signature': hmacSha1Hex('secret_clickbank', body),
          },
        });
        const res = await handleClickBankWebhook(req);
        expect(res.status).toBe(200);
      },
    },
  ])(
    'creates a roi_records row on approved conversion via $name',
    async ({ expectedSourceTable, invoke }) => {
      await invoke();

      expect(state.sentEvents).toHaveLength(1);
      const emitted = state.sentEvents[0];
      expect(emitted.name).toBe('conversion.created');
      expect(emitted.data.tenantId).toBe(TENANT);
      expect(emitted.data.sourceTable).toBe(expectedSourceTable);
      expect(typeof emitted.data.conversionEventId).toBe('string');

      const result = await runConversionToLedger({
        event: { data: emitted.data },
        step: mockStep,
      });
      expect(result).toMatchObject({ roiRecorded: true, ledgerSkipped: true });

      const roiRow = await state.db
        .prepare(
          `SELECT id, workspace_id, revenue_cents, cost_cents
           FROM roi_records WHERE workspace_id = ?`,
        )
        .bind(TENANT)
        .first<{ id: string; workspace_id: string; revenue_cents: number; cost_cents: number }>();

      expect(roiRow).not.toBeNull();
      expect(roiRow?.workspace_id).toBe(TENANT);
      expect(roiRow?.revenue_cents).toBeGreaterThan(0);
      expect(roiRow?.cost_cents).toBe(0);
    },
  );

  it('skips phantom ROI clawback when a pending conversion_events row is rejected without prior approval', async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const convId = 'conv-never-approved-1';

    // 1. Insert pending conversion_events row and process it (0 ROI written)
    await state.db
      .prepare(
        `INSERT INTO conversion_events
           (id, tenant_id, link_id, campaign_id, network_transaction_id,
            gross_amount_usd, commission_usd, status, attributed_at)
         VALUES (?, ?, 'lnk_5p_1', 'camp_never_approved', 'accesstrade:txn-never-1', 100, 25, 'pending', ?)`,
      )
      .bind(convId, TENANT, nowSec)
      .run();

    const pendingRes = await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });
    expect(pendingRes).toEqual({ skipped: true, reason: 'Conversion pending approval' });

    // 2. Transition pending -> rejected (never approved)
    await state.db
      .prepare(`UPDATE conversion_events SET status = 'rejected' WHERE id = ?`)
      .bind(convId)
      .run();

    const rejectedRes = await runConversionToLedger({
      event: { data: { conversionEventId: convId, tenantId: TENANT, sourceTable: 'conversion_events' } },
      step: mockStep,
    });
    expect(rejectedRes).toEqual({
      skipped: true,
      reason: 'Conversion already rejected',
      roiClawbackRecorded: false,
    });

    const roiSummary = await state.db
      .prepare(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(revenue_cents), 0) AS net_rev
         FROM roi_records WHERE workspace_id = ? AND entity_id = 'camp_never_approved'`,
      )
      .bind(TENANT)
      .first<{ cnt: number; net_rev: number }>();
    expect(roiSummary).toEqual({ cnt: 0, net_rev: 0 });
  });

  it('normalizes tracking conversion statuses fail-closed', () => {
    // Allowlisted approved + legacy empty status
    expect(normalizeTrackingConversionStatus('')).toBe('approved');
    expect(normalizeTrackingConversionStatus(undefined)).toBe('approved');
    expect(normalizeTrackingConversionStatus('approved')).toBe('approved');
    expect(normalizeTrackingConversionStatus('CONFIRMED')).toBe('approved');
    expect(normalizeTrackingConversionStatus('completed')).toBe('approved');
    expect(normalizeTrackingConversionStatus('paid')).toBe('approved');

    // Refunded aliases including returned & clawback
    expect(normalizeTrackingConversionStatus('refunded')).toBe('refunded');
    expect(normalizeTrackingConversionStatus('refund')).toBe('refunded');
    expect(normalizeTrackingConversionStatus('reversed')).toBe('refunded');
    expect(normalizeTrackingConversionStatus('chargeback')).toBe('refunded');
    expect(normalizeTrackingConversionStatus('returned')).toBe('refunded');
    expect(normalizeTrackingConversionStatus('clawback')).toBe('refunded');

    // Rejected aliases including voided & failed
    expect(normalizeTrackingConversionStatus('rejected')).toBe('rejected');
    expect(normalizeTrackingConversionStatus('cancelled')).toBe('rejected');
    expect(normalizeTrackingConversionStatus('canceled')).toBe('rejected');
    expect(normalizeTrackingConversionStatus('declined')).toBe('rejected');
    expect(normalizeTrackingConversionStatus('void')).toBe('rejected');
    expect(normalizeTrackingConversionStatus('voided')).toBe('rejected');
    expect(normalizeTrackingConversionStatus('failed')).toBe('rejected');

    // Unrecognized non-empty statuses fail closed to pending
    expect(normalizeTrackingConversionStatus('pending')).toBe('pending');
    expect(normalizeTrackingConversionStatus('in_review')).toBe('pending');
    expect(normalizeTrackingConversionStatus('processing')).toBe('pending');
    expect(normalizeTrackingConversionStatus('mystery_status')).toBe('pending');
  });
});
