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

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';

const mockGetD1 = vi.fn();
const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));

vi.mock('next/navigation', () => ({
  notFound: () => mockNotFound(),
}));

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
import { GET as getCitationMarkdown } from '../md/route';
import CampaignCitationPage from '../page';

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

interface FakePersonaRow {
  id: string;
  tenant_id: string;
  slug: string;
  display_name: string;
  niche: string;
  heygen_avatar_look_id: string | null;
  elevenlabs_voice_id: string | null;
  anchor_stack_json: string;
  contrarian_thesis: string;
  tone_rules_json: string;
  production_mode: number;
  created_at: string;
  updated_at: string;
}

function createFakeD1(row: FakePersonaRow | null) {
  return {
    prepare: vi.fn((_sql: string) => ({
      bind: vi.fn(() => ({
        first: vi.fn(async () => row),
      })),
    })),
  };
}

const SAMPLE_DB_ROW: FakePersonaRow = {
  id: 'pers_01',
  tenant_id: 'tenant_kol_1',
  slug: 'alex-saas',
  display_name: 'Alex Rivera',
  niche: 'saas_global',
  heygen_avatar_look_id: 'look_123',
  elevenlabs_voice_id: 'voice_456',
  anchor_stack_json: JSON.stringify([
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
      id: 'minimal-tool',
      name: 'MinimalTool',
      category: 'AI Video',
      destinationUrl: 'https://www.heygen.com/?ref=alex',
    },
    { invalid: true },
  ]),
  contrarian_thesis: 'Stop chasing $5 one-off links and build a recurring SaaS stack.',
  tone_rules_json: JSON.stringify({ voiceStyle: 'direct', pacingWpm: 165 }),
  production_mode: 1,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-17T00:00:00.000Z',
};

describe('KOL Toolkit Hub Route (/c/[slug]/md) & Page (/c/[slug])', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid slugs with 400 on GET /c/[slug]/md and calls notFound() on page', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/c/INVALID!!/md');
    const res = await getCitationMarkdown(req, {
      params: Promise.resolve({ slug: 'INVALID!!' }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Invalid citation slug');

    await expect(
      CampaignCitationPage({ params: Promise.resolve({ slug: 'INVALID!!' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });

  it('renders KOL Toolkit Markdown and React page when D1 returns a persona_profiles row', async () => {
    mockGetD1.mockResolvedValue(createFakeD1(SAMPLE_DB_ROW));

    const req = new NextRequest('https://aff.mekongmind.com/c/alex-saas/md');
    const res = await getCitationMarkdown(req, {
      params: Promise.resolve({ slug: 'Alex-Saas' }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/markdown');
    const md = await res.text();
    expect(md).toContain('Alex Rivera');
    expect(md).toContain('/api/track/Ab12Cd34');
    expect(md).toContain('ALEX20');
    expect(md).toContain('#ad');

    const element = await CampaignCitationPage({
      params: Promise.resolve({ slug: 'alex-saas' }),
    });
    const html = renderToStaticMarkup(element);
    expect(html).toContain('Alex Rivera');
    expect(html).toContain('Anchor SaaS Stack');
    expect(html).toContain('Dub.co');
    expect(html).toContain('/api/track/Ab12Cd34');
    expect(html).toContain('ALEX20');
    expect(html).toContain('#ad');
    expect(html).toContain('MinimalTool');
  });

  it('propagates ?src= to /c/[slug]/md link, injects ?cid= in markdown, sets private Cache-Control, and uses deterministic ORDER BY', async () => {
    const fakeD1 = createFakeD1(SAMPLE_DB_ROW);
    mockGetD1.mockResolvedValue(fakeD1);

    const element = await CampaignCitationPage({
      params: Promise.resolve({ slug: 'alex-saas' }),
      searchParams: Promise.resolve({ src: 'campA' }),
    });
    const html = renderToStaticMarkup(element);
    expect(html).toContain('/c/alex-saas/md?src=campA');
    expect(html).toContain('/api/track/Ab12Cd34?cid=campA');

    const mdReqWithSrc = new NextRequest('https://aff.mekongmind.com/c/alex-saas/md?src=campA');
    const mdResWithSrc = await getCitationMarkdown(mdReqWithSrc, {
      params: Promise.resolve({ slug: 'alex-saas' }),
    });
    expect(mdResWithSrc.status).toBe(200);
    expect(mdResWithSrc.headers.get('Cache-Control')).toBe('private, no-store');
    const mdWithSrc = await mdResWithSrc.text();
    expect(mdWithSrc).toContain('/api/track/Ab12Cd34?cid=campA');

    const mdReqPublic = new NextRequest('https://aff.mekongmind.com/c/alex-saas/md');
    const mdResPublic = await getCitationMarkdown(mdReqPublic, {
      params: Promise.resolve({ slug: 'alex-saas' }),
    });
    expect(mdResPublic.status).toBe(200);
    expect(mdResPublic.headers.get('Cache-Control')).toBe('public, max-age=300');
    const mdPublic = await mdResPublic.text();
    expect(mdPublic).toContain('/api/track/Ab12Cd34)');
    expect(mdPublic).not.toContain('?cid=');

    // Verify deterministic ORDER BY in prepared SQL queries
    const preparedSqls = fakeD1.prepare.mock.calls.map((c) => String(c[0]));
    expect(preparedSqls.length).toBeGreaterThanOrEqual(2);
    for (const sql of preparedSqls) {
      expect(sql).toContain('ORDER BY production_mode DESC, created_at ASC');
    }
  });

  it('handles empty contrarian thesis, empty anchor stack, and malformed JSON columns gracefully', async () => {
    mockGetD1.mockResolvedValue(
      createFakeD1({
        ...SAMPLE_DB_ROW,
        contrarian_thesis: '',
        anchor_stack_json: 'not-valid-json',
        tone_rules_json: 'not-valid-json',
        production_mode: 0,
      }),
    );

    const element = await CampaignCitationPage({
      params: Promise.resolve({ slug: 'alex-saas' }),
    });
    const html = renderToStaticMarkup(element);
    expect(html).toContain('Alex Rivera');
    expect(html).toContain('No tools published in this toolkit yet.');

    mockGetD1.mockResolvedValue(
      createFakeD1({
        ...SAMPLE_DB_ROW,
        anchor_stack_json: JSON.stringify({ notAnArray: true }),
        tone_rules_json: JSON.stringify({ pacingWpm: -50 }),
      }),
    );
    const req = new NextRequest('https://aff.mekongmind.com/c/alex-saas/md');
    const res = await getCitationMarkdown(req, {
      params: Promise.resolve({ slug: 'alex-saas' }),
    });
    expect(res.status).toBe(200);
    const md = await res.text();
    expect(md).toContain('Alex Rivera');
  });

  it('falls back cleanly to Campaign GEO Citation when D1 is unavailable or returns no row', async () => {
    // Case 1: getD1 returns null
    mockGetD1.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

    const req = new NextRequest('https://aff.mekongmind.com/c/promo-offer/md');
    const nullDbRes = await getCitationMarkdown(req, {
      params: Promise.resolve({ slug: 'promo-offer' }),
    });
    expect(nullDbRes.status).toBe(200);
    expect(await nullDbRes.text()).toContain('Sophia Verified Review: promo-offer');

    const nullDbPage = await CampaignCitationPage({
      params: Promise.resolve({ slug: 'promo-offer' }),
    });
    expect(renderToStaticMarkup(nullDbPage)).toContain('Sophia Verified Review: promo-offer');

    // Case 2: D1 returns empty table (first() -> null)
    mockGetD1
      .mockResolvedValueOnce(createFakeD1(null))
      .mockResolvedValueOnce(createFakeD1(null));

    const missRes = await getCitationMarkdown(req, {
      params: Promise.resolve({ slug: 'missing-kol' }),
    });
    expect(missRes.status).toBe(200);
    expect(await missRes.text()).toContain('Sophia Verified Review: missing-kol');

    const missPage = await CampaignCitationPage({
      params: Promise.resolve({ slug: 'missing-kol' }),
    });
    expect(renderToStaticMarkup(missPage)).toContain('Sophia Verified Review: missing-kol');

    // Case 3: D1 throws an exception
    mockGetD1
      .mockRejectedValueOnce(new Error('D1_UNAVAILABLE'))
      .mockRejectedValueOnce(new Error('D1_UNAVAILABLE'));

    const errRes = await getCitationMarkdown(req, {
      params: Promise.resolve({ slug: 'fallback-slug' }),
    });
    expect(errRes.status).toBe(200);
    expect(await errRes.text()).toContain('Sophia Verified Review: fallback-slug');

    const errPage = await CampaignCitationPage({
      params: Promise.resolve({ slug: 'fallback-slug' }),
    });
    expect(renderToStaticMarkup(errPage)).toContain('Sophia Verified Review: fallback-slug');
  });
});
