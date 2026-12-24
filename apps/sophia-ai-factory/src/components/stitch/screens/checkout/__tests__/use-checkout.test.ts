import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCheckout } from '../use-checkout';

let mockLocale = 'en';
let mockSearchParams = new URLSearchParams();
const pushMock = vi.fn();

vi.mock('next-intl', () => ({
  useLocale: () => mockLocale,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/seed/security/use-csrf-token', () => ({
  useCsrfToken: () => ({ 'x-csrf-token': 'test-csrf' }),
}));

const initiateCheckoutRequestMock = vi.fn();
vi.mock('../checkout-api-helper', () => ({
  initiateCheckoutRequest: (...args: unknown[]) => initiateCheckoutRequestMock(...args),
}));

describe('useCheckout (#450 query contract)', () => {
  beforeEach(() => {
    mockLocale = 'en';
    mockSearchParams = new URLSearchParams();
    pushMock.mockReset();
    initiateCheckoutRequestMock.mockReset();
  });

  it('initializes tier=BASIC and couponCode=SOLO100 from ?tier=BASIC&promo=SOLO100', () => {
    mockSearchParams = new URLSearchParams('tier=BASIC&promo=SOLO100');
    const { result } = renderHook(() => useCheckout());

    expect(result.current.selectedTier).toBe('BASIC');
    expect(result.current.couponCode).toBe('SOLO100');
  });

  it('trims and uppercases promo query param', () => {
    mockSearchParams = new URLSearchParams('tier=basic&promo=  solo100  ');
    const { result } = renderHook(() => useCheckout());

    expect(result.current.selectedTier).toBe('BASIC');
    expect(result.current.couponCode).toBe('SOLO100');
  });

  it('falls back to coupon query param when promo is absent or blank', () => {
    mockSearchParams = new URLSearchParams('coupon=save20');
    const { result } = renderHook(() => useCheckout());
    expect(result.current.couponCode).toBe('SAVE20');

    mockSearchParams = new URLSearchParams('promo=%20%20&coupon=launch50');
    const { result: fallbackResult } = renderHook(() => useCheckout());
    expect(fallbackResult.current.couponCode).toBe('LAUNCH50');
  });

  it('defaults to PREMIUM tier and empty couponCode when query params are absent or invalid', () => {
    mockSearchParams = new URLSearchParams('tier=UNKNOWN');
    const { result } = renderHook(() => useCheckout());

    expect(result.current.selectedTier).toBe('PREMIUM');
    expect(result.current.couponCode).toBe('');
  });

  it('syncs selectedTier and couponCode when searchParams updates', () => {
    mockSearchParams = new URLSearchParams();
    const { result, rerender } = renderHook(() => useCheckout());
    expect(result.current.selectedTier).toBe('PREMIUM');
    expect(result.current.couponCode).toBe('');

    mockSearchParams = new URLSearchParams('tier=ENTERPRISE&promo=VIP50');
    rerender();
    expect(result.current.selectedTier).toBe('ENTERPRISE');
    expect(result.current.couponCode).toBe('VIP50');
  });

  it('computes effectivePeriod and displayPrice for monthly, yearly, and MASTER lifetime', () => {
    mockSearchParams = new URLSearchParams('tier=BASIC');
    const { result } = renderHook(() => useCheckout());

    expect(result.current.effectivePeriod).toBe('monthly');
    expect(result.current.isMaster).toBe(false);
    const monthlyPrice = result.current.displayPrice;

    act(() => {
      result.current.setBillingPeriod('yearly');
    });
    expect(result.current.effectivePeriod).toBe('yearly');
    expect(result.current.displayPrice).toBeGreaterThan(monthlyPrice);

    act(() => {
      result.current.setSelectedTier('MASTER');
    });
    expect(result.current.isMaster).toBe(true);
    expect(result.current.effectivePeriod).toBe('lifetime');
  });

  it('passes promo couponCode to initiateCheckoutRequest and handles preventDefault', async () => {
    mockSearchParams = new URLSearchParams('tier=BASIC&promo=SOLO100');
    initiateCheckoutRequestMock.mockImplementationOnce(
      async (params: { onRedirectLogin: (url: string) => void }) => {
        params.onRedirectLogin('/en/login?next=test');
      },
    );

    const { result } = renderHook(() => useCheckout());
    const preventDefault = vi.fn();

    await act(async () => {
      await result.current.handleStartCheckout({
        preventDefault,
      } as unknown as React.FormEvent);
    });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(initiateCheckoutRequestMock).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedTier: 'BASIC',
        couponCode: 'SOLO100',
      }),
    );
    expect(pushMock).toHaveBeenCalledWith('/en/login?next=test');
    expect(result.current.loading).toBe(false);
  });

  it('sets localized network fallback error when initiateCheckoutRequest rejects', async () => {
    initiateCheckoutRequestMock.mockRejectedValueOnce(new Error('offline'));
    const { result } = renderHook(() => useCheckout());

    await act(async () => {
      await result.current.handleStartCheckout();
    });
    expect(result.current.errorMessage).toContain('Network error');
    expect(result.current.isCheckoutOpen).toBe(false);

    mockLocale = 'vi';
    initiateCheckoutRequestMock.mockRejectedValueOnce(new Error('offline'));
    const { result: viResult } = renderHook(() => useCheckout());

    await act(async () => {
      await viResult.current.handleStartCheckout();
    });
    expect(viResult.current.errorMessage).toContain('Lỗi kết nối mạng');
  });
});
