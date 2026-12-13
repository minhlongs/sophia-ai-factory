/**
 * Unit tests for PricingStitchSection.
 * Covers free-order null checkout handling (lines 57-59), paid checkout modal opening,
 * unauthenticated redirect, and error alert handling.
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import type { CheckoutDataState } from './types';

const mockRequestTierCheckout = vi.fn();

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('next/dynamic', () => ({
  default: () =>
    function MockCheckoutPanel(props: {
      isOpen: boolean;
      orderId?: string;
      tier: string;
      onClose: () => void;
    }) {
      return (
        <div
          data-testid="checkout-panel"
          data-open={String(props.isOpen)}
          data-tier={props.tier}
          data-order-id={props.orderId ?? ''}
        >
          <button type="button" onClick={props.onClose}>
            close-checkout
          </button>
        </div>
      );
    },
}));

vi.mock('../pricing-data', () => ({
  usePricingData: () => ({
    MASTER_TIER: { price: 199900 },
  }),
}));

vi.mock('../coupon-input', () => ({
  CouponInput: () => <div data-testid="coupon-input" />,
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  useCsrfToken: () => ({ 'x-csrf-token': 'test-csrf-token' }),
}));

vi.mock('./promo-banner', () => ({
  CurrentTierBadge: () => <div data-testid="current-tier-badge" />,
  RefundBanner: () => <div data-testid="refund-banner" />,
  CheckoutErrorAlert: ({
    error,
    onDismiss,
  }: {
    error: string | null;
    dismissText: string;
    onDismiss: () => void;
  }) =>
    error ? (
      <div role="alert">
        <span>{error}</span>
        <button type="button" onClick={onDismiss}>
          dismiss
        </button>
      </div>
    ) : null,
}));

vi.mock('./billing-toggle', () => ({
  BillingToggle: ({
    onPeriodChange,
  }: {
    billingPeriod: string;
    onPeriodChange: (period: 'monthly' | 'annual') => void;
  }) => (
    <button type="button" onClick={() => onPeriodChange('annual')}>
      toggle-annual
    </button>
  ),
}));

vi.mock('./pricing-tier-grid', () => ({
  PricingTierGrid: ({
    onSelectTier,
    loading,
  }: {
    isAnnual: boolean;
    loading: string | null;
    locale: string;
    appliedDiscount: unknown;
    onSelectTier: (tierKey: string) => void;
  }) => (
    <div data-testid="pricing-tier-grid" data-loading={loading ?? ''}>
      <button type="button" onClick={() => onSelectTier('PREMIUM')}>
        select-premium
      </button>
    </div>
  ),
}));

vi.mock('./pricing-checkout-helper', () => ({
  requestTierCheckout: (...args: unknown[]) => mockRequestTierCheckout(...args),
}));

import { PricingStitchSection } from './pricing-view';

const PAID_CHECKOUT: CheckoutDataState = {
  tier: 'PREMIUM',
  url: 'https://nowpayments.io/invoice/123',
  orderId: 'ord-paid-123',
  period: 'monthly',
  paymentMethod: 'nowpayments',
  priceCents: 9900,
};

describe('PricingStitchSection', () => {
  beforeEach(() => {
    mockRequestTierCheckout.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('closes checkout and returns early when requestTierCheckout returns null (free-order redirect)', async () => {
    mockRequestTierCheckout.mockResolvedValueOnce(null);

    render(<PricingStitchSection isAuthenticated={true} />);
    fireEvent.click(screen.getByRole('button', { name: 'select-premium' }));

    await waitFor(() => {
      expect(mockRequestTierCheckout).toHaveBeenCalledWith({
        tierKey: 'PREMIUM',
        billingPeriod: 'monthly',
        appliedDiscount: null,
        csrfHeaders: { 'x-csrf-token': 'test-csrf-token' },
        masterTierPrice: 199900,
        locale: 'en',
      });
    });

    expect(screen.queryByTestId('checkout-panel')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('opens CheckoutPanel on paid checkout and closes it on subsequent free-order null result', async () => {
    mockRequestTierCheckout
      .mockResolvedValueOnce(PAID_CHECKOUT)
      .mockResolvedValueOnce(null);

    render(<PricingStitchSection isAuthenticated={true} />);
    fireEvent.click(screen.getByRole('button', { name: 'select-premium' }));

    await waitFor(() => {
      const panel = screen.getByTestId('checkout-panel');
      expect(panel.getAttribute('data-open')).toBe('true');
      expect(panel.getAttribute('data-order-id')).toBe('ord-paid-123');
    });

    fireEvent.click(screen.getByRole('button', { name: 'select-premium' }));

    await waitFor(() => {
      expect(screen.getByTestId('checkout-panel').getAttribute('data-open')).toBe('false');
    });
  });

  it('shows error alert when requestTierCheckout rejects and allows dismissing it', async () => {
    mockRequestTierCheckout.mockRejectedValueOnce(new Error('Checkout failed'));

    render(<PricingStitchSection isAuthenticated={true} />);
    fireEvent.click(screen.getByRole('button', { name: 'select-premium' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Checkout failed');
    });

    fireEvent.click(screen.getByRole('button', { name: 'dismiss' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('redirects unauthenticated users to localized login without calling requestTierCheckout', () => {
    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true,
    });

    render(<PricingStitchSection isAuthenticated={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'select-premium' }));

    expect(window.location.href).toBe('/en/login?next=%2Fen%2Fpricing');
    expect(mockRequestTierCheckout).not.toHaveBeenCalled();
  });
});
