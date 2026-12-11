import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('@/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import ProgrammaticComparisonPage from '../page';

describe('ProgrammaticComparisonPage', () => {
  it('renders curated Vietnamese comparison with TL;DR bullets and JSON-LD', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'vi', slug: 'sophia-vs-heygen-saas' }),
    });
    const { container } = render(jsx);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Sophia AI Factory vs HeyGen SaaS: Chọn Nhà Máy BYOK/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText('SO SÁNH MINH BẠCH • 2026')).toBeTruthy();
    expect(screen.getByText('Tóm Tắt Nhanh (TL;DR)')).toBeTruthy();
    expect(
      screen.getByText(/Sophia AI Factory khác gì HeyGen SaaS cho team affiliate/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Chạy Thử Pilot Ngay/i }).getAttribute('href')).toBe(
      '/register',
    );
    expect(screen.getByRole('link', { name: /Xem Xưởng 34 Động Cơ AI/i }).getAttribute('href')).toBe(
      '/dashboard/engines',
    );

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const jsonLd = JSON.parse(script?.textContent ?? '{}') as {
      '@context': string;
      '@graph': Array<{ '@type': string; name?: string }>;
    };
    expect(jsonLd['@context']).toBe('https://schema.org');
    expect(jsonLd['@graph']).toHaveLength(2);
    expect(jsonLd['@graph'][0]['@type']).toBe('SoftwareApplication');
    expect(jsonLd['@graph'][1]['@type']).toBe('FAQPage');
  });

  it('renders curated English comparison with TL;DR bullets', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: 'sophia-vs-invideo' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Sophia AI Factory vs InVideo: Single-Clip Prompt Editor/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText('VERIFIED COMPARISON • 2026')).toBeTruthy();
    expect(screen.getByText('Executive Summary (TL;DR)')).toBeTruthy();
    expect(
      screen.getByText(/Why do affiliate channel owners switch from InVideo/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Launch Free Pilot Now/i }).getAttribute('href')).toBe(
      '/register',
    );
  });

  it('renders programmatic comparison without TL;DR in English', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: 'bybit-pro-vs-okx-exchange' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Bybit Pro vs Okx Exchange' }),
    ).toBeTruthy();
    expect(screen.queryByText('Executive Summary (TL;DR)')).toBeNull();
    expect(
      screen.getByText(/Which offers better fee efficiency in 2026: Bybit Pro or Okx Exchange/i),
    ).toBeTruthy();
  });

  it('renders programmatic comparison in Vietnamese and sanitizes special characters', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'vi', slug: 'binance!!-vs-kucoin??' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Binance vs Kucoin' }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Binance hay Kucoin tối ưu phí hơn trong năm 2026/i),
    ).toBeTruthy();
  });

  it('falls back to default pair names when slug is empty or malformed and resists prototype keys', async () => {
    const jsxEmpty = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: '!!!' }),
    });
    const { unmount } = render(jsxEmpty);
    expect(screen.getByRole('heading', { level: 1, name: 'Bybit vs Okx' })).toBeTruthy();
    unmount();

    const jsxProto = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: 'constructor' }),
    });
    render(jsxProto);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Constructor vs Okx' }),
    ).toBeTruthy();
  });
});
