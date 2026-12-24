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

import GeoReviewPage from '../page';
import { GET as getReviewMd } from '../md/route';

describe('GeoReviewPage (/[locale]/review/[slug])', () => {
  it('renders Vietnamese verified review with coupon code, modeled scenarios, and JSON-LD', async () => {
    const jsx = await GeoReviewPage({
      params: Promise.resolve({ locale: 'vi', slug: 'opusclip' }),
    });
    const { container } = render(jsx);

    expect(
      screen.getByRole('heading', { level: 1, name: /Đánh Giá OpusClip \(2026\)/i }),
    ).toBeTruthy();
    expect(screen.getByText('OPUS25')).toBeTruthy();
    expect(screen.getByText(/ĐÁNH GIÁ SAAS TRỰC TIẾP • 2026/i)).toBeTruthy();
    expect(screen.getByText(/zai handoff push-sophia/i)).toBeTruthy();

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    expect(script?.textContent).toContain('SoftwareApplication');
    expect(script?.textContent).toContain('FAQPage');
  });

  it('renders English review with creator track code array and direct bypass CTA', async () => {
    const jsx = await GeoReviewPage({
      params: Promise.resolve({ locale: 'en', slug: 'heygen' }),
      searchParams: Promise.resolve({ track: ['Ab12Cd34'], intent: ['direct'] }),
    });
    render(jsx);

    expect(screen.getByRole('heading', { level: 1, name: /HeyGen Review \(2026\)/i })).toBeTruthy();
    expect(screen.getByText('track:Ab12Cd34')).toBeTruthy();
    const cta = screen.getByRole('link', { name: /Visit HeyGen via Verified Partner Link/i });
    expect(cta.getAttribute('href')).toBe('/api/track/Ab12Cd34?intent=direct');
  });

  it('handles unknown slug and empty array searchParams safely without external synthesis', async () => {
    const jsx = await GeoReviewPage({
      params: Promise.resolve({ locale: 'en', slug: 'unlisted-tool' }),
      searchParams: Promise.resolve({ track: [], intent: [] }),
    });
    render(jsx);

    const cta = screen.getByRole('link', { name: /Visit Official Unlisted Tool Website/i });
    expect(cta.getAttribute('href')).toBe('/best/ai-video-tools');
  });
});

describe('GET /[locale]/review/[slug]/md', () => {
  it('returns public cached markdown for unauthenticated crawlers in Vietnamese', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/vi/review/opusclip/md');
    const res = await getReviewMd(req, {
      params: Promise.resolve({ locale: 'vi', slug: 'opusclip' }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');

    const body = await res.text();
    expect(body).toContain('# Đánh Giá OpusClip');
    expect(body).toContain('#ad');
    expect(body).toContain('OPUS25');
  });

  it('returns private no-store markdown with direct tracking link when ?track & ?intent=direct are set', async () => {
    const req = new NextRequest(
      'https://aff.mekongmind.com/en/review/opusclip/md?track=Ab12Cd34&intent=direct',
    );
    const res = await getReviewMd(req, {
      params: Promise.resolve({ locale: 'en', slug: 'opusclip' }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    const body = await res.text();
    expect(body).toContain('/api/track/Ab12Cd34?intent=direct');
  });

  it('falls back to request.url when nextUrl is absent', async () => {
    const req = { url: 'https://aff.mekongmind.com/en/review/elevenlabs/md' } as unknown as NextRequest;
    const res = await getReviewMd(req, {
      params: Promise.resolve({ locale: 'en', slug: 'elevenlabs' }),
    });

    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('ElevenLabs Review');
  });
});
