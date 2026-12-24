import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockRecordClick = vi.fn();

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
}));

vi.mock('@/land/tracking/edge-link', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/land/tracking/edge-link')>();
  return {
    ...actual,
    recordClick: (...args: unknown[]) => mockRecordClick(...args),
  };
});

import { GET } from '../route';
import { renderCouponMicroBridgeHtml } from '../coupon-micro-bridge-html';

describe('GET /api/track/[id]', () => {
  beforeEach(() => {
    mockRecordClick.mockReset();
  });

  it('returns 400 for invalid link ID length', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/api/track/short');
    const res = await GET(req, { params: Promise.resolve({ id: 'short' }) });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Invalid link ID' });
  });

  it('returns 302 redirect for standard desktop browser even when coupon is present', async () => {
    mockRecordClick.mockResolvedValueOnce(
      'https://elevenlabs.io/?fpr=sophia&coupon=VOICE22&sub_id=Ab12Cd34.clk_123456789012',
    );

    const req = new NextRequest('https://aff.mekongmind.com/api/track/Ab12Cd34', {
      headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/126.0' },
    });
    const res = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(
      'https://elevenlabs.io/?fpr=sophia&coupon=VOICE22&sub_id=Ab12Cd34.clk_123456789012',
    );
  });

  it('returns 200 <4KB CSP-clean Coupon Micro-Bridge HTML with zero scripts when x-nonce is absent', async () => {
    mockRecordClick.mockResolvedValueOnce(
      'https://elevenlabs.io/?fpr=sophia&coupon=VOICE22&sub_id=Ab12Cd34.clk_123456789012',
    );

    const req = new NextRequest('https://aff.mekongmind.com/api/track/Ab12Cd34', {
      headers: {
        'user-agent': 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 BytedanceWebview/d8a21c6',
        'accept-language': 'vi-VN,vi;q=0.9',
      },
    });
    const res = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('private, no-store');

    const html = await res.text();
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(4096);
    expect(html).toContain('VOICE22');
    expect(html).toContain('Tiếp tục tới trang ưu đãi chính thức');
    expect(html).toContain('<meta name="robots" content="noindex,nofollow">');
    expect(html).toContain('<meta http-equiv="refresh" content="2;url=https://elevenlabs.io/?fpr=sophia&amp;coupon=VOICE22&amp;sub_id=Ab12Cd34.clk_123456789012">');
    expect(html).not.toContain('<script');
  });

  it('attaches nonced clipboard script only when valid hex x-csp-nonce header is present and ignores spoofed x-nonce', async () => {
    const validNonce = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    mockRecordClick.mockResolvedValueOnce(
      'https://partner.io/deal?promo=SOPHIA30&sub_id=Ab12Cd34.clk_123456789012',
    );

    const req = new NextRequest('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=1', {
      headers: {
        'user-agent': 'Mozilla/5.0 Chrome/126.0',
        'accept-language': 'en-US,en;q=0.9',
        'x-csp-nonce': validNonce,
      },
    });
    const res = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');

    const html = await res.text();
    expect(Buffer.byteLength(html, 'utf8')).toBeLessThan(4096);
    expect(html).toContain(`nonce="${validNonce}"`);
    expect(html).toContain('Continue to official offer');
    expect(html).toContain('SOPHIA30');

    // Spoofed x-nonce without middleware x-csp-nonce must emit zero <script> tags
    mockRecordClick.mockResolvedValueOnce('https://partner.io/deal?promo=SOPHIA30');
    const spoofedReq = new NextRequest('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=1', {
      headers: {
        'user-agent': 'Mozilla/5.0 Chrome/126.0',
        'x-nonce': validNonce,
      },
    });
    const spoofedRes = await GET(spoofedReq, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(spoofedRes.status).toBe(200);
    expect(await spoofedRes.text()).not.toContain('<script');
  });

  it('omits script tag when x-csp-nonce header is malformed or non-hex', async () => {
    mockRecordClick.mockResolvedValueOnce('https://partner.io/deal?coupon=VOICE22');

    const req = new NextRequest('https://aff.mekongmind.com/api/track/Ab12Cd34?bridge=1', {
      headers: {
        'user-agent': 'Mozilla/5.0 Chrome/126.0',
        'x-csp-nonce': 'invalid-nonce" onclick="alert(1)',
      },
    });
    const res = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).not.toContain('<script');
  });

  it('maps Link inactive to 410, Link not found to 404, and unexpected errors to 404', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/api/track/Ab12Cd34');

    mockRecordClick.mockRejectedValueOnce(new Error('Link inactive'));
    const gone = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(gone.status).toBe(410);

    mockRecordClick.mockRejectedValueOnce(new Error('Link not found'));
    const notFound = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(notFound.status).toBe(404);

    mockRecordClick.mockRejectedValueOnce(new Error('D1_TIMEOUT'));
    const fallback = await GET(req, { params: Promise.resolve({ id: 'Ab12Cd34' }) });
    expect(fallback.status).toBe(404);
  });
});

describe('renderCouponMicroBridgeHtml security escaping', () => {
  it('escapes HTML special characters in destinationUrl and coupon and rejects non-HTTP(S) URLs', () => {
    const html = renderCouponMicroBridgeHtml({
      destinationUrl: 'https://partner.io/go?a=1&b=2&note="hi"<tag>\'x\'',
      coupon: 'X99<"\'&>',
      locale: 'en',
    });

    expect(html).not.toContain('<tag>');
    expect(html).not.toContain('X99<');
    expect(html).toContain('X99&lt;&quot;&#39;&amp;&gt;');
    expect(html).not.toContain('<script');

    expect(() =>
      renderCouponMicroBridgeHtml({
        destinationUrl: 'javascript:alert(1)',
        coupon: 'VOICE22',
        locale: 'en',
      }),
    ).toThrow('Invalid destination URL');
  });
});
