import { afterEach, describe, expect, it, vi } from 'vitest';
import { initiateCheckoutRequest, type InitiateCheckoutParams } from './checkout-api-helper';

const makeParams = (overrides: Partial<InitiateCheckoutParams> = {}) => ({
  selectedTier: 'PREMIUM' as const,
  effectivePeriod: 'monthly' as const,
  paymentMethod: 'nowpayments' as const,
  couponCode: ' SAVE10 ',
  basePriceCents: 39900,
  locale: 'vi',
  csrfHeaders: { 'x-csrf-token': 'csrf-token' },
  onRedirectLogin: vi.fn(),
  onUpdateCheckoutData: vi.fn(),
  onSetCheckoutOpen: vi.fn(),
  onError: vi.fn(),
  ...overrides,
});

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('initiateCheckoutRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends a trimmed coupon and CSRF token, then records the server checkout', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      success: true,
      url: 'https://pay.example/checkout',
      orderId: 'ord-1',
      priceCents: 39900,
      discountedPriceCents: 35910,
    }));
    vi.stubGlobal('fetch', fetchMock);
    const params = makeParams();

    await initiateCheckoutRequest(params);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/checkout');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', 'x-csrf-token': 'csrf-token' });
    expect(JSON.parse(String(init.body))).toEqual({
      tier: 'PREMIUM',
      period: 'monthly',
      paymentMethod: 'nowpayments',
      locale: 'vi',
      promoCode: 'SAVE10',
    });
    expect(params.onUpdateCheckoutData).toHaveBeenNthCalledWith(1, {
      tier: 'PREMIUM',
      period: 'monthly',
      paymentMethod: 'nowpayments',
      priceCents: 39900,
      couponCode: 'SAVE10',
    });
    expect(params.onSetCheckoutOpen).toHaveBeenNthCalledWith(1, true);
    expect(params.onUpdateCheckoutData).toHaveBeenNthCalledWith(2, {
      tier: 'PREMIUM',
      url: 'https://pay.example/checkout',
      orderId: 'ord-1',
      period: 'monthly',
      paymentMethod: 'nowpayments',
      priceCents: 39900,
      discountedPriceCents: 35910,
      couponCode: 'SAVE10',
    });
    expect(params.onError).not.toHaveBeenCalled();
  });

  it('omits a blank coupon and uses the base price when the response omits price data', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ success: true }));
    vi.stubGlobal('fetch', fetchMock);
    const params = makeParams({ couponCode: '   ' });

    await initiateCheckoutRequest(params);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      tier: 'PREMIUM',
      period: 'monthly',
      paymentMethod: 'nowpayments',
      locale: 'vi',
    });
    expect(params.onUpdateCheckoutData).toHaveBeenNthCalledWith(1, expect.objectContaining({ couponCode: undefined }));
    expect(params.onUpdateCheckoutData).toHaveBeenNthCalledWith(2, expect.objectContaining({
      priceCents: 39900,
      discountedPriceCents: undefined,
      couponCode: undefined,
    }));
  });

  it('closes checkout and redirects to login with a localized return URL on 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 401)));
    const params = makeParams();

    await initiateCheckoutRequest(params);

    expect(params.onSetCheckoutOpen).toHaveBeenNthCalledWith(1, true);
    expect(params.onSetCheckoutOpen).toHaveBeenNthCalledWith(2, false);
    expect(params.onRedirectLogin).toHaveBeenCalledWith(
      '/vi/login?next=%2Fvi%2Fcheckout%3Ftier%3DPREMIUM',
    );
    expect(params.onError).not.toHaveBeenCalled();
  });

  it('surfaces an API error and closes the checkout dialog', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Coupon expired' }, 422)));
    const params = makeParams();

    await initiateCheckoutRequest(params);

    expect(params.onSetCheckoutOpen).toHaveBeenNthCalledWith(2, false);
    expect(params.onError).toHaveBeenCalledWith('Coupon expired');
    expect(params.onUpdateCheckoutData).toHaveBeenCalledTimes(1);
  });

  it('uses the response message and then a localized fallback for API errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'Payment unavailable' }, 503))
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse({}, 500));
    vi.stubGlobal('fetch', fetchMock);

    const withMessage = makeParams();
    await initiateCheckoutRequest(withMessage);
    expect(withMessage.onError).toHaveBeenCalledWith('Payment unavailable');

    const withoutMessageVi = makeParams({ locale: 'vi' });
    await initiateCheckoutRequest(withoutMessageVi);
    expect(withoutMessageVi.onError).toHaveBeenCalledWith(
      'Không thể khởi tạo thanh toán. Vui lòng thử lại.',
    );

    const withoutMessageEn = makeParams({ locale: 'en' });
    await initiateCheckoutRequest(withoutMessageEn);
    expect(withoutMessageEn.onError).toHaveBeenCalledWith(
      'Unable to initiate payment. Please try again.',
    );
  });

  it('closes checkout and surfaces localized fallback when HTTP 200 returns invalid or empty JSON', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('not-json', { status: 200 }))
      .mockResolvedValueOnce(jsonResponse({}, 200));
    vi.stubGlobal('fetch', fetchMock);

    const invalidJsonParams = makeParams({ locale: 'vi' });
    await initiateCheckoutRequest(invalidJsonParams);
    expect(invalidJsonParams.onSetCheckoutOpen).toHaveBeenNthCalledWith(2, false);
    expect(invalidJsonParams.onError).toHaveBeenCalledWith(
      'Không thể khởi tạo thanh toán. Vui lòng thử lại.',
    );

    const emptyJsonParams = makeParams({ locale: 'en' });
    await initiateCheckoutRequest(emptyJsonParams);
    expect(emptyJsonParams.onSetCheckoutOpen).toHaveBeenNthCalledWith(2, false);
    expect(emptyJsonParams.onError).toHaveBeenCalledWith(
      'Unable to initiate payment. Please try again.',
    );
  });

  it('closes checkout modal and redirects to magicLink on free_order_completed (D5-03)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      status: 'free_order_completed',
      orderId: 'ord-free-1',
      handoverId: 'hov-1',
      magicLink: '/vi/dashboard?handover=hov-1',
    })));
    const onRedirectSuccess = vi.fn();
    const params = makeParams({ onRedirectSuccess });

    await initiateCheckoutRequest(params);

    expect(params.onSetCheckoutOpen).toHaveBeenNthCalledWith(1, true);
    expect(params.onSetCheckoutOpen).toHaveBeenNthCalledWith(2, false);
    expect(onRedirectSuccess).toHaveBeenCalledWith('/vi/dashboard?handover=hov-1');
    expect(params.onUpdateCheckoutData).toHaveBeenCalledTimes(1);
    expect(params.onError).not.toHaveBeenCalled();
  });

  it('falls back to localized payment-success URL when free_order_completed has no or unsafe magicLink', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        status: 'free_order_completed',
        orderId: 'ord-free-2',
      }))
      .mockResolvedValueOnce(jsonResponse({
        status: 'free_order_completed',
        orderId: 'ord-free-3',
        magicLink: 'https://evil.example/phish',
      }));
    vi.stubGlobal('fetch', fetchMock);

    const onRedirectNoLink = vi.fn();
    await initiateCheckoutRequest(makeParams({ locale: 'en', onRedirectSuccess: onRedirectNoLink }));
    expect(onRedirectNoLink).toHaveBeenCalledWith('/en/payment-success?tier=PREMIUM&order_id=ord-free-2');

    const onRedirectUnsafe = vi.fn();
    await initiateCheckoutRequest(makeParams({ locale: 'vi', onRedirectSuccess: onRedirectUnsafe }));
    expect(onRedirectUnsafe).toHaveBeenCalledWith('/vi/payment-success?tier=PREMIUM&order_id=ord-free-3');
  });

  it.each([
    ['protocol-relative URL', '//evil.com'],
    ['backslash-prefixed URL', '/\\evil.com'],
    ['tab-obfuscated protocol-relative URL', '/\t/evil.com'],
    ['newline-obfuscated protocol-relative URL', '/\n/evil.com'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['fallback-origin double-slash pathname', 'https://local.invalid//evil.com'],
    [
      'same-origin double-slash pathname',
      `${typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null' ? window.location.origin : 'https://local.invalid'}//evil.com`,
    ],
  ])('rejects open-redirect bypass (%s) and falls back to payment-success', async (_label, unsafeLink) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      status: 'free_order_completed',
      orderId: 'ord-bypass-1',
      magicLink: unsafeLink,
    })));

    const onRedirectSuccess = vi.fn();
    await initiateCheckoutRequest(makeParams({ locale: 'en', onRedirectSuccess }));

    expect(onRedirectSuccess).toHaveBeenCalledWith('/en/payment-success?tier=PREMIUM&order_id=ord-bypass-1');
  });
});
