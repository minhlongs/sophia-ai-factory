// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
}));

import { PaymentMethods } from '../payment-methods';

describe('Checkout PaymentMethods payosEnabled gate', () => {
  it('hides PayOS VietQR button when payosEnabled is false (NOWPayments-only)', () => {
    const onSelect = vi.fn();
    render(
      <PaymentMethods
        paymentMethod="nowpayments"
        onSelectPaymentMethod={onSelect}
        payosEnabled={false}
        couponCode=""
        onCouponCodeChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/NOWPayments \(USDT\)/i)).toBeTruthy();
    expect(screen.queryByText(/PayOS \(VietQR/i)).toBeNull();
  });

  it('shows PayOS VietQR button and allows selection when payosEnabled is true', () => {
    const onSelect = vi.fn();
    render(
      <PaymentMethods
        paymentMethod="nowpayments"
        onSelectPaymentMethod={onSelect}
        payosEnabled={true}
        couponCode=""
        onCouponCodeChange={vi.fn()}
      />,
    );

    const payosBtn = screen.getByRole('button', { name: /PayOS \(VietQR/i });
    fireEvent.click(payosBtn);
    expect(onSelect).toHaveBeenCalledWith('payos');
  });
});
