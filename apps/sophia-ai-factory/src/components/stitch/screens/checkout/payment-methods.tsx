'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Lock, QrCode, Check, Tag } from 'lucide-react';
import { Card, Input } from '@/components/stitch';
import type { PaymentMethod } from './types';

interface PaymentMethodsProps {
  paymentMethod: PaymentMethod;
  onSelectPaymentMethod: (method: PaymentMethod) => void;
  payosEnabled?: boolean;
  couponCode: string;
  onCouponCodeChange: (code: string) => void;
}

export function PaymentMethods({
  paymentMethod,
  onSelectPaymentMethod,
  payosEnabled = false,
  couponCode,
  onCouponCodeChange,
}: PaymentMethodsProps) {
  const isVi = useLocale() === 'vi';
  const promoLabel = isVi ? 'Mã ưu đãi hoặc Voucher' : 'Promo Code or Voucher';

  return (
    <>
      {/* Step 2: Payment Rail */}
      <Card padding="lg">
        <h2 className="text-lg font-bold text-on-surface mb-4">
          {isVi ? '2. Chọn phương thức thanh toán' : '2. Select Payment Rail'}
        </h2>
        <div className={payosEnabled ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
          {/* NOWPayments USDT */}
          <button
            type="button"
            aria-pressed={paymentMethod === 'nowpayments'}
            onClick={() => onSelectPaymentMethod('nowpayments')}
            className={`
              w-full min-h-[44px] p-4 rounded-xl cursor-pointer border-2 transition-all text-left
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
              ${paymentMethod === 'nowpayments'
                ? 'border-primary bg-primary/10 shadow-sm'
                : 'border-border bg-card/50 hover:bg-muted/50'
              }
            `}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-on-surface text-sm flex items-center gap-2">
                <Lock className="w-4 h-4 text-primary" aria-hidden="true" />
                NOWPayments (USDT)
              </span>
              {paymentMethod === 'nowpayments' && (
                <Check className="w-4 h-4 text-primary" aria-hidden="true" />
              )}
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {isVi
                ? 'Thanh toán USDT qua mạng TRC20, Polygon & Arbitrum với phí thấp. Xác nhận nhanh toàn cầu.'
                : 'TRC20, Polygon & Arbitrum with near-zero gas fees. Global instant confirmation.'}
            </p>
          </button>

          {/* PayOS VietQR — only rendered when FEATURE_PAYOS is enabled */}
          {payosEnabled && (
            <button
              type="button"
              aria-pressed={paymentMethod === 'payos'}
              onClick={() => onSelectPaymentMethod('payos')}
              className={`
                w-full min-h-[44px] p-4 rounded-xl cursor-pointer border-2 transition-all text-left
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                ${paymentMethod === 'payos'
                  ? 'border-primary bg-primary/10 shadow-sm'
                  : 'border-border bg-card/50 hover:bg-muted/50'
                }
              `}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-on-surface text-sm flex items-center gap-2">
                  <QrCode
                    className="w-4 h-4 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  PayOS (VietQR 24/7)
                </span>
                {paymentMethod === 'payos' && (
                  <Check
                    className="w-4 h-4 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                )}
              </div>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {isVi
                  ? 'Napas 247 chuyển khoản ngân hàng Việt Nam. Quét mã QR thanh toán tức thì.'
                  : 'Vietnam Napas 247 domestic bank transfer. Scan VietQR code for instant settlement.'}
              </p>
            </button>
          )}
        </div>
      </Card>

      {/* Step 3: Promo / Voucher */}
      <Card padding="lg">
        <div className="flex items-center gap-2 mb-3">
          <Tag className="w-4 h-4 text-primary" aria-hidden="true" />
          <h2 className="text-sm font-bold text-on-surface">{promoLabel}</h2>
        </div>
        <div className="flex gap-2">
          <Input
            aria-label={promoLabel}
            value={couponCode}
            onChange={(e) => onCouponCodeChange(e.target.value)}
            placeholder={
              isVi
                ? 'Nhập mã ưu đãi (VD: VIP2026)'
                : 'Enter coupon code (e.g. VIP2026)'
            }
            className="min-h-[44px] h-11 uppercase text-sm placeholder:text-on-surface-variant"
          />
        </div>
      </Card>
    </>
  );
}
