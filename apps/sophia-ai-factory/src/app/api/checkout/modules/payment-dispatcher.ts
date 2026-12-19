import { NextResponse } from 'next/server';
import { createCheckout } from '@/tree/clients/nowpayments-client';
import { logger } from '@/seed/utils/logger-utility';
import { writeOrder } from '@/land/orders/pending-order-repo';
import type { Tier } from '@/seed/types';
import type { PendingOrderPeriod, PaymentMethod } from '@/land/orders/pending-order-types';
import { dispatchPayOsMethod } from './payment-dispatcher-providers';
import { dispatchManualPilotOfflineCheckout } from './manual-pilot-offline-checkout';
import type { PilotAgreementInput } from './manual-pilot-agreement-acceptance';
import type { CheckoutLocale } from './checkout-locale';

export interface MethodDispatcherInput {
  paymentMethod: PaymentMethod;
  tier: Tier;
  userId: string;
  period: PendingOrderPeriod;
  promoCode?: string;
  customerEmail?: string;
  agreement?: PilotAgreementInput;
  orgId?: string;
  finalAmountCents?: number;
  locale?: CheckoutLocale;
}

async function resolveNowPaymentsInvoiceUrl(
  input: MethodDispatcherInput,
  orderId: string,
): Promise<string> {
  const { tier, userId, period, customerEmail, finalAmountCents, locale } = input;
  const normalizedPeriod = period === 'monthly' || period === 'yearly' ? period : undefined;
  const priceAmountOverride =
    typeof finalAmountCents === 'number' && finalAmountCents > 0
      ? Number((finalAmountCents / 100).toFixed(2))
      : undefined;

  const result = await createCheckout({
    tierId: tier,
    userId,
    customerEmail,
    period: normalizedPeriod,
    orderId,
    priceAmountOverride,
    locale,
  });
  return result.invoiceUrl;
}

async function dispatchNowPaymentsMethod(input: MethodDispatcherInput): Promise<NextResponse> {
  const { tier, userId, period, promoCode, customerEmail } = input;
  const orderId = `sophia_${userId}_${Date.now()}`;
  try {
    const invoiceUrl = await resolveNowPaymentsInvoiceUrl(input, orderId);
    const amountUsdCents =
      typeof input.finalAmountCents === 'number' && input.finalAmountCents > 0
        ? input.finalAmountCents
        : 0;
    await writeOrder({
      order_id: orderId,
      user_id: userId,
      tier,
      period: period || 'monthly',
      payment_method: 'nowpayments',
      amount_usd_cents: amountUsdCents,
      promo_code: promoCode,
      customer_email: customerEmail,
      invoice_url: invoiceUrl,
    });

    return NextResponse.json({
      url: invoiceUrl,
      orderId,
      ...(amountUsdCents > 0 ? { discountedPriceCents: amountUsdCents } : {}),
    });
  } catch (npErr) {
    const msg = npErr instanceof Error ? npErr.message : String(npErr);
    logger.error('[Checkout/NOWPayments] Invoice creation failed', new Error(msg), { userId, tier });
    return NextResponse.json(
      { error: 'Payment provider temporarily unavailable. Please try again.' },
      { status: 502 },
    );
  }
}

export async function dispatchPaymentMethod(input: MethodDispatcherInput): Promise<NextResponse> {
  const { paymentMethod, tier, period } = input;

  if (period === 'pilot_14d') {
    if (tier !== 'BASIC') {
      return NextResponse.json(
        { error: '14-day Paid Pilot billing is only available for BASIC tier' },
        { status: 400 },
      );
    }
    if (!input.agreement) {
      return NextResponse.json({ code: 'PILOT_AGREEMENT_REQUIRED', error: 'Pilot agreement acceptance is required' }, { status: 400 });
    }
    return dispatchManualPilotOfflineCheckout({ ...input, agreement: input.agreement });
  }

  if (paymentMethod === 'nowpayments') {
    return dispatchNowPaymentsMethod(input);
  }

  if (paymentMethod === 'payos') {
    return dispatchPayOsMethod(input);
  }

  if (paymentMethod === 'offline' || paymentMethod === 'cash') {
    return NextResponse.json(
      {
        code: 'OFFLINE_PAYMENT_DISABLED',
        error: 'Offline and cash checkout are disabled. Please pay via NOWPayments (USDT).',
      },
      { status: 400 },
    );
  }

  return NextResponse.json({ error: `Unsupported payment method: ${paymentMethod}` }, { status: 400 });
}
