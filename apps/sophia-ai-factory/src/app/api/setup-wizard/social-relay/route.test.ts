import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  lookupUserApiKey: vi.fn(),
  setUserApiKey: vi.fn(),
  clearUserApiKey: vi.fn(),
  checkLimit: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.lookupUserApiKey,
  setUserApiKey: mocks.setUserApiKey,
  clearUserApiKey: mocks.clearUserApiKey,
}));
vi.mock('@/seed/security/encryption-aes-gcm', () => ({
  maskApiKey: (k: string) => `${k.slice(0, 3)}...${k.slice(-4)}`,
}));
vi.mock('@/forest/middleware/rate-limiter', () => ({
  globalRateLimiter: { checkLimit: mocks.checkLimit },
  createRateLimitResponse: () => new Response(JSON.stringify({ error: 'Rate limited' }), { status: 429 }),
}));

import { DELETE, GET, POST } from './route';

describe('/api/setup-wizard/social-relay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue({ id: 'user-basic-1', tier: 'BASIC' });
    mocks.checkLimit.mockReturnValue({ allowed: true });
    mocks.setUserApiKey.mockResolvedValue(undefined);
    mocks.clearUserApiKey.mockResolvedValue(undefined);
  });

  it('returns 401 when unauthenticated on GET, POST, and DELETE', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect(
      (await POST(new NextRequest('https://app.test/api/setup-wizard/social-relay', { method: 'POST', body: '{}' }))).status,
    ).toBe(401);
    expect((await DELETE()).status).toBe(401);
  });

  it('GET returns configured:false when NOT_CONFIGURED, and masked config without raw key when FOUND', async () => {
    mocks.lookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    const emptyRes = await GET();
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({
      configured: false,
      provider: null,
      maskedKey: null,
      profileId: null,
    });
    expect(mocks.lookupUserApiKey).toHaveBeenCalledWith('user-basic-1', 'social_relay');

    mocks.lookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'late', apiKey: 'late_live_secret_9876', profileId: 'prof-42' }),
    });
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

  it('POST validates input, stores via setUserApiKey (HKDF byok-crypto), and returns maskedKey for BASIC users', async () => {
    const badRes = await POST(
      new NextRequest('https://app.test/api/setup-wizard/social-relay', {
        method: 'POST',
        body: JSON.stringify({ provider: 'upload_post', apiKey: 'short' }),
      }),
    );
    expect(badRes.status).toBe(400);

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
    expect(mocks.setUserApiKey).toHaveBeenCalledWith(
      'user-basic-1',
      'social_relay',
      JSON.stringify({ provider: 'upload_post', apiKey: 'up_live_secret_abcd1234', profileId: 'creator-9' }),
    );
  });

  it('DELETE removes social_relay key via clearUserApiKey', async () => {
    const res = await DELETE();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, configured: false });
    expect(mocks.clearUserApiKey).toHaveBeenCalledWith('user-basic-1', 'social_relay');
  });

  it('maps STORE_UNAVAILABLE and BYOK_D1_UNAVAILABLE to 503 and decrypt/store errors to 500', async () => {
    mocks.lookupUserApiKey.mockResolvedValueOnce({ status: 'STORE_UNAVAILABLE' });
    expect((await GET()).status).toBe(503);

    mocks.lookupUserApiKey.mockResolvedValueOnce({ status: 'DECRYPT_FAILED' });
    expect((await GET()).status).toBe(500);

    mocks.setUserApiKey.mockRejectedValueOnce(new Error('BYOK_D1_UNAVAILABLE'));
    expect(
      (await POST(
        new NextRequest('https://app.test/api/setup-wizard/social-relay', {
          method: 'POST',
          body: JSON.stringify({ provider: 'late', apiKey: 'late_live_12345678' }),
        }),
      )).status,
    ).toBe(503);

    mocks.clearUserApiKey.mockRejectedValueOnce(new Error('BYOK_D1_UNAVAILABLE'));
    expect((await DELETE()).status).toBe(503);

    mocks.clearUserApiKey.mockRejectedValueOnce(new Error('unexpected'));
    expect((await DELETE()).status).toBe(500);
  });

  it('handles invalid JSON and rate limiting', async () => {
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
  });

  it('rejects custom_webhook without webhookUrl and blocks private/SSRF URLs with 400', async () => {
    const missingUrlRes = await POST(
      new NextRequest('https://app.test/api/setup-wizard/social-relay', {
        method: 'POST',
        body: JSON.stringify({ provider: 'custom_webhook', apiKey: 'whsec_secret_12345' }),
      }),
    );
    expect(missingUrlRes.status).toBe(400);

    const ssrfRes = await POST(
      new NextRequest('https://app.test/api/setup-wizard/social-relay', {
        method: 'POST',
        body: JSON.stringify({
          provider: 'custom_webhook',
          apiKey: 'whsec_secret_12345',
          webhookUrl: 'https://169.254.169.254/latest/meta-data',
        }),
      }),
    );
    expect(ssrfRes.status).toBe(400);

    const validWhRes = await POST(
      new NextRequest('https://app.test/api/setup-wizard/social-relay', {
        method: 'POST',
        body: JSON.stringify({
          provider: 'custom_webhook',
          apiKey: 'whsec_secret_12345',
          webhookUrl: 'https://n8n.example.com/webhook/sophia',
        }),
      }),
    );
    expect(validWhRes.status).toBe(200);
    expect(await validWhRes.json()).toEqual({
      ok: true,
      configured: true,
      provider: 'custom_webhook',
      maskedKey: 'whs...2345',
      profileId: null,
    });
  });
});
