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

import GeoDealsNichePage from '../page';
import { GET as getDealsMd } from '../md/route';

describe('GeoDealsNichePage (/[locale]/deals/[niche])', () => {
  it('renders Vietnamese AI video deals with coupon codes, 1-hop badges, and ItemList JSON-LD', async () => {
    const jsx = await GeoDealsNichePage({
      params: Promise.resolve({ locale: 'vi', niche: 'ai-video' }),
    });
    const { container } = render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Ưu Đãi Công Cụ Video AI & Giọng Nói 2026/i }),
    ).toBeTruthy();
    expect(screen.getByText('OPUS25')).toBeTruthy();
    expect(screen.getAllByText('Hỗ trợ 1-Hop Direct').length).toBeGreaterThanOrEqual(1);

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    expect(script?.textContent).toContain('ItemList');
    expect(script?.textContent).toContain('FAQPage');
  });

  it('renders English B2B SaaS deals with creator track code and direct bypass CTA', async () => {
    const jsx = await GeoDealsNichePage({
      params: Promise.resolve({ locale: 'en', niche: 'b2b-saas' }),
      searchParams: Promise.resolve({ track: 'Ab12Cd34', intent: 'direct' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Verified B2B SaaS, Automation & Sales Deals/i }),
    ).toBeTruthy();
    const makeCta = screen.getByRole('link', { name: /Visit Make\.com via Verified Partner Link/i });
    expect(makeCta.getAttribute('href')).toBe('/api/track/Ab12Cd34?intent=direct');
  });

  it('renders custom fallback niche and handles array/empty searchParams cleanly', async () => {
    const jsx = await GeoDealsNichePage({
      params: Promise.resolve({ locale: 'en', niche: 'custom-niche' }),
      searchParams: Promise.resolve({ track: [], intent: ['direct'] }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Verified Custom Niche SaaS Deals \(2026\)/i }),
    ).toBeTruthy();
  });
});

describe('GET /[locale]/deals/[niche]/md', () => {
  it('returns public cached markdown in Vietnamese', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/vi/deals/ai-video/md');
    const res = await getDealsMd(req, {
      params: Promise.resolve({ locale: 'vi', niche: 'ai-video' }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    const body = await res.text();
    expect(body).toContain('#ad');
    expect(body).toContain('| Brand | Starting Price |');
  });

  it('returns private no-store markdown with ?track and handles plain Request fallback', async () => {
    const reqTracked = new NextRequest(
      'https://aff.mekongmind.com/en/deals/creator-tools/md?track=Ab12Cd34&intent=direct',
    );
    const resTracked = await getDealsMd(reqTracked, {
      params: Promise.resolve({ locale: 'en', niche: 'creator-tools' }),
    });
    expect(resTracked.headers.get('cache-control')).toBe('private, no-store');
    expect(await resTracked.text()).toContain('/api/track/Ab12Cd34?intent=direct');

    const reqFallback = {
      url: 'https://aff.mekongmind.com/en/deals/b2b-saas/md',
    } as unknown as NextRequest;
    const resFallback = await getDealsMd(reqFallback, {
      params: Promise.resolve({ locale: 'en', niche: 'b2b-saas' }),
    });
    expect(resFallback.status).toBe(200);
    expect(await resFallback.text()).toContain('Apollo.io');
  });
});
