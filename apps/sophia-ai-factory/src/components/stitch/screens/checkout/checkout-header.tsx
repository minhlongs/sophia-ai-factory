'use client';

// i18n-namespace: stitch.checkout

import { useLocale, useTranslations } from 'next-intl';
import { Sparkles } from 'lucide-react';

interface CheckoutHeaderProps {
  errorMessage: string | null;
  setErrorMessage: (msg: string | null) => void;
  t: ReturnType<typeof useTranslations>;
}

export function CheckoutHeader({ errorMessage, setErrorMessage, t }: CheckoutHeaderProps) {
  const isVi = useLocale() === 'vi';

  return (
    <div className="max-w-5xl mx-auto mb-8">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-container border border-primary/20 text-on-primary-container text-xs font-semibold mb-3">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isVi ? 'Cổng thanh toán chính thức' : 'Official Billing Gateways'}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight mb-2">
          {t('payment.title')}
        </h2>
        <p className="text-sm sm:text-base text-on-surface-variant max-w-xl mx-auto">
          {t('payment.subtitle')}
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl border border-error/30 bg-error-container text-on-error-container text-sm flex items-center justify-between gap-4"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="inline-flex min-h-[44px] items-center px-3 rounded-lg text-xs font-semibold underline text-on-error-container hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error focus-visible:ring-offset-2 shrink-0"
          >
            {isVi ? 'Đóng' : 'Dismiss'}
          </button>
        </div>
      )}
    </div>
  );
}
