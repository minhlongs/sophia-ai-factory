import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  SolutionPage,
  generateMetadata,
  generateStaticParams,
} from '../solution-page-view';

const notFoundMock = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});

vi.mock('next/navigation', () => ({
  notFound: () => notFoundMock(),
}));

vi.mock('@/forest/solutions/solution-interactive-sections', () => ({
  SolutionInteractiveSections: () => <div data-testid="interactive-sections" />,
}));

describe('SolutionPage (#450 checkout CTA query contract)', () => {
  beforeEach(() => {
    notFoundMock.mockClear();
  });

  it('generates localized static params for en and vi', async () => {
    const params = await generateStaticParams();
    expect(params.length).toBeGreaterThan(0);
    expect(params.some((p) => p.locale === 'en')).toBe(true);
    expect(params.some((p) => p.locale === 'vi')).toBe(true);
  });

  it('generates metadata for en, vi, and returns empty object when slug is missing', async () => {
    const empty = await generateMetadata({
      params: Promise.resolve({ locale: 'en', 'use-case': '' }),
    });
    expect(empty).toEqual({});

    const enMeta = await generateMetadata({
      params: Promise.resolve({ locale: 'en', 'use-case': 'ecommerce' }),
    });
    expect(String(enMeta.title)).toContain('Sophia AI Factory');
    expect(enMeta.openGraph?.locale).toBe('en_US');

    const viMeta = await generateMetadata({
      params: Promise.resolve({ locale: 'vi', useCase: 'ecommerce' }),
    });
    expect(String(viMeta.title)).toContain('Giải Pháp Video AI');
    expect(viMeta.openGraph?.locale).toBe('vi_VN');
  });

  it('renders localized /en/checkout?tier=BASIC&promo=SOLO100 CTA link', async () => {
    const element = await SolutionPage({
      params: Promise.resolve({ locale: 'en', 'use-case': 'ecommerce' }),
    });
    render(element);

    const cta = screen.getByRole('link', { name: /Claim \$100 OFF with SOLO100/i });
    expect(cta.getAttribute('href')).toBe('/en/checkout?tier=BASIC&promo=SOLO100');
  });

  it('renders localized /vi/checkout?tier=BASIC&promo=SOLO100 CTA link', async () => {
    const element = await SolutionPage({
      params: Promise.resolve({ locale: 'vi', useCase: 'ecommerce' }),
    });
    render(element);

    const cta = screen.getByRole('link', { name: /Đăng ký ngay/i });
    expect(cta.getAttribute('href')).toBe('/vi/checkout?tier=BASIC&promo=SOLO100');
  });

  it('calls notFound when use-case slug is missing', async () => {
    await expect(
      SolutionPage({
        params: Promise.resolve({ locale: 'en', 'use-case': '' }),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });
});
