import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserCredentialMock, MockByokKeyRotatedError } = vi.hoisted(() => {
  class MockByokKeyRotatedError extends Error {
    constructor(msg = 'rotated') {
      super(msg);
      this.name = 'ByokKeyRotatedError';
    }
  }
  return {
    getUserCredentialMock: vi.fn(),
    MockByokKeyRotatedError,
  };
});

vi.mock('@/tree/credentials/user-credentials-repo', () => ({
  ByokKeyRotatedError: MockByokKeyRotatedError,
  getUserCredential: getUserCredentialMock,
}));

import { getThumbnailKey } from '@/tree/credentials/provider-key/infra-keys';

describe('getThumbnailKey', () => {
  const originalOpenAiKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    if (originalOpenAiKey !== undefined) {
      process.env.OPENAI_API_KEY = originalOpenAiKey;
    } else {
      delete process.env.OPENAI_API_KEY;
    }
  });

  it('returns user openai credential when present', async () => {
    getUserCredentialMock.mockResolvedValueOnce('user-openai-token');
    const result = await getThumbnailKey({ userId: 'u-1' });
    expect(result).toEqual({ key: 'user-openai-token', source: 'user' });
    expect(getUserCredentialMock).toHaveBeenCalledWith('u-1', 'openai');
  });

  it('falls back to user openrouter credential when openai key is missing', async () => {
    getUserCredentialMock.mockResolvedValueOnce(null).mockResolvedValueOnce('user-or-token');
    const result = await getThumbnailKey({ userId: 'u-1' });
    expect(result).toEqual({ key: 'user-or-token', source: 'user' });
    expect(getUserCredentialMock).toHaveBeenCalledWith('u-1', 'openrouter');
  });

  it('swallows ByokKeyRotatedError and falls back to openrouter then platform', async () => {
    process.env.OPENAI_API_KEY = 'platform-openai-token';
    getUserCredentialMock
      .mockRejectedValueOnce(new MockByokKeyRotatedError())
      .mockRejectedValueOnce(new MockByokKeyRotatedError());

    const result = await getThumbnailKey({ userId: 'u-1', fallbackToPlatform: true });
    expect(result).toEqual({ key: 'platform-openai-token', source: 'platform' });
  });

  it('rethrows unexpected errors from getUserCredential', async () => {
    getUserCredentialMock.mockRejectedValueOnce(new Error('db failure'));
    await expect(getThumbnailKey({ userId: 'u-1' })).rejects.toThrow('db failure');
  });

  it('returns null when no userId and fallbackToPlatform is false (default)', async () => {
    process.env.OPENAI_API_KEY = 'platform-openai-token';
    const result = await getThumbnailKey();
    expect(result).toBeNull();
  });

  it('returns null when fallbackToPlatform is true but env key is unset', async () => {
    const result = await getThumbnailKey({ fallbackToPlatform: true });
    expect(result).toBeNull();
  });
});
