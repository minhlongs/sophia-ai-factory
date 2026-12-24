import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import { getDefaultPublicOrigin } from '@/seed/domain';

const EXPECTED_LOCALE_PRIVATE_DISALLOWS = [
  '/vi/dashboard/',
  '/en/dashboard/',
  '/vi/admin/',
  '/en/admin/',
  '/vi/setup',
  '/en/setup',
  '/vi/login',
  '/en/login',
  '/vi/signup',
  '/en/signup',
  '/vi/register',
  '/en/register',
  '/vi/onboarding/',
  '/en/onboarding/',
  '/vi/welcome/',
  '/en/welcome/',
  '/vi/checkout/',
  '/en/checkout/',
  '/vi/payment-success/',
  '/en/payment-success/',
  '/vi/redeem/',
  '/en/redeem/',
] as const;

const EXPECTED_PUBLIC_AEO_ALLOWS = [
  '/',
  '/llms.txt',
  '/llms-full.txt',
  '/.well-known/agent.json',
  '/api/openapi.json',
  '/api/aeo/markdown',
  '/api/aeo/indexnow',
] as const;

describe('robots.ts SEO/AEO/GEO rules', () => {
  it('uses canonical origin for host and sitemap', () => {
    const expectedOrigin = getDefaultPublicOrigin();
    const config = robots();

    expect(config.host).toBe(expectedOrigin);
    expect(config.sitemap).toBe(`${expectedOrigin}/sitemap.xml`);
    expect(config.host).not.toContain('agencyos-openclaw.workers.dev');
  });

  it('disallows both unprefixed and vi/en locale-prefixed private routes while allowing public AEO endpoints', () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

    expect(rules.length).toBeGreaterThanOrEqual(2);

    for (const rule of rules) {
      const disallowList = Array.isArray(rule.disallow)
        ? rule.disallow
        : rule.disallow
          ? [rule.disallow]
          : [];
      const allowList = Array.isArray(rule.allow)
        ? rule.allow
        : rule.allow
          ? [rule.allow]
          : [];

      expect(disallowList).toContain('/dashboard/');
      expect(disallowList).toContain('/admin/');
      for (const path of EXPECTED_LOCALE_PRIVATE_DISALLOWS) {
        expect(disallowList).toContain(path);
      }

      for (const allowedPath of EXPECTED_PUBLIC_AEO_ALLOWS) {
        expect(allowList).toContain(allowedPath);
      }
    }
  });
});
