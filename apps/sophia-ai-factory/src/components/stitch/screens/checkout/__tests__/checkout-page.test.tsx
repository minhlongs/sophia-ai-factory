import { afterEach, describe, it, expect, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CheckoutPage } from '../checkout-page';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

describe('CheckoutPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders checkout page with plan options and order summary', () => {
    render(<CheckoutPage />);
    expect(screen.getByText('payment.title')).toBeDefined();
    expect(screen.getByText('payment.orderSummary')).toBeDefined();
    const cta = screen.getByRole('button', { name: /Proceed to Payment/i });
    expect(cta.getAttribute('type')).toBe('button');
  });

  it('renders an inline role="alert" adjacent to the checkout CTA on payment error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Gateway timeout' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    render(<CheckoutPage />);
    const cta = screen.getByRole('button', { name: /Proceed to Payment/i });
    fireEvent.click(cta);

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      expect(alerts.length).toBeGreaterThanOrEqual(2);
      expect(alerts.some((el) => el.textContent?.includes('Gateway timeout'))).toBe(true);
    });
  });
});
