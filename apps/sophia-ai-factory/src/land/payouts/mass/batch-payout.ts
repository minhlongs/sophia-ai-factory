import { getD1 } from '@/seed/db/client';
import { decryptSecret } from '@/tree/crypto/encrypt-secret';
import { fromCents, sanitizeErrorText } from '../commission-cents';
import { validateUsdtAddress, type UsdtMethod } from '../usdt-addr-validator';
import { sendSinglePayout, sleep, RATE_LIMIT_MS } from './single-payout';
import type {
  BatchQueueInput,
  MultiPayoutBatchInput,
  MultiPayoutBatchResult,
} from './types';
import { exportBankReconciliationCsv } from './bank-reconciliation-csv';
import { markBatchFailedAndLog } from './batch-payout-helpers';

export { exportBankReconciliationCsv };

type D1Client = NonNullable<Awaited<ReturnType<typeof getD1>>>;

function normalizeUsdtNetwork(rawNetwork?: string): 'ERC20' | 'TRC20' {
  const normalized = (rawNetwork ?? '').trim().toUpperCase();
  if (!normalized || normalized === 'TRC20' || normalized === 'USDT_TRC20' || normalized === 'USDTTRC20') {
    return 'TRC20';
  }
  if (normalized === 'ERC20' || normalized === 'USDT_ERC20' || normalized === 'USDTERC20') {
    return 'ERC20';
  }
  throw new Error(`Unsupported USDT payout network: ${rawNetwork}`);
}

async function claimBatchLock(
  db: D1Client,
  input: BatchQueueInput,
  normalizedNetwork: 'ERC20' | 'TRC20',
  paymentMethod: UsdtMethod,
  scopedTenant: string | null,
): Promise<{ claimed: true } | { claimed: false; externalPaymentId: string }> {
  const existing = await db
    .prepare(`SELECT external_payment_id, status, tenant_id FROM payout_batches WHERE id = ?`)
    .bind(input.batchId)
    .first<{ external_payment_id: string | null; status: string; tenant_id?: string | null }>();

  if (existing && scopedTenant && existing.tenant_id && existing.tenant_id !== scopedTenant) {
    throw new Error('Cross-tenant payout batch access rejected fail-closed');
  }

  if (existing && (existing.status === 'confirmed' || existing.status === 'sending')) {
    return {
      claimed: false,
      externalPaymentId: existing.external_payment_id ?? 'in_progress',
    };
  }

  let claimRes: { meta?: { changes?: number } };
  if (existing) {
    claimRes = scopedTenant
      ? await db
          .prepare(
            `UPDATE payout_batches SET status = 'sending'
             WHERE id = ? AND tenant_id = ? AND status NOT IN ('sending', 'confirmed')`,
          )
          .bind(input.batchId, scopedTenant)
          .run()
      : await db
          .prepare(
            `UPDATE payout_batches SET status = 'sending'
             WHERE id = ? AND status NOT IN ('sending', 'confirmed')`,
          )
          .bind(input.batchId)
          .run();
  } else {
    claimRes = await db
      .prepare(
        `INSERT INTO payout_batches (
          id, tenant_id, affiliate_id, total_cents, ledger_count,
          status, payment_method, network, recipient_addr_encrypted, created_at
        ) VALUES (?, ?, ?, ?, 0, 'sending', ?, ?, ?, ?)
        ON CONFLICT(id) DO NOTHING`,
      )
      .bind(
        input.batchId,
        scopedTenant ?? 'system',
        input.affiliateId,
        input.totalCents,
        paymentMethod,
        normalizedNetwork,
        input.recipientAddrEncrypted,
        Math.floor(Date.now() / 1000),
      )
      .run();
  }

  if ((claimRes.meta?.changes ?? 0) === 0) {
    const raced = await db
      .prepare(`SELECT external_payment_id FROM payout_batches WHERE id = ?`)
      .bind(input.batchId)
      .first<{ external_payment_id: string | null }>();
    return { claimed: false, externalPaymentId: raced?.external_payment_id ?? 'in_progress' };
  }

  return { claimed: true };
}

async function resolveAndValidateRecipient(
  db: D1Client,
  batchId: string,
  recipientAddrEncrypted: string,
  normalizedNetwork: 'ERC20' | 'TRC20',
  paymentMethod: UsdtMethod,
): Promise<string> {
  let plainAddr: string;
  try {
    plainAddr = (await decryptSecret(recipientAddrEncrypted, process.env.PAYOUT_ENC_KEY)).trim();
  } catch (err) {
    const safeMsg = sanitizeErrorText(err instanceof Error ? err.message : String(err));
    await markBatchFailedAndLog(db, batchId, `Address decryption failed: ${safeMsg}`);
    throw new Error(`Address decryption failed: ${safeMsg}`);
  }

  const validAddr = await validateUsdtAddress(plainAddr, paymentMethod);
  if (!validAddr) {
    const safeMsg = `Invalid ${normalizedNetwork} USDT recipient address; payout blocked fail-closed`;
    await markBatchFailedAndLog(db, batchId, safeMsg);
    throw new Error(safeMsg);
  }
  return plainAddr;
}

/**
 * Queue and send a payout batch.
 * Uses an atomic D1 lock (CAS UPDATE or INSERT ... ON CONFLICT DO NOTHING)
 * to prevent double-payouts under concurrent execution.
 * Validates positive integer cents, network, tenant ownership, and decrypted USDT address before dispatch.
 */
export async function queueBatch(
  input: BatchQueueInput,
): Promise<{ externalPaymentId: string; skipped?: boolean }> {
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');

  if (!Number.isSafeInteger(input.totalCents) || input.totalCents <= 0) {
    throw new Error('Payout totalCents must be a positive integer');
  }

  const normalizedNetwork = normalizeUsdtNetwork(input.network);
  const paymentMethod: UsdtMethod = normalizedNetwork === 'ERC20' ? 'usdt_erc20' : 'usdt_trc20';
  const scopedTenant = input.tenantId?.trim() || null;

  const lock = await claimBatchLock(db, input, normalizedNetwork, paymentMethod, scopedTenant);
  if (!lock.claimed) {
    return { externalPaymentId: lock.externalPaymentId, skipped: true };
  }

  const apiKey = process.env.NOWPAYMENTS_API_KEY;
  if (!apiKey) {
    const safeMsg = 'NOWPAYMENTS_API_KEY is not configured; payout dispatch blocked fail-closed';
    await markBatchFailedAndLog(db, input.batchId, safeMsg);
    throw new Error(safeMsg);
  }

  const plainAddr = await resolveAndValidateRecipient(
    db,
    input.batchId,
    input.recipientAddrEncrypted,
    normalizedNetwork,
    paymentMethod,
  );

  const callbackUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/api/webhooks/nowpayments-payout`;
  const npCurrency = normalizedNetwork === 'ERC20' ? 'usdterc20' : 'usdttrc20';

  let externalPaymentId: string;
  try {
    externalPaymentId = await sendSinglePayout(apiKey, {
      address: plainAddr,
      currency: npCurrency,
      amountUsdt: fromCents(input.totalCents),
      ipn_callback_url: callbackUrl,
      extraId: input.batchId,
    });
  } catch (err) {
    const safeMsg = sanitizeErrorText(err instanceof Error ? err.message : String(err));
    await markBatchFailedAndLog(db, input.batchId, safeMsg);
    throw new Error(safeMsg);
  }
  await sleep(RATE_LIMIT_MS);

  if (scopedTenant) {
    await db
      .prepare(`UPDATE payout_batches SET external_payment_id = ? WHERE id = ? AND tenant_id = ?`)
      .bind(externalPaymentId, input.batchId, scopedTenant)
      .run();
  } else {
    await db
      .prepare(`UPDATE payout_batches SET external_payment_id = ? WHERE id = ?`)
      .bind(externalPaymentId, input.batchId)
      .run();
  }

  return { externalPaymentId, skipped: false };
}

/**
 * Execute mass-payout across multiple affiliate partners with rate limiting (5 req/sec).
 */
export async function executeMultiPayoutBatch(
  input: MultiPayoutBatchInput,
): Promise<MultiPayoutBatchResult> {
  const externalPaymentIds: Record<string, string> = {};
  const skippedPartnerIds: string[] = [];
  const failures: Array<{ partnerId: string; error: string }> = [];

  let successCount = 0;
  let failureCount = 0;

  for (const item of input.items) {
    const singleBatchId = `${input.batchId}_${item.partnerId}`;
    try {
      const res = await queueBatch({
        batchId: singleBatchId,
        affiliateId: item.partnerId,
        tenantId: input.tenantId,
        totalCents: item.totalCents,
        recipientAddrEncrypted: item.recipientAddrEncrypted,
        network: item.network || 'TRC20',
      });
      externalPaymentIds[item.partnerId] = res.externalPaymentId;
      if (res.skipped) {
        skippedPartnerIds.push(item.partnerId);
      }
      successCount++;
    } catch (err) {
      const safeErr = sanitizeErrorText(err instanceof Error ? err.message : String(err));
      failures.push({ partnerId: item.partnerId, error: safeErr });
      failureCount++;
    }
  }

  return {
    batchId: input.batchId,
    totalCount: input.items.length,
    successCount,
    failureCount,
    externalPaymentIds,
    skippedPartnerIds,
    failures,
  };
}
