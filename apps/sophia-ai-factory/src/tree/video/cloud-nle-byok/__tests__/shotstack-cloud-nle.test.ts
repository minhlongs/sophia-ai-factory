import { describe, it, expect, vi } from 'vitest';
import {
  SHOTSTACK_PROD_RENDER_ENDPOINT,
  SHOTSTACK_STAGE_RENDER_ENDPOINT,
  compileShotstackCommercialAdPayload,
  submitShotstackRenderJob,
  pollShotstackRenderOnce,
} from '../index';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('shotstack-timeline-compiler', () => {
  it('escapes HTML XSS, strips raw URLs, prevents caption/CTA overlap, and wires 4 tracks + BGM', () => {
    const payload = compileShotstackCommercialAdPayload({
      durationSec: 15,
      hookArollUrl: 'https://cdn.example.com/hook.mp4',
      hookDurationSec: 3,
      midDemoVideoUrl: 'https://cdn.example.com/scroll-demo.mp4',
      midPipKolVideoUrl: 'https://cdn.example.com/kol-pip.mp4',
      ctaArollUrl: 'https://cdn.example.com/cta.mp4',
      ctaDurationSec: 4,
      voiceoverUrl: 'https://cdn.example.com/vo.mp3',
      bgmUrl: 'https://cdn.example.com/bgm.mp3',
      productName: '<script>alert(1)</script> Linear https://evil.test/ref',
      vanityCoupon: 'SOPHIA30 /api/track/click?id=9',
      captionCues: [
        { text: 'Build faster shipping apps every single day https://spam.io', startSec: 0.5, lengthSec: 2.5 },
        { text: '   https://only-url.test   ', startSec: 3.5, lengthSec: 1 },
        { text: 'Bad NaN cue', startSec: Number.NaN, lengthSec: 2 },
        { text: 'Overlaps CTA window start', startSec: 10.5, lengthSec: 3 },
        { text: 'Inside final CTA toast', startSec: 12.2, lengthSec: 2 },
      ],
      locale: 'en',
    });

    expect(payload.output).toEqual({ format: 'mp4', size: { width: 1080, height: 1920 }, fps: 30 });
    expect(payload.timeline.soundtrack?.volume).toBe(0.14);
    expect(payload.timeline.tracks).toHaveLength(5);

    const ctaHtml = payload.timeline.tracks[0].clips[0].asset.html ?? '';
    expect(ctaHtml).not.toContain('<script>');
    expect(ctaHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(ctaHtml).not.toContain('https://');
    expect(ctaHtml).not.toContain('/api/track/');
    expect(ctaHtml).toContain('Code: SOPHIA30 • Link in Pinned Comment');

    const captions = payload.timeline.tracks[1].clips;
    expect(captions).toHaveLength(2);
    expect(captions[0].offset).toEqual({ x: 0, y: 0.14 });
    expect(captions[0].asset.html).toContain('Build faster shipping apps');
    expect(captions[0].asset.html).not.toContain('every');
    expect(captions[1].start + captions[1].length).toBeLessThanOrEqual(11.5);

    expect(payload.timeline.tracks[2].clips[0]).toMatchObject({
      start: 3,
      length: 8,
      scale: 0.34,
      offset: { x: 0.28, y: -0.24 },
    });
    expect(payload.timeline.tracks[3].clips[1]).toMatchObject({ start: 3, length: 8, effect: 'zoomIn' });
  });

  it('supports Vietnamese CTA pill, no-coupon fallback, and rejects SSRF media URLs', () => {
    const viPayload = compileShotstackCommercialAdPayload({
      durationSec: 10,
      hookArollUrl: 'https://cdn.example.com/h.mp4',
      hookDurationSec: 3,
      midDemoVideoUrl: 'https://cdn.example.com/d.mp4',
      ctaArollUrl: 'https://cdn.example.com/c.mp4',
      ctaDurationSec: 3,
      productName: 'Sophia AI',
      vanityCoupon: null,
      locale: 'vi',
    });
    expect(viPayload.timeline.tracks[0].clips[0].asset.html).toContain('Sophia AI • Link ở Bình luận Ghim');
    expect(viPayload.timeline.tracks[2].clips).toHaveLength(0);

    const nanDur = compileShotstackCommercialAdPayload({
      durationSec: Number.NaN,
      hookArollUrl: 'https://cdn.example.com/h.mp4',
      hookDurationSec: 2,
      midDemoVideoUrl: 'https://cdn.example.com/d.mp4',
      ctaArollUrl: 'https://cdn.example.com/c.mp4',
      ctaDurationSec: 2,
      productName: 'NaN Guard',
      locale: 'en',
    });
    expect(Number.isFinite(nanDur.timeline.tracks[0].clips[0].start)).toBe(true);

    expect(() =>
      compileShotstackCommercialAdPayload({
        durationSec: 10,
        hookArollUrl: 'http://127.0.0.1/h.mp4',
        hookDurationSec: 3,
        midDemoVideoUrl: 'https://cdn.example.com/d.mp4',
        ctaArollUrl: 'https://cdn.example.com/c.mp4',
        ctaDurationSec: 3,
        productName: 'Test',
        locale: 'en',
      }),
    ).toThrow(/SSRF_BLOCKED/);
  });
});

describe('shotstack-multilayer-client', () => {
  const samplePayload = compileShotstackCommercialAdPayload({
    durationSec: 10,
    hookArollUrl: 'https://cdn.example.com/h.mp4',
    hookDurationSec: 3,
    midDemoVideoUrl: 'https://cdn.example.com/d.mp4',
    ctaArollUrl: 'https://cdn.example.com/c.mp4',
    ctaDurationSec: 3,
    productName: 'Cursor',
    locale: 'en',
  });

  it('submits & polls queued/rendering/done/failed states with prod/sandbox lock and SSRF guard', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ response: { id: 'render_abc_1234' } }))
      .mockResolvedValueOnce(jsonResponse({ response: { status: 'queued' } }))
      .mockResolvedValueOnce(jsonResponse({ response: { status: 'rendering' } }))
      .mockResolvedValueOnce(jsonResponse({ response: { status: 'done', url: 'https://cdn.shotstack.io/out.mp4' } }))
      .mockResolvedValueOnce(jsonResponse({ response: { status: 'failed', error: 'Codec error' } }))
      .mockResolvedValueOnce(jsonResponse({ response: { status: 'done' } }))
      .mockResolvedValueOnce(jsonResponse({ response: { status: 'done', url: 'http://169.254.169.254/evil.mp4' } }));

    const sub = await submitShotstackRenderJob({ apiKey: 'ss_key_prod', payload: samplePayload, userId: 'ss-u1', fetchImpl });
    expect(sub).toEqual({
      ok: true,
      value: { renderId: 'render_abc_1234', status: 'queued', endpoint: SHOTSTACK_PROD_RENDER_ENDPOINT },
    });
    expect((fetchImpl.mock.calls[0][1]?.headers as Record<string, string>)['x-api-key']).toBe('ss_key_prod');

    const p0 = await pollShotstackRenderOnce({ apiKey: 'ss_key_prod', renderId: 'render_abc_1234', userId: 'ss-u1', fetchImpl });
    expect(p0).toEqual({ ok: true, value: { renderId: 'render_abc_1234', status: 'queued' } });

    const p1 = await pollShotstackRenderOnce({ apiKey: 'ss_key_prod', renderId: 'render_abc_1234', sandbox: true, userId: 'ss-u1', fetchImpl });
    expect(p1).toEqual({ ok: true, value: { renderId: 'render_abc_1234', status: 'rendering' } });
    expect(SHOTSTACK_STAGE_RENDER_ENDPOINT).toBe('https://api.shotstack.io/edit/stage/render');
    expect(fetchImpl.mock.calls[2][0]).toBe(`${SHOTSTACK_STAGE_RENDER_ENDPOINT}/render_abc_1234`);

    const p2 = await pollShotstackRenderOnce({ apiKey: 'ss_key_prod', renderId: 'render_abc_1234', userId: 'ss-u1', fetchImpl });
    expect(p2).toEqual({ ok: true, value: { renderId: 'render_abc_1234', status: 'done', videoUrl: 'https://cdn.shotstack.io/out.mp4' } });

    const p3 = await pollShotstackRenderOnce({ apiKey: 'ss_key_prod', renderId: 'render_abc_1234', userId: 'ss-u1', fetchImpl });
    expect(p3).toEqual({ ok: true, value: { renderId: 'render_abc_1234', status: 'failed', errorDetail: 'Codec error' } });

    const pMissing = await pollShotstackRenderOnce({ apiKey: 'ss_key_prod', renderId: 'render_abc_1234', userId: 'ss-u1', fetchImpl });
    expect(pMissing.ok).toBe(false);
    if (!pMissing.ok) expect(pMissing.error.code).toBe('MISSING_OUTPUT_URL');

    const pSsrf = await pollShotstackRenderOnce({ apiKey: 'ss_key_prod', renderId: 'render_abc_1234', userId: 'ss-u1', fetchImpl });
    expect(pSsrf.ok).toBe(false);
    if (!pSsrf.ok) expect(pSsrf.error.code).toBe('INVALID_OUTPUT_URL');
  });

  it('isolates per-tenant circuit breakers, validates inputs, and handles HTTP/network errors', async () => {
    const noKeySub = await submitShotstackRenderJob({ apiKey: '', payload: samplePayload });
    expect(noKeySub.ok).toBe(false);
    const noKeyPoll = await pollShotstackRenderOnce({ apiKey: '', renderId: 'render_ok_1' });
    expect(noKeyPoll.ok).toBe(false);

    const badRenderRes = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ response: { id: '../bad' } }));
    const invalidSub = await submitShotstackRenderJob({ apiKey: 'k_inv', payload: samplePayload, userId: 'ss-inv', fetchImpl: badRenderRes });
    expect(invalidSub.ok).toBe(false);
    if (!invalidSub.ok) expect(invalidSub.error.code).toBe('INVALID_RENDER_ID');

    const authFailFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response('Bad key', { status: 401 }));
    await submitShotstackRenderJob({ apiKey: 'bad_tenant_a', payload: samplePayload, userId: 'ss-tenant-A', fetchImpl: authFailFetch });
    const blockedSubA = await submitShotstackRenderJob({ apiKey: 'bad_tenant_a', payload: samplePayload, userId: 'ss-tenant-A', fetchImpl: authFailFetch });
    expect(blockedSubA.ok).toBe(false);
    if (!blockedSubA.ok) expect(blockedSubA.error.code).toBe('CIRCUIT_BREAKER_OPEN');

    const blockedPollA = await pollShotstackRenderOnce({ apiKey: 'bad_tenant_a', renderId: 'render_ok_1', userId: 'ss-tenant-A', fetchImpl: authFailFetch });
    expect(blockedPollA.ok).toBe(false);
    if (!blockedPollA.ok) expect(blockedPollA.error.code).toBe('CIRCUIT_BREAKER_OPEN');

    const okFetchB = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ response: { id: 'render_tenant_b' } }));
    const allowedB = await submitShotstackRenderJob({ apiKey: 'good_tenant_b', payload: samplePayload, userId: 'ss-tenant-B', fetchImpl: okFetchB });
    expect(allowedB.ok).toBe(true);

    const badId = await pollShotstackRenderOnce({ apiKey: 'good_tenant_b', renderId: '../admin', userId: 'ss-tenant-B', fetchImpl: okFetchB });
    expect(badId.ok).toBe(false);
    if (!badId.ok) expect(badId.error.code).toBe('INVALID_RENDER_ID');

    const errPoll = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Internal error', { status: 500 }))
      .mockRejectedValueOnce(new Error('network timeout'));
    const h500 = await pollShotstackRenderOnce({ apiKey: 'k_p', renderId: 'render_ok_2', userId: 'ss-p-err', fetchImpl: errPoll });
    expect(h500.ok).toBe(false);
    const netErr = await pollShotstackRenderOnce({ apiKey: 'k_p', renderId: 'render_ok_2', userId: 'ss-p-err', fetchImpl: errPoll });
    expect(netErr.ok).toBe(false);

    const netSub = await submitShotstackRenderJob({
      apiKey: 'k_net',
      payload: samplePayload,
      userId: 'ss-net',
      fetchImpl: vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('ECONNREFUSED')),
    });
    expect(netSub.ok).toBe(false);
    if (!netSub.ok) expect(netSub.error.code).toBe('SHOTSTACK_SUBMIT_FAILED');
  });
});
