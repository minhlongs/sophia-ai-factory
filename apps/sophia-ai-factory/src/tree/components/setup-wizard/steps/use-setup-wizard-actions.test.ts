import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_WIZARD_CONFIG } from './use-setup-wizard-helpers';
import { requestKeyValidation, validateAndSaveConfiguredKeys } from './use-setup-wizard-actions';

vi.mock('@/seed/security/use-csrf-token', () => ({ getCsrfHeaders: () => ({}) }));

afterEach(() => vi.unstubAllGlobals());

describe('unverified provider credentials', () => {
  it('keeps UNKNOWN unverified and blocks saving instead of silently dropping the optional key', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ valid: false, status: 'UNKNOWN', message: 'Cannot verify authentication with public endpoint', latencyMs: 1 }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await requestKeyValidation('fal-ai', 'synthetic-opaque-token', 'fallback');
    expect(result).toMatchObject({ valid: false, unverified: true, errorMessage: 'Cannot verify authentication with public endpoint' });
    const verify = vi.fn().mockResolvedValue(result.valid);
    await expect(validateAndSaveConfiguredKeys({
      config: { ...INITIAL_WIZARD_CONFIG,
        OPENROUTER_API_KEY: 'sk-or-synthetic-token',
        FAL_API_KEY: 'synthetic-opaque-token',
      },
      status: { OPENROUTER_API_KEY: 'valid' }, verifyKey: verify,
      saveFailedFallback: 'Verification required',
    })).rejects.toThrow('Verification for fal-ai failed');
    expect(verify).toHaveBeenCalledWith('fal-ai', 'FAL_API_KEY', 'synthetic-opaque-token');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/setup-wizard/validate-key');
  });
});
