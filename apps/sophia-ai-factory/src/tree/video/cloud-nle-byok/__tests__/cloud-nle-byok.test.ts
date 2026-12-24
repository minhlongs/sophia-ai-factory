import { describe, it, expect, vi } from 'vitest';
import {
  SCREENSHOTONE_ANIMATE_ENDPOINT,
  URLBOX_RENDER_ENDPOINT,
  buildScreenshotOneScrollingVideoParams,
  buildUrlboxScrollingVideoParams,
  captureLiveSaasScrollingMp4,
  computeKeyFingerprint,
  redactSecret,
} from '../index';

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('live-saas-scroll-capture-client', () => {
  it('builds mobile 9:16 retina popup-blocked ScreenshotOne & Urlbox scroll params', () => {
    const s1 = buildScreenshotOneScrollingVideoParams({ productUrl: 'https://linear.app', durationSec: 99 });
    expect(s1).toMatchObject({
      url: 'https://linear.app/',
      format: 'mp4',
      scenario: 'scroll',
      viewport_width: 430,
      viewport_height: 932,
      device_scale_factor: 2,
      duration: 12,
      scroll_delay: 350,
      scroll_duration: 1400,
      block_cookie_banners: true,
      block_ads: true,
      block_chats: true,
      cache: true,
      response_type: 'json',
    });
    expect('access_key' in s1).toBe(false);

    const ub = buildUrlboxScrollingVideoParams({ productUrl: 'https://cursor.com', durationSec: Number.NaN, darkMode: true });
    expect(ub).toMatchObject({ width: 430, height: 932, retina: true, video_scroll: true, duration: 3, dark_mode: true });
    expect(computeKeyFingerprint('demo-key-a')).not.toBe(computeKeyFingerprint('demo-key-b'));
    expect(redactSecret('err a/b%2Fb', 'a/b')).toContain('[REDACTED]');
  });

  it('rejects empty apiKey and blocks SSRF targets without calling fetch', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const noKey = await captureLiveSaasScrollingMp4({
      provider: 'screenshotone',
      apiKey: '   ',
      productUrl: 'https://linear.app',
      fetchImpl,
    });
    expect(noKey.ok).toBe(false);
    if (!noKey.ok) expect(noKey.error.code).toBe('MISSING_API_KEY');

    const credHost = `${'demo'}:${'token'}@example.com`;
    for (const badUrl of [
      'http://localhost:3000/app',
      'https://169.254.169.254/latest/meta-data',
      'http://example.com',
      `https://${credHost}`,
    ]) {
      const res = await captureLiveSaasScrollingMp4({
        provider: 'screenshotone',
        apiKey: 's1_test_key_ssrf',
        productUrl: badUrl,
        fetchImpl,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.code).toBe('SSRF_BLOCKED');
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends X-Access-Key header, supports x-cache-url header, rejects redirects, and redacts secrets', async () => {
    const apiKey = 's1_token_redaction_test';
    const okFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ data: { url: 'https://cdn.screenshotone.com/demo.mp4' } }))
      .mockResolvedValueOnce(new Response('', { status: 200, headers: { 'x-cache-url': 'https://cdn.screenshotone.com/hdr.mp4' } }));

    const okRes = await captureLiveSaasScrollingMp4({
      provider: 'screenshotone',
      apiKey,
      productUrl: 'https://elevenlabs.io',
      durationSec: 7,
      userId: 'scroll-t1',
      fetchImpl: okFetch,
    });
    expect(okRes).toEqual({
      ok: true,
      value: { videoUrl: 'https://cdn.screenshotone.com/demo.mp4', provider: 'screenshotone', durationSec: 7 },
    });
    const [calledUrl, init] = okFetch.mock.calls[0];
    expect(calledUrl).toBe(SCREENSHOTONE_ANIMATE_ENDPOINT);
    expect(String(calledUrl)).not.toContain(apiKey);
    expect((init?.headers as Record<string, string>)['X-Access-Key']).toBe(apiKey);

    const hdrRes = await captureLiveSaasScrollingMp4({
      provider: 'screenshotone',
      apiKey,
      productUrl: 'https://elevenlabs.io',
      userId: 'scroll-t1',
      fetchImpl: okFetch,
    });
    expect(hdrRes.ok).toBe(true);

    const leakFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(`Unauthorized for key ${apiKey}`, { status: 401 }),
    );
    const errRes = await captureLiveSaasScrollingMp4({
      provider: 'urlbox',
      apiKey,
      productUrl: 'https://cursor.com',
      userId: 'scroll-t-err',
      fetchImpl: leakFetch,
    });
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.error.message).not.toContain(apiKey);
      expect(errRes.error.message).toContain('[REDACTED]');
    }
    expect(leakFetch.mock.calls[0][0]).toBe(URLBOX_RENDER_ENDPOINT);

    const breakerOpen = await captureLiveSaasScrollingMp4({
      provider: 'urlbox',
      apiKey,
      productUrl: 'https://cursor.com',
      userId: 'scroll-t-err',
      fetchImpl: leakFetch,
    });
    expect(breakerOpen.ok).toBe(false);
    if (!breakerOpen.ok) expect(breakerOpen.error.code).toBe('CIRCUIT_BREAKER_OPEN');
  });

  it('handles redirects, missing output URL, credential leak in output URL, and SSRF output URL', async () => {
    const apiKey = 'ub_secret_output_check';
    const cases: Array<{ res: Response; code: string; uid: string }> = [
      { res: new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/' } }), code: 'CAPTURE_REQUEST_FAILED', uid: 'sc-c1' },
      { res: jsonResponse({}), code: 'MISSING_OUTPUT_URL', uid: 'sc-c2' },
      { res: jsonResponse({ renderUrl: `https://cdn.urlbox.io/v.mp4?k=${apiKey}` }), code: 'SECRET_LEAK_BLOCKED', uid: 'sc-c3' },
      { res: jsonResponse({ renderUrl: 'http://127.0.0.1/internal.mp4' }), code: 'INVALID_OUTPUT_URL', uid: 'sc-c4' },
    ];
    for (const c of cases) {
      const fetchImpl = vi.fn<typeof fetch>().mockResolvedValueOnce(c.res);
      const out = await captureLiveSaasScrollingMp4({
        provider: 'urlbox',
        apiKey,
        productUrl: 'https://linear.app',
        userId: c.uid,
        fetchImpl,
      });
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.error.code).toBe(c.code);
    }
  });
});
