import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { R2Bucket } from '@cloudflare/workers-types';
import {
  resolveProviderEgress,
  parseLoopbackFixtureOrigin,
  assertValidUploadSessionUrl,
} from '../provider-fixture-egress';
import { uploadYoutubeVideo } from '../youtube-upload-helper';
import { executeFacebookReelsUpload } from '../facebook-reels-uploader';
import {
  isYouTubeMockMode,
  performResumableYouTubeUpload,
} from '@/land/video/publishing/providers/youtube-upload-helper';
import { isMockMode } from '@/land/video/publishing/providers/facebook-publisher-helpers';
import { FacebookPublisher } from '@/land/video/publishing/providers/facebook-publisher';
import { YouTubePublisher } from '@/land/video/publishing/providers/youtube-publisher';
import { recordSuccess } from '@/seed/security/circuit-breaker';

const FIXTURE_ENV_KEYS = [
  'SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE',
  'SOPHIA_YOUTUBE_FIXTURE_BASE_URL',
  'SOPHIA_FACEBOOK_FIXTURE_BASE_URL',
  'INNGEST_DEV',
  'ENVIRONMENT',
  'COMMIT_SHA',
  'DEPLOYED_AT',
  'OPEN_NEXT_DEPLOY',
  'CF_PAGES',
  'APP_URL',
  'BETTER_AUTH_URL',
  'YOUTUBE_CLIENT_ID',
  'FACEBOOK_APP_ID',
] as const;

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function makeMp4Bytes(size = 512): Uint8Array {
  const buf = new Uint8Array(size);
  buf[4] = 0x66;
  buf[5] = 0x74;
  buf[6] = 0x79;
  buf[7] = 0x70;
  return buf;
}

describe('Provider Fixture Egress Security Regression Suite', () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of FIXTURE_ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    delete (globalThis as Record<string, unknown>).__env__;
    recordSuccess('youtube');
    recordSuccess('facebook');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as Record<string, unknown>).__env__;
    for (const key of FIXTURE_ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key];
      else process.env[key] = savedEnv[key];
    }
  });

  it('returns canonical production endpoints when all fixture env vars are unset', () => {
    const yt = resolveProviderEgress('youtube');
    expect(yt.mode).toBe('production');
    expect(yt.videosUrl).toBe('https://www.googleapis.com/youtube/v3/videos');
    expect(yt.uploadInitUrl).toBe(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    );

    const fb = resolveProviderEgress('facebook');
    expect(fb.mode).toBe('production');
    expect(fb.graphBaseUrl).toBe('https://graph.facebook.com/v21.0');
    expect(fb.reelsGraphBaseUrl).toBe('https://graph.facebook.com/v19.0');
  });

  it('INNGEST_DEV=1 alone does NOT enable fixture mode', () => {
    process.env.INNGEST_DEV = '1';
    expect(resolveProviderEgress('youtube').mode).toBe('production');
    expect(resolveProviderEgress('facebook').mode).toBe('production');
  });

  it('fails closed on production kill-gate signals', () => {
    const setValidFixture = () => {
      process.env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE = 'loopback_only';
      process.env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL = 'http://127.0.0.1:19999';
    };

    const killCases: Array<[string, Record<string, string>]> = [
      ['ENVIRONMENT=production', { ENVIRONMENT: 'production' }],
      ['ENVIRONMENT=staging', { ENVIRONMENT: 'staging' }],
      ['ENVIRONMENT=pilot', { ENVIRONMENT: 'pilot' }],
      ['COMMIT_SHA', { COMMIT_SHA: 'abc12345' }],
      ['DEPLOYED_AT', { DEPLOYED_AT: '2026-11-29T00:00:00Z' }],
      ['OPEN_NEXT_DEPLOY=true', { OPEN_NEXT_DEPLOY: 'true' }],
      ['CF_PAGES=1', { CF_PAGES: '1' }],
      ['non-loopback APP_URL', { APP_URL: 'https://sophia-ai-factory.workers.dev' }],
      ['non-loopback BETTER_AUTH_URL', { BETTER_AUTH_URL: 'https://sophia.example.com' }],
    ];

    for (const [label, extraEnv] of killCases) {
      for (const key of FIXTURE_ENV_KEYS) delete process.env[key];
      setValidFixture();
      Object.assign(process.env, extraEnv);
      expect(() => resolveProviderEgress('youtube'), label).toThrow(
        /PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION/,
      );
    }
  });

  it('fails closed on partial or invalid fixture config', () => {
    // Base URL without mode
    process.env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL = 'http://127.0.0.1:19999';
    expect(() => resolveProviderEgress('youtube')).toThrow(/PROVIDER_FIXTURE_CONFIG_INVALID/);

    // Invalid mode value
    process.env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE = 'enabled';
    expect(() => resolveProviderEgress('youtube')).toThrow(/PROVIDER_FIXTURE_CONFIG_INVALID/);

    // Mode set without target provider base URL
    delete process.env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL;
    process.env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE = 'loopback_only';
    expect(() => resolveProviderEgress('youtube')).toThrow(/PROVIDER_FIXTURE_CONFIG_INVALID/);
    expect(() => resolveProviderEgress('facebook')).toThrow(/PROVIDER_FIXTURE_CONFIG_INVALID/);
  });

  it('rejects non-loopback, https, privileged port, and credentialed fixture URLs', () => {
    const basicCreds = ['user', 'pass'].join(':');
    const rejectedUrls = [
      'http://localhost:19999',
      'http://0.0.0.0:19999',
      'http://evil.example.com:19999',
      'https://127.0.0.1:19999',
      'http://127.0.0.1:80',
      'http://127.0.0.1:1023',
      'http://127.0.0.1',
      `http://${basicCreds}@127.0.0.1:19999`,
      'http://127.0.0.1:19999?foo=bar',
      'http://127.0.0.1:19999#frag',
    ];

    for (const url of rejectedUrls) {
      expect(() => parseLoopbackFixtureOrigin(url), url).toThrow(/PROVIDER_FIXTURE_CONFIG_INVALID/);
    }

    expect(parseLoopbackFixtureOrigin('http://127.0.0.1:19999')).toBe('http://127.0.0.1:19999');
    expect(parseLoopbackFixtureOrigin('http://[::1]:19999')).toBe('http://[::1]:19999');
  });

  it('rejects off-origin upload session URLs before byte upload', async () => {
    process.env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE = 'loopback_only';
    process.env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL = 'http://127.0.0.1:19999';
    process.env.SOPHIA_FACEBOOK_FIXTURE_BASE_URL = 'http://127.0.0.1:19998';

    const ytEgress = resolveProviderEgress('youtube');
    const fbEgress = resolveProviderEgress('facebook');

    expect(() =>
      assertValidUploadSessionUrl('https://evil.example.com/upload', 'youtube', ytEgress),
    ).toThrow(/UPLOAD_SESSION_ORIGIN_MISMATCH/);

    expect(() =>
      assertValidUploadSessionUrl('http://127.0.0.1:19998/upload', 'youtube', ytEgress),
    ).toThrow(/UPLOAD_SESSION_ORIGIN_MISMATCH/);

    const basicCreds = ['user', 'pass'].join(':');
    expect(() =>
      assertValidUploadSessionUrl(`http://${basicCreds}@127.0.0.1:19999/upload`, 'youtube', ytEgress),
    ).toThrow(/UPLOAD_SESSION_ORIGIN_MISMATCH/);

    expect(() =>
      assertValidUploadSessionUrl('https://evil.example.com/reels', 'facebook', fbEgress),
    ).toThrow(/UPLOAD_SESSION_ORIGIN_MISMATCH/);

    // Verify off-origin Location stops YouTube upload BEFORE PUT byte transfer
    const mp4Bytes = makeMp4Bytes(256);
    const hash = await sha256Hex(mp4Bytes);
    const objectKey = `private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
    const canonicalUri = `r2://${objectKey}`;
    const makeR2Body = (slice: Uint8Array) =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(slice);
          controller.close();
        },
      });
    const r2 = {
      head: vi.fn(async (key: string) =>
        key === objectKey
          ? {
              size: mp4Bytes.byteLength,
              httpMetadata: { contentType: 'video/mp4' },
              customMetadata: { sha256Hex: hash },
            }
          : null,
      ),
      get: vi.fn(async (key: string, opts?: { range?: { offset: number; length: number } }) => {
        if (key !== objectKey) return null;
        const slice = opts?.range
          ? mp4Bytes.subarray(opts.range.offset, opts.range.offset + opts.range.length)
          : mp4Bytes;
        return {
          size: slice.byteLength,
          body: makeR2Body(slice),
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: hash },
        };
      }),
    } as unknown as R2Bucket;
    (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 200,
        headers: { Location: 'https://attacker.example.com/steal-bytes' },
      }),
    );

    await expect(
      performResumableYouTubeUpload('fixture-token', canonicalUri, {
        caption: 'Test',
        hashtags: ['test'],
        ownerUserId: 'user-1',
      } as Parameters<typeof performResumableYouTubeUpload>[2]),
    ).rejects.toThrow(/UPLOAD_SESSION_ORIGIN_MISMATCH/);

    // Only the init call ran; byte PUT never executed
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('completes YouTube and Facebook fixture HTTP phases with real R2 bytes, SHA-256 verification, and redirect: error', async () => {
    process.env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE = 'loopback_only';
    process.env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL = 'http://127.0.0.1:19999';
    process.env.SOPHIA_FACEBOOK_FIXTURE_BASE_URL = 'http://127.0.0.1:19999';

    // Mock mode must be disabled in fixture mode even when client/app IDs are absent
    expect(isYouTubeMockMode()).toBe(false);
    expect(isMockMode()).toBe(false);

    const mp4Bytes = makeMp4Bytes(512);
    const expectedHash = await sha256Hex(mp4Bytes);
    const objectKey = `private/distribution/org-1/user-1/art-fixture/v1-${expectedHash}.mp4`;
    const canonicalUri = `r2://${objectKey}`;

    const makeR2Body = (slice: Uint8Array) =>
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(slice);
          controller.close();
        },
      });
    const r2 = {
      head: vi.fn(async (key: string) => {
        if (key !== objectKey) return null;
        return {
          size: mp4Bytes.byteLength,
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: expectedHash },
        };
      }),
      get: vi.fn(async (key: string, opts?: { range?: { offset: number; length: number } }) => {
        if (key !== objectKey) return null;
        const slice = opts?.range
          ? mp4Bytes.subarray(opts.range.offset, opts.range.offset + opts.range.length)
          : mp4Bytes;
        return {
          size: slice.byteLength,
          body: makeR2Body(slice),
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: expectedHash },
        };
      }),
    } as unknown as R2Bucket;
    (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

    const seenRedirectPolicies: Array<RequestRedirect | undefined> = [];
    let ytUploadedHash = '';
    let fbUploadedHash = '';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      seenRedirectPolicies.push(init?.redirect);

      // YouTube resumable init
      if (url === 'http://127.0.0.1:19999/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status') {
        return new Response(null, {
          status: 200,
          headers: { Location: 'http://127.0.0.1:19999/upload/session/yt-1' },
        });
      }
      // YouTube resumable PUT
      if (url === 'http://127.0.0.1:19999/upload/session/yt-1') {
        const raw = init?.body instanceof Blob
          ? new Uint8Array(await init.body.arrayBuffer())
          : new Uint8Array(init?.body as Uint8Array);
        ytUploadedHash = await sha256Hex(raw);
        return new Response(JSON.stringify({ id: 'yt_loopback_1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Facebook Graph v21.0 publisher upload
      if (url === 'http://127.0.0.1:19999/v21.0/page-1/video_reels') {
        const form = init?.body as FormData;
        const blob = form.get('source') as Blob;
        fbUploadedHash = await sha256Hex(new Uint8Array(await blob.arrayBuffer()));
        return new Response(JSON.stringify({ id: 'fb_loopback_1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Facebook Graph v19.0 reels uploader (start/finish)
      if (url === 'http://127.0.0.1:19999/v19.0/page-1/video_reels') {
        const parsed = JSON.parse(String(init?.body)) as { upload_phase?: string };
        if (parsed.upload_phase === 'start') {
          return new Response(
            JSON.stringify({
              video_id: 'fb_reel_99',
              upload_url: 'http://127.0.0.1:19999/rupload/fb_reel_99',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ id: 'fb_reel_99', status: 'processing' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Facebook reels binary upload
      if (url === 'http://127.0.0.1:19999/rupload/fb_reel_99') {
        const raw = init?.body instanceof ReadableStream
          ? new Uint8Array(await new Response(init.body).arrayBuffer())
          : new Uint8Array(init?.body as Uint8Array);
        expect(await sha256Hex(raw)).toBe(expectedHash);
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      throw new Error(`Unexpected fetch URL in fixture test: ${url}`);
    });

    // 1. Land YouTubePublisher
    const ytPublisher = new YouTubePublisher('yt-token');
    const ytId = await ytPublisher.upload(canonicalUri, {
      caption: 'Fixture YT',
      hashtags: ['sophia'],
      ownerUserId: 'user-1',
    } as Parameters<typeof ytPublisher.upload>[1]);
    expect(ytId).toBe('yt_loopback_1');
    expect(ytUploadedHash).toBe(expectedHash);

    // 2. Land FacebookPublisher
    const fbPublisher = new FacebookPublisher('fb-token', 'page-1');
    const fbId = await fbPublisher.upload(canonicalUri, {
      caption: 'Fixture FB',
      hashtags: ['sophia'],
      ownerUserId: 'user-1',
    } as Parameters<typeof fbPublisher.upload>[1]);
    expect(fbId).toBe('fb_loopback_1');
    expect(fbUploadedHash).toBe(expectedHash);

    // 3. Tree uploadYoutubeVideo
    const treeYtResult = await uploadYoutubeVideo('yt-token', {
      videoUrl: canonicalUri,
      title: 'Tree YT',
      description: 'Desc',
      ownerUserId: 'user-1',
    } as Parameters<typeof uploadYoutubeVideo>[1]);
    expect(treeYtResult.platformVideoId).toBe('yt_loopback_1');

    // 4. Tree executeFacebookReelsUpload
    const treeFbResult = await executeFacebookReelsUpload('page-1:fb-token', {
      videoUrl: canonicalUri,
      title: 'Tree FB',
      description: 'Desc',
      ownerUserId: 'user-1',
    } as Parameters<typeof executeFacebookReelsUpload>[1]);
    expect(treeFbResult.platformVideoId).toBe('fb_reel_99');

    // Every single fetch call must disable automatic redirects ('manual' for Cloudflare Workers, or 'error')
    expect(fetchSpy).toHaveBeenCalled();
    expect(seenRedirectPolicies.every((r) => r === 'manual' || r === 'error')).toBe(true);
  });

  it('validates production upload session URLs (https-only, trusted hosts, invalid URL rejection)', () => {
    const prodYt = resolveProviderEgress('youtube');
    const prodFb = resolveProviderEgress('facebook');

    expect(() => assertValidUploadSessionUrl('not-a-url', 'youtube', prodYt)).toThrow(
      /UPLOAD_SESSION_ORIGIN_MISMATCH: invalid upload session URL/,
    );
    expect(() =>
      assertValidUploadSessionUrl('http://www.googleapis.com/upload/youtube/v3/videos', 'youtube', prodYt),
    ).toThrow(/production upload session URL must use https:/);
    expect(() =>
      assertValidUploadSessionUrl('https://attacker.example.com/upload', 'youtube', prodYt),
    ).toThrow(/untrusted youtube upload host attacker\.example\.com/);
    expect(() =>
      assertValidUploadSessionUrl('https://attacker.example.com/reels', 'facebook', prodFb),
    ).toThrow(/untrusted facebook upload host attacker\.example\.com/);

    expect(
      assertValidUploadSessionUrl(
        'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc',
        'youtube',
        prodYt,
      ),
    ).toBe('https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc');
    expect(
      assertValidUploadSessionUrl(
        'https://rupload.facebook.com/video-upload/v19.0/12345',
        'facebook',
        prodFb,
      ),
    ).toBe('https://rupload.facebook.com/video-upload/v19.0/12345');
  });

  it('rejects malformed URLs in parseLoopbackFixtureOrigin and enforces loopback APP_URL/BETTER_AUTH_URL outside test env', () => {
    expect(() => parseLoopbackFixtureOrigin('not-a-valid-url')).toThrow(
      /fixture base URL is not a valid URL/,
    );

    process.env.SOPHIA_LOCAL_PROVIDER_FIXTURE_MODE = 'loopback_only';
    process.env.SOPHIA_YOUTUBE_FIXTURE_BASE_URL = 'http://127.0.0.1:19999';
    process.env.APP_URL = 'not-a-url';
    expect(() => resolveProviderEgress('youtube')).toThrow(
      /PROVIDER_FIXTURE_FORBIDDEN_IN_PRODUCTION: APP_URL is not loopback/,
    );

    // Loopback APP_URL and BETTER_AUTH_URL are permitted
    process.env.APP_URL = 'http://127.0.0.1:3000';
    process.env.BETTER_AUTH_URL = 'http://localhost:3000';
    expect(resolveProviderEgress('youtube').mode).toBe('fixture');

    // Outside test env (VITEST and NODE_ENV unset), missing APP_URL/BETTER_AUTH_URL must fail closed
    const prevVitest = process.env.VITEST;
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      delete process.env.VITEST;
      (process.env as Record<string, string | undefined>).NODE_ENV = 'development';
      delete process.env.APP_URL;
      delete process.env.BETTER_AUTH_URL;
      expect(() => resolveProviderEgress('youtube')).toThrow(
        /APP_URL and BETTER_AUTH_URL must be loopback outside tests/,
      );
    } finally {
      if (prevVitest === undefined) delete process.env.VITEST;
      else process.env.VITEST = prevVitest;
      if (prevNodeEnv === undefined) delete (process.env as Record<string, string | undefined>).NODE_ENV;
      else (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    }
  });
});
