import { afterEach, describe, expect, it, vi } from 'vitest';
import { probeProviderApiKey } from './provider-probe';

describe('ElevenLabs /v1/user probe contract', () => {
  const originalFetch = globalThis.fetch;
  const key = 'synthetic-elevenlabs-secret-1234';

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('authenticates with xi-api-key and accepts successful user JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ user_id: 'synthetic-user', subscription: { tier: 'free' } }),
    });
    globalThis.fetch = fetchMock;

    const result = await probeProviderApiKey('elevenlabs', key);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.elevenlabs.io/v1/user',
      expect.objectContaining({ method: 'GET', headers: { 'xi-api-key': key } }),
    );
    expect(result).toMatchObject({ ok: true, valid: true, status: 'ACTIVE', httpStatus: 200, maskedKey: '****...1234' });
    expect(result.message).toBe('Connection successful and key is active');
  });

  it.each([
    ['detail.code', { code: 'invalid_api_key', type: 'validation_error' }, 'INVALID'],
    ['detail.code', { code: 'missing_permissions', type: 'invalid_api_key' }, 'UNKNOWN'],
    ['detail.code', { code: 'quota_exceeded', type: 'validation_error' }, 'PROVIDER_UNAVAILABLE'],
    ['legacy detail.status', { status: 'invalid_api_key' }, 'INVALID'],
    ['legacy detail.type', { type: 'quota_exceeded' }, 'PROVIDER_UNAVAILABLE'],
  ])('classifies HTTP 400 via %s', async (_source, detail, expected) => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: { ...detail, message: `response contains ${key}` } }),
    });

    const result = await probeProviderApiKey('elevenlabs', key);

    expect(result.status).toBe(expected);
    expect(result.httpStatus).toBe(400);
    expect(result.valid).toBe(false);
    expect(result.message).not.toContain(key);
    expect(JSON.stringify(result)).not.toContain(key);
  });

  it('does not infer invalid credentials from generic validation_error', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ detail: { code: 'validation_error', type: 'validation_error' } }),
    });

    const result = await probeProviderApiKey('elevenlabs', key);
    expect(result.status).toBe('UNKNOWN');
    expect(result.valid).toBe(false);
  });

  it.each([
    ['missing detail', {}],
    ['unknown code', { detail: { code: 'unrecognized_provider_error' } }],
    ['malformed JSON', undefined],
  ])('returns UNKNOWN for HTTP 400 with %s', async (_label, payload) => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => {
        if (payload === undefined) throw new SyntaxError('Invalid JSON');
        return payload;
      },
    });

    const result = await probeProviderApiKey('elevenlabs', key);
    expect(result).toMatchObject({ ok: false, valid: false, status: 'UNKNOWN', httpStatus: 400 });
    expect(JSON.stringify(result)).not.toContain(key);
  });

  it('returns UNKNOWN and invalid when successful response JSON is malformed', async () => {
    const jsonError = new Error(`invalid JSON containing ${key}`);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => { throw jsonError; },
    });

    const result = await probeProviderApiKey('elevenlabs', key);

    expect(result).toMatchObject({ ok: false, valid: false, status: 'UNKNOWN' });
    expect(JSON.stringify(result)).not.toContain(key);
    expect(result.message).not.toContain(jsonError.message);
  });

  it.each([
    ['null', null],
    ['array', []],
    ['missing user_id', { subscription: {} }],
    ['empty user_id', { user_id: '   ' }],
  ])('rejects successful JSON with %s as UNKNOWN', async (_label, payload) => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => payload,
    });
    const result = await probeProviderApiKey('elevenlabs', key);
    expect(result).toMatchObject({ ok: false, valid: false, status: 'UNKNOWN' });
  });

  it('maps timeout to unavailable and never includes raw key/error detail', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error(`TimeoutError: ${key}`));

    const result = await probeProviderApiKey('elevenlabs', key);

    expect(result).toMatchObject({ ok: false, valid: false, status: 'PROVIDER_UNAVAILABLE', httpStatus: 504 });
    expect(result.maskedKey).toBe('****...1234');
    expect(result.message).toContain('timed out');
    expect(JSON.stringify(result)).not.toContain(key);
  });
});
