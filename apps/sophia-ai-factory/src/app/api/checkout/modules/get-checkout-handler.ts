import { NextResponse, NextRequest } from 'next/server';
import { createCheckout, NOWPAYMENTS_TIERS } from '@/tree/clients/nowpayments-client';
import { logger } from '@/seed/utils/logger-utility';
import { getSafeOriginFromRequest } from '@/seed/domain';
import { writeOrder } from '@/land/orders/pending-order-repo';
import type { Tier } from '@/seed/types';
import { getUserId } from './checkout-auth';
import { resolveCheckoutLocale } from './checkout-locale';
import { isVnPaymentRailsEnabled } from '@/seed/config/flags';

/**
 * GET handler for Telegram URL buttons which open in browser.
 * Reads tier from query params, creates a NOWPayments checkout, records pending_orders, and redirects.
 */
export async function handleCheckoutGet(request: NextRequest): Promise<NextResponse> {
  const appUrl = getSafeOriginFromRequest(request);
  const locale = resolveCheckoutLocale(request, request.nextUrl.searchParams.get('locale'));
  try {
    if (request.nextUrl.searchParams.get('period') === 'pilot_14d' ||
        ['skuId', 'skuCode', 'tier'].some(key => request.nextUrl.searchParams.get(key)?.toUpperCase() === 'BASIC_PILOT_14D')) {
      if (!isVnPaymentRailsEnabled()) {
        return NextResponse.json({ code: 'PILOT_STANDBY', error: 'Vietnam domestic payment rails are on standby. Please use NOWPayments (USDT).' }, { status: 503 });
      }
      return NextResponse.json({ code: 'PILOT_OFFLINE_REQUIRED', paymentMethod: 'offline_bank_transfer', error: 'Pilot requires affirmative agreement acceptance via POST /api/checkout' }, { status: 400 });
    }
    const rawTier = request.nextUrl.searchParams.get('tier')?.toUpperCase();

    const tierMap: Record<string, Tier> = {
      STARTER: 'BASIC', BASIC: 'BASIC',
      GROWTH: 'PREMIUM', PREMIUM: 'PREMIUM',
      PREMIUM_TIER: 'ENTERPRISE', ENTERPRISE: 'ENTERPRISE',
      MASTER: 'MASTER',
    };
    const mappedTier = rawTier ? tierMap[rawTier] : undefined;

    if (!mappedTier || !NOWPAYMENTS_TIERS[mappedTier]) {
      return NextResponse.redirect(`${appUrl}/${locale}/pricing`);
    }

    const userId = await getUserId(request);
    if (!userId) {
      const nextTarget = encodeURIComponent(`/${locale}/checkout?tier=${mappedTier}`);
      return NextResponse.redirect(`${appUrl}/${locale}/login?next=${nextTarget}`);
    }

    try {
      const result = await createCheckout({ tierId: mappedTier, userId, locale });
      await writeOrder({
        order_id: result.orderId,
        user_id: userId,
        tier: mappedTier,
        period: mappedTier === 'MASTER' ? 'lifetime' : 'monthly',
        payment_method: 'nowpayments',
        amount_usd_cents: 0,
        invoice_url: result.invoiceUrl,
      });
      return NextResponse.redirect(result.invoiceUrl);
    } catch (sdkErr) {
      logger.error('[Checkout/GET] NOWPayments checkout or pending_order persistence failed', sdkErr instanceof Error ? sdkErr : undefined, {
        tier: mappedTier,
        userId,
      });
      return NextResponse.redirect(`${appUrl}/${locale}/pricing?error=checkout_unavailable`);
    }
  } catch {
    return NextResponse.redirect(`${appUrl}/${locale}/pricing`);
  }
}
