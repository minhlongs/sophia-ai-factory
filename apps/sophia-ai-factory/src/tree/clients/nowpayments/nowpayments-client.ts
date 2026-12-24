/**
 * NOWPayments SDK Client — checkout generation and SDK instance lifecycle.
 *
 * @module tree/clients/nowpayments/nowpayments-client
 */

import { NowPaymentsSDK } from '@nowpaymentsio/nowpayments-sdk-nodejs';
import { getOneTimeSkuById } from '@/seed/config/one-time-skus';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { TIER_PRICE_CONFIG } from './currency-service';
import type { CreateCheckoutInput, CreateOneTimeCheckoutInput } from './types';

let sdkInstance: NowPaymentsSDK | null = null;
let sdkCacheKey: string | null = null;

function getCloudflareEnv(): Record<string, string | undefined> | null {
  try {
    const g = globalThis as Record<string, unknown>;
    if (g.__env && typeof g.__env === 'object') {
      return g.__env as Record<string, string | undefined>;
    }
    const ctx = (globalThis as Record<symbol, { env?: Record<string, string | undefined> }>)[
      Symbol.for('__cloudflare-context__')
    ];
    return ctx?.env ?? null;
  } catch {
    return null;
  }
}

function resolveApiKey(): string {
  const cfEnv = getCloudflareEnv();
  return cfEnv?.NOWPAYMENTS_API_KEY ?? process.env.NOWPAYMENTS_API_KEY ?? '';
}

function resolveIpnSecret(): string | undefined {
  const cfEnv = getCloudflareEnv();
  return cfEnv?.NOWPAYMENTS_IPN_SECRET ?? process.env.NOWPAYMENTS_IPN_SECRET ?? undefined;
}

export function createNowPaymentsSDK(): NowPaymentsSDK {
  const apiKey = resolveApiKey();
  if (!apiKey) throw new Error('NOWPAYMENTS_API_KEY is required for SDK operations');
  const ipnSecret = resolveIpnSecret();
  const nextCacheKey = `${apiKey}:${ipnSecret ?? ''}`;
  if (sdkInstance && sdkCacheKey === nextCacheKey) return sdkInstance;
  sdkInstance = new NowPaymentsSDK({
    apiKey,
    ipnSecret,
  });
  sdkCacheKey = nextCacheKey;
  return sdkInstance;
}

/** Reset cached SDK instance (for testing). */
export function resetNowPaymentsSDK(): void {
  sdkInstance = null;
  sdkCacheKey = null;
}

export async function createCheckout(input: CreateCheckoutInput): Promise<{
  invoiceUrl: string;
  orderId: string;
  invoiceId: string;
}> {
  const sdk = createNowPaymentsSDK();
  const config = TIER_PRICE_CONFIG[input.tierId];
  if (!config) throw new Error(`Unknown tier: ${input.tierId}`);

  const isYearly = input.period === 'yearly';
  if (isYearly && config.yearlyPrice === 0) {
    throw new Error(`Yearly billing not available for tier: ${input.tierId}`);
  }
  const priceAmount = input.priceAmountOverride ?? (isYearly ? config.yearlyPrice : config.price);

  const orderId = input.orderId || `sophia_${input.userId}_${Date.now()}`;
  const appUrl = getDefaultPublicOrigin();
  const localePrefix = input.locale === 'en' ? '/en' : '/vi';

  let successUrl = `${appUrl}${localePrefix}/payment-success?tier=${input.tierId}&order_id=${orderId}`;
  if (input.customerEmail) {
    successUrl += `&email=${encodeURIComponent(input.customerEmail)}`;
  }

  const result = await sdk.createCheckout({
    priceAmount,
    priceCurrency: config.currency,
    orderId,
    orderDescription: `${config.name}${isYearly ? ' (Annual)' : ''}`,
    ipnCallbackUrl: `${appUrl}/api/webhooks/nowpayments`,
    successUrl,
    cancelUrl: `${appUrl}${localePrefix}/pricing`,
  });

  if (!result.invoice_url) {
    throw new Error('NOWPayments checkout returned empty invoice_url');
  }

  return {
    invoiceUrl: result.invoice_url,
    orderId,
    invoiceId: String(result.id ?? ''),
  };
}

export async function createOneTimeCheckout(input: CreateOneTimeCheckoutInput): Promise<{
  invoiceUrl: string;
  orderId: string;
  invoiceId: string;
}> {
  const sdk = createNowPaymentsSDK();
  const sku = getOneTimeSkuById(input.skuId);
  if (!sku) throw new Error(`Unknown SKU: ${input.skuId}`);

  const orderId = input.orderId || `sophia_${input.userId}_${Date.now()}`;
  const appUrl = getDefaultPublicOrigin();
  const localePrefix = input.locale === 'en' ? '/en' : '/vi';

  let successUrl = `${appUrl}${localePrefix}/payment-success?sku=${input.skuId}&order_id=${orderId}`;
  if (input.customerEmail) {
    successUrl += `&email=${encodeURIComponent(input.customerEmail)}`;
  }

  const result = await sdk.createCheckout({
    priceAmount: sku.priceUsd,
    priceCurrency: 'USD',
    orderId,
    orderDescription: sku.label_en,
    ipnCallbackUrl: `${appUrl}/api/webhooks/nowpayments`,
    successUrl,
    cancelUrl: `${appUrl}${localePrefix}/pricing`,
  });

  if (!result.invoice_url) {
    throw new Error('NOWPayments one-time checkout returned empty invoice_url');
  }

  return {
    invoiceUrl: result.invoice_url,
    orderId,
    invoiceId: String(result.id ?? ''),
  };
}
