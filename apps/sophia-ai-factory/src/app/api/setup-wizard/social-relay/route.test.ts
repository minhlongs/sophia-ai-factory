import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getD1: vi.fn(),
  encrypt: vi.fn(),
  decrypt: vi.fn(),
  checkLimit: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));
vi.mock('@/seed/security/encryption-aes-gcm', () => ({
  encrypt: mocks.encrypt,
  decrypt: mocks.decrypt,
  maskApiKey: (k: string) => `${k.slice(0, 3)}...${k.slice(-4)}`,
}));
vi.mock('@/forest/middleware/rate-limiter', () => ({
  globalRateLimiter: { checkLimit: mocks.checkLimit },
  createRateLimitResponse: () => new Response(JSON.stringify({ error: 'Rate limited' }), { status: 429 }),
}));

import { DELETE, GET, POST } from './route';

function makeD1(firstRow: unknown = null) {
  const run = vi.fn().mockResolvedValue({ success: true });
  const first = vi.fn().mockResolvedValue(firstRow);
  const bind = vi.fn(() => ({ first, run }));
  const prepare = vi.fn(() => ({ bind }));
  return { prepare, bind, first, run };
}

describe('/api/setup-wizard/social-relay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-basic-1', tier: 'BASIC' });
    mocks.checkLimit.mockReturnValue({ allowed: true });
    mocks.encrypt.mockResolvedValue('ivhex:cipherhex');
  });

  it('returns 401 when unauthenticated on GET, POST, and DELETE', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect(
      (await POST(new NextRequest('https://app.test/api/setup-wizard/social-relay', { method: 'POST', body: '{}' }))).status,
    ).toBe(401);
    expect((await DELETE()).status).toBe(401);
  });

  it('GET returns configured:false when no row exists, and masked config without raw key when configured', async () => {
    mocks.getD1.mockResolvedValueOnce(makeD1(null));
    const emptyRes = await GET();
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({
      configured: false,
      provider: null,
      maskedKey: null,
      profileId: null,
    });

    mocks.getD1.mockResolvedValueOnce(makeD1({ encrypted_key: 'ivhex:cipherhex' }));
    mocks.decrypt.mockResolvedValueOnce(
      JSON.stringify({ provider: 'late', apiKey: 'late_live_secret_9876', profileId: 'prof-42' }),
    );
    const configuredRes = await GET();
    const json = (await configuredRes.json()) as Record<string, unknown>;
    expect(configuredRes.status).toBe(200);
    expect(json).toEqual({
      configured: true,
      provider: 'late',
      maskedKey: 'lat...9876',
      profileId: 'prof-42',
    });
    expect(JSON.stringify(json)).not.toContain('late_live_secret_9876');
  });

  it('POST validates input, encrypts at rest, stores in D1, and returns maskedKey for BASIC users', async () => {
    const badRes = await POST(
      new NextRequest('https://app.test/api/setup-wizard/social-relay', {
        method: 'POST',
        body: JSON.stringify({ provider: 'upload_post', apiKey: 'short' }),
      }),
    );
    expect(badRes.status).toBe(400);

    const d1 = makeD1();
    mocks.getD1.mockResolvedValueOnce(d1);
    const okRes = await POST(
      new NextRequest('https://app.test/api/setup-wizard/social-relay', {
        method: 'POST',
        body: JSON.stringify({
          provider: 'upload_post',
          apiKey: 'up_live_secret_abcd1234',
          profileId: 'creator-9',
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as Record<string, unknown>;
    expect(body).toEqual({
      ok: true,
      configured: true,
      provider: 'upload_post',
      maskedKey: 'up_...1234',
      profileId: 'creator-9',
    });
    expect(mocks.encrypt).toHaveBeenCalledWith(
      JSON.stringify({ provider: 'upload_post', apiKey: 'up_live_secret_abcd1234', profileId: 'creator-9' }),
    );
    expect(d1.bind).toHaveBeenCalledWith('user-basic-1', 'social_relay', 'ivhex:cipherhex');
  });

  it('DELETE removes social_relay row for current user', async () => {
    const d1 = makeD1();
    mocks.getD1.mockResolvedValueOnce(d1);
    const res = await DELETE();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, configured: false });
    expect(d1.bind).toHaveBeenCalledWith('user-basic-1', 'social_relay');
  });

  it('returns 503 when D1 storage is unavailable', async () => {
    mocks.getD1.mockResolvedValue(null);
    expect((await GET()).status).toBe(503);
    expect(
      (await POST(
        new NextRequest('https://app.test/api/setup-wizard/social-relay', {
          method: 'POST',
          body: JSON.stringify({ provider: 'late', apiKey: 'late_live_12345678' }),
        }),
      )).status,
    ).toBe(503);
    expect((await DELETE()).status).toBe(503);
  });

  it('handles invalid JSON, rate limiting, and Uint8Array encrypted blobs', async () => {
    expect(
      (await POST(
        new NextRequest('https://app.test/api/setup-wizard/social-relay', {
          method: 'POST',
          body: '{invalid-json',
        }),
      )).status,
    ).toBe(400);

    mocks.checkLimit.mockReturnValueOnce({ allowed: false });
    expect((await GET()).status).toBe(429);

    mocks.getD1.mockResolvedValueOnce(
      makeD1({ encrypted_key: new TextEncoder().encode('ivhex:cipherhex') }),
    );
    mocks.decrypt.mockResolvedValueOnce(
      JSON.stringify({ provider: 'upload_post', apiKey: 'up_live_bytes_5678' }),
    );
    const blobRes = await GET();
    expect(blobRes.status).toBe(200);
    expect(await blobRes.json()).toEqual({
      configured: true,
      provider: 'upload_post',
      maskedKey: 'up_...5678',
      profileId: null,
    });
  });
});
