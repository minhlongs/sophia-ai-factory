import { logger } from '@/seed/utils/logger-utility';
import { validatePromoCode } from '@/land/promo/promo-validator';
import { recordRedemption } from '@/land/promo/promo-repo';
import { calculateDiscount, type DiscountCalcResult } from '@/land/promo/promo-discount-calculator';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import type { Tier } from '@/seed/types';
import { executeFreeOrderHandover } from './promo-free-order-handover';

export { executeFreeOrderHandover };

export interface PromoReservationResult {
  promoDiscountCents: number;
  promoTrialDays: number;
  calc: DiscountCalcResult;
  validation?: Awaited<ReturnType<typeof validatePromoCode>> | null;
  redemptionId?: string;
}

export async function processPromoReservation(params: {
  promoCode?: string;
  userId: string;
  tier: Tier;
  period?: string;
}): Promise<PromoReservationResult> {
  const { promoCode, userId, tier, period } = params;
  let promoDiscountCents = 0;
  let promoTrialDays = 0;
  let redemptionId: string | undefined;
  let validation: Awaited<ReturnType<typeof validatePromoCode>> | null = null;
  let calc: DiscountCalcResult = { isFreeOrder: false, discountCents: 0, trialDays: 0, finalAmountCents: 0 };

  if (promoCode) {
    try {
      validation = await validatePromoCode(promoCode, { userId, tier });
      if (validation.valid) {
        const tierConfig = UNIFIED_TIERS[tier];
        const basePriceUsd =
          tierConfig && period === 'yearly' && tierConfig.yearlyPrice > 0
            ? tierConfig.yearlyPrice
            : tierConfig?.price ?? 0;
        const baseCents = basePriceUsd * 100;
        calc = calculateDiscount({
          discountType: validation.discountType,
          discountValue: validation.discountValue,
          originalAmountCents: baseCents,
        });
        promoDiscountCents = calc.discountCents;
        promoTrialDays = calc.trialDays;

        const redemption = await recordRedemption({
          promoCodeId: validation.codeId,
          promoCode,
          userId,
          appliedToTier: tier,
          discountAppliedCents: promoDiscountCents,
          trialDaysGranted: promoTrialDays,
          status: 'reserved',
        });
        redemptionId = redemption?.id;

        logger.info('[Checkout] Promo reserved', {
          promoCode,
          userId,
          tier,
          discountCents: promoDiscountCents,
          trialDays: promoTrialDays,
          discountType: validation.discountType,
        });
      } else {
        logger.warn('[Checkout] Invalid promo code ignored', {
          promoCode,
          reason: validation.reason,
        });
      }
    } catch (promoErr) {
      logger.warn('[Checkout] Promo reservation failed (non-fatal)', {
        promoCode,
        error: promoErr instanceof Error ? promoErr.message : String(promoErr),
      });
    }
  }

  return { promoDiscountCents, promoTrialDays, calc, validation, redemptionId };
}
