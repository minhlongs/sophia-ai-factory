/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getVideoBucket: vi.fn(),
  put: vi.fn(),
}));

vi.mock('../r2-binding', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../r2-binding')>();
  return {
    ...actual,
    getVideoBucket: mocks.getVideoBucket,
  };
});

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { verifySignedDownloadToken, base64UrlToString } from '@/seed/security/signed-url';
import {
  resolveRenderAssetHttpsUrl,
  uploadRenderAssetToVideoBucket,
} from '../r2-render-asset-url';

describe('r2-render-asset-url', () => {
  const savedEnv: Record<string, string | undefined> = {};
  const ENV_KEYS = [
    'R2_PUBLIC_BASE_URL',
    'R2_PUBLIC_HOSTNAME',
    'VIDEO_DOWNLOAD_SIGNING_SECRET',
    'AUTH_SECRET',
    'NEXT_PUBLIC_APP_URL',
    'APP_URL',
    'BETTER_AUTH_URL',
    'WORKER_TECHNICAL_URL',
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    for (const k of ENV_KEYS) {
      savedEnv[k] = process.env[k];
      delete process.env[k];
    }
    mocks.put.mockResolvedValue(undefined);
    mocks.getVideoBucket.mockResolvedValue({
      bucket: { put: mocks.put },
      publicBaseUrl: null,
    });
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
  });

  it('uploads to tenant-scoped VIDEO_BUCKET key and returns R2_PUBLIC_BASE_URL when configured', async () => {
    mocks.getVideoBucket.mockResolvedValue({
      bucket: { put: mocks.put },
      publicBaseUrl: 'https://cdn.sophia.example.com/',
    });

    const bytes = new Uint8Array([1, 2, 3, 4]);
    const res = await uploadRenderAssetToVideoBucket({
      tenantId: 'ws_1',
      runId: 'run_42',
      filename: 'voiceover.mp3',
      bytes,
      contentType: 'audio/mpeg',
    });

    expect(res.r2Key).toBe('tenants/ws_1/videos/run_42/voiceover.mp3');
    expect(res.httpsUrl).toBe('https://cdn.sophia.example.com/tenants/ws_1/videos/run_42/voiceover.mp3');
    expect(mocks.put).toHaveBeenCalledWith(
      'tenants/ws_1/videos/run_42/voiceover.mp3',
      bytes,
      { httpMetadata: { contentType: 'audio/mpeg' } },
    );
  });

  it('mints an HMAC-signed /api/media/render-asset URL when R2_PUBLIC_BASE_URL is absent', async () => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'super-secret-signing-key-32bytes!!';
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';

    const url = await resolveRenderAssetHttpsUrl({
      r2Key: 'tenants/ws_1/videos/run_42/voiceover.mp3',
      tenantId: 'ws_1',
      ttlSeconds: 900,
    });

    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://aff.mekongmind.com');
    expect(parsed.pathname).toBe('/api/media/render-asset');
    const token = parsed.searchParams.get('token');
    expect(token).toBeTruthy();

    const verified = await verifySignedDownloadToken({
      token: token!,
      videoId: 'tenants/ws_1/videos/run_42/voiceover.mp3',
      secret: 'super-secret-signing-key-32bytes!!',
    });
    expect(verified.valid).toBe(true);
    expect(verified.payload?.tenantId).toBe('ws_1');

    // Sanity check payload is readable and never a data: URI
    const rawPayload = JSON.parse(base64UrlToString(token!.split('.')[0]!)) as { videoId: string };
    expect(rawPayload.videoId).toBe('tenants/ws_1/videos/run_42/voiceover.mp3');
    expect(url.startsWith('https://')).toBe(true);
  });

  it('falls back to WORKER_TECHNICAL_URL when NEXT_PUBLIC_APP_URL, APP_URL, and BETTER_AUTH_URL are unset', async () => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'super-secret-signing-key-32bytes!!';
    process.env.WORKER_TECHNICAL_URL = 'https://sophia-ai-factory.minhlong-rice.workers.dev/';

    const url = await resolveRenderAssetHttpsUrl({
      r2Key: 'tenants/ws_1/videos/run_99/aroll-voiceover.mp3',
      tenantId: 'ws_1',
    });

    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://sophia-ai-factory.minhlong-rice.workers.dev');
    expect(parsed.pathname).toBe('/api/media/render-asset');
    const token = parsed.searchParams.get('token');
    expect(token).toBeTruthy();

    const verified = await verifySignedDownloadToken({
      token: token!,
      videoId: 'tenants/ws_1/videos/run_99/aroll-voiceover.mp3',
      secret: 'super-secret-signing-key-32bytes!!',
    });
    expect(verified.valid).toBe(true);
    expect(verified.payload?.tenantId).toBe('ws_1');
  });

  it('fails closed when neither R2_PUBLIC_BASE_URL nor signing secret + HTTPS origin is available (never data: URI)', async () => {
    await expect(
      resolveRenderAssetHttpsUrl({
        r2Key: 'tenants/ws_1/videos/run_42/voiceover.mp3',
        tenantId: 'ws_1',
      }),
    ).rejects.toThrow('RENDER_ASSET_URL_UNAVAILABLE');
  });

  it('rejects data: URIs and cross-tenant keys', async () => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'secret-123';
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';

    await expect(
      resolveRenderAssetHttpsUrl({
        r2Key: 'data:audio/mpeg;base64,AAAA',
        tenantId: 'ws_1',
      }),
    ).rejects.toThrow('RENDER_ASSET_DATA_URI_FORBIDDEN');

    await expect(
      resolveRenderAssetHttpsUrl({
        r2Key: 'tenants/ws_other/videos/run_1/voiceover.mp3',
        tenantId: 'ws_1',
      }),
    ).rejects.toThrow('RENDER_ASSET_KEY_OUTSIDE_TENANT_SCOPE');
  });
});
