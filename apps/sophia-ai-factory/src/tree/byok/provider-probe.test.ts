import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { probeProviderApiKey } from './provider-probe';

describe('provider-probe', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('masks sensitive key bytes in the probe result', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });

    const result = await probeProviderApiKey('openrouter', 'sk-or-v1-abcdef1234567890');
    expect(result.maskedKey).toBe('****...7890');
    expect(result.valid).toBe(true);
    expect(result.status).toBe('ACTIVE');
  });

  it('classifies HTTP 401/403 as invalid credentials', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
    });

    const result = await probeProviderApiKey('elevenlabs', 'invalid-eleven-key-1234');
    expect(result.valid).toBe(false);
    expect(result.status).toBe('INVALID');
    expect(result.httpStatus).toBe(401);
    expect(result.message).toContain('Invalid API key');
  });

  it('classifies network timeouts as PROVIDER_UNAVAILABLE', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('TimeoutError: request timed out'));

    const result = await probeProviderApiKey('anthropic', 'sk-ant-test-key-1234');
    expect(result.valid).toBe(false);
    expect(result.status).toBe('PROVIDER_UNAVAILABLE');
    expect(result.httpStatus).toBe(504);
  });

  it('returns UNKNOWN for unsupported providers', async () => {
    const result = await probeProviderApiKey('unsupported-llm', 'sk-key-1234');
    expect(result.valid).toBe(false);
    expect(result.status).toBe('UNKNOWN');
  });

  it('classifies HTTP 429/402 quota responses as PROVIDER_UNAVAILABLE and non-auth 400 properly', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 429 });
    const rateRes = await probeProviderApiKey('openrouter', 'sk-or-v1-quota-1234');
    expect(rateRes.valid).toBe(false);
    expect(rateRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(rateRes.message).toContain('quota or rate limit reached (429)');

    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 400 });
    const badReq = await probeProviderApiKey('openrouter', 'sk-or-v1-badreq-1234');
    expect(badReq.valid).toBe(false);
    expect(badReq.message).toContain('Provider returned status 400');

    globalThis.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 402 });
    const noCredits = await probeProviderApiKey('openrouter', 'sk-or-v1-nocredits-1234');
    expect(noCredits.valid).toBe(false);
    expect(noCredits.httpStatus).toBe(402);
    expect(noCredits.message).toContain('insufficient credits');
  });

  it('rejects OpenRouter keys whose /api/v1/auth/key metadata reports remaining credit <= 0', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ data: { limit: 5, limit_remaining: 0 } }),
    });
    const exhausted = await probeProviderApiKey('openrouter', 'sk-or-v1-exhausted-9999');
    expect(exhausted.ok).toBe(false);
    expect(exhausted.valid).toBe(false);
    expect(exhausted.httpStatus).toBe(402);
    expect(exhausted.message_vi).toContain('hết hạn mức tín dụng');

    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ data: { limit: null, limit_remaining: null } }),
    });
    const uncapped = await probeProviderApiKey('openrouter', 'sk-or-v1-uncapped-8888');
    expect(uncapped.ok).toBe(true);
    expect(uncapped.valid).toBe(true);
  });

  it('verifies fal-ai using authenticated read-only request listing, never the public catalog', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce({ ok: false, status: 404 });
    globalThis.fetch = fetchMock;

    const publicOkRes = await probeProviderApiKey('fal-ai', 'fake-fal-id:fake-fal-secret');
    expect(publicOkRes.ok).toBe(true);
    expect(publicOkRes.valid).toBe(true);
    expect(publicOkRes.status).toBe('ACTIVE');
    expect(publicOkRes.httpStatus).toBe(200);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.fal.ai/v1/models/requests/by-endpoint?endpoint_id=fal-ai%2Fflux%2Fdev&limit=1',
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Key fake-fal-id:fake-fal-secret' },
      }),
    );

    const invalidRes = await probeProviderApiKey('fal-ai', 'fake-fal-bad:secret');
    expect(invalidRes.ok).toBe(false);
    expect(invalidRes.valid).toBe(false);
    expect(invalidRes.status).toBe('INVALID');
    expect(invalidRes.httpStatus).toBe(401);
    expect(invalidRes.message).toContain('Invalid API key');

    const notFoundRes = await probeProviderApiKey('fal-ai', 'fake-fal-404:secret');
    expect(notFoundRes.ok).toBe(false);
    expect(notFoundRes.valid).toBe(false);
    expect(notFoundRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(notFoundRes.httpStatus).toBe(404);
    expect(notFoundRes.message).toContain('endpoint not found (404)');

    const blankRes = await probeProviderApiKey('fal-ai', '   ');
    expect(blankRes.ok).toBe(false);
    expect(blankRes.valid).toBe(false);
    expect(blankRes.status).toBe('INVALID');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('keeps fal permission errors and timeouts fail-closed without reading request history', async () => {
    const json = vi.fn();
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json })
      .mockResolvedValueOnce({ ok: false, status: 403, json })
      .mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'));
    globalThis.fetch = fetchMock;
    expect((await probeProviderApiKey('fal-ai', 'fake-fal:secret')).valid).toBe(true);
    const denied = await probeProviderApiKey('fal-ai', 'fake-fal:secret');
    expect(denied.valid).toBe(false);
    expect(denied.message).toContain('permission or scope (403)');
    const timeout = await probeProviderApiKey('fal-ai', 'fake-fal:secret');
    expect(timeout.valid).toBe(false);
    expect(timeout.status).toBe('PROVIDER_UNAVAILABLE');
    expect(json).not.toHaveBeenCalled();
  });

  it('probes muapi via GET https://api.muapi.ai/api/v1/key/info with x-api-key header', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({ ok: false, status: 403 });
    globalThis.fetch = fetchMock;

    const okRes = await probeProviderApiKey('muapi', 'fake-muapi-key-1234');
    expect(okRes.ok).toBe(true);
    expect(okRes.valid).toBe(true);
    expect(okRes.status).toBe('ACTIVE');
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.muapi.ai/api/v1/key/info',
      expect.objectContaining({
        method: 'GET',
        headers: { 'x-api-key': 'fake-muapi-key-1234' },
      }),
    );

    const forbiddenRes = await probeProviderApiKey('muapi', 'fake-muapi-bad-1234');
    expect(forbiddenRes.ok).toBe(false);
    expect(forbiddenRes.valid).toBe(false);
    expect(forbiddenRes.status).toBe('INVALID');
    expect(forbiddenRes.httpStatus).toBe(403);
    expect(forbiddenRes.message).toContain('permission or scope (403)');
  });

  it('uses HeyGen v3 current-user verification with x-api-key after v2 deprecation', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    globalThis.fetch = fetchMock;

    const result = await probeProviderApiKey('heygen', 'fake-heygen-key-1234');

    expect(result.valid).toBe(false);
    expect(result.httpStatus).toBe(401);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.heygen.com/v3/users/me',
      expect.objectContaining({
        method: 'GET',
        headers: {
          'x-api-key': 'fake-heygen-key-1234',
          accept: 'application/json',
        },
      }),
    );
  });

  it('distinguishes denied access, missing endpoint, and transient failure', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 403 })
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: false, status: 503 });

    const scopeRes = await probeProviderApiKey('elevenlabs', 'fake-eleven-scoped-1234');
    expect(scopeRes.valid).toBe(false);
    expect(scopeRes.status).toBe('INVALID');
    expect(scopeRes.message).toContain('permission or scope (403)');

    const missingEndpointRes = await probeProviderApiKey('replicate', 'r8_fake_1234');
    expect(missingEndpointRes.valid).toBe(false);
    expect(missingEndpointRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(missingEndpointRes.message).toContain('endpoint not found (404)');

    const transientRes = await probeProviderApiKey('anthropic', 'sk-ant-fake-1234');
    expect(transientRes.valid).toBe(false);
    expect(transientRes.status).toBe('PROVIDER_UNAVAILABLE');
    expect(transientRes.message).toContain('temporarily unavailable (503)');
  });
  it.each(['sk-token••••••••suffix', 'sk-token********suffix'])('rejects masked credentials before network I/O', async (key) => {
    globalThis.fetch = vi.fn();
    const result = await probeProviderApiKey('muapi', key);
    expect(result.valid).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(['service-user:secret123', 'Basic service-user:secret123', 'Basic c2VydmljZS11c2VyOnNlY3JldDEyMw=='])(
    'sends exactly one Basic encoding for D-ID %s', async (key) => {
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200 });
      expect((await probeProviderApiKey('d-id', key)).valid).toBe(true);
      expect(fetch).toHaveBeenCalledWith('https://api.d-id.com/credits', expect.objectContaining({
        headers: { Authorization: 'Basic c2VydmljZS11c2VyOnNlY3JldDEyMw==' },
      }));
    },
  );

  it.each(['screenshotone', 'urlbox', 'shotstack', 'creatomate'] as const)(
    'verifies Pro Video BYOK provider %s non-destructively without upstream fetch',
    async (provider) => {
      globalThis.fetch = vi.fn();
      const okRes = await probeProviderApiKey(provider, `${provider}_valid_key_123456`);
      expect(okRes.ok).toBe(true);
      expect(okRes.valid).toBe(true);
      expect(okRes.status).toBe('ACTIVE');
      expect(fetch).not.toHaveBeenCalled();

      const badRes = await probeProviderApiKey(provider, 'https://example.com/not-a-key');
      expect(badRes.ok).toBe(false);
      expect(badRes.valid).toBe(false);
      expect(badRes.status).toBe('INVALID');
      expect(fetch).not.toHaveBeenCalled();
    },
  );

});
