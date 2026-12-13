/**
 * Promo discount redemptions & atomic operations
 * @module land/promo/repo/discount-calculator
 */

import { getD1 } from '@/seed/db/client';
import {
  INCREMENT_PROMO_USED_SQL,
  DECREMENT_PROMO_USED_SQL,
  INSERT_REDEMPTION_SQL,
  FINALIZE_REDEMPTION_SQL,
  buildRedemptionRow,
  type RedemptionRow,
  type IncrementAndRecordInput,
  type RecordRedemptionInput,
} from './types';

function genId(): string {
  return crypto.randomUUID().replace(/-/g, '');
}

/**
 * Atomically claim one usage slot on an active promo code.
 * Returns true iff exactly 1 row was updated (status = 'active' and used_count < max_uses).
 */
export async function claimPromoSlot(codeId: string): Promise<boolean> {
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');
  const res = await db.prepare(INCREMENT_PROMO_USED_SQL).bind(codeId).run();
  return (res.meta?.changes ?? 0) === 1;
}

/**
 * Compensate a previously claimed promo slot when downstream activation fails.
 */
export async function releasePromoSlot(codeId: string): Promise<void> {
  const db = await getD1();
  if (!db) return;
  await db.prepare(DECREMENT_PROMO_USED_SQL).bind(codeId).run();
}

export async function incrementUsedCount(codeId: string): Promise<void> {
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');
  await db.prepare(INCREMENT_PROMO_USED_SQL).bind(codeId).run();
}

export async function incrementAndRecord(input: IncrementAndRecordInput): Promise<RedemptionRow> {
  const claimed = await claimPromoSlot(input.codeId);
  if (!claimed) {
    throw new Error('Promo code usage limit reached or code is no longer active');
  }
  try {
    return await recordRedemption({
      promoCodeId: input.codeId,
      promoCode: input.promoCode,
      userId: input.userId,
      email: input.email,
      appliedToTier: input.appliedToTier,
      appliedToSku: input.appliedToSku,
      discountAppliedCents: input.discountAppliedCents,
      trialDaysGranted: input.trialDaysGranted,
      paymentId: input.paymentId,
      handoverId: input.handoverId,
      status: input.status,
    });
  } catch (err) {
    await releasePromoSlot(input.codeId).catch(() => {});
    throw err;
  }
}

export async function recordRedemption(input: RecordRedemptionInput): Promise<RedemptionRow> {
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');
  const id = genId();
  const nowSec = Math.floor(Date.now() / 1000);
  const status = input.status ?? 'redeemed';
  const row = buildRedemptionRow(id, input.promoCodeId, input, nowSec, status);

  await db
    .prepare(INSERT_REDEMPTION_SQL)
    .bind(
      row.id,
      row.promo_code_id,
      row.promo_code,
      row.user_id,
      row.email,
      row.applied_to_tier,
      row.applied_to_sku,
      row.discount_applied_cents,
      row.trial_days_granted,
      row.redeemed_at,
      row.payment_id,
      row.handover_id,
      row.status,
    )
    .run();

  return row;
}

export async function finalizeRedemption(
  redemptionId: string,
  paymentId: string,
  handoverId?: string,
): Promise<void> {
  const db = await getD1();
  if (!db) throw new Error('D1 database binding not available');
  await db
    .prepare(FINALIZE_REDEMPTION_SQL)
    .bind(redemptionId, paymentId, handoverId ?? null)
    .run();
}

export async function revertReservedRedemption(redemptionId: string): Promise<void> {
  const db = await getD1();
  if (!db) return;
  await db
    .prepare("UPDATE promo_code_redemptions SET status = 'reverted' WHERE id = ?1 AND status = 'reserved'")
    .bind(redemptionId)
    .run();
}
