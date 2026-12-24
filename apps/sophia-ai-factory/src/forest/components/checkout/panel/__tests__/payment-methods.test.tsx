import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { PaymentQrSection } from '../payment-methods';
import type { PaymentQrSectionProps } from '../types';

const MESSAGES = {
  en: {
    checkoutPanel: {
      verifying: 'Verifying payment...',
      payment_success: 'Payment confirmed',
      payment_failed: 'Payment failed',
      verify_status: 'Verify payment status',
      scan_qr: 'Scan QR to pay',
      qr_nowpayments: 'Send USDT via NOWPayments',
      qr_payos: 'Transfer via VietQR PayOS',
      initializing: 'Initializing checkout...',
    },
  },
  vi: {
    checkoutPanel: {
      verifying: 'Đang xác minh...',
      payment_success: 'Thanh toán thành công',
      payment_failed: 'Thanh toán thất bại',
      verify_status: 'Kiểm tra trạng thái',
      scan_qr: 'Quét mã QR để thanh toán',
      qr_nowpayments: 'Chuyển USDT qua NOWPayments',
      qr_payos: 'Chuyển khoản VietQR PayOS',
      initializing: 'Đang khởi tạo thanh toán...',
    },
  },
};

function renderWithLocale(locale: 'en' | 'vi', props: PaymentQrSectionProps) {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      <PaymentQrSection {...props} />
    </NextIntlClientProvider>,
  );
}

describe('PaymentQrSection', () => {
  it('renders initializing state when checkoutUrl is absent in both locales', () => {
    const baseProps: PaymentQrSectionProps = {
      checkoutUrl: undefined,
      qrCodeSrc: '/qr.png',
      paymentMethod: 'nowpayments',
      checking: false,
      paymentStatus: null,
      onVerifyStatus: vi.fn(),
    };

    const { unmount } = renderWithLocale('en', baseProps);
    expect(screen.getByText('Initializing checkout...')).toBeDefined();
    unmount();

    renderWithLocale('vi', baseProps);
    expect(screen.getByText('Đang khởi tạo thanh toán...')).toBeDefined();
  });

  it('renders NOWPayments QR code and triggers verify callback on click', () => {
    const onVerifyStatus = vi.fn();
    renderWithLocale('en', {
      checkoutUrl: 'https://nowpayments.io/pay/123',
      qrCodeSrc: 'https://example.com/qr.png',
      paymentMethod: 'nowpayments',
      checking: false,
      paymentStatus: 'pending',
      onVerifyStatus,
    });

    expect(screen.getByAltText('Payment QR Code')).toBeDefined();
    expect(screen.getByText('Scan QR to pay')).toBeDefined();
    expect(screen.getByText('Send USDT via NOWPayments')).toBeDefined();

    const btn = screen.getByRole('button', { name: /Verify payment status/i });
    expect((btn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(btn);
    expect(onVerifyStatus).toHaveBeenCalledTimes(1);
  });

  it('renders PayOS copy and verifying, completed, and failed button states in Vietnamese', () => {
    const baseProps: PaymentQrSectionProps = {
      checkoutUrl: 'https://payos.vn/order/456',
      qrCodeSrc: 'https://example.com/payos.png',
      paymentMethod: 'payos',
      checking: true,
      paymentStatus: 'pending',
      onVerifyStatus: vi.fn(),
    };

    const { rerender } = renderWithLocale('vi', baseProps);
    expect(screen.getByText('Chuyển khoản VietQR PayOS')).toBeDefined();
    const verifyingBtn = screen.getByRole('button', { name: /Đang xác minh/i });
    expect((verifyingBtn as HTMLButtonElement).disabled).toBe(true);

    rerender(
      <NextIntlClientProvider locale="vi" messages={MESSAGES.vi}>
        <PaymentQrSection {...baseProps} checking={false} paymentStatus="completed" />
      </NextIntlClientProvider>,
    );
    expect(screen.getByText('Thanh toán thành công')).toBeDefined();

    rerender(
      <NextIntlClientProvider locale="vi" messages={MESSAGES.vi}>
        <PaymentQrSection {...baseProps} checking={false} paymentStatus="failed" />
      </NextIntlClientProvider>,
    );
    expect(screen.getByText('Thanh toán thất bại')).toBeDefined();
  });
});
