import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MarketplaceCard } from './marketplace-card';
import type { MarketplaceTemplate } from './types';

const BASE_ITEM: MarketplaceTemplate = {
  id: 'tpl-1',
  templateId: 'tpl-1',
  name: 'Viral Hook </script><script>alert(1)</script> & More',
  category: 'shorts',
  priceCents: 2900,
  tags: ['tiktok'],
  totalSales: 42,
  totalRevenueCents: 121800,
  ratingAvg: 4.8,
  ratingCount: 12,
  publishedAt: '2026-12-01T00:00:00Z',
  previewMd: 'Preview </script><img src=x onerror=alert(2)>',
  demoVideoUrl: null,
  authorUserId: 'usr_123456',
  authorBrandName: 'Acme </script> Studio',
  authorLogoUrl: null,
};

describe('MarketplaceCard JSON-LD security & hydration (D5-06)', () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    cleanup();
    if (originalAppUrl === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
    }
  });

  it('escapes </script> and angle brackets in JSON-LD while remaining valid JSON', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://sophia.example.com';
    const { container } = render(<MarketplaceCard item={BASE_ITEM} t={(k) => k} />);
    const scriptEl = container.querySelector('script[type="application/ld+json"]');
    expect(scriptEl).not.toBeNull();

    const rawJsonLd = scriptEl?.innerHTML ?? '';
    expect(rawJsonLd).not.toContain('</script>');
    expect(rawJsonLd).not.toContain('<script>');
    expect(rawJsonLd).toContain('\\u003c/script\\u003e');

    const parsed = JSON.parse(rawJsonLd) as {
      name: string;
      description: string;
      offers: { url: string };
    };
    expect(parsed.name).toBe(BASE_ITEM.name);
    expect(parsed.offers.url).toBe('https://sophia.example.com/marketplace/tpl-1');
  });

  it('uses deterministic empty prefix instead of window.location.origin when NEXT_PUBLIC_APP_URL is unset', () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    const { container } = render(<MarketplaceCard item={BASE_ITEM} t={(k) => k} />);
    const scriptEl = container.querySelector('script[type="application/ld+json"]');
    const parsed = JSON.parse(scriptEl?.innerHTML ?? '{}') as { offers: { url: string } };
    expect(parsed.offers.url).toBe('/marketplace/tpl-1');
  });
});
