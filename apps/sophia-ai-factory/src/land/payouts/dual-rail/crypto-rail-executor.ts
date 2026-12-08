/**
 * Web3 / Crypto Rail (USDT TRC-20) mass payout executor and balance updater.
 *
 * Layer: land/payouts/dual-rail
 * Allowed imports: @/seed/*, @/land/payouts/*
 */

import { logger } from '@/seed/utils/logger-utility';
import { sanitizeErrorText } from '../commission-cents';
import {
  executeMultiPayoutBatch,
  type MultiPayoutBatchResult,
} from '../nowpayments-mass-payout';
import type { PayoutBatchItem } from './types';

export async function filterEligibleActivePartners(
  d1: D1Database,
  items: PayoutBatchItem[],
  scopedTenantId?: string,
): Promise<PayoutBatchItem[]> {
  const partnerIds = [...new Set(items.map((i) => i.affiliateId))];
  const placeholders = partnerIds.map(() => '?').join(',');
  const sql = scopedTenantId
    ? `SELECT id FROM affiliate_partners WHERE id IN (${placeholders}) AND status = 'active' AND tenant_id = ?`
    : `SELECT id FROM affiliate_partners WHERE id IN (${placeholders}) AND status = 'active'`;
  const binds = scopedTenantId ? [...partnerIds, scopedTenantId] : partnerIds;
  const res = await d1
    .prepare(sql)
    .bind(...binds)
    .all<{ id: string }>();
  const eligibleIds = new Set((res.results ?? []).map((r) => r.id));
  return items.filter((item) => eligibleIds.has(item.affiliateId));
}

async function decrementDispatchedBalances(
  d1: D1Database,
  eligibleItems: PayoutBatchItem[],
  usdtResult: MultiPayoutBatchResult,
  nowMs: number,
  scopedTenantId?: string,
): Promise<void> {
  if (usdtResult.successCount <= 0) return;
  const skippedSet = new Set(usdtResult.skippedPartnerIds ?? []);

  for (const [partnerId, extId] of Object.entries(usdtResult.externalPaymentIds)) {
    if (skippedSet.has(partnerId) || extId === 'in_progress') continue;
    const item = eligibleItems.find((i) => i.affiliateId === partnerId);
    if (!item) continue;

    const stmt = scopedTenantId
      ? d1
          .prepare(
            `UPDATE affiliate_partners
             SET pending_payout_cents = MAX(0, pending_payout_cents - ?),
                 updated_at = ?
             WHERE id = ? AND status = 'active' AND tenant_id = ?`,
          )
          .bind(item.amountCents, nowMs, partnerId, scopedTenantId)
      : d1
          .prepare(
            `UPDATE affiliate_partners
             SET pending_payout_cents = MAX(0, pending_payout_cents - ?),
                 updated_at = ?
             WHERE id = ? AND status = 'active'`,
          )
          .bind(item.amountCents, nowMs, partnerId);
    await stmt.run();
  }
}

/**
 * Executes a batch of USDT payouts using NOWPayments multi-payout API
 * and decrements pending balances in D1 for newly dispatched payouts only.
 * Pre-verifies `status = 'active'` (and `tenant_id` when provided) BEFORE
 * dispatching any external payout HTTP request.
 */
export async function executeCryptoRailBatch(
  d1: D1Database,
  usdtItems: PayoutBatchItem[],
  batchId: string,
  options?: { tenantId?: string },
): Promise<MultiPayoutBatchResult | undefined> {
  if (usdtItems.length === 0) return undefined;

  const validItems = usdtItems.filter(
    (item) =>
      Number.isSafeInteger(item.amountCents) &&
      item.amountCents > 0 &&
      typeof item.usdtAddress === 'string' &&
      item.usdtAddress.trim().length > 0,
  );
  if (validItems.length === 0) return undefined;

  const scopedTenantId = options?.tenantId?.trim() || undefined;
  const nowMs = Date.now();
  try {
    const eligibleItems = await filterEligibleActivePartners(d1, validItems, scopedTenantId);
    if (eligibleItems.length === 0) return undefined;

    const usdtResult = await executeMultiPayoutBatch({
      batchId: `${batchId}_USDT`,
      tenantId: scopedTenantId,
      items: eligibleItems.map((item) => ({
        partnerId: item.affiliateId,
        totalCents: item.amountCents,
        recipientAddrEncrypted: item.usdtAddress || '',
        network: 'TRC20',
      })),
    });

    await decrementDispatchedBalances(d1, eligibleItems, usdtResult, nowMs, scopedTenantId);
    return usdtResult;
  } catch (err) {
    logger.error('[dual-rail-payout-engine] USDT batch execution failed', {
      batchId,
      error: sanitizeErrorText(String(err)),
    });
    return undefined;
  }
}
