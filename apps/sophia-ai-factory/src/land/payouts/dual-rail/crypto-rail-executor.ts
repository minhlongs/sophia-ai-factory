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

async function reservePartnerBalances(
  d1: D1Database,
  items: PayoutBatchItem[],
  nowMs: number,
  scopedTenantId?: string,
): Promise<PayoutBatchItem[]> {
  const reserved: PayoutBatchItem[] = [];

  try {
    for (const item of items) {
      const res = scopedTenantId
        ? await d1
            .prepare(
              `UPDATE affiliate_partners
               SET pending_payout_cents = pending_payout_cents - ?,
                   updated_at = ?
               WHERE id = ? AND status = 'active' AND tenant_id = ? AND pending_payout_cents >= ?`,
            )
            .bind(item.amountCents, nowMs, item.affiliateId, scopedTenantId, item.amountCents)
            .run()
        : await d1
            .prepare(
              `UPDATE affiliate_partners
               SET pending_payout_cents = pending_payout_cents - ?,
                   updated_at = ?
               WHERE id = ? AND status = 'active' AND pending_payout_cents >= ?`,
            )
            .bind(item.amountCents, nowMs, item.affiliateId, item.amountCents)
            .run();

      if ((res.meta?.changes ?? 0) === 1) {
        reserved.push(item);
      }
    }
  } catch (err) {
    if (reserved.length > 0) {
      await restoreReservedBalances(d1, reserved, Date.now(), scopedTenantId);
    }
    throw err;
  }

  return reserved;
}

async function restoreReservedBalances(
  d1: D1Database,
  itemsToRestore: PayoutBatchItem[],
  nowMs: number,
  scopedTenantId?: string,
): Promise<void> {
  for (const item of itemsToRestore) {
    try {
      const stmt = scopedTenantId
        ? d1
            .prepare(
              `UPDATE affiliate_partners
               SET pending_payout_cents = pending_payout_cents + ?,
                   updated_at = ?
               WHERE id = ? AND tenant_id = ?`,
            )
            .bind(item.amountCents, nowMs, item.affiliateId, scopedTenantId)
        : d1
            .prepare(
              `UPDATE affiliate_partners
               SET pending_payout_cents = pending_payout_cents + ?,
                   updated_at = ?
               WHERE id = ?`,
            )
            .bind(item.amountCents, nowMs, item.affiliateId);
      await stmt.run();
    } catch (restoreErr) {
      logger.error('[dual-rail-payout-engine] Failed to restore reserved partner balance', {
        partnerId: item.affiliateId,
        amountCents: item.amountCents,
        error: sanitizeErrorText(String(restoreErr)),
      });
    }
  }
}

/**
 * Executes a batch of USDT payouts using NOWPayments multi-payout API.
 * Atomically reserves each active partner's `pending_payout_cents` in D1 BEFORE
 * dispatching any external payout HTTP request to prevent concurrent double-spend.
 * Restores reserved balances for any partner that was skipped or failed before dispatch.
 */
export async function executeCryptoRailBatch(
  d1: D1Database,
  usdtItems: PayoutBatchItem[],
  batchId: string,
  options?: { tenantId?: string },
): Promise<MultiPayoutBatchResult | undefined> {
  if (usdtItems.length === 0) return undefined;

  const seenAffiliateIds = new Set<string>();
  const validItems: PayoutBatchItem[] = [];
  for (const item of usdtItems) {
    if (
      !Number.isSafeInteger(item.amountCents) ||
      item.amountCents <= 0 ||
      typeof item.usdtAddress !== 'string' ||
      item.usdtAddress.trim().length === 0
    ) {
      continue;
    }
    if (seenAffiliateIds.has(item.affiliateId)) {
      continue;
    }
    seenAffiliateIds.add(item.affiliateId);
    validItems.push(item);
  }
  if (validItems.length === 0) return undefined;

  const scopedTenantId = options?.tenantId?.trim() || undefined;
  const nowMs = Date.now();
  let reservedItems: PayoutBatchItem[] = [];
  try {
    reservedItems = await reservePartnerBalances(d1, validItems, nowMs, scopedTenantId);
    if (reservedItems.length === 0) return undefined;

    const usdtResult = await executeMultiPayoutBatch({
      batchId: `${batchId}_USDT`,
      tenantId: scopedTenantId,
      items: reservedItems.map((item) => ({
        partnerId: item.affiliateId,
        totalCents: item.amountCents,
        recipientAddrEncrypted: item.usdtAddress || '',
        network: 'TRC20',
      })),
    });

    const skippedSet = new Set(usdtResult.skippedPartnerIds ?? []);
    const failedSet = new Set((usdtResult.failures ?? []).map((f) => f.partnerId));
    const itemsToRestore = reservedItems.filter((item) => {
      const extId = usdtResult.externalPaymentIds[item.affiliateId];
      return skippedSet.has(item.affiliateId) || failedSet.has(item.affiliateId) || !extId || extId === 'in_progress';
    });

    if (itemsToRestore.length > 0) {
      await restoreReservedBalances(d1, itemsToRestore, Date.now(), scopedTenantId);
    }

    return usdtResult;
  } catch (err) {
    if (reservedItems.length > 0) {
      await restoreReservedBalances(d1, reservedItems, Date.now(), scopedTenantId);
    }
    logger.error('[dual-rail-payout-engine] USDT batch execution failed', {
      batchId,
      error: sanitizeErrorText(String(err)),
    });
    return undefined;
  }
}
