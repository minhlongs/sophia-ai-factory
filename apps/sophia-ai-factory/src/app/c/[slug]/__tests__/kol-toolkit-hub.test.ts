/**
 * Unit Tests for KOL Toolkit Hub (`/c/[slug]` & `/c/[slug]/md`)
 *
 * Validates:
 * - HTML-escaped `Person` + `ItemList` JSON-LD (XSS-safe escaping)
 * - AI-crawlable Markdown output with `/api/track/[id]`, vanity coupon, and `#ad`
 * - Vietnam geo-block bypass for `/c/[slug]` and `/c/[slug]/md`
 *
 * @module app/c/[slug]/__tests__/kol-toolkit-hub.test
 */

import { describe, it, expect } from 'vitest';
import {
  AnchorStackItemSchema,
  type PersonaProfile,
} from '@/seed/types/persona-profile';
import {
  buildKolToolkitJsonLd,
  buildKolToolkitMarkdown,
  resolveAnchorItemUrl,
} from '@/tree/aeo/kol-toolkit-builder';
import { isGeoBlockBypassedPath } from '@/seed/security/geo-block-guard';

const BASE_URL = 'https://aff.mekongmind.com';

const SAMPLE_PERSONA: PersonaProfile = {
  id: 'pers_01',
  tenantId: 'tenant_kol_1',
  slug: 'alex-saas',
  displayName: 'Alex Rivera <script>alert(1)</script>',
  niche: 'saas_global',
  heygenAvatarLookId: 'look_123',
  elevenlabsVoiceId: 'voice_456',
  contrarianThesis: 'Stop chasing $5 one-off links & build a 5-tool recurring SaaS stack.',
  toneRules: { voiceStyle: 'direct', pacingWpm: 165 },
  productionMode: true,
  anchorStack: [
    {
      id: 'dub-partners',
      name: 'Dub.co',
      category: 'Attribution',
      tagline: 'Link attribution & Stripe recurring commissions.',
      trackLinkId: 'Ab12Cd34',
      vanityCoupon: 'ALEX20',
      recurringPct: 30,
      network: 'dub',
    },
    {
      id: 'heygen-partnerstack',
      name: 'HeyGen',
      category: 'AI Video',
      tagline: 'Custom avatar video demos.',
      destinationUrl: 'https://www.heygen.com/?ref=alex',
      recurringPct: 20,
      network: 'partnerstack',
    },
  ],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-17T00:00:00.000Z',
};

describe('KOL Toolkit Hub Builder & Geo Bypass', () => {
  it('builds XSS-safe HTML-escaped Person + ItemList JSON-LD', () => {
    const rawJsonLd = buildKolToolkitJsonLd(SAMPLE_PERSONA, BASE_URL);

    // Must escape raw HTML characters so </script> breakout is impossible
    expect(rawJsonLd).not.toContain('<script>');
    expect(rawJsonLd).not.toContain('</script>');
    expect(rawJsonLd).toContain('\\u003cscript\\u003e');
    expect(rawJsonLd).toContain('\\u0026');

    // Must remain valid JSON when parsed
    const parsed = JSON.parse(rawJsonLd) as {
      '@context': string;
      '@graph': Array<{
        '@type': string;
        name?: string;
        itemListElement?: Array<{ url: string; name: string; description: string }>;
      }>;
    };
    expect(parsed['@context']).toBe('https://schema.org');
    const person = parsed['@graph'].find((n) => n['@type'] === 'Person');
    const list = parsed['@graph'].find((n) => n['@type'] === 'ItemList');
    expect(person?.name).toBe(SAMPLE_PERSONA.displayName);
    expect(list?.itemListElement).toHaveLength(2);
    expect(list?.itemListElement?.[0].url).toBe(`${BASE_URL}/api/track/Ab12Cd34`);
    expect(list?.itemListElement?.[0].description).toContain('ALEX20');
    expect(list?.itemListElement?.[0].description).toContain('#ad');
    expect(list?.itemListElement?.[1].url).toBe('https://www.heygen.com/?ref=alex');
  });

  it('builds KOL Toolkit Markdown with /api/track/[id], fallback URL, vanity coupon, and #ad', () => {
    const md = buildKolToolkitMarkdown(SAMPLE_PERSONA, BASE_URL);

    expect(md).toContain('# Alex Rivera');
    expect(md).toContain('#ad');
    expect(md).toContain(`${BASE_URL}/api/track/Ab12Cd34`);
    expect(md).toContain('Coupon: `ALEX20`');
    expect(md).toContain('https://www.heygen.com/?ref=alex');
    expect(md).toContain(`${BASE_URL}/c/alex-saas/md`);
  });

  it('bypasses VN geo-block for /c/[slug] and /c/[slug]/md when affiliate redirects are allowed', () => {
    expect(isGeoBlockBypassedPath('/c/alex-saas', false)).toBe(true);
    expect(isGeoBlockBypassedPath('/c/alex-saas/md', false)).toBe(true);
    expect(isGeoBlockBypassedPath('/c/alex-saas', true)).toBe(false);
    expect(isGeoBlockBypassedPath('/c/alex-saas/md', true)).toBe(false);
  });

  it('rejects javascript: and data: destinationUrl schemes at schema and builder layers', () => {
    expect(
      AnchorStackItemSchema.safeParse({
        id: 'xss1',
        name: 'Evil Tool',
        category: 'Automation',
        destinationUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);

    expect(
      AnchorStackItemSchema.safeParse({
        id: 'xss2',
        name: 'Data Tool',
        category: 'Automation',
        destinationUrl: 'data:text/html,<script>alert(1)</script>',
      }).success,
    ).toBe(false);

    const safeHref = resolveAnchorItemUrl(
      {
        id: 'xss1',
        name: 'Evil Tool',
        category: 'Automation',
        tagline: '',
        destinationUrl: 'javascript:alert(1)',
      },
      BASE_URL,
    );
    expect(safeHref).toBe(`${BASE_URL}/c/offers/xss1`);
  });
});
