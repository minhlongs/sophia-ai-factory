import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { signRenderCardUrl } from '@/seed/security/render-card-signature';

const capturedElements: unknown[] = [];

vi.mock('next/og', () => ({
  ImageResponse: class MockImageResponse extends Response {
    constructor(element: unknown, init?: { width?: number; height?: number; headers?: Record<string, string> }) {
      capturedElements.push(element);
      super(JSON.stringify({ rendered: Boolean(element), width: init?.width, height: init?.height }), {
        status: 200,
        headers: { 'Content-Type': 'image/png', ...(init?.headers ?? {}) },
      });
    }
  },
}));

import { GET } from '../route';

const TINY_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function serializeElement(el: unknown): string {
  return JSON.stringify(el);
}

describe('/api/render/card GET route', () => {
  const prevSecret = process.env.RENDER_CARD_SIGNING_SECRET;

  beforeEach(() => {
    process.env.RENDER_CARD_SIGNING_SECRET = 'test-render-card-secret-0123456789';
    capturedElements.length = 0;
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (prevSecret === undefined) delete process.env.RENDER_CARD_SIGNING_SECRET;
    else process.env.RENDER_CARD_SIGNING_SECRET = prevSecret;
  });

  it('rejects unsigned requests with 401', async () => {
    const req = new NextRequest('https://aff.mekongmind.com/api/render/card?type=ui_showcase');
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it('renders 60/40 split-screen ui_showcase with zoom=1|2, KOL portrait, and center-seam safe band in EN and VI', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(TINY_PNG, { status: 200, headers: { 'Content-Type': 'image/png' } })),
    );

    const signedEnZoom1 = await signRenderCardUrl('https://aff.mekongmind.com', {
      type: 'ui_showcase',
      title: 'ElevenLabs AI',
      domain: 'elevenlabs.io',
      ogImage: 'https://elevenlabs.io/cover.png',
      avatar: 'https://v3b.fal.media/files/creator.png',
      feature1: 'Studio AI Voices',
      feature2: 'Instant Dubbing',
      price: 'Free tier + $5/mo',
      zoom: '1',
      locale: 'en',
    });
    expect(signedEnZoom1).toBeTruthy();

    const resEn1 = await GET(new NextRequest(signedEnZoom1!));
    expect(resEn1.status).toBe(200);
    expect(await resEn1.json()).toMatchObject({ rendered: true, width: 1080, height: 1920 });
    const zoom1Tree = serializeElement(capturedElements[capturedElements.length - 1]);
    expect(zoom1Tree).toContain('"height":"1060px"');
    expect(zoom1Tree).toContain('"height":"170px"');
    expect(zoom1Tree).toContain('"height":"690px"');
    expect(zoom1Tree).toContain('LIVE UI');
    expect(zoom1Tree).toContain('CREATOR VERIFIED');
    expect(zoom1Tree).toContain('"objectPosition":"top center"');
    expect(zoom1Tree).not.toContain('scale(1.18)');

    const signedEnZoom2 = await signRenderCardUrl('https://aff.mekongmind.com', {
      type: 'ui_showcase',
      title: 'ElevenLabs AI',
      domain: 'elevenlabs.io',
      ogImage: 'https://elevenlabs.io/cover.png',
      avatar: 'https://v3b.fal.media/files/creator.png',
      feature1: 'Studio AI Voices',
      feature2: 'Instant Dubbing',
      price: 'Free tier + $5/mo',
      zoom: '2',
      locale: 'en',
    });
    const resEn2 = await GET(new NextRequest(signedEnZoom2!));
    expect(resEn2.status).toBe(200);
    const zoom2Tree = serializeElement(capturedElements[capturedElements.length - 1]);
    expect(zoom2Tree).toContain('"objectPosition":"center 38%"');
    expect(zoom2Tree).toContain('scale(1.18)');
    expect(zoom2Tree).toContain('Instant Dubbing');

    // VI workflow dashboard fallback (no ogImage, no avatar, zoom=2)
    const signedViFallback = await signRenderCardUrl('https://aff.mekongmind.com', {
      type: 'ui_showcase',
      title: 'ElevenLabs AI',
      domain: 'elevenlabs.io',
      feature1: 'Giọng đọc AI tự nhiên',
      feature2: 'Nhập mã VOICE22 tại bình luận đầu',
      price: 'Ưu đãi mã VOICE22',
      zoom: '2',
      locale: 'vi',
    });
    const resVi = await GET(new NextRequest(signedViFallback!));
    expect(resVi.status).toBe(200);
    const viTree = serializeElement(capturedElements[capturedElements.length - 1]);
    expect(viTree).toContain('GIAO DIỆN THẬT');
    expect(viTree).toContain('QUY TRÌNH THỰC CHIẾN');
    expect(viTree).toContain('scale(1.06)');
    expect(viTree).not.toContain('CREATOR VERIFIED');
  });

  it('falls back cleanly on oversize, non-image, HTTP-error, or private ogImage URLs', async () => {
    const fetchMock = vi
      .fn()
      // oversize content-length
      .mockResolvedValueOnce(
        new Response(TINY_PNG, {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(10 * 1024 * 1024) },
        }),
      )
      // disallowed SVG mime
      .mockResolvedValueOnce(
        new Response('<svg></svg>', { status: 200, headers: { 'Content-Type': 'image/svg+xml' } }),
      )
      // HTTP 404
      .mockResolvedValueOnce(new Response('Not found', { status: 404 }))
      // network error
      .mockRejectedValueOnce(new Error('timeout'));
    vi.stubGlobal('fetch', fetchMock);

    for (const [ogImage, avatar] of [
      ['https://cdn.example.com/huge.jpg', 'https://cdn.example.com/bad.svg'],
      ['https://cdn.example.com/missing.png', 'https://cdn.example.com/timeout.png'],
      ['http://127.0.0.1/private.png', 'https://169.254.169.254/meta'],
    ]) {
      const signed = await signRenderCardUrl('https://aff.mekongmind.com', {
        type: 'ui_showcase',
        title: 'Safe Fallback',
        ogImage,
        avatar,
      });
      const res = await GET(new NextRequest(signed!));
      expect(res.status).toBe(200);
    }
  });

  it('renders cta card (with and without coupon) and proof card with center-seam subtitle safe band', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(TINY_PNG, { status: 200, headers: { 'Content-Type': 'image/jpg' } })),
    );

    const ctaUrl = await signRenderCardUrl('https://aff.mekongmind.com', {
      type: 'cta',
      title: 'ElevenLabs AI',
      coupon: 'SOPHIA30',
      link: 'Link pinned in first comment & bio',
      caption: 'Link & code SOPHIA30 pinned in first comment',
      avatar: 'https://v3b.fal.media/files/creator.jpg',
      locale: 'en',
    });
    expect((await GET(new NextRequest(ctaUrl!))).status).toBe(200);
    const ctaTree = serializeElement(capturedElements[capturedElements.length - 1]);
    expect(ctaTree).toContain('SOPHIA30');
    expect(ctaTree).toContain('"height":"170px"');

    const ctaNoCouponViUrl = await signRenderCardUrl('https://aff.mekongmind.com', {
      type: 'cta',
      title: 'ElevenLabs AI',
      link: 'Link ghim ở bình luận đầu & bio',
      locale: 'vi',
    });
    expect((await GET(new NextRequest(ctaNoCouponViUrl!))).status).toBe(200);
    const ctaNoCouponTree = serializeElement(capturedElements[capturedElements.length - 1]);
    expect(ctaNoCouponTree).toContain('LINK ĐỐI TÁC CHÍNH THỨC');
    expect(ctaNoCouponTree).toContain('"height":"170px"');

    const proofUrl = await signRenderCardUrl('https://aff.mekongmind.com', {
      type: 'proof',
      title: 'Linear App',
      category: 'B2B SaaS',
      metric1: '2x faster triage',
      metric2: '12 hrs/week saved',
      metric3: '$8/seat/mo',
      caption: 'Verified ROI',
      locale: 'vi',
    });
    expect((await GET(new NextRequest(proofUrl!))).status).toBe(200);
    const proofTree = serializeElement(capturedElements[capturedElements.length - 1]);
    expect(proofTree).toContain('CHỨNG THỰC ROI');
    expect(proofTree).toContain('"height":"170px"');
  });

  it('renders native 1920x1080 widescreen cards when aspectRatio=16:9 for ui_showcase, cta, and proof', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(TINY_PNG, { status: 200, headers: { 'Content-Type': 'image/png' } })),
    );

    for (const fields of [
      {
        type: 'ui_showcase',
        title: 'ElevenLabs 16:9',
        domain: 'elevenlabs.io',
        ogImage: 'https://cdn.example.com/screen.png',
        aspectRatio: '16:9',
        locale: 'vi',
      },
      {
        type: 'cta',
        title: 'ElevenLabs 16:9',
        coupon: 'SOPHIA30',
        aspectRatio: '16:9',
        locale: 'en',
      },
      {
        type: 'proof',
        title: 'Linear 16:9',
        metric1: '3x faster sprints',
        aspectRatio: '16:9',
        locale: 'en',
      },
    ]) {
      const signed = await signRenderCardUrl('https://aff.mekongmind.com', fields);
      const res = await GET(new NextRequest(signed!));
      expect(res.status).toBe(200);
      const tree = serializeElement(capturedElements[capturedElements.length - 1]);
      expect(tree).toContain('"width":"1920px"');
      expect(tree).toContain('"height":"1080px"');
    }
  });
});
