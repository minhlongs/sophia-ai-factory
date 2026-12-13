/**
 * Promo code apply logic.
 * Handles all discount types, fires auto-handover for free tiers.
 * @module lib/promo/promo-applier
 */

import { validatePromoCode } from './promo-validator';
import {
  claimPromoSlot,
  releasePromoSlot,
  recordRedemption,
  setUserTrialExpiry,
} from './promo-repo';
import { triggerAutoHandover } from '@/tree/handover/auto-handover';
import { logger } from '@/seed/utils/logger-utility';
import type { ApplyOptions, ApplyResult, RedemptionStatus } from './promo-types';
import { computePromoPricing, normalizeTier } from './promo-applier-helpers';

async function executeFreeTierHandover(params: {
  code: string;
  userId: string;
  email?: string;
  fullName?: string;
  effectiveTier: ReturnType<typeof normalizeTier>;
  agencyType?: string;
  locale: string;
}): Promise<{ handoverId: string | null; magicLink: string | null }> {
  const promoPaymentId = `promo_${params.code.toUpperCase()}_${params.userId}_${Date.now()}`;
  try {
    const result = await triggerAutoHandover({
      paymentId: promoPaymentId,
      userId: params.userId,
      email: params.email ?? '',
      fullName: params.fullName ?? null,
      tier: params.effectiveTier,
      agencyType: (params.agencyType as Parameters<typeof triggerAutoHandover>[0]['agencyType']) ?? 'other',
      locale: params.locale,
      isFirstPurchase: true,
    });
    return { handoverId: result.handoverId, magicLink: result.magicLink };
  } catch (err) {
    logger.error(
      '[PromoApplier] Auto-handover failed for free tier',
      err instanceof Error ? err : new Error(String(err)),
      { code: params.code, userId: params.userId },
    );
    throw new Error('Promo redemption failed: handover could not be created. Please try again.');
  }
}

/**
 * Apply a promo code for a user.
 * - Atomically claims a usage slot BEFORE executing handover to prevent TOCTOU races.
 * - Compensates (decrements used_count) if handover or pre-handover redemption recording fails.
 * - Once handover succeeds, keeps the claimed slot even if redemption recording fails.
 * - free_full / free_trial: fires triggerAutoHandover immediately (no payment needed)
 * - percent_off / fixed_off: calculates discounted amount, records reserved redemption
 */
export async function applyPromoCode(opts: ApplyOptions): Promise<ApplyResult> {
  const { code, userId, email, tier, sku, paymentAmountCents, locale = 'vi', fullName, agencyType } = opts;

  const validation = await validatePromoCode(code, { userId, tier, sku });

  if (!validation.valid) {
    throw new Error(`Promo code invalid: ${validation.reason}`);
  }

  const { codeId, discountType, discountValue, appliesToTier } = validation;
  const effectiveTier = normalizeTier(appliesToTier ?? tier);
  const {
    originalAmountCents,
    discountedAmountCents,
    discountAppliedCents,
    trialDaysGranted,
  } = computePromoPricing({
    effectiveTier,
    paymentAmountCents,
    discountType,
    discountValue,
  });

  // Atomically claim a usage slot BEFORE firing handover so concurrent requests
  // cannot exceed max_uses via TOCTOU race.
  const claimed = await claimPromoSlot(codeId);
  if (!claimed) {
    throw new Error('Promo code usage limit reached or code is no longer active');
  }

  let handoverId: string | null = null;
  let magicLink: string | null = null;
  let handoverSucceeded = false;

  try {
    if (discountType === 'free_trial' || discountType === 'free_full') {
      const handover = await executeFreeTierHandover({
        code,
        userId,
        email,
        fullName,
        effectiveTier,
        agencyType,
        locale,
      });
      handoverId = handover.handoverId;
      magicLink = handover.magicLink;
      handoverSucceeded = true;

      // Set trial expiry for free_trial (only after successful handover)
      if (discountType === 'free_trial' && trialDaysGranted > 0) {
        const trialEndsAt = Math.floor(Date.now() / 1000) + trialDaysGranted * 86400;
        await setUserTrialExpiry(userId, trialEndsAt);
      }
    }

    const redemptionStatus: RedemptionStatus =
      discountType === 'percent_off' || discountType === 'fixed_off' ? 'reserved' : 'redeemed';

    let redemptionId = '';
    try {
      const redemption = await recordRedemption({
        promoCodeId: codeId,
        promoCode: code,
        userId,
        email,
        appliedToTier: effectiveTier,
        appliedToSku: sku,
        discountAppliedCents,
        trialDaysGranted,
        handoverId: handoverId ?? undefined,
        status: redemptionStatus,
      });
      redemptionId = redemption.id;
    } catch (redemptErr) {
      if (!handoverSucceeded) {
        throw redemptErr;
      }
      logger.error(
        '[PromoApplier] Redemption recording failed after handover succeeded (non-fatal; slot kept claimed)',
        redemptErr instanceof Error ? redemptErr : new Error(String(redemptErr)),
        { code, codeId, userId, handoverId },
      );
    }

    logger.info('[PromoApplier] Code applied', {
      code,
      userId,
      discountType,
      discountedAmountCents,
      trialDaysGranted,
      redemptionId,
      handoverId,
    });

    return {
      discountedAmountCents,
      originalAmountCents,
      trialDaysGranted,
      redemptionId,
      handoverId,
      magicLink,
    };
  } catch (err) {
    if (!handoverSucceeded) {
      await releasePromoSlot(codeId).catch(() => {});
    }
    throw err;
  }
}
