import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runPollVideo } from '../video-poller-runner';
import { runPollVideoStep } from '@/land/video/generation/orchestrator/callback-processor';
import { executeTtsStep } from '../../video-generate-tts';

const mocks = vi.hoisted(() => ({
  pollVideoStatus: vi.fn(),
  createServerClient: vi.fn(),
  captureServer: vi.fn().mockResolvedValue(undefined),
  buildProviderPool: vi.fn(),
  selectWithStrategy: vi.fn(),
  emitProgress: vi.fn().mockResolvedValue(undefined),
  writeStageCheckpoint: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/land/video/generation/generate-campaign-video-poller', () => ({
  pollVideoStatus: mocks.pollVideoStatus,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock('@/forest/telemetry/posthog-capture', () => ({
  captureServer: mocks.captureServer,
}));

vi.mock('@/tree/signals/posthog-capture', () => ({
  captureServer: mocks.captureServer,
}));

vi.mock('@/forest/quota/provider-pool', () => ({
  buildProviderPool: mocks.buildProviderPool,
}));

vi.mock('@/forest/quota/routing-strategy', () => ({
  selectWithStrategy: mocks.selectWithStrategy,
  NoProvidersAvailableError: class extends Error {},
}));

vi.mock('../../video-generate-helpers', () => ({
  emitProgress: mocks.emitProgress,
  writeStageCheckpoint: mocks.writeStageCheckpoint,
  getVideoBucket: vi.fn().mockResolvedValue(null),
  uploadBufferToR2: vi.fn(),
  downloadToBuffer: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('Wave 2 poller runners (F07) & strict BYOK TTS fail-closed (F14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pollVideoStatus.mockResolvedValue({
      video_url: 'https://cdn.heygen.ai/out.mp4',
      thumbnail_url: 'https://cdn.heygen.ai/thumb.jpg',
    });
  });

  it('runPollVideo forwards userId, sleep, and runStep into pollVideoStatus', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const runStep = vi.fn(async <T>(_l: string, fn: () => Promise<T>) => fn());

    const res = await runPollVideo({
      campaignId: 'camp-1',
      userId: 'user-7',
      tier: 'PREMIUM',
      videoJobId: 'hg-job-1',
      topic: 'Skincare',
      updateStatus: vi.fn().mockResolvedValue(undefined),
      notifyUser: vi.fn().mockResolvedValue(undefined),
      sleep,
      runStep: async (label, fn) => runStep(label, fn) as ReturnType<typeof fn>,
    });

    expect(res.video_url).toBe('https://cdn.heygen.ai/out.mp4');
    expect(mocks.pollVideoStatus).toHaveBeenCalledWith(
      'hg-job-1',
      'PREMIUM',
      'camp-1',
      expect.objectContaining({ userId: 'user-7', sleep }),
    );
  });

  it('runPollVideoStep forwards userId into pollVideoStatus', async () => {
    const res = await runPollVideoStep({
      campaignId: 'camp-2',
      userId: 'user-8',
      tier: 'BASIC',
      videoJobId: 'hg-job-2',
      topic: 'Tech',
      updateStatus: vi.fn().mockResolvedValue(undefined),
      notifyUser: vi.fn().mockResolvedValue(undefined),
    });

    expect(res.video_url).toBe('https://cdn.heygen.ai/out.mp4');
    expect(mocks.pollVideoStatus).toHaveBeenCalledWith(
      'hg-job-2',
      'BASIC',
      'camp-2',
      expect.objectContaining({ userId: 'user-8' }),
    );
  });

  it('executeTtsStep fails closed with BYOK_REQUIRED when no customer TTS provider is available (F14)', async () => {
    mocks.buildProviderPool.mockResolvedValue([]);

    await expect(
      executeTtsStep({
        userId: 'user-no-byok',
        tenantId: 'tenant-1',
        missionId: 'mission-1',
        audioR2Key: 'video-jobs/mission-1/audio.mp3',
        voiceoverText: 'Hello world',
        routingStrategy: 'cost-optimized',
      }),
    ).rejects.toMatchObject({ name: 'ByokLookupFailedError', code: 'BYOK_REQUIRED' });

    expect(mocks.writeStageCheckpoint).toHaveBeenCalledWith(
      'mission-1',
      'generate_tts',
      'failed',
      'tenant-1',
      {},
      'BYOK_REQUIRED',
    );
  });
});
