import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { NextRequest } from 'next/server';

vi.mock('@/navigation', () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import ProgrammaticComparisonPage from '../page';
import { GET as getCompareMd } from '../md/route';

describe('ProgrammaticComparisonPage', () => {
  it('renders curated Vietnamese comparison with TL;DR bullets and JSON-LD', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'vi', slug: 'sophia-vs-heygen-saas' }),
    });
    const { container } = render(jsx);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Sophia AI Factory vs HeyGen SaaS \(2027\)/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText('SO SÁNH MINH BẠCH • 2026')).toBeTruthy();
    expect(screen.getByText('Tóm Tắt Nhanh (TL;DR)')).toBeTruthy();
    expect(
      screen.getByText(/Sophia AI Factory khác gì HeyGen SaaS cho đội ngũ B2B SaaS affiliate/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Chạy Thử Pilot Ngay/i }).getAttribute('href')).toBe(
      '/register',
    );
    expect(screen.getByRole('link', { name: /Xem Xưởng 34 Động Cơ AI/i }).getAttribute('href')).toBe(
      '/video-studio',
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
        name: /Sophia AI Factory vs InVideo \(2027\)/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText('VERIFIED COMPARISON • 2026')).toBeTruthy();
    expect(screen.getByText('Executive Summary (TL;DR)')).toBeTruthy();
    expect(
      screen.getByText(/Why do SaaS affiliate teams switch from InVideo/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /Launch Free Pilot Now/i }).getAttribute('href')).toBe(
      '/register',
    );
  });

  it('renders programmatic Direct-Brand SaaS comparison without TL;DR in English', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: 'opusclip-vs-descript' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: 'OpusClip vs Descript' }),
    ).toBeTruthy();
    expect(screen.queryByText('Executive Summary (TL;DR)')).toBeNull();
    expect(
      screen.getByText(/Which SaaS tool fits better in 2026: OpusClip or Descript/i),
    ).toBeTruthy();
  });

  it('renders programmatic comparison in Vietnamese and sanitizes special characters', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'vi', slug: 'heygen!!-vs-synthesia??' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: 'HeyGen vs Synthesia' }),
    ).toBeTruthy();
    expect(
      screen.getByText(/HeyGen hay Synthesia phù hợp hơn cho quy trình SaaS năm 2026/i),
    ).toBeTruthy();
  });

  it('falls back to Direct-Brand SaaS pair when slug is empty or malformed and resists prototype keys', async () => {
    const jsxEmpty = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: '!!!' }),
    });
    const { unmount } = render(jsxEmpty);
    expect(screen.getByRole('heading', { level: 1, name: 'OpusClip vs HeyGen' })).toBeTruthy();
    unmount();

    const jsxProto = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'en', slug: 'constructor' }),
      searchParams: Promise.resolve({ track: ['Ab12Cd34'], intent: ['direct'] }),
    });
    render(jsxProto);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Constructor vs HeyGen' }),
    ).toBeTruthy();
    const heygenCta = screen.getByRole('link', { name: /Visit HeyGen via Verified Partner Link/i });
    expect(heygenCta.getAttribute('href')).toBe('/api/track/Ab12Cd34?intent=direct');
  });

  it('handles empty array searchParams and serves GET /[locale]/compare/[slug]/md', async () => {
    const jsx = await ProgrammaticComparisonPage({
      params: Promise.resolve({ locale: 'vi', slug: 'byok-vs-credit-subscriptions' }),
      searchParams: Promise.resolve({ track: [], intent: [] }),
    });
    render(jsx);
    expect(screen.getByText(/BYOK \(1-Key \$10 FAL_KEY\) vs Gói Thuê Bao Credit/i)).toBeTruthy();

    const reqPublic = new NextRequest(
      'https://aff.mekongmind.com/vi/compare/sophia-vs-heygen-saas/md',
    );
    const resPublic = await getCompareMd(reqPublic, {
      params: Promise.resolve({ locale: 'vi', slug: 'sophia-vs-heygen-saas' }),
    });
    expect(resPublic.status).toBe(200);
    expect(resPublic.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(resPublic.headers.get('cache-control')).toBe('public, max-age=300');
    expect(await resPublic.text()).toContain('Executive Summary (TL;DR)');

    const reqTracked = new NextRequest(
      'https://aff.mekongmind.com/en/compare/opusclip-vs-descript/md?track=Ab12Cd34&intent=direct',
    );
    const resTracked = await getCompareMd(reqTracked, {
      params: Promise.resolve({ locale: 'en', slug: 'opusclip-vs-descript' }),
    });
    expect(resTracked.headers.get('cache-control')).toBe('private, no-store');
    expect(await resTracked.text()).toContain('/api/track/Ab12Cd34?intent=direct');

    const reqFallback = {
      url: 'https://aff.mekongmind.com/en/compare/heygen-vs-synthesia/md',
    } as unknown as NextRequest;
    const resFallback = await getCompareMd(reqFallback, {
      params: Promise.resolve({ locale: 'en', slug: 'heygen-vs-synthesia' }),
    });
    expect(resFallback.status).toBe(200);
    expect(await resFallback.text()).toContain('HeyGen vs Synthesia');
  });
});
