import { NextResponse } from 'next/server';
import { logger } from '@/seed/utils/logger-utility';
import { findActivePendingOrder } from '@/land/orders/pending-order-repo';
import type { Tier } from '@/seed/types';
import type { PendingOrderPeriod, PaymentMethod } from '@/land/orders/pending-order-types';
import {
  processPromoReservation,
  executeFreeOrderHandover,
} from './modules';

const PAYOS_REUSE_WINDOW_MS = 25 * 60 * 1000;
const DEFAULT_REUSE_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function tryReusePendingOrder(params: {
  userId: string;
  tier: Tier;
  period: PendingOrderPeriod;
  paymentMethod: PaymentMethod;
}): Promise<NextResponse | null> {
  if (params.period === 'pilot_14d') return null;
  try {
    const sinceMs =
      params.paymentMethod === 'payos' ? PAYOS_REUSE_WINDOW_MS : DEFAULT_REUSE_WINDOW_MS;
    const existing = await findActivePendingOrder({
      ...params,
      sinceMs,
    });
    if (existing?.invoice_url) {
      logger.info('[Checkout] Reusing active pending order', {
        orderId: existing.order_id,
        userId: params.userId,
        tier: params.tier,
      });
      return NextResponse.json({
        url: existing.invoice_url,
        orderId: existing.order_id,
        deduped: true,
      });
    }
  } catch (err) {
    logger.warn('[Checkout] Dedupe lookup failed (non-fatal)', {
      userId: params.userId,
      tier: params.tier,
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return null;
}

export interface CheckoutPromoOutcome {
  freeOrderResponse: NextResponse | null;
  discountedAmountCents?: number;
  redemptionId?: string;
}

export async function resolveCheckoutPromo(params: {
  userId: string;
  tier: Tier;
  period: PendingOrderPeriod;
  promoCode?: string;
  customerEmail?: string;
}): Promise<CheckoutPromoOutcome> {
  if (params.period === 'pilot_14d') {
    return {
      freeOrderResponse: NextResponse.json(
        { error: 'Pilot checkout requires offline payment and agreement acceptance' },
        { status: 400 },
      ),
    };
  }
  const { userId, tier, period, promoCode, customerEmail } = params;
  const { promoDiscountCents, promoTrialDays, calc, validation, redemptionId } = await processPromoReservation({
    promoCode,
    userId,
    tier,
    period,
  });

  if (promoCode && validation?.valid && calc.isFreeOrder && validation.discountType === 'free_full') {
    if (!redemptionId) {
      logger.error('[Checkout/FREE] Missing promo redemption reservation', new Error('missing redemptionId'), {
        userId,
        tier,
        promoCode,
      });
      return {
        freeOrderResponse: NextResponse.json(
          { error: 'Promo reservation failed: redemption record missing' },
          { status: 409 },
        ),
      };
    }
    try {
      const freeResult = await executeFreeOrderHandover({
        userId,
        tier,
        period,
        promoCode,
        customerEmail,
        validation,
        promoDiscountCents,
        promoTrialDays,
        redemptionId,
      });
      return {
        freeOrderResponse: NextResponse.json({
          status: 'free_order_completed',
          orderId: freeResult.freeOrderId,
          handoverId: freeResult.handoverId,
          magicLink: freeResult.magicLink,
        }),
      };
    } catch (freeErr) {
      const msg = freeErr instanceof Error ? freeErr.message : String(freeErr);
      const isExhausted = msg.includes('usage limit reached') || msg.includes('no longer active');
      logger.error('[Checkout/FREE] Handover failed', new Error(msg), { userId, tier, promoCode });
      return {
        freeOrderResponse: NextResponse.json(
          { error: `FREE order activation failed: ${msg}` },
          { status: isExhausted ? 409 : 500 },
        ),
      };
    }
  }

  const discountedAmountCents =
    promoCode && validation?.valid && !calc.isFreeOrder && calc.discountCents > 0 && calc.finalAmountCents > 0
      ? calc.finalAmountCents
      : undefined;

  return { freeOrderResponse: null, discountedAmountCents, redemptionId };
}

export async function tryHandleFreePromoOrder(params: {
  userId: string;
  tier: Tier;
  period: PendingOrderPeriod;
  promoCode?: string;
  customerEmail?: string;
}): Promise<NextResponse | null> {
  const { freeOrderResponse } = await resolveCheckoutPromo(params);
  return freeOrderResponse;
}
