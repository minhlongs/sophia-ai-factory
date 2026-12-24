/**
 * video-generate-poll — visual step fail-closed tests.
 *
 * Deterministic mocks only. No paid provider calls.
 *
 * Covers:
 * - Missing BYOK → fail closed, no provider call
 * - Invalid BYOK (STORE_UNAVAILABLE / DECRYPT_FAILED) → fail closed
 * - Provider returns no video URL → fail closed, no Wan fallback
 * - Provider throws → fail closed, no silent fallback
 * - No spend grant → fail closed before any provider call
 * - Unsupported (non-visual) provider → fail closed (capability compatibility)
 * - lookupUserApiKey scoped to requesting userId (tenant isolation)
 * - Happy path: FOUND key → provider called → video URL returned
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  buildProviderPool: vi.fn(),
  selectWithStrategy: vi.fn(),
  lookupUserApiKey: vi.fn(),
  getHeyGenKey: vi.fn(),
  pollHeyGenVideo: vi.fn(),
  pollDidVideo: vi.fn(),
  emitProgress: vi.fn(),
  writeStageCheckpoint: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@/forest/quota/provider-pool', () => ({ buildProviderPool: mocks.buildProviderPool }));
vi.mock('@/forest/quota/routing-strategy', () => ({
  selectWithStrategy: mocks.selectWithStrategy,
  NoProvidersAvailableError: class NoProvidersAvailableError extends Error {
    constructor(public taskType: string) {
      super(`No AI provider available for task '${taskType}'`);
      this.name = 'NoProvidersAvailableError';
    }
  },
}));
vi.mock('@/tree/byok/user-api-key-store', () => ({ lookupUserApiKey: mocks.lookupUserApiKey }));
vi.mock('@/tree/credentials/get-provider-key', () => ({ getHeyGenKey: mocks.getHeyGenKey }));
vi.mock('./video-generate-visual', () => ({
  pollHeyGenVideo: mocks.pollHeyGenVideo,
  pollDidVideo: mocks.pollDidVideo,
}));
vi.mock('./video-generate-helpers', () => ({
  emitProgress: mocks.emitProgress,
  writeStageCheckpoint: mocks.writeStageCheckpoint,
  POLL_MAX_ATTEMPTS: 18,
}));

import { executeVisualStep, VisualStepBlockedError } from './video-generate-poll';
import { NoProvidersAvailableError } from '@/forest/quota/routing-strategy';

const baseParams = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  missionId: 'mission-1',
  prompt: 'A product demo video',
  routingStrategy: 'priority',
  sleep: vi.fn().mockResolvedValue(undefined),
  spendGrant: {
    estimatedUpperBoundUsd: 0.05,
    reservedCapUsd: 0.10,
    expiresAt: Date.now() + 60_000,
  },
};

function poolWith(provider: 'heygen' | 'd-id', hasUserKey: boolean) {
  return [{ provider, model: provider === 'heygen' ? 'v2' : 'd-id-studio', hasUserKey, costPerUnit: 0.02, healthScore: 1, quotaRemaining: 10, usageCount: 0, estimatedCost: 0.02 }];
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.buildProviderPool.mockResolvedValue(poolWith('heygen', true));
  mocks.selectWithStrategy.mockReturnValue({ provider: 'heygen', strategy: 'priority' });
  mocks.lookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'user-heygen-key' });
  mocks.getHeyGenKey.mockResolvedValue(null);
  mocks.pollHeyGenVideo.mockResolvedValue({ videoUrl: 'https://heygen.example.com/video.mp4', provider: 'heygen' });
  mocks.pollDidVideo.mockResolvedValue({ videoUrl: null, provider: 'd-id' });
});

describe('executeVisualStep — fail-closed BYOK enforcement', () => {
  it('happy path: FOUND BYOK key → provider called → video URL returned, no Wan', async () => {
    const result = await executeVisualStep(baseParams);

    expect(result.finalVideoUrl).toBe('https://heygen.example.com/video.mp4');
    expect(result.selectedVisualProvider).toBe('heygen');
    expect(result.wanJobId).toBeUndefined();
    expect(mocks.lookupUserApiKey).toHaveBeenCalledWith('user-1', 'heygen');
    expect(mocks.pollHeyGenVideo).toHaveBeenCalled();
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it('missing BYOK (NOT_CONFIGURED) → fail closed, no provider call', async () => {
    mocks.lookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });

    await expect(executeVisualStep(baseParams)).rejects.toMatchObject({
      code: 'BYOK_NOT_CONFIGURED',
      name: 'VisualStepBlockedError',
    });
    expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it.each([['STORE_UNAVAILABLE'], ['DECRYPT_FAILED'], ['KEY_VERSION_UNSUPPORTED']])(
    'invalid BYOK (%s) → fail closed, no provider call',
    async (status) => {
      mocks.lookupUserApiKey.mockResolvedValue({ status });

      await expect(executeVisualStep(baseParams)).rejects.toMatchObject({
        code: `BYOK_${status}`,
        name: 'VisualStepBlockedError',
      });
      expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
      expect(mocks.pollDidVideo).not.toHaveBeenCalled();
    },
  );

  it('no spend grant → fail closed before any provider call', async () => {
    const { spendGrant, ...paramsWithoutGrant } = baseParams;

    await expect(executeVisualStep(paramsWithoutGrant)).rejects.toMatchObject({
      code: 'COST_AUTHORIZATION_REQUIRED',
      name: 'VisualStepBlockedError',
    });
    expect(mocks.lookupUserApiKey).not.toHaveBeenCalled();
    expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it('expired spend grant → fail closed', async () => {
    await expect(
      executeVisualStep({ ...baseParams, spendGrant: { ...baseParams.spendGrant, expiresAt: Date.now() - 1000 } }),
    ).rejects.toMatchObject({ code: 'SPEND_GRANT_EXPIRED', name: 'VisualStepBlockedError' });
    expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
  });

  it('provider returns no video URL → fail closed, no silent Wan fallback', async () => {
    mocks.pollHeyGenVideo.mockResolvedValue({ videoUrl: null, provider: 'heygen' });

    await expect(executeVisualStep(baseParams)).rejects.toMatchObject({
      code: 'TIMEOUT',
      name: 'VisualStepBlockedError',
    });
    expect(mocks.pollHeyGenVideo).toHaveBeenCalled();
    // Wan fallback must NOT be invoked: pollWanVideo is not imported/called anywhere in this step.
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it('provider throws → fail closed, no silent Wan fallback', async () => {
    mocks.pollHeyGenVideo.mockRejectedValue(new Error('HeyGen upstream 502'));

    await expect(executeVisualStep(baseParams)).rejects.toMatchObject({
      code: 'HEYGEN_FAILED',
      name: 'VisualStepBlockedError',
    });
    expect(mocks.pollHeyGenVideo).toHaveBeenCalled();
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it('no providers available → fail closed', async () => {
    mocks.buildProviderPool.mockResolvedValue([]);
    mocks.selectWithStrategy.mockImplementation(() => {
      throw new NoProvidersAvailableError('visual');
    });

    await expect(executeVisualStep(baseParams)).rejects.toMatchObject({
      code: 'NO_PROVIDERS_AVAILABLE',
      name: 'VisualStepBlockedError',
    });
    expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it('unsupported (non-visual) provider → fail closed (capability compatibility)', async () => {
    mocks.selectWithStrategy.mockReturnValue({ provider: 'openrouter', strategy: 'priority' });

    await expect(executeVisualStep(baseParams)).rejects.toMatchObject({
      code: 'UNSUPPORTED_PROVIDER',
      name: 'VisualStepBlockedError',
    });
    expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
    expect(mocks.pollDidVideo).not.toHaveBeenCalled();
  });

  it('D-ID path: FOUND key → pollDidVideo called → video URL returned', async () => {
    mocks.buildProviderPool.mockResolvedValue(poolWith('d-id', true));
    mocks.selectWithStrategy.mockReturnValue({ provider: 'd-id', strategy: 'priority' });
    mocks.lookupUserApiKey.mockResolvedValue({ status: 'FOUND', key: 'user-did-key' });
    mocks.pollDidVideo.mockResolvedValue({ videoUrl: 'https://d-id.example.com/video.mp4', provider: 'd-id' });

    const result = await executeVisualStep(baseParams);

    expect(result.finalVideoUrl).toBe('https://d-id.example.com/video.mp4');
    expect(result.selectedVisualProvider).toBe('d-id');
    expect(mocks.lookupUserApiKey).toHaveBeenCalledWith('user-1', 'd-id');
    expect(mocks.pollDidVideo).toHaveBeenCalled();
    expect(mocks.pollHeyGenVideo).not.toHaveBeenCalled();
  });

  it('falls back to legacy user_credentials HeyGen key when user_api_keys is NOT_CONFIGURED', async () => {
    mocks.lookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
    mocks.getHeyGenKey.mockResolvedValue({ key: 'legacy-heygen-key', source: 'user' });

    const result = await executeVisualStep(baseParams);

    expect(result.finalVideoUrl).toBe('https://heygen.example.com/video.mp4');
    expect(mocks.getHeyGenKey).toHaveBeenCalledWith({ userId: 'user-1', fallbackToPlatform: false });
  });

  it('tenant isolation: lookupUserApiKey called only with requesting userId, not another tenant', async () => {
    await executeVisualStep({ ...baseParams, userId: 'tenant-a-user' });

    expect(mocks.lookupUserApiKey).toHaveBeenCalledWith('tenant-a-user', 'heygen');
    // The same userId is used for both pool build and key lookup — no cross-tenant credential use.
    expect(mocks.buildProviderPool).toHaveBeenCalledWith('tenant-a-user', expect.any(Object));
  });
});
