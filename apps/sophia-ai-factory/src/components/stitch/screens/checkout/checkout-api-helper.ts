'use client';

import type { Tier } from '@/seed/types';
import type {
  CheckoutData,
  PaymentMethod,
  EffectivePeriod,
} from './types';

const CHECKOUT_ERROR_FALLBACK = {
  vi: 'Không thể khởi tạo thanh toán. Vui lòng thử lại.',
  en: 'Unable to initiate payment. Please try again.',
} as const;

export interface InitiateCheckoutParams {
  selectedTier: Tier;
  effectivePeriod: EffectivePeriod;
  paymentMethod: PaymentMethod;
  couponCode: string;
  basePriceCents: number;
  locale: string;
  csrfHeaders: Record<string, string>;
  onRedirectLogin: (loginUrl: string) => void;
  onRedirectSuccess?: (successUrl: string) => void;
  onUpdateCheckoutData: (data: CheckoutData) => void;
  onSetCheckoutOpen: (open: boolean) => void;
  onError: (message: string) => void;
}

function resolveSafeFreeOrderRedirect(
  magicLink: string | undefined,
  locale: string,
  tier: string,
  orderId: string | undefined,
): string {
  const fallback = `/${locale}/payment-success?tier=${encodeURIComponent(tier)}&order_id=${encodeURIComponent(orderId || '')}`;
  if (!magicLink || typeof magicLink !== 'string') {
    return fallback;
  }
  const trimmed = magicLink.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(trimmed);
      if (parsed.origin === window.location.origin) {
        return parsed.toString();
      }
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export async function initiateCheckoutRequest({
  selectedTier,
  effectivePeriod,
  paymentMethod,
  couponCode,
  basePriceCents,
  locale,
  csrfHeaders,
  onRedirectLogin,
  onRedirectSuccess,
  onUpdateCheckoutData,
  onSetCheckoutOpen,
  onError,
}: InitiateCheckoutParams): Promise<void> {
  const trimmedCoupon = couponCode.trim();
  const payload: Record<string, unknown> = {
    tier: selectedTier,
    period: effectivePeriod,
    paymentMethod,
    locale: locale === 'en' ? 'en' : 'vi',
  };

  if (trimmedCoupon) {
    payload.promoCode = trimmedCoupon;
  }

  onUpdateCheckoutData({
    tier: selectedTier,
    period: effectivePeriod,
    paymentMethod,
    priceCents: basePriceCents,
    couponCode: trimmedCoupon || undefined,
  });
  onSetCheckoutOpen(true);

  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...csrfHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (res.status === 401) {
    onSetCheckoutOpen(false);
    const nextUrl = encodeURIComponent(`/${locale}/checkout?tier=${selectedTier}`);
    onRedirectLogin(`/${locale}/login?next=${nextUrl}`);
    return;
  }

  interface CheckoutApiResponse {
    success?: boolean;
    status?: string;
    url?: string;
    orderId?: string;
    handoverId?: string;
    magicLink?: string;
    priceCents?: number;
    discountedPriceCents?: number;
    message?: string;
    error?: string;
  }

  let data: CheckoutApiResponse | null = null;
  try {
    const parsed: unknown = await res.json();
    if (parsed && typeof parsed === 'object') {
      data = parsed as CheckoutApiResponse;
    }
  } catch {
    data = null;
  }

  const fallbackError = locale === 'vi' ? CHECKOUT_ERROR_FALLBACK.vi : CHECKOUT_ERROR_FALLBACK.en;
  const isFreeOrderCompleted = data?.status === 'free_order_completed';
  const hasValidPayload = Boolean(
    data && (isFreeOrderCompleted || data.success === true || data.url || data.orderId),
  );

  if (!res.ok || !data || data.success === false || !hasValidPayload) {
    onSetCheckoutOpen(false);
    onError(data?.error || data?.message || fallbackError);
    return;
  }

  if (isFreeOrderCompleted) {
    onSetCheckoutOpen(false);
    const targetUrl = resolveSafeFreeOrderRedirect(
      data.magicLink,
      locale,
      selectedTier,
      data.orderId,
    );
    if (onRedirectSuccess) {
      onRedirectSuccess(targetUrl);
    } else if (typeof window !== 'undefined') {
      window.location.href = targetUrl;
    }
    return;
  }

  onUpdateCheckoutData({
    tier: selectedTier,
    url: data.url,
    orderId: data.orderId,
    period: effectivePeriod,
    paymentMethod,
    priceCents: data.priceCents ?? basePriceCents,
    discountedPriceCents: data.discountedPriceCents,
    couponCode: trimmedCoupon || undefined,
  });
}
