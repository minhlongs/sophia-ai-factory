/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  verifySignedDownloadToken: vi.fn(),
  getD1: vi.fn(),
  getVideoBucket: vi.fn(),
  loggerWarn: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/seed/security/signed-url', () => ({
  verifySignedDownloadToken: mocks.verifySignedDownloadToken,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

vi.mock('@/land/video/storage/r2-binding', () => ({
  getVideoBucket: mocks.getVideoBucket,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    warn: mocks.loggerWarn,
    error: mocks.loggerError,
    info: vi.fn(),
  },
}));

import { GET } from '../route';

const SIGNING_ENV_KEYS = [
  'VIDEO_DOWNLOAD_SIGNING_SECRET',
  'AUTH_SECRET',
  'JWT_SECRET',
] as const;

describe('GET /api/videos/[id]/download (F02 fail-closed signing secret)', () => {
  const savedEnv = new Map<string, string | undefined>();

  beforeEach(() => {
    vi.clearAllMocks();
    savedEnv.clear();
    for (const key of SIGNING_ENV_KEYS) {
      savedEnv.set(key, process.env[key]);
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of SIGNING_ENV_KEYS) {
      const value = savedEnv.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('fails closed with 503 when no signing secret env var is configured', async () => {
    const req = new NextRequest('https://example.com/api/videos/vid-1/download?token=forged-token');

    const res = await GET(req, { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: 'signing_secret_unavailable' });
    expect(mocks.verifySignedDownloadToken).not.toHaveBeenCalled();
  });

  it('returns 403 when token is missing', async () => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'test-secret';
    const req = new NextRequest('https://example.com/api/videos/vid-1/download');

    const res = await GET(req, { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(403);
    expect(mocks.verifySignedDownloadToken).not.toHaveBeenCalled();
  });

  it('verifies token against configured secret and returns 403 on invalid signature', async () => {
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'real-secret';
    mocks.verifySignedDownloadToken.mockResolvedValueOnce({ valid: false, expired: false });
    const req = new NextRequest('https://example.com/api/videos/vid-1/download?token=bad-token');

    const res = await GET(req, { params: Promise.resolve({ id: 'vid-1' }) });

    expect(res.status).toBe(403);
    expect(mocks.verifySignedDownloadToken).toHaveBeenCalledWith({
      token: 'bad-token',
      videoId: 'vid-1',
      secret: 'real-secret',
    });
  });
});
