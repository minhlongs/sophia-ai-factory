/**
 * Boundary tests for the OPC render adapter (SSRF / TOCTOU / media proof).
 *
 * Proves: provider-host allowlist, https-only, redirect rejection, size cap,
 * content-type + magic-byte verification, checksum determinism, and HeyGen
 * status parsing. No network: fetch is stubbed.
 *
 * @module land/video/render/__tests__/render-adapter.test
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  MAX_RENDER_BYTES,
  assertFalMediaUrl,
  assertProviderMediaUrl,
  downloadVerifiedFalBytes,
  hasMediaMagicBytes,
  heyGenRenderAdapter,
  sha256Hex,
} from '../render-adapter';
import { resolveHeyGenBreakerRef } from '@/land/video/templates/heygen-helpers';
import { getState, reset } from '@/seed/security/circuit-breaker';
import { CircuitState } from '@/seed/types/failure-kind';

const MP4_PREFIX = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
]);

function mp4Bytes(extra = 32): Uint8Array {
  const out = new Uint8Array(MP4_PREFIX.length + extra);
  out.set(MP4_PREFIX, 0);
  for (let i = MP4_PREFIX.length; i < out.length; i += 1) out[i] = i % 251;
  return out;
}

describe('assertProviderMediaUrl (SSRF guard)', () => {
  it('accepts heygen media hosts over https', () => {
    expect(assertProviderMediaUrl('https://cdn.heygen.ai/renders/a.mp4').hostname).toBe(
      'cdn.heygen.ai',
    );
    expect(assertProviderMediaUrl('https://files.heygen.com/v/a.mp4').hostname).toBe(
      'files.heygen.com',
    );
  });

  it('rejects http, evil hosts, lookalikes, and garbage', () => {
    expect(() => assertProviderMediaUrl('http://cdn.heygen.ai/a.mp4')).toThrow(
      'RENDER_MEDIA_URL_INVALID',
    );
    expect(() => assertProviderMediaUrl('https://evil.example.com/a.mp4')).toThrow(
      'RENDER_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertProviderMediaUrl('https://heygen.ai.evil.com/a.mp4')).toThrow(
      'RENDER_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertProviderMediaUrl('https://169.254.169.254/meta')).toThrow(
      'RENDER_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertProviderMediaUrl('https://v3.fal.media/files/out.mp4')).toThrow(
      'RENDER_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertProviderMediaUrl('not-a-url')).toThrow('RENDER_MEDIA_URL_INVALID');
  });
});

describe('assertFalMediaUrl & downloadVerifiedFalBytes (dedicated fal.media SSRF allowlist)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('allows fal.media hosts over https and rejects heygen, evil, http, and IP hosts', () => {
    expect(assertFalMediaUrl('https://fal.media/files/a.mp4').hostname).toBe('fal.media');
    expect(assertFalMediaUrl('https://v3.fal.media/files/b.mp4').hostname).toBe('v3.fal.media');

    expect(() => assertFalMediaUrl('https://cdn.heygen.ai/renders/a.mp4')).toThrow(
      'FAL_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertFalMediaUrl('https://files.heygen.com/a.mp4')).toThrow(
      'FAL_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertFalMediaUrl('https://fal.media.evil.com/a.mp4')).toThrow(
      'FAL_MEDIA_HOST_NOT_ALLOWLISTED',
    );
    expect(() => assertFalMediaUrl('http://v3.fal.media/a.mp4')).toThrow('FAL_MEDIA_URL_INVALID');
    expect(() => assertFalMediaUrl('https://169.254.169.254/latest')).toThrow(
      'FAL_MEDIA_HOST_NOT_ALLOWLISTED',
    );
  });

  it('downloads verified MP4 bytes from fal.media with redirect=manual and magic-byte validation', async () => {
    const body = mp4Bytes(64);
    let seenInit: RequestInit | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        seenInit = init;
        expect(url).toBe('https://v3.fal.media/files/hybrid-final.mp4');
        return new Response(body as BodyInit, {
          status: 200,
          headers: { 'content-type': 'video/mp4', 'content-length': String(body.length) },
        });
      }),
    );

    const out = await downloadVerifiedFalBytes('https://v3.fal.media/files/hybrid-final.mp4');
    expect(out).toEqual(body);
    expect(seenInit?.redirect).toBe('manual');
  });
});

describe('hasMediaMagicBytes', () => {
  it('accepts ftyp (mp4/mov) and EBML (webm) prefixes', () => {
    expect(hasMediaMagicBytes(mp4Bytes())).toBe(true);
    expect(hasMediaMagicBytes(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(
      true,
    );
  });

  it('rejects html/json/text masquerading as media', () => {
    const html = new TextEncoder().encode('<html><body>nope</body></html>padding...');
    expect(hasMediaMagicBytes(html)).toBe(false);
    expect(hasMediaMagicBytes(new Uint8Array(4))).toBe(false);
  });
});

describe('sha256Hex', () => {
  it('is deterministic and matches the known digest', async () => {
    const bytes = new TextEncoder().encode('sophia-render-proof');
    const a = await sha256Hex(bytes);
    const b = await sha256Hex(bytes);
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    // Independent recomputation via subtle directly.
    const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
    const expected = [...new Uint8Array(digest)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
    expect(a).toBe(expected);
  });
});

describe('heyGenRenderAdapter.downloadBytes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubFetch(
    impl: (url: string, init?: RequestInit) => Promise<Response>,
  ): void {
    vi.stubGlobal('fetch', vi.fn(impl));
  }

  it('downloads allowlisted media and enforces redirect=manual via fetchRejectRedirects', async () => {
    const body = mp4Bytes();
    let seenInit: RequestInit | undefined;
    stubFetch(async (url: string, init?: RequestInit) => {
      seenInit = init;
      expect(url).toBe('https://cdn.heygen.ai/renders/a.mp4');
      return new Response(body as BodyInit, {
        status: 200,
        headers: { 'content-type': 'video/mp4', 'content-length': String(body.length) },
      });
    });
    const out = await heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4');
    expect(out).toEqual(body);
    expect(seenInit?.redirect).toBe('manual');
    expect(seenInit?.signal).toBeDefined();
  });

  it('rejects non-2xx, wrong content-type, empty, and oversize bodies', async () => {
    stubFetch(async () => new Response('nope', { status: 404 }));
    await expect(
      heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4'),
    ).rejects.toThrow('RENDER_DOWNLOAD_FAILED');

    stubFetch(
      async () =>
        new Response(mp4Bytes() as BodyInit, {
          status: 200,
          headers: { 'content-type': 'text/html' },
        }),
    );
    await expect(
      heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4'),
    ).rejects.toThrow('RENDER_DOWNLOAD_UNEXPECTED_CONTENT_TYPE');

    stubFetch(
      async () =>
        new Response(new Uint8Array(0) as BodyInit, {
          status: 200,
          headers: { 'content-type': 'video/mp4' },
        }),
    );
    await expect(
      heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4'),
    ).rejects.toThrow('RENDER_DOWNLOAD_EMPTY');

    stubFetch(
      async () =>
        new Response('x' as BodyInit, {
          status: 200,
          headers: {
            'content-type': 'video/mp4',
            'content-length': String(MAX_RENDER_BYTES + 1),
          },
        }),
    );
    await expect(
      heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4'),
    ).rejects.toThrow('RENDER_DOWNLOAD_OVERSIZE');
  });

  it('rejects non-media bytes even with a video content-type', async () => {
    const html = new TextEncoder().encode('<html>phishing video page</html>......');
    stubFetch(
      async () =>
        new Response(html as BodyInit, {
          status: 200,
          headers: { 'content-type': 'video/mp4' },
        }),
    );
    await expect(
      heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4'),
    ).rejects.toThrow('RENDER_DOWNLOAD_NOT_MEDIA');
  });

  it('surfaces redirect attempts as errors (no silent follow)', async () => {
    stubFetch(async () => {
      // redirect:'error' makes fetch itself reject on 3xx.
      throw new TypeError('fetch failed: redirect mode is "error"');
    });
    await expect(
      heyGenRenderAdapter.downloadBytes('https://cdn.heygen.ai/renders/a.mp4'),
    ).rejects.toThrow();
  });
});

describe('heyGenRenderAdapter.submit', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submits render job via createHeyGenVideo with userId-scoped breaker', async () => {
    const userId = 'u-adapter-submit';
    const apiKey = 'key-adapter-submit';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        expect(url).toBe('https://api.heygen.com/v3/videos');
        return Response.json({ data: { video_id: 'vid_sub_1' } });
      }),
    );

    const out = await heyGenRenderAdapter.submit({
      scriptBody: 'Hello render',
      title: 'Demo',
      apiKey,
      userId,
    });
    expect(out).toEqual({ providerJobId: 'vid_sub_1' });
    reset('heygen', ref);
  });
});

describe('heyGenRenderAdapter.fetchStatus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls v3/videos/{id} (never /v2/video/...) and parses completed/failed/processing', async () => {
    const calledUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calledUrls.push(url);
        return Response.json({
          data: { status: 'completed', video_url: 'https://cdn.heygen.ai/a.mp4', duration: 9 },
        });
      }),
    );
    const done = await heyGenRenderAdapter.fetchStatus('vid/1 2', 'key_test', 'u-status-parse');
    expect(done).toEqual({
      status: 'completed',
      mediaUrl: 'https://cdn.heygen.ai/a.mp4',
      durationSec: 9,
    });
    expect(calledUrls).toEqual(['https://api.heygen.com/v3/videos/vid%2F1%202']);
    expect(calledUrls[0]).not.toContain('/v2/video/');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ data: { status: 'failed', error: { message: 'avatar busy' } } }),
      ),
    );
    const failed = await heyGenRenderAdapter.fetchStatus('vid_1', 'key_test', 'u-status-parse');
    expect(failed.status).toBe('failed');
    expect(failed.errorMessage).toBe('avatar busy');

    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: { status: 'processing' } })));
    const pending = await heyGenRenderAdapter.fetchStatus('vid_1', 'key_test', 'u-status-parse');
    expect(pending).toEqual({ status: 'processing' });

    reset('heygen', resolveHeyGenBreakerRef('u-status-parse', 'key_test'));
  });

  it('does NOT trip circuit breaker on HTTP 401, 402, or 403', async () => {
    const userId = 'u-adapter-auth';
    const apiKey = 'key-adapter-auth';
    const ref = resolveHeyGenBreakerRef(userId, apiKey);
    reset('heygen', ref);

    for (const status of [401, 402, 403]) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('denied', { status })));
      for (let i = 0; i < 6; i += 1) {
        await expect(
          heyGenRenderAdapter.fetchStatus('vid_auth', apiKey, userId),
        ).rejects.toThrow(`HeyGen status ${status}`);
      }
      expect(getState('heygen', ref).state).toBe(CircuitState.CLOSED);
      expect(getState('heygen', ref).failureCount).toBe(0);
    }

    reset('heygen', ref);
  });

  it('isolates 5xx circuit breaker per user so User A failing does not block User B', async () => {
    const refA = resolveHeyGenBreakerRef('u-adapter-iso-a', 'key-a');
    const refB = resolveHeyGenBreakerRef('u-adapter-iso-b', 'key-b');
    reset('heygen', refA);
    reset('heygen', refB);

    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 503 })));
    for (let i = 0; i < 6; i += 1) {
      await expect(
        heyGenRenderAdapter.fetchStatus('vid_a', 'key-a', 'u-adapter-iso-a'),
      ).rejects.toThrow();
    }
    expect(getState('heygen', refA).state).toBe(CircuitState.OPEN);
    await expect(
      heyGenRenderAdapter.fetchStatus('vid_a', 'key-a', 'u-adapter-iso-a'),
    ).rejects.toThrow('Circuit breaker open for HeyGen');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ data: { status: 'processing' } })),
    );
    const resB = await heyGenRenderAdapter.fetchStatus('vid_b', 'key-b', 'u-adapter-iso-b');
    expect(resB).toEqual({ status: 'processing' });

    reset('heygen', refA);
    reset('heygen', refB);
  });

  it('isolates 5xx circuit breaker per apiKey when userId is omitted and records network errors', async () => {
    const keyA = 'adapter-byok-key-A';
    const keyB = 'adapter-byok-key-B';
    const refA = resolveHeyGenBreakerRef(undefined, keyA);
    const refB = resolveHeyGenBreakerRef(undefined, keyB);
    reset('heygen', refA);
    reset('heygen', refB);

    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new TypeError('fetch failed');
    }));
    await expect(heyGenRenderAdapter.fetchStatus('vid_net', keyA)).rejects.toThrow('fetch failed');
    expect(getState('heygen', refA).failureCount).toBe(1);

    vi.stubGlobal('fetch', vi.fn(async () => new Response('rate limited', { status: 429 })));
    for (let i = 0; i < 5; i += 1) {
      await expect(heyGenRenderAdapter.fetchStatus('vid_rl', keyA)).rejects.toThrow();
    }
    expect(getState('heygen', refA).state).toBe(CircuitState.OPEN);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ data: { status: 'processing' } })),
    );
    await expect(heyGenRenderAdapter.fetchStatus('vid_b', keyB)).resolves.toEqual({
      status: 'processing',
    });

    reset('heygen', refA);
    reset('heygen', refB);
  });
});
