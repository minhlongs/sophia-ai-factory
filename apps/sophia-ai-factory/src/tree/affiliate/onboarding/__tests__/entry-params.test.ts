import { describe, it, expect } from 'vitest';
import {
  ENTRY_QUERY_KEYS,
  buildEntryHref,
  buildSignupEntryHref,
  isSafeInternalPath,
  resolveRefParam,
  resolveSafeCallbackParam,
} from '../entry-params';

describe('entry-params', () => {
  it('includes ref, next, and callbackUrl in ENTRY_QUERY_KEYS allowlist', () => {
    expect(ENTRY_QUERY_KEYS).toContain('ref');
    expect(ENTRY_QUERY_KEYS).toContain('next');
    expect(ENTRY_QUERY_KEYS).toContain('callbackUrl');
  });

  it('preserves allowlisted query params and drops unknown keys', () => {
    const href = buildEntryHref('/register', {
      ref: 'PARTNER42',
      next: '/dashboard/billing',
      callbackUrl: '/dashboard/first-value',
      coupon: 'VIP20',
      tier: 'PREMIUM',
      offerId: 'offer-1',
      evilParam: 'drop-me',
    });

    const url = new URL(href, 'https://example.com');
    expect(url.pathname).toBe('/register');
    expect(url.searchParams.get('ref')).toBe('PARTNER42');
    expect(url.searchParams.get('next')).toBe('/dashboard/billing');
    expect(url.searchParams.get('callbackUrl')).toBe('/dashboard/first-value');
    expect(url.searchParams.get('coupon')).toBe('VIP20');
    expect(url.searchParams.get('tier')).toBe('PREMIUM');
    expect(url.searchParams.get('offerId')).toBe('offer-1');
    expect(url.searchParams.get('evilParam')).toBeNull();
  });

  it('builds signup entry href with tab=signup and preserves ref/next', () => {
    const href = buildSignupEntryHref({ ref: 'AFF99', next: '/dashboard/setup' });
    const url = new URL(href, 'https://example.com');
    expect(url.pathname).toBe('/login');
    expect(url.searchParams.get('tab')).toBe('signup');
    expect(url.searchParams.get('ref')).toBe('AFF99');
    expect(url.searchParams.get('next')).toBe('/dashboard/setup');
  });

  describe('isSafeInternalPath & resolveSafeCallbackParam', () => {
    it('accepts safe relative internal paths and rejects open redirects or /api/', () => {
      expect(isSafeInternalPath('/dashboard/first-value')).toBe(true);
      expect(isSafeInternalPath('/vi/billing?plan=pro')).toBe(true);
      expect(isSafeInternalPath('//evil.com')).toBe(false);
      expect(isSafeInternalPath('/\\evil.com')).toBe(false);
      expect(isSafeInternalPath('https://evil.com')).toBe(false);
      expect(isSafeInternalPath('/api/auth/sign-out')).toBe(false);
      expect(isSafeInternalPath('/api')).toBe(false);
      expect(isSafeInternalPath('/vi//evil.com')).toBe(false);
      expect(isSafeInternalPath('/en//evil.com')).toBe(false);
      expect(isSafeInternalPath('/en/\\evil.com')).toBe(false);
      expect(isSafeInternalPath('/vi/api/auth/sign-out')).toBe(false);
      expect(isSafeInternalPath('/dashboard\r\nSet-Cookie: a=b')).toBe(false);
      expect(isSafeInternalPath('')).toBe(false);
      expect(isSafeInternalPath(undefined)).toBe(false);
    });

    it('resolves priority order next > callbackUrl > redirect > returnTo and skips unsafe values', () => {
      expect(
        resolveSafeCallbackParam({
          next: '//evil.com',
          callbackUrl: '/dashboard/billing',
          redirect: '/dashboard/a',
          returnTo: '/dashboard/b',
        }),
      ).toBe('/dashboard/billing');

      expect(
        resolveSafeCallbackParam({
          redirect: '/dashboard/campaigns',
          returnTo: '/dashboard/fallback',
        }),
      ).toBe('/dashboard/campaigns');

      expect(
        resolveSafeCallbackParam({
          returnTo: '/dashboard/setup',
        }),
      ).toBe('/dashboard/setup');

      expect(
        resolveSafeCallbackParam({
          next: 'https://evil.com',
          callbackUrl: '//evil.com',
        }),
      ).toBeUndefined();
    });
  });

  it('resolves trimmed non-empty ref parameter', () => {
    expect(resolveRefParam({ ref: '  PARTNER01  ' })).toBe('PARTNER01');
    expect(resolveRefParam({ ref: '   ' })).toBeUndefined();
    expect(resolveRefParam({})).toBeUndefined();
  });
});
