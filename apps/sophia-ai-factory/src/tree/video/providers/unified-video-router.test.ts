import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  lookupUserApiKey: vi.fn(),
  submitFalVideoJob: vi.fn(),
  submitReplicateVideoJob: vi.fn(),
  submitWaveSpeedJob: vi.fn(),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.lookupUserApiKey,
}));
vi.mock('@/tree/video/radar/model-radar-scorer', () => ({
  rankModelsForTask: vi.fn(() => [
    { aggregator: 'fal-ai', modelId: 'wan-video' },
    { aggregator: 'replicate', modelId: 'svd' },
  ]),
}));
vi.mock('./fal-aggregator-client', () => ({ submitFalVideoJob: mocks.submitFalVideoJob }));
vi.mock('./replicate-aggregator-client', () => ({ submitReplicateVideoJob: mocks.submitReplicateVideoJob }));
vi.mock('./wavespeed-ssrf-client', () => ({
  submitWaveSpeedJob: mocks.submitWaveSpeedJob,
  resolveWaveSpeedModelSlug: (intent: string, options?: { qualityTier?: string }) => {
    if (intent === 'talking_head') {
      return options?.qualityTier === 'cost_optimized' ? 'kwaivgi/kling-avatar' : 'bytedance/omnihuman';
    }
    return 'bytedance/seedance-v1-pro';
  },
}));

import { routeVideoGenerationJob } from './unified-video-router';

const request = {
  userId: 'user-1',
  campaignId: 'camp-1',
  sceneTask: 'BROLL_TECH_LOOP',
  prompt: 'cinematic b-roll',
  durationSec: 5,
  aspectRatio: '9:16',
} as unknown as Parameters<typeof routeVideoGenerationJob>[0];

describe('routeVideoGenerationJob', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(['STORE_UNAVAILABLE', 'DECRYPT_FAILED', 'KEY_VERSION_UNSUPPORTED'])(
    'reports a distinct failure code instead of a missing-key code for %s',
    async (code) => {
      mocks.lookupUserApiKey.mockResolvedValue({ status: code });

      const result = await routeVideoGenerationJob(request);

      expect(result.ok).toBe(false);
      expect(result.ok === false && result.error.code).toBe(`BYOK_${code}`);
      expect(result.ok === false && result.error.message).toBe('Unable to load stored BYOK credentials');
    },
  );

  it('returns a failure result when neither aggregator credential is stored', async () => {
    mocks.lookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });

    const result = await routeVideoGenerationJob(request);

    expect(result.ok).toBe(false);
    expect(result.ok === false && result.error.code).toBe('BYOK_KEY_MISSING');
  });

  it('treats undefined wavespeed lookup from legacy mocks as NOT_CONFIGURED and falls back to replicate', async () => {
    mocks.lookupUserApiKey.mockImplementation(async (_userId: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'NOT_CONFIGURED' };
      if (provider === 'wavespeed') return undefined;
      if (provider === 'replicate') return { status: 'FOUND', key: 'r8_test_key_123456' };
      return { status: 'NOT_CONFIGURED' };
    });
    mocks.submitReplicateVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'rep-1',
        aggregator: 'replicate',
        modelId: 'svd',
        status: 'QUEUED',
        estimatedCostUsd: 0.12,
      },
    });

    const result = await routeVideoGenerationJob(request);

    expect(result.ok).toBe(true);
    expect(result.ok && result.value.aggregator).toBe('replicate');
    expect(mocks.submitWaveSpeedJob).not.toHaveBeenCalled();
    expect(mocks.submitReplicateVideoJob).toHaveBeenCalledTimes(1);
  });

  it('fails over from fal-ai to WaveSpeedAI Pillar #2 before Replicate Pillar #3', async () => {
    mocks.lookupUserApiKey.mockImplementation(async (_userId: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal_key:secret_123456' };
      if (provider === 'wavespeed') return { status: 'FOUND', key: 'ws_live_1234567890abcdef' };
      if (provider === 'replicate') return { status: 'FOUND', key: 'r8_test_key_123456' };
      return { status: 'NOT_CONFIGURED' };
    });
    mocks.submitFalVideoJob.mockResolvedValue({
      ok: false,
      error: { code: 'HTTP_503', message: 'fal overloaded' },
    });
    mocks.submitWaveSpeedJob.mockResolvedValue({
      ok: true,
      value: {
        predictionId: 'ws-pred-1',
        modelSlug: 'bytedance/omnihuman',
        status: 'QUEUED',
        pollUrl: 'https://api.wavespeed.ai/api/v3/predictions/ws-pred-1/result',
      },
    });

    const avatarRequest = {
      ...request,
      sceneTask: 'AVATAR_TALKING_HEAD',
      imageUrl: 'https://cdn.example.com/kol.jpg',
      audioUrl: 'https://cdn.example.com/voice.mp3',
    } as unknown as Parameters<typeof routeVideoGenerationJob>[0];

    const result = await routeVideoGenerationJob(avatarRequest);

    expect(result.ok).toBe(true);
    expect(result.ok && result.value).toMatchObject({
      jobId: 'ws-pred-1',
      aggregator: 'wavespeed',
      modelId: 'bytedance/omnihuman',
      status: 'QUEUED',
    });
    expect(mocks.submitWaveSpeedJob).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'ws_live_1234567890abcdef',
        modelSlug: 'bytedance/omnihuman',
        userId: 'user-1',
      }),
    );
    expect(mocks.submitReplicateVideoJob).not.toHaveBeenCalled();
  });

  it('falls over to Replicate Pillar #3 when both fal-ai and WaveSpeedAI fail', async () => {
    mocks.lookupUserApiKey.mockImplementation(async (_userId: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal_key:secret_123456' };
      if (provider === 'wavespeed') return { status: 'FOUND', key: 'ws_live_1234567890abcdef' };
      if (provider === 'replicate') return { status: 'FOUND', key: 'r8_test_key_123456' };
      return { status: 'NOT_CONFIGURED' };
    });
    mocks.submitFalVideoJob.mockResolvedValue({
      ok: false,
      error: { code: 'HTTP_503', message: 'fal down' },
    });
    mocks.submitWaveSpeedJob.mockResolvedValue({
      ok: false,
      error: { code: 'HTTP_502', message: 'wavespeed down' },
    });
    mocks.submitReplicateVideoJob.mockResolvedValue({
      ok: true,
      value: {
        jobId: 'rep-2',
        aggregator: 'replicate',
        modelId: 'svd',
        status: 'QUEUED',
        estimatedCostUsd: 0.15,
      },
    });

    const result = await routeVideoGenerationJob(request);

    expect(result.ok).toBe(true);
    expect(result.ok && result.value.aggregator).toBe('replicate');
    expect(mocks.submitFalVideoJob).toHaveBeenCalledTimes(1);
    expect(mocks.submitWaveSpeedJob).toHaveBeenCalledTimes(1);
    expect(mocks.submitReplicateVideoJob).toHaveBeenCalledTimes(1);
  });
});
