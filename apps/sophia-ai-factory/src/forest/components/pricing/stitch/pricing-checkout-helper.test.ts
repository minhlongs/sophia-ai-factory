import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestTierCheckout } from './pricing-checkout-helper';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('requestTierCheckout (D5-03)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('redirects to safe magicLink and returns null on free_order_completed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          status: 'free_order_completed',
          orderId: 'ord-free-100',
          handoverId: 'hov-100',
          magicLink: '/en/dashboard?handover=hov-100',
        }),
      ),
    );
    const onRedirectSuccess = vi.fn();

    const result = await requestTierCheckout({
      tierKey: 'PREMIUM',
      billingPeriod: 'monthly',
      appliedDiscount: {
        code: 'FREE100',
        discountType: 'percent_off',
        discountValue: 100,
        appliesToTier: null,
        description: '100% off promo',
      },
      csrfHeaders: { 'x-csrf-token': 'tok' },
      masterTierPrice: 199900,
      locale: 'en',
      onRedirectSuccess,
    });

    expect(result).toBeNull();
    expect(onRedirectSuccess).toHaveBeenCalledWith('/en/dashboard?handover=hov-100');
  });

  it('falls back to localized payment-success URL when magicLink is missing or external', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'free_order_completed',
          orderId: 'ord-free-101',
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          status: 'free_order_completed',
          orderId: 'ord-free-102',
          magicLink: 'https://evil.example/steal',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const onRedirectNoLink = vi.fn();
    const res1 = await requestTierCheckout({
      tierKey: 'BASIC',
      billingPeriod: 'monthly',
      appliedDiscount: null,
      csrfHeaders: { 'x-csrf-token': 'tok' },
      masterTierPrice: 199900,
      locale: 'vi',
      onRedirectSuccess: onRedirectNoLink,
    });
    expect(res1).toBeNull();
    expect(onRedirectNoLink).toHaveBeenCalledWith('/vi/payment-success?tier=BASIC&order_id=ord-free-101');

    const onRedirectEvil = vi.fn();
    const res2 = await requestTierCheckout({
      tierKey: 'BASIC',
      billingPeriod: 'monthly',
      appliedDiscount: null,
      csrfHeaders: { 'x-csrf-token': 'tok' },
      masterTierPrice: 199900,
      locale: 'en',
      onRedirectSuccess: onRedirectEvil,
    });
    expect(res2).toBeNull();
    expect(onRedirectEvil).toHaveBeenCalledWith('/en/payment-success?tier=BASIC&order_id=ord-free-102');
  });

  it('returns CheckoutDataState for normal paid checkout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          url: 'https://nowpayments.io/invoice/abc',
          orderId: 'ord-paid-1',
        }),
      ),
    );

    const result = await requestTierCheckout({
      tierKey: 'PREMIUM',
      billingPeriod: 'monthly',
      appliedDiscount: null,
      csrfHeaders: { 'x-csrf-token': 'tok' },
      masterTierPrice: 199900,
      locale: 'en',
    });

    expect(result).toEqual(
      expect.objectContaining({
        tier: 'PREMIUM',
        url: 'https://nowpayments.io/invoice/abc',
        orderId: 'ord-paid-1',
        period: 'monthly',
        paymentMethod: 'nowpayments',
      }),
    );
  });
});
