'use client';

import { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import { useCsrfToken } from '@/seed/security/use-csrf-token';
import type { Tier } from '@/seed/types';
import type {
  CheckoutData,
  PaymentMethod,
  BillingPeriod,
  EffectivePeriod,
} from './types';
import { initiateCheckoutRequest } from './checkout-api-helper';

export { initiateCheckoutRequest } from './checkout-api-helper';
export type { InitiateCheckoutParams } from './checkout-api-helper';

const NETWORK_ERROR_FALLBACK = {
  vi: 'Lỗi kết nối mạng khi khởi tạo thanh toán. Vui lòng thử lại.',
  en: 'Network error initiating checkout. Please try again.',
} as const;

function extractCouponParam(params: { get(name: string): string | null }): string {
  const raw = params.get('promo')?.trim() || params.get('coupon')?.trim() || '';
  return raw.toUpperCase();
}

export function useCheckout() {
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const csrfHeaders = useCsrfToken();

  const initialTierParam = searchParams.get('tier')?.toUpperCase() as Tier | undefined;
  const initialTier: Tier =
    initialTierParam && UNIFIED_TIERS[initialTierParam] ? initialTierParam : 'PREMIUM';

  const [selectedTier, setSelectedTier] = useState<Tier>(initialTier);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('nowpayments');
  const [couponCode, setCouponCode] = useState(() => extractCouponParam(searchParams));
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [checkoutData, setCheckoutData] = useState<CheckoutData | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  useEffect(() => {
    const tierFromUrl = searchParams.get('tier')?.toUpperCase() as Tier | undefined;
    if (tierFromUrl && UNIFIED_TIERS[tierFromUrl]) {
      setSelectedTier(tierFromUrl);
    }
    const couponFromUrl = extractCouponParam(searchParams);
    if (couponFromUrl) {
      setCouponCode(couponFromUrl);
    }
  }, [searchParams]);

  const currentTierConfig = UNIFIED_TIERS[selectedTier];
  const isMaster = selectedTier === 'MASTER';
  const effectivePeriod: EffectivePeriod = isMaster
    ? 'lifetime'
    : billingPeriod === 'yearly'
      ? 'yearly'
      : 'monthly';

  const basePriceCents = isMaster
    ? currentTierConfig.priceInCents
    : effectivePeriod === 'yearly'
      ? currentTierConfig.yearlyPrice * 100
      : currentTierConfig.priceInCents;

  const displayPrice = basePriceCents / 100;

  const handleStartCheckout = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    try {
      await initiateCheckoutRequest({
        selectedTier,
        effectivePeriod,
        paymentMethod,
        couponCode,
        basePriceCents,
        locale,
        csrfHeaders,
        onRedirectLogin: (loginUrl) => router.push(loginUrl),
        onUpdateCheckoutData: setCheckoutData,
        onSetCheckoutOpen: setIsCheckoutOpen,
        onError: setErrorMessage,
      });
    } catch {
      setIsCheckoutOpen(false);
      const networkFallback = locale === 'vi' ? NETWORK_ERROR_FALLBACK.vi : NETWORK_ERROR_FALLBACK.en;
      setErrorMessage(networkFallback);
    } finally {
      setLoading(false);
    }
  };

  return {
    locale,
    selectedTier,
    setSelectedTier,
    billingPeriod,
    setBillingPeriod,
    paymentMethod,
    setPaymentMethod,
    couponCode,
    setCouponCode,
    loading,
    errorMessage,
    setErrorMessage,
    checkoutData,
    isCheckoutOpen,
    setIsCheckoutOpen,
    currentTierConfig,
    isMaster,
    effectivePeriod,
    displayPrice,
    handleStartCheckout,
  };
}
