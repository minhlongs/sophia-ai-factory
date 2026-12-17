/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getVideoBucket: vi.fn(),
  get: vi.fn(),
}));

vi.mock('@/land/video/storage/r2-binding', () => ({
  getVideoBucket: mocks.getVideoBucket,
}));

import { createSignedDownloadToken } from '@/seed/security/signed-url';
import { GET } from '../route';

describe('GET /api/media/render-asset', () => {
  const SECRET = 'render-asset-test-secret-0123456789';
  let prevVideoSecret: string | undefined;
  let prevAuthSecret: string | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    prevVideoSecret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    prevAuthSecret = process.env.AUTH_SECRET;
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = SECRET;
    delete process.env.AUTH_SECRET;
    mocks.getVideoBucket.mockResolvedValue({
      bucket: { get: mocks.get },
      publicBaseUrl: null,
    });
  });

  afterEach(() => {
    if (prevVideoSecret === undefined) delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    else process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = prevVideoSecret;
    if (prevAuthSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = prevAuthSecret;
  });

  it('streams R2 object with private no-store headers for a valid HMAC-signed token', async () => {
    const r2Key = 'tenants/ws_1/videos/run_99/voiceover.mp3';
    const token = await createSignedDownloadToken({
      videoId: r2Key,
      userId: 'render-asset',
      tenantId: 'ws_1',
      ttlSeconds: 300,
      secret: SECRET,
    });
    const payload = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00]);
    mocks.get.mockResolvedValue({
      body: payload,
      size: payload.byteLength,
      httpMetadata: { contentType: 'audio/mpeg' },
    });

    const req = new NextRequest(
      `https://aff.mekongmind.com/api/media/render-asset?token=${encodeURIComponent(token)}`,
    );
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(res.headers.get('Content-Length')).toBe(String(payload.byteLength));
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    expect(mocks.get).toHaveBeenCalledWith(r2Key);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(payload);
  });

  it('returns 401 when token is missing, tampered, or expired', async () => {
    const missing = await GET(new NextRequest('https://aff.mekongmind.com/api/media/render-asset'));
    expect(missing.status).toBe(401);

    const token = await createSignedDownloadToken({
      videoId: 'tenants/ws_1/videos/run_1/a.mp3',
      userId: 'render-asset',
      tenantId: 'ws_1',
      ttlSeconds: 300,
      secret: SECRET,
    });
    const tampered = `${token.slice(0, -4)}dead`;
    const badSig = await GET(
      new NextRequest(
        `https://aff.mekongmind.com/api/media/render-asset?token=${encodeURIComponent(tampered)}`,
      ),
    );
    expect(badSig.status).toBe(401);

    const expiredToken = await createSignedDownloadToken({
      videoId: 'tenants/ws_1/videos/run_1/a.mp3',
      userId: 'render-asset',
      tenantId: 'ws_1',
      ttlSeconds: -10,
      secret: SECRET,
    });
    const expired = await GET(
      new NextRequest(
        `https://aff.mekongmind.com/api/media/render-asset?token=${encodeURIComponent(expiredToken)}`,
      ),
    );
    expect(expired.status).toBe(401);
  });

  it('returns 403 when token key is outside tenants/{tenantId}/videos/ prefix', async () => {
    const crossTenantToken = await createSignedDownloadToken({
      videoId: 'tenants/ws_other/videos/run_1/a.mp3',
      userId: 'render-asset',
      tenantId: 'ws_1',
      ttlSeconds: 300,
      secret: SECRET,
    });
    const res = await GET(
      new NextRequest(
        `https://aff.mekongmind.com/api/media/render-asset?token=${encodeURIComponent(crossTenantToken)}`,
      ),
    );
    expect(res.status).toBe(403);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('returns 404 when R2 object is missing and 503 when signing secret is unconfigured', async () => {
    const token = await createSignedDownloadToken({
      videoId: 'tenants/ws_1/videos/run_1/missing.mp4',
      userId: 'render-asset',
      tenantId: 'ws_1',
      ttlSeconds: 300,
      secret: SECRET,
    });
    mocks.get.mockResolvedValue(null);

    const notFound = await GET(
      new NextRequest(
        `https://aff.mekongmind.com/api/media/render-asset?token=${encodeURIComponent(token)}`,
      ),
    );
    expect(notFound.status).toBe(404);

    delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    const noSecret = await GET(
      new NextRequest(
        `https://aff.mekongmind.com/api/media/render-asset?token=${encodeURIComponent(token)}`,
      ),
    );
    expect(noSecret.status).toBe(503);
  });
});
