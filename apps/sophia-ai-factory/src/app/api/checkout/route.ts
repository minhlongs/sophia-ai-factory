import { NextResponse, NextRequest } from 'next/server';
import { z } from 'zod';
import { dispatchManualPilotOfflineCheckout } from './modules/manual-pilot-offline-checkout';
import { NOWPAYMENTS_TIERS } from '@/tree/clients/nowpayments-client';
import { checkoutSchema } from '@/land/schemas';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { logger } from '@/seed/utils/logger-utility';
import { derivePeriod, assertPeriodAllowed } from '@/land/checkout/checkout-validators';
import type { Tier } from '@/seed/types';
import type { PendingOrderPeriod, PaymentMethod } from '@/land/orders/pending-order-types';
import { verifyCsrfToken } from '@/seed/security/csrf';
import { revertReservedRedemption } from '@/land/promo/promo-repo';
import {
  getUserId,
  handleCheckoutGet,
  dispatchPaymentMethod,
} from './modules';
import {
  tryReusePendingOrder,
  resolveCheckoutPromo,
} from './checkout-route-helpers';
import { resolveCheckoutLocale, type CheckoutLocale } from './modules/checkout-locale';
import {
  evaluateNoSaasSurfaceGate,
  OPEN_SOURCE_BYOC_TURNKEY_COPY,
} from '@/seed/config/no-saas-mode';

export const GET = withRateLimit(async function GET(request: NextRequest) {
  const noSaasGate = evaluateNoSaasSurfaceGate('nowpayments_checkout');
  if (!noSaasGate.allowed) {
    return NextResponse.json(
      {
        code: 'NO_SAAS_PUBLIC_CHECKOUT_DISABLED',
        gateCode: noSaasGate.code,
        error: noSaasGate.messageEn,
        messageVi: noSaasGate.messageVi,
        messageEn: noSaasGate.messageEn,
        positioning: OPEN_SOURCE_BYOC_TURNKEY_COPY,
      },
      { status: noSaasGate.httpStatus, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return handleCheckoutGet(request);
}, {
  addHeaders: true,
  config: { intervalMs: 60000, maxRequests: 10 },
});

const PilotConsentSchema = z.object({
  agreement: z.object({
    accepted: z.literal(true),
    version: z.string(),
    hash: z.string().regex(/^[0-9a-f]{64}$/),
    locale: z.enum(['vi', 'en']),
    channel: z.enum(['web_checkout', 'pricing_banner', 'api_checkout']).optional(),
  }),
  orgId: z.string().trim().min(1).max(200).optional(),
});

function detectPilotCandidate(candidate: unknown): { isPilot: boolean; hasPilotSku: boolean } {
  if (typeof candidate !== 'object' || candidate === null) {
    return { isPilot: false, hasPilotSku: false };
  }
  const isPilot = 'period' in candidate && candidate.period === 'pilot_14d';
  const hasPilotSku =
    ('skuId' in candidate && candidate.skuId === 'BASIC_PILOT_14D') ||
    ('skuCode' in candidate && candidate.skuCode === 'BASIC_PILOT_14D');
  return { isPilot, hasPilotSku };
}

async function handlePilotOfflineCheckout(
  body: unknown,
  params: { userId: string; tier: Tier; promoCode?: string; customerEmail?: string },
): Promise<NextResponse> {
  if (params.promoCode) {
    return NextResponse.json({ error: 'Promo codes cannot be combined with the 14-Day Paid Pilot offer' }, { status: 400 });
  }
  const consent = PilotConsentSchema.safeParse(body);
  if (!consent.success) {
    return NextResponse.json(
      { code: 'PILOT_AGREEMENT_REQUIRED', error: 'Affirmative current pilot agreement acceptance is required' },
      { status: 400 },
    );
  }
  return dispatchManualPilotOfflineCheckout({
    userId: params.userId,
    tier: params.tier,
    period: 'pilot_14d',
    paymentMethod: 'offline_bank_transfer',
    customerEmail: params.customerEmail,
    agreement: consent.data.agreement,
    orgId: consent.data.orgId,
  });
}

function resolveValidatedPeriod(tier: Tier, rawPeriod: string | undefined): PendingOrderPeriod | NextResponse {
  const period = (rawPeriod ?? derivePeriod(tier)) as PendingOrderPeriod;
  try {
    assertPeriodAllowed(tier, period);
    return period;
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid period' }, { status: 400 });
  }
}

async function authenticateCheckoutRequest(
  request: NextRequest,
  locale: CheckoutLocale,
): Promise<string | NextResponse> {
  const userId = await getUserId(request);
  if (!userId) {
    return NextResponse.json(
      { error: 'Login required before checkout. Please sign in first.', redirectTo: `/${locale}/login?next=${encodeURIComponent(`/${locale}/pricing`)}` },
      { status: 401 },
    );
  }
  if (!verifyCsrfToken(request)) {
    return NextResponse.json({ error: 'CSRF token missing or invalid' }, { status: 403 });
  }
  return userId;
}

async function dispatchWithPromoRollback(params: {
  paymentMethod: PaymentMethod;
  tier: Tier;
  userId: string;
  period: PendingOrderPeriod;
  promoCode?: string;
  customerEmail?: string;
  locale: CheckoutLocale;
}): Promise<NextResponse> {
  const { freeOrderResponse, discountedAmountCents, redemptionId } = await resolveCheckoutPromo({
    userId: params.userId,
    tier: params.tier,
    period: params.period,
    promoCode: params.promoCode,
    customerEmail: params.customerEmail,
  });
  if (freeOrderResponse) return freeOrderResponse;

  const dispatchResponse = await dispatchPaymentMethod({
    ...params,
    finalAmountCents: discountedAmountCents,
  });
  if (redemptionId && dispatchResponse.status >= 400) {
    try {
      await revertReservedRedemption(redemptionId);
    } catch {
      // non-fatal cleanup
    }
  }
  return dispatchResponse;
}

export const POST = withRateLimit(async function POST(request: NextRequest) {
  const noSaasGate = evaluateNoSaasSurfaceGate('nowpayments_checkout');
  if (!noSaasGate.allowed) {
    return NextResponse.json(
      {
        code: 'NO_SAAS_PUBLIC_CHECKOUT_DISABLED',
        gateCode: noSaasGate.code,
        error: noSaasGate.messageEn,
        messageVi: noSaasGate.messageVi,
        messageEn: noSaasGate.messageEn,
        positioning: OPEN_SOURCE_BYOC_TURNKEY_COPY,
      },
      { status: noSaasGate.httpStatus, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  try {
    const body: unknown = await request.json();
    const { isPilot, hasPilotSku } = detectPilotCandidate(body);

    if (hasPilotSku && !isPilot) {
      return NextResponse.json(
        { code: 'PILOT_OFFLINE_REQUIRED', paymentMethod: 'offline_bank_transfer', error: 'Pilot checkout requires period pilot_14d' },
        { status: 400 },
      );
    }
    const parsed = checkoutSchema.safeParse(isPilot ? { ...(body as Record<string, unknown>), paymentMethod: 'offline' } : body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request', details: parsed.error.flatten() }, { status: 400 });
    }

    const { tier: rawTier, period: rawPeriod, paymentMethod: rawMethod, promoCode, customerEmail, locale: rawLocale } = parsed.data;
    const paymentMethod = (rawMethod ?? 'nowpayments') as PaymentMethod;
    const tier = rawTier as Tier;
    const locale = resolveCheckoutLocale(request, rawLocale);
    if (!NOWPAYMENTS_TIERS[tier]) {
      return NextResponse.json({ error: `Unknown tier: ${tier}` }, { status: 400 });
    }

    const authResult = await authenticateCheckoutRequest(request, locale);
    if (authResult instanceof NextResponse) return authResult;
    const userId = authResult;

    const period = resolveValidatedPeriod(tier, rawPeriod);
    if (period instanceof NextResponse) return period;

    if (period === 'pilot_14d') {
      return await handlePilotOfflineCheckout(body, { userId, tier, promoCode, customerEmail });
    }

    if (!promoCode) {
      const dedupedResponse = await tryReusePendingOrder({ userId, tier, period, paymentMethod });
      if (dedupedResponse) return dedupedResponse;
    }

    return await dispatchWithPromoRollback({
      paymentMethod,
      tier,
      userId,
      period,
      promoCode,
      customerEmail,
      locale,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('[Checkout] Unexpected error', new Error(errorMessage), {});
    return NextResponse.json({ error: `Failed to create checkout session: ${errorMessage}` }, { status: 500 });
  }
}, { addHeaders: true, config: { intervalMs: 60000, maxRequests: 10 } });
