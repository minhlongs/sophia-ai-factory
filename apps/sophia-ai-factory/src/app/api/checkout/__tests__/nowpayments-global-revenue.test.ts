// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
  validatePromoCode: vi.fn(),
  recordRedemption: vi.fn(),
  isPayOsEnabled: vi.fn(() => true),
  getCurrentUser: vi.fn(),
  getUserTier: vi.fn(async () => 'BASIC'),
  headers: vi.fn(async () => new Headers({ 'x-next-intl-locale': 'en' })),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  isCloudflareEmailConfigured: vi.fn(async () => false),
}));

vi.mock('next/headers', () => ({ headers: mocks.headers }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/seed/db/client', () => ({ getD1: mocks.getD1 }));
vi.mock('@/seed/config/flags', () => ({
  FEATURE_PAYOS: false,
  isPayOsEnabled: mocks.isPayOsEnabled,
}));
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: mocks.getUserTier,
}));
vi.mock('@/seed/email/cloudflare-email-client', () => ({
  isCloudflareEmailConfigured: mocks.isCloudflareEmailConfigured,
}));
vi.mock('@/land/promo/promo-validator', () => ({
  validatePromoCode: mocks.validatePromoCode,
}));
vi.mock('@/land/promo/promo-repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/land/promo/promo-repo')>();
  return {
    ...actual,
    recordRedemption: mocks.recordRedemption,
  };
});
vi.mock('@/components/stitch/screens/checkout/checkout-page', () => ({
  default: () => null,
}));
vi.mock('@/components/stitch/v2/u29/u29-screen-switch', () => ({
  U29ScreenSwitch: () => null,
}));
vi.mock('@/components/stitch/v2/u01/u01-screen-switch', () => ({
  U01ScreenSwitch: () => null,
}));

import { resolveCheckoutLocale } from '../modules/checkout-locale';
import { processPromoReservation } from '../modules/promo-checkout';
import { dispatchPayOsMethod } from '../modules/payment-dispatcher-providers';
import { revertReservedRedemption } from '@/land/promo/repo/discount-calculator';
import CheckoutRoute from '@/app/(app)/checkout/page';
import LocaleRegisterRoute from '@/app/[locale]/register/page';

describe('NOWPayments global revenue blockers coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('resolveCheckoutLocale', () => {
    it('prefers explicit locale, then NEXT_LOCALE cookie, header, accept-language, else vi', () => {
      const reqEnCookie = new NextRequest('https://example.test/api/checkout');
      reqEnCookie.cookies.set('NEXT_LOCALE', 'en');
      expect(resolveCheckoutLocale(reqEnCookie, 'vi')).toBe('vi');
      expect(resolveCheckoutLocale(reqEnCookie)).toBe('en');

      const reqHeader = new NextRequest('https://example.test/api/checkout', {
        headers: { 'x-next-intl-locale': 'en' },
      });
      expect(resolveCheckoutLocale(reqHeader)).toBe('en');

      const reqAcceptEn = new NextRequest('https://example.test/api/checkout', {
        headers: { 'accept-language': 'en-US,en;q=0.9' },
      });
      expect(resolveCheckoutLocale(reqAcceptEn)).toBe('en');

      const reqDefault = new NextRequest('https://example.test/api/checkout', {
        headers: { 'accept-language': 'vi-VN,vi;q=0.9' },
      });
      expect(resolveCheckoutLocale(reqDefault)).toBe('vi');
    });
  });

  describe('processPromoReservation & revertReservedRedemption', () => {
    it('computes yearly discounted amount and returns redemptionId', async () => {
      mocks.validatePromoCode.mockResolvedValue({
        valid: true,
        codeId: 'code-1',
        discountType: 'percent_off',
        discountValue: 20,
      });
      mocks.recordRedemption.mockResolvedValue({ id: 'redemp-123' });

      const result = await processPromoReservation({
        promoCode: 'SAVE20',
        userId: 'user-1',
        tier: 'PREMIUM',
        period: 'yearly',
      });

      expect(result.redemptionId).toBe('redemp-123');
      expect(result.calc.discountCents).toBeGreaterThan(0);
      expect(result.calc.finalAmountCents).toBeGreaterThan(0);
    });

    it('reverts reserved redemption when D1 is available and no-ops when absent', async () => {
      mocks.getD1.mockResolvedValueOnce(null);
      await expect(revertReservedRedemption('redemp-none')).resolves.toBeUndefined();

      const run = vi.fn().mockResolvedValue({ success: true });
      const bind = vi.fn(() => ({ run }));
      const prepare = vi.fn(() => ({ bind }));
      mocks.getD1.mockResolvedValueOnce({ prepare });

      await revertReservedRedemption('redemp-123');
      expect(prepare).toHaveBeenCalledWith(expect.stringContaining("status = 'reverted'"));
      expect(bind).toHaveBeenCalledWith('redemp-123');
      expect(run).toHaveBeenCalledTimes(1);
    });
  });

  describe('dispatchPayOsMethod partial promo guard', () => {
    it('rejects partial promo discounts on PayOS with 400', async () => {
      mocks.isPayOsEnabled.mockReturnValue(true);
      const res = await dispatchPayOsMethod({
        paymentMethod: 'payos',
        tier: 'PREMIUM',
        userId: 'user-1',
        period: 'monthly',
        promoCode: 'SAVE20',
        finalAmountCents: 31920,
      });
      expect(res.status).toBe(400);
    });
  });

  describe('CheckoutRoute & LocaleRegisterRoute tier preservation', () => {
    it('redirects unauthenticated checkout visitors to localized login preserving tier', async () => {
      mocks.getCurrentUser.mockResolvedValueOnce(null);
      mocks.headers.mockResolvedValueOnce(new Headers({ 'x-next-intl-locale': 'en' }));

      await expect(
        CheckoutRoute({ searchParams: Promise.resolve({ tier: ['MASTER'] }) }),
      ).rejects.toThrow('NEXT_REDIRECT:/en/login?next=%2Fen%2Fcheckout%3Ftier%3DMASTER');
    });

    it('renders CheckoutRoute for authenticated user with payosEnabled flag', async () => {
      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u1', email: 'buyer@example.com' });
      mocks.headers.mockResolvedValueOnce(new Headers({ 'x-next-intl-locale': 'vi' }));
      mocks.isPayOsEnabled.mockReturnValue(false);

      const element = await CheckoutRoute({ searchParams: Promise.resolve({ tier: 'PREMIUM' }) });
      expect(element).toBeTruthy();
    });

    it('preserves tier param on /[locale]/register when no explicit callback param is set', async () => {
      const prevSaasBilling = process.env.FEATURE_PUBLIC_SAAS_BILLING;
      process.env.FEATURE_PUBLIC_SAAS_BILLING = 'true';
      try {
        const el = await LocaleRegisterRoute({
          params: Promise.resolve({ locale: 'en' }),
          searchParams: Promise.resolve({ tier: 'ENTERPRISE' }),
        });
        expect(el.props.redirectTo).toBe('/en/checkout?tier=ENTERPRISE');

        const elInvalid = await LocaleRegisterRoute({
          params: Promise.resolve({ locale: 'vi' }),
          searchParams: Promise.resolve({ tier: ['INVALID'] }),
        });
        expect(elInvalid.props.redirectTo).toBeUndefined();
      } finally {
        if (prevSaasBilling === undefined) delete process.env.FEATURE_PUBLIC_SAAS_BILLING;
        else process.env.FEATURE_PUBLIC_SAAS_BILLING = prevSaasBilling;
      }
    });
  });
});
