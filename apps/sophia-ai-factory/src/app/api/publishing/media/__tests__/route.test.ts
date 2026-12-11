import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { R2Bucket } from '@cloudflare/workers-types';
import { createSignedDownloadToken } from '@/seed/security/signed-url';
import { GET } from '../route';

const TEST_SECRET = 'publishing-media-signing-secret-32-chars';
const VALID_HASH = 'a'.repeat(64);
const OBJECT_KEY = `private/distribution/org-1/user-1/art-1/v1-${VALID_HASH}.mp4`;
const CANONICAL_URI = `r2://${OBJECT_KEY}`;

function makeRequest(token?: string): NextRequest {
  const url = token
    ? `https://app.sophia.example/api/publishing/media?token=${encodeURIComponent(token)}`
    : 'https://app.sophia.example/api/publishing/media';
  return new NextRequest(url, { method: 'GET' });
}

describe('GET /api/publishing/media', () => {
  beforeEach(() => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = TEST_SECRET;
    delete process.env.AUTH_SECRET;
    delete (globalThis as Record<string, unknown>).__env__;
  });

  afterEach(() => {
    delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    delete process.env.AUTH_SECRET;
    delete (globalThis as Record<string, unknown>).__env__;
    vi.restoreAllMocks();
  });

  it('returns 503 when signing secret is not configured', async () => {
    delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    const res = await GET(makeRequest('any.token'));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'MEDIA_SIGNING_NOT_CONFIGURED' });
  });

  it('returns 401 when token query parameter is missing or malformed', async () => {
    const missingRes = await GET(makeRequest());
    expect(missingRes.status).toBe(401);

    const malformedRes = await GET(makeRequest('not-a-valid-token'));
    expect(malformedRes.status).toBe(401);
  });

  it('returns 401 for tampered signature', async () => {
    const token = await createSignedDownloadToken({
      videoId: CANONICAL_URI,
      userId: 'user-1',
      tenantId: 'org-1',
      ttlSeconds: 900,
      secret: TEST_SECRET,
    });
    const tampered = `${token.slice(0, -4)}dead`;
    const res = await GET(makeRequest(tampered));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'INVALID_TOKEN' });
  });

  it('returns 401 for expired token', async () => {
    const token = await createSignedDownloadToken({
      videoId: CANONICAL_URI,
      userId: 'user-1',
      tenantId: 'org-1',
      ttlSeconds: -10,
      secret: TEST_SECRET,
    });
    const res = await GET(makeRequest(token));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'TOKEN_EXPIRED' });
  });

  it('streams private R2 media directly with private, no-store headers for a valid token', async () => {
    const payloadBytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]);
    const r2 = {
      get: vi.fn(async (key: string) => {
        if (key !== OBJECT_KEY) return null;
        return {
          size: payloadBytes.byteLength,
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: VALID_HASH },
          body: new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(payloadBytes);
              controller.close();
            },
          }),
        };
      }),
    } as unknown as R2Bucket;
    (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

    const token = await createSignedDownloadToken({
      videoId: CANONICAL_URI,
      userId: 'user-1',
      tenantId: 'org-1',
      ttlSeconds: 900,
      secret: TEST_SECRET,
    });

    const res = await GET(makeRequest(token));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
    expect(res.headers.get('Content-Length')).toBe(String(payloadBytes.byteLength));
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');

    const received = new Uint8Array(await res.arrayBuffer());
    expect(received).toEqual(payloadBytes);
    expect(r2.get).toHaveBeenCalledWith(OBJECT_KEY);
  });

  it('returns 404 when R2 object does not exist', async () => {
    const r2 = {
      get: vi.fn(async () => null),
    } as unknown as R2Bucket;
    (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

    const token = await createSignedDownloadToken({
      videoId: CANONICAL_URI,
      userId: 'user-1',
      tenantId: 'org-1',
      ttlSeconds: 900,
      secret: TEST_SECRET,
    });

    const res = await GET(makeRequest(token));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'MEDIA_NOT_FOUND' });
  });
});
