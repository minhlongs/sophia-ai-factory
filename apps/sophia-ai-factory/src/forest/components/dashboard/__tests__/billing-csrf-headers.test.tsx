import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { triggerTierCheckout } from '../plan-upgrade-helpers';
import { AdminBillingClient } from '../admin-billing-client';
import type { BillingSummary } from '../admin-billing-types';

const INITIAL_SUMMARY: BillingSummary = {
  mrr: 1200,
  activeLicensesCount: 10,
  dunningStates: { GRACE_PERIOD: 1 },
  unbilledOverageTotal: 0,
  totalRevenue30d: 3600,
  refundCount30d: 0,
  refundTotal30d: 0,
};

describe('Billing mutation CSRF headers (D5-05)', () => {
  beforeEach(() => {
    document.cookie = 'csrf-token=billing-csrf-123';
    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('sends x-csrf-token header in triggerTierCheckout POST /api/checkout', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ url: 'https://nowpayments.io/pay' }), { status: 200 }),
    );

    await triggerTierCheckout('PREMIUM', 'en');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/checkout');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual(
      expect.objectContaining({
        'Content-Type': 'application/json',
        'x-csrf-token': 'billing-csrf-123',
      }),
    );
    expect(window.location.href).toBe('https://nowpayments.io/pay');
  });

  it('sends x-csrf-token header in AdminBillingClient dunning action POST', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            nonce: 'abc12345',
            state: 'GRACE_PERIOD',
            allowed: true,
            failedPaymentCount: 1,
            gracePeriodEndsAt: null,
            nextRetryAt: null,
            blockReason: null,
            history: [],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            nonce: 'abc12345',
            state: 'SUSPENDED',
            allowed: false,
            failedPaymentCount: 1,
            gracePeriodEndsAt: null,
            nextRetryAt: null,
            blockReason: 'manual',
            history: [],
          }),
          { status: 200 },
        ),
      );

    render(<AdminBillingClient initialSummary={INITIAL_SUMMARY} />);

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'abc12345' } });
    fireEvent.click(screen.getByRole('button', { name: /lookup|search/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /suspend/i })).toBeDefined();
    });

    fireEvent.click(screen.getByRole('button', { name: /suspend/i }));

    await waitFor(() => {
      const postCall = fetchSpy.mock.calls.find(
        ([url, init]) =>
          typeof url === 'string' &&
          url.includes('/api/admin/dunning/abc12345/suspend') &&
          (init as RequestInit | undefined)?.method === 'POST',
      );
      expect(postCall).toBeDefined();
      const [, init] = postCall as [string, RequestInit];
      expect(init.headers).toEqual(
        expect.objectContaining({
          'x-csrf-token': 'billing-csrf-123',
        }),
      );
    });
  });
});
