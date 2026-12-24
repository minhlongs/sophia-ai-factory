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

import GeoBestCategoryPage from '../page';
import { GET as getBestMd } from '../md/route';

describe('GeoBestCategoryPage (/[locale]/best/[category])', () => {
  it('renders Vietnamese AI video roundup with ranked entries, coupon badges, and ItemList JSON-LD', async () => {
    const jsx = await GeoBestCategoryPage({
      params: Promise.resolve({ locale: 'vi', category: 'ai-video-tools' }),
    });
    const { container } = render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Top Công Cụ Video AI Tốt Nhất 2026/i }),
    ).toBeTruthy();
    expect(screen.getByText('#1')).toBeTruthy();
    expect(screen.getByText('OPUS25')).toBeTruthy();

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    expect(script?.textContent).toContain('ItemList');
    expect(script?.textContent).toContain('FAQPage');
  });

  it('renders English automation roundup with creator track code and direct intent', async () => {
    const jsx = await GeoBestCategoryPage({
      params: Promise.resolve({ locale: 'en', category: 'automation-tools' }),
      searchParams: Promise.resolve({ track: 'Ab12Cd34', intent: 'direct' }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Best SaaS Workflow Automation Tools in 2026/i }),
    ).toBeTruthy();
    const makeCta = screen.getByRole('link', { name: /Visit Make\.com via Verified Partner Link/i });
    expect(makeCta.getAttribute('href')).toBe('/api/track/Ab12Cd34?intent=direct');
  });

  it('renders fallback category and handles array/empty searchParams cleanly', async () => {
    const jsx = await GeoBestCategoryPage({
      params: Promise.resolve({ locale: 'en', category: 'custom-category' }),
      searchParams: Promise.resolve({ track: [], intent: ['direct'] }),
    });
    render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Best Custom Category in 2026/i }),
    ).toBeTruthy();
  });
});

describe('GET /[locale]/best/[category]/md', () => {
  it('returns public cached markdown in Vietnamese', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/vi/best/ai-video-tools/md');
    const res = await getBestMd(req, {
      params: Promise.resolve({ locale: 'vi', category: 'ai-video-tools' }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    const body = await res.text();
    expect(body).toContain('#ad');
    expect(body).toContain('| Rank | Tool |');
  });

  it('returns private no-store markdown when ?track is provided and handles plain Request fallback', async () => {
    const reqTracked = new NextRequest(
      'https://aff.mekongmind.com/en/best/creator-tools/md?track=Xy89Za01&intent=direct',
    );
    const resTracked = await getBestMd(reqTracked, {
      params: Promise.resolve({ locale: 'en', category: 'creator-tools' }),
    });
    expect(resTracked.headers.get('cache-control')).toBe('private, no-store');
    expect(await resTracked.text()).toContain('/api/track/Xy89Za01?intent=direct');

    const reqFallback = {
      url: 'https://aff.mekongmind.com/en/best/dev-tools/md',
    } as unknown as NextRequest;
    const resFallback = await getBestMd(reqFallback, {
      params: Promise.resolve({ locale: 'en', category: 'dev-tools' }),
    });
    expect(resFallback.status).toBe(200);
    expect(await resFallback.text()).toContain('Cursor');
  });
});
