'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { OPTION_A_PILOT_COPY } from '@/seed/config/tiers/option-a-pilot-contract';
import { ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardContent, Button } from '@/components/stitch';
import type { Tier } from '@/seed/types';
import type { EffectivePeriod, PaymentMethod } from './types';

interface OrderSummaryProps {
  selectedTier: Tier;
  tierName: string;
  effectivePeriod: EffectivePeriod;
  paymentMethod: PaymentMethod;
  displayPrice: number;
  loading: boolean;
  errorMessage?: string | null;
  onStartCheckout: (e?: React.FormEvent) => Promise<void>;
}

const ORDER_SUMMARY_COPY = {
  vi: {
    reviewPrompt: 'Kiểm tra lại lựa chọn trước khi thanh toán',
    selectedTier: 'Gói đã chọn',
    billingPeriod: 'Chu kỳ thanh toán',
    paymentMethod: 'Phương thức thanh toán',
    periodLabels: {
      monthly: 'Theo tháng',
      yearly: 'Theo năm',
      lifetime: 'Trọn đời',
    } as Record<EffectivePeriod, string>,
    verifiedTitle: 'Xác nhận cổng chính thức & Chi phí AI trả trực tiếp',
    verifiedBody:
      'Tự động kích hoạt sau khi cổng PayOS VietQR, NOWPayments USDT xác nhận hoặc đối soát chuyển khoản ngân hàng. Chi phí sử dụng các dịch vụ AI (OpenRouter, ElevenLabs, HeyGen, D-ID, fal.ai) được thanh toán trực tiếp qua tài khoản riêng bạn đã kết nối.',
    pilotNote: 'Gói Pilot riêng (không phải đơn đang chọn):',
    proceedCta: 'Tiến hành thanh toán',
  },
  en: {
    reviewPrompt: 'Review your selection before proceeding',
    selectedTier: 'Selected Tier',
    billingPeriod: 'Billing Period',
    paymentMethod: 'Payment Method',
    periodLabels: {
      monthly: 'Monthly',
      yearly: 'Yearly',
      lifetime: 'Lifetime',
    } as Record<EffectivePeriod, string>,
    verifiedTitle: 'Verified Gateway Settlement & BYOK Direct Billing',
    verifiedBody:
      'Activated after verified PayOS VietQR webhook, NOWPayments USDT IPN, or manual bank reconciliation. AI provider API usage (OpenRouter, ElevenLabs, HeyGen, D-ID, fal.ai) is billed directly by your connected provider accounts.',
    pilotNote: 'Separate Pilot offer (not your selected order):',
    proceedCta: 'Proceed to Payment',
  },
} as const;

export function OrderSummary({
  selectedTier,
  tierName,
  effectivePeriod,
  paymentMethod,
  displayPrice,
  loading,
  errorMessage,
  onStartCheckout,
}: OrderSummaryProps) {
  const t = useTranslations('stitch.checkout');
  const localeKey = useLocale() === 'vi' ? 'vi' : 'en';
  const copy = ORDER_SUMMARY_COPY[localeKey];
  const pilotCopy = OPTION_A_PILOT_COPY[localeKey];

  const formattedTotal = new Intl.NumberFormat(localeKey === 'vi' ? 'vi-VN' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(displayPrice);

  return (
    <Card padding="lg" className="sticky top-24">
      <CardHeader className="!p-0 mb-4">
        <h2 className="text-lg font-bold text-on-surface">{t('payment.orderSummary')}</h2>
        <p className="text-xs text-on-surface-variant">{copy.reviewPrompt}</p>
      </CardHeader>

      <CardContent className="!p-0 space-y-4">
        <div className="rounded-xl bg-muted/40 p-4 space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-on-surface-variant">{copy.selectedTier}</span>
            <span className="font-bold text-on-surface">
              {tierName} ({selectedTier})
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-on-surface-variant">{copy.billingPeriod}</span>
            <span className="font-medium text-on-surface">
              {copy.periodLabels[effectivePeriod]}
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-on-surface-variant">{copy.paymentMethod}</span>
            <span className="font-medium text-on-surface">
              {paymentMethod === 'nowpayments' ? 'NOWPayments USDT' : 'PayOS VietQR'}
            </span>
          </div>
          <div className="border-t border-border pt-3 flex justify-between items-center">
            <span className="text-base font-bold text-on-surface">{t('payment.total')}</span>
            <span className="text-2xl font-black text-primary tabular-nums">{formattedTotal}</span>
          </div>
        </div>

        <div className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2 text-xs text-on-surface-variant">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{copy.verifiedTitle}</span>
          </div>
          <p>{copy.verifiedBody}</p>
        </div>

        <aside className="text-xs text-on-surface-variant border-t border-border pt-3">
          <p>{copy.pilotNote}</p>
          <p>{pilotCopy.scope}</p>
          <p>{pilotCopy.refund}</p>
        </aside>

        <Button
          type="button"
          onClick={onStartCheckout}
          disabled={loading}
          fullWidth
          size="lg"
          className="min-h-[44px] h-12 text-base font-bold"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" aria-hidden="true" />
              {t('payment.processing')}
            </>
          ) : (
            <>
              <span>{copy.proceedCta}</span>
              <ArrowRight className="w-5 h-5 ml-2" aria-hidden="true" />
            </>
          )}
        </Button>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-xl border border-error/30 bg-error-container px-3.5 py-2.5 text-xs font-medium text-on-error-container"
          >
            {errorMessage}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
