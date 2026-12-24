import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockLookupUserApiKey = vi.fn();
const mockListUserApiKeyProviders = vi.fn();

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: (...args: unknown[]) => mockLookupUserApiKey(...args),
  listUserApiKeyProviders: (...args: unknown[]) => mockListUserApiKeyProviders(...args),
}));

import {
  checkProviderKeyState,
  isProviderKeyValid,
  getValidDecryptedProviders,
  evaluateCredentialGate,
} from '../credential-gate';

describe('credential-gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checkProviderKeyState handles FOUND (valid & blank), NOT_CONFIGURED, and STORE_UNAVAILABLE', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'FOUND', key: 'sk-valid' });
    expect(await checkProviderKeyState('u1', 'openrouter')).toEqual({ usable: true });

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'FOUND', key: '   ' });
    expect(await checkProviderKeyState('u1', 'openrouter')).toEqual({
      usable: false,
      reason: 'NOT_CONFIGURED',
    });

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    expect(await checkProviderKeyState('u1', 'openrouter')).toEqual({
      usable: false,
      reason: 'NOT_CONFIGURED',
    });

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'DECRYPTION_ERROR' });
    expect(await checkProviderKeyState('u1', 'openrouter')).toEqual({
      usable: false,
      reason: 'STORE_UNAVAILABLE',
      status: 'DECRYPTION_ERROR',
    });
  });

  it('isProviderKeyValid and getValidDecryptedProviders filter usable keys', async () => {
    mockLookupUserApiKey
      .mockResolvedValueOnce({ status: 'FOUND', key: 'sk-1' })
      .mockResolvedValueOnce({ status: 'NOT_CONFIGURED' })
      .mockResolvedValueOnce({ status: 'FOUND', key: 'sk-2' });

    expect(await isProviderKeyValid('u1', 'openrouter')).toBe(true);
    const valid = await getValidDecryptedProviders('u1', ['elevenlabs', 'heygen']);
    expect(valid).toEqual(['heygen']);
  });

  it('evaluateCredentialGate handles requiredProvider pass, missing, and unreadable', async () => {
    mockListUserApiKeyProviders.mockResolvedValue(['openrouter']);
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'FOUND', key: 'sk-ok' });

    const ok = await evaluateCredentialGate({ workspaceId: 'ws_1', requiredProvider: 'openrouter' }, 'u1');
    expect(ok.passed).toBe(true);
    expect(ok.gate.code).toBe('CREDENTIAL_OK');

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    const missing = await evaluateCredentialGate({ workspaceId: 'ws_1', requiredProvider: 'openrouter' }, 'u1');
    expect(missing.passed).toBe(false);
    expect(missing.gate.code).toBe('MISSING_PROVIDER_CREDENTIAL');

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'D1_UNAVAILABLE' });
    const unreadable = await evaluateCredentialGate({ workspaceId: 'ws_1', requiredProvider: 'openrouter' }, 'u1');
    expect(unreadable.passed).toBe(false);
    expect(unreadable.gate.code).toBe('PROVIDER_CREDENTIAL_UNREADABLE');
  });

  it('evaluateCredentialGate handles empty providers, list failure, invalid decryption, and general pass', async () => {
    mockListUserApiKeyProviders.mockRejectedValueOnce(new Error('D1 read error'));
    const noKeys = await evaluateCredentialGate({ workspaceId: 'ws_1' }, 'u1');
    expect(noKeys.passed).toBe(false);
    expect(noKeys.gate.code).toBe('NO_BYOK_CREDENTIALS');

    mockListUserApiKeyProviders.mockResolvedValueOnce(['openrouter']);
    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'DECRYPTION_ERROR' });
    const invalid = await evaluateCredentialGate({ workspaceId: 'ws_1' }, 'u1');
    expect(invalid.passed).toBe(false);
    expect(invalid.gate.code).toBe('INVALID_BYOK_CREDENTIAL');

    mockListUserApiKeyProviders.mockResolvedValueOnce(['openrouter', 'elevenlabs']);
    mockLookupUserApiKey
      .mockResolvedValueOnce({ status: 'FOUND', key: 'sk-1' })
      .mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    const valid = await evaluateCredentialGate({ workspaceId: 'ws_1' }, 'u1');
    expect(valid.passed).toBe(true);
    expect(valid.configuredProviders).toEqual(['openrouter']);
  });
});
