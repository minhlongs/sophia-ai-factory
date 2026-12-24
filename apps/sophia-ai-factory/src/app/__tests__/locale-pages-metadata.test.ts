import { describe, expect, it, vi } from 'vitest';
import { getDefaultPublicOrigin } from '@/seed/domain';

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) =>
    key === 'title' ? 'Blueprint Marketplace' : 'Discover creator video blueprints',
  ),
}));

import { generateMetadata as generateBlogMetadata } from '@/app/[locale]/blog/page';
import { generateMetadata as generateMarketplaceMetadata } from '@/app/[locale]/marketplace/page';
import { generateMetadata as generatePricingMetadata } from '@/app/[locale]/pricing/page';
import { generateMetadata as generateFeaturesMetadata } from '@/app/[locale]/features/page';

describe('Public locale pages SEO metadata (canonical, hreflang, OG, Twitter)', () => {
  const origin = getDefaultPublicOrigin();

  it('generates complete canonical, hreflang, RSS, OG, and Twitter metadata for /blog', async () => {
    const viMeta = await generateBlogMetadata({ params: Promise.resolve({ locale: 'vi' }) });
    expect(viMeta.alternates?.canonical).toBe(`${origin}/vi/blog`);
    expect(viMeta.alternates?.languages).toEqual({
      vi: `${origin}/vi/blog`,
      en: `${origin}/en/blog`,
      'x-default': `${origin}/vi/blog`,
    });
    expect(viMeta.alternates?.types).toEqual({
      'application/rss+xml': '/blog/feed.xml',
    });
    expect(viMeta.openGraph?.url).toBe(`${origin}/vi/blog`);
    expect(viMeta.openGraph?.title).toBeTruthy();
    expect(viMeta.twitter?.title).toBeTruthy();

    const enMeta = await generateBlogMetadata({ params: Promise.resolve({ locale: 'en' }) });
    expect(enMeta.alternates?.canonical).toBe(`${origin}/en/blog`);
    expect(enMeta.openGraph?.url).toBe(`${origin}/en/blog`);
  });

  it('generates complete canonical, hreflang, OG, and Twitter metadata for /marketplace', async () => {
    const meta = await generateMarketplaceMetadata({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({}),
    });

    expect(meta.alternates?.canonical).toBe(`${origin}/en/marketplace`);
    expect(meta.alternates?.languages).toEqual({
      vi: `${origin}/vi/marketplace`,
      en: `${origin}/en/marketplace`,
      'x-default': `${origin}/vi/marketplace`,
    });
    expect(meta.openGraph?.url).toBe(`${origin}/en/marketplace`);
    expect(meta.openGraph?.title).toContain('Sophia AI Factory');
    expect(meta.twitter?.title).toContain('Sophia AI Factory');
  });

  it('generates complete canonical, hreflang with x-default, OG, and Twitter metadata for /pricing', async () => {
    const meta = await generatePricingMetadata({ params: Promise.resolve({ locale: 'vi' }) });

    expect(meta.alternates?.canonical).toBe(`${origin}/vi/pricing`);
    expect(meta.alternates?.languages).toEqual({
      vi: `${origin}/vi/pricing`,
      en: `${origin}/en/pricing`,
      'x-default': `${origin}/vi/pricing`,
    });
    expect(meta.openGraph?.url).toBe(`${origin}/vi/pricing`);
    expect(meta.openGraph?.title).toBeTruthy();
    expect(meta.twitter?.title).toBeTruthy();
  });

  it('generates complete canonical, hreflang with x-default, OG, and Twitter metadata for /features', async () => {
    const meta = await generateFeaturesMetadata({ params: Promise.resolve({ locale: 'en' }) });

    expect(meta.alternates?.canonical).toBe(`${origin}/en/features`);
    expect(meta.alternates?.languages).toEqual({
      vi: `${origin}/vi/features`,
      en: `${origin}/en/features`,
      'x-default': `${origin}/vi/features`,
    });
    expect(meta.openGraph?.url).toBe(`${origin}/en/features`);
    expect(meta.openGraph?.title).toBeTruthy();
    expect(meta.twitter?.title).toBeTruthy();
  });
});
