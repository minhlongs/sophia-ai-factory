/**
 * Unit tests for the affiliate-link description injector algorithm.
 * Covers: shortlink URL builder, pure URL builder, footer formatter, empty-state
 * behavior, raw D1 INNER JOIN fetch with niche boost, compliance gates, and
 * graceful degradation when D1 fails or is unavailable.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mockGetD1 } = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
  createServerClient: vi.fn(),
}));

import {
  buildVideoDescription,
  buildShortlinkUrl,
  buildTrackedUrl,
  formatAffiliateFooter,
} from '@/land/affiliates/video-description-injector';
import { CANONICAL_APP_ORIGIN } from '@/land/affiliates/affiliate-url-formatter';

const ORIGINAL_NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL;
const ORIGINAL_APP_URL = process.env.APP_URL;

interface D1AffiliateRow {
  code: string;
  sub_id: string | null;
  offer_title: string | null;
  product_url: string;
  niche: string | null;
}

describe('buildShortlinkUrl', () => {
  afterEach(() => {
    if (ORIGINAL_NEXT_PUBLIC_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_NEXT_PUBLIC_APP_URL;
    if (ORIGINAL_APP_URL === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = ORIGINAL_APP_URL;
  });

  it('uses canonical minhlong-rice.workers.dev fallback when env vars are unset', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
    expect(buildShortlinkUrl('abc123')).toBe(`${CANONICAL_APP_ORIGIN}/r/abc123`);
    expect(buildShortlinkUrl('abc123')).not.toContain('agencyos-openclaw');
  });

  it('prefers explicit appOrigin and strips trailing slashes', () => {
    expect(buildShortlinkUrl('CODE42', 'https://go.brand.example.com///')).toBe(
      'https://go.brand.example.com/r/CODE42',
    );
  });

  it('falls back to NEXT_PUBLIC_APP_URL when explicit origin is omitted', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://custom.example.com/';
    expect(buildShortlinkUrl('xyz9')).toBe('https://custom.example.com/r/xyz9');
  });
});

describe('buildTrackedUrl', () => {
  it('appends ref + sub_id to bare URL', () => {
    const out = buildTrackedUrl('https://shop.example.com/widget', 'CODE42', 'abc');
    const url = new URL(out);
    expect(url.searchParams.get('ref')).toBe('CODE42');
    expect(url.searchParams.get('sub_id')).toBe('abc');
  });

  it('preserves existing query params + overwrites ref', () => {
    const out = buildTrackedUrl('https://shop.example.com/widget?utm_source=blog&ref=OLD', 'NEW', null);
    const url = new URL(out);
    expect(url.searchParams.get('utm_source')).toBe('blog');
    expect(url.searchParams.get('ref')).toBe('NEW');
    expect(url.searchParams.get('sub_id')).toBeNull();
  });

  it('returns malformed URL unchanged', () => {
    expect(buildTrackedUrl('not-a-url', 'CODE', 'sub')).toBe('not-a-url');
  });

  it('skips sub_id when whitespace-only', () => {
    const out = buildTrackedUrl('https://shop.example.com', 'CODE', '   ');
    expect(new URL(out).searchParams.get('sub_id')).toBeNull();
  });
});

describe('formatAffiliateFooter', () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
  });

  afterEach(() => {
    if (ORIGINAL_NEXT_PUBLIC_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_NEXT_PUBLIC_APP_URL;
    if (ORIGINAL_APP_URL === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = ORIGINAL_APP_URL;
  });

  it('returns empty string for empty list', () => {
    expect(formatAffiliateFooter([])).toBe('');
  });

  it('renders one line per link with canonical /r/:code shortlink instead of raw productUrl', () => {
    const out = formatAffiliateFooter([
      { code: 'C1', subId: null, offerTitle: 'Widget Pro', productUrl: 'https://shop.example.com/w', niche: 'tech' },
    ]);
    expect(out).toContain('Widget Pro');
    expect(out).toContain(`${CANONICAL_APP_ORIGIN}/r/C1`);
    expect(out).not.toContain('shop.example.com');
    expect(out).toContain('🔗 Resources mentioned:');
  });
});

describe('buildVideoDescription', () => {
  let capturedSqls: string[] = [];
  let capturedBinds: unknown[][] = [];

  beforeEach(() => {
    vi.clearAllMocks();
    capturedSqls = [];
    capturedBinds = [];
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
  });

  afterEach(() => {
    if (ORIGINAL_NEXT_PUBLIC_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_NEXT_PUBLIC_APP_URL;
    if (ORIGINAL_APP_URL === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = ORIGINAL_APP_URL;
  });

  function stubLinks(rows: D1AffiliateRow[]): void {
    const all = vi.fn().mockResolvedValue({ results: rows });
    const first = vi.fn().mockResolvedValue(null);
    const bind = vi.fn().mockImplementation((...args: unknown[]) => {
      capturedBinds.push(args);
      return { all, first };
    });
    const prepare = vi.fn().mockImplementation((sql: string) => {
      capturedSqls.push(sql);
      return { bind };
    });
    mockGetD1.mockResolvedValue({ prepare });
  }

  it('uses raw D1 INNER JOIN SQL without PostgREST !inner syntax', async () => {
    stubLinks([
      { code: 'A1', sub_id: null, offer_title: 'Alpha', product_url: 'https://a.example.com', niche: 'tech' },
    ]);
    await buildVideoDescription({ userId: 'u-sql', baseBody: 'Intro', jurisdiction: 'US' });
    expect(capturedSqls[0]).toContain('INNER JOIN affiliate_offers');
    expect(capturedSqls[0]).not.toContain('!inner');
    expect(capturedBinds[0]).toEqual(['u-sql']);
  });

  it('returns baseBody unchanged when user has no affiliate links', async () => {
    stubLinks([]);
    const result = await buildVideoDescription({ userId: 'u1', baseBody: 'hello world' });
    expect(result.description).toBe('hello world');
    expect(result.affiliateCount).toBe(0);
    expect(result.appliedNicheBoost).toBe(false);
  });

  it('appends footer with up to maxLinks canonical /r/:code shortlinks', async () => {
    stubLinks([
      { code: 'A', sub_id: null, offer_title: 'Alpha', product_url: 'https://a.example.com', niche: 'tech' },
      { code: 'B', sub_id: '7', offer_title: 'Beta', product_url: 'https://b.example.com', niche: 'tech' },
      { code: 'C', sub_id: null, offer_title: 'Gamma', product_url: 'https://c.example.com', niche: 'tech' },
      { code: 'D', sub_id: null, offer_title: 'Delta', product_url: 'https://d.example.com', niche: 'tech' },
    ]);
    const result = await buildVideoDescription({ userId: 'u1', baseBody: 'Watch this!', maxLinks: 3 });
    expect(result.affiliateCount).toBe(3);
    expect(result.description.startsWith('Watch this!')).toBe(true);
    expect(result.description).toContain('Alpha');
    expect(result.description).toContain('Beta');
    expect(result.description).toContain('Gamma');
    expect(result.description).not.toContain('Delta');
    expect(result.description).toContain(`${CANONICAL_APP_ORIGIN}/r/A`);
    expect(result.description).toContain(`${CANONICAL_APP_ORIGIN}/r/B`);
    expect(result.description).toContain(`${CANONICAL_APP_ORIGIN}/r/C`);
    expect(result.description).not.toContain('https://a.example.com');
  });

  it('boosts niche-matched offers to the top of the picks', async () => {
    stubLinks([
      { code: 'OFF', sub_id: null, offer_title: 'Off-niche', product_url: 'https://x.example.com', niche: 'gaming' },
      { code: 'MATCH1', sub_id: null, offer_title: 'Camera Bag', product_url: 'https://m1.example.com', niche: 'photography' },
      { code: 'MATCH2', sub_id: null, offer_title: 'Lens Kit', product_url: 'https://m2.example.com', niche: 'photography gear' },
    ]);
    const result = await buildVideoDescription({
      userId: 'u1',
      baseBody: 'Top photo tips',
      nicheHint: 'photography',
      maxLinks: 2,
    });
    expect(result.appliedNicheBoost).toBe(true);
    expect(result.links.map((l) => l.code)).toEqual(['MATCH1', 'MATCH2']);
    expect(result.description).not.toContain('Off-niche');
  });

  it('degrades gracefully when D1 throws or is unavailable', async () => {
    mockGetD1.mockRejectedValueOnce(new Error('D1 unavailable'));
    const errRes = await buildVideoDescription({ userId: 'u1', baseBody: 'Still valid' });
    expect(errRes.description).toBe('Still valid');
    expect(errRes.affiliateCount).toBe(0);

    mockGetD1.mockResolvedValueOnce(null);
    const nullRes = await buildVideoDescription({ userId: 'u1', baseBody: 'No DB' });
    expect(nullRes.description).toBe('No DB');
    expect(nullRes.affiliateCount).toBe(0);
  });

  it('clamps maxLinks between 1 and 5', async () => {
    stubLinks(
      Array.from({ length: 10 }).map((_, i) => ({
        code: `C${i}`,
        sub_id: null,
        offer_title: `Offer ${i}`,
        product_url: `https://o${i}.example.com`,
        niche: null,
      })),
    );
    const tooMany = await buildVideoDescription({ userId: 'u1', baseBody: '', maxLinks: 99 });
    expect(tooMany.affiliateCount).toBe(5);
    const tooFew = await buildVideoDescription({ userId: 'u1', baseBody: '', maxLinks: 0 });
    expect(tooFew.affiliateCount).toBe(1);
  });

  it('appends US FTC #ad disclosure for English locale and #QuảngCáo for Vietnamese locale', async () => {
    stubLinks([
      { code: 'US1', sub_id: null, offer_title: 'SaaS Tool', product_url: 'https://s.example.com', niche: 'saas' },
    ]);
    const usRes = await buildVideoDescription({ userId: 'u1', baseBody: 'Intro', locale: 'en', jurisdiction: 'US' });
    expect(usRes.description).toContain('#ad');
    expect(usRes.affiliateDisclosureEmitted).toBe(true);

    const vnRes = await buildVideoDescription({ userId: 'u1', baseBody: 'Giới thiệu', locale: 'vi', jurisdiction: 'VN' });
    expect(vnRes.description).toContain('#QuảngCáo');
    expect(vnRes.affiliateDisclosureEmitted).toBe(true);
  });

  it('omits prohibited crypto affiliate links when jurisdiction is VN', async () => {
    stubLinks([
      { code: 'CR1', sub_id: null, offer_title: 'Bitcoin Exchange', product_url: 'https://c.example.com', niche: 'crypto' },
    ]);
    const vnCrypto = await buildVideoDescription({
      userId: 'u1',
      baseBody: 'Bản tin thị trường',
      jurisdiction: 'VN',
      locale: 'vi',
    });
    expect(vnCrypto.affiliateCount).toBe(0);
    expect(vnCrypto.description).toBe('Bản tin thị trường');
    expect(vnCrypto.description).not.toContain('CR1');
  });
});
