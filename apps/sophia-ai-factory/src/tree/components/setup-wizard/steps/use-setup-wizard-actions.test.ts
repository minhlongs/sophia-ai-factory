import { afterEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_WIZARD_CONFIG } from './use-setup-wizard-helpers';
import {
  hasMinimumRequiredByokKey,
  requestKeyValidation,
  validateAndSaveConfiguredKeys,
} from './use-setup-wizard-actions';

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

  it('saves 1-Key FAL_API_KEY cleanly without requiring OPENROUTER_API_KEY', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const verify = vi.fn().mockResolvedValue(true);

    const saved = await validateAndSaveConfiguredKeys({
      config: { ...INITIAL_WIZARD_CONFIG, FAL_API_KEY: 'fal-id:fal-secret-123' },
      status: { FAL_API_KEY: 'idle' },
      verifyKey: verify,
      saveFailedFallback: 'Save failed',
    });

    expect(verify).toHaveBeenCalledWith('fal-ai', 'FAL_API_KEY', 'fal-id:fal-secret-123');
    expect(saved).toEqual(['fal-ai']);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/user/byok',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('recognizes FAL_API_KEY, OPENROUTER_API_KEY, ANTHROPIC_API_KEY, or saved providers as minimum required key', () => {
    expect(hasMinimumRequiredByokKey(INITIAL_WIZARD_CONFIG, [])).toBe(false);
    expect(hasMinimumRequiredByokKey({ ...INITIAL_WIZARD_CONFIG, FAL_API_KEY: 'id:secret' }, [])).toBe(true);
    expect(hasMinimumRequiredByokKey(INITIAL_WIZARD_CONFIG, ['fal-ai'])).toBe(true);
    expect(hasMinimumRequiredByokKey({ ...INITIAL_WIZARD_CONFIG, OPENROUTER_API_KEY: 'sk-or-1' }, [])).toBe(true);
    expect(hasMinimumRequiredByokKey(INITIAL_WIZARD_CONFIG, ['openrouter'])).toBe(true);
    expect(hasMinimumRequiredByokKey({ ...INITIAL_WIZARD_CONFIG, ANTHROPIC_API_KEY: 'sk-ant-1' }, [])).toBe(true);
  });
});
