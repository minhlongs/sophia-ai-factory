/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  authorizeVideoAccess: vi.fn(),
  loggerWarn: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/land/video/publishing/video-access-control', () => ({
  authorizeVideoAccess: mocks.authorizeVideoAccess,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mocks.loggerWarn,
    error: mocks.loggerError,
    info: vi.fn(),
  },
}));

import { GET, OPTIONS } from '../route';

function makeReq(videoId: string): NextRequest {
  return new NextRequest(`https://example.com/api/videos/${videoId}/hls`, { method: 'GET' });
}

describe('GET /api/videos/[id]/hls (F01 security hardening)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 with private no-store headers and no wildcard CORS when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);

    const res = await GET(makeReq('vid-1'), { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(401);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect(mocks.authorizeVideoAccess).not.toHaveBeenCalled();
  });

  it('returns 403 when user does not own the video', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-2' });
    mocks.authorizeVideoAccess.mockResolvedValueOnce({ denied: true, reason: 'unauthorized' });

    const res = await GET(makeReq('vid-1'), { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(403);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ error: 'forbidden' });
  });

  it('returns 403 when video access is revoked', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-1' });
    mocks.authorizeVideoAccess.mockResolvedValueOnce({ denied: true, reason: 'revoked' });

    const res = await GET(makeReq('vid-1'), { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'access_revoked' });
  });

  it('returns 404 when video does not exist', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-1' });
    mocks.authorizeVideoAccess.mockResolvedValueOnce({ denied: true, reason: 'not_found' });

    const res = await GET(makeReq('missing'), { params: Promise.resolve({ id: 'missing' }) });

    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
  });

  it('returns 425 when video is not ready', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-1' });
    mocks.authorizeVideoAccess.mockResolvedValueOnce({ denied: true, reason: 'not_ready' });

    const res = await GET(makeReq('vid-1'), { params: Promise.resolve({ id: 'vid-1' }) });
    expect(res.status).toBe(425);
  });

  it('returns 503 when D1/R2 is unavailable', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-1' });
    mocks.authorizeVideoAccess.mockResolvedValueOnce({ denied: true, reason: 'db_error' });

    const res = await GET(makeReq('vid-1'), { params: Promise.resolve({ id: 'vid-1' }) });
    expect(res.status).toBe(503);
  });

  it('returns 501 JSON with fallbackUrl and private headers for authorized owner', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user-1' });
    mocks.authorizeVideoAccess.mockResolvedValueOnce({
      granted: true,
      access: { r2Key: 'videos/vid-1.mp4', r2Bucket: {} as R2Bucket, publicBaseUrl: null },
    });

    const res = await GET(makeReq('vid-1'), { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(501);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    const body = (await res.json()) as { error: string; fallbackUrl: string };
    expect(body.error).toBe('hls_not_implemented');
    expect(body.fallbackUrl).toBe('/api/videos/vid-1/url');
  });

  it('OPTIONS returns 204 without wildcard CORS', async () => {
    const res = await OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });
});
