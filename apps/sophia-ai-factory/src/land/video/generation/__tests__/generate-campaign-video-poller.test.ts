import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pollVideoStatus, type CampaignRunStepFn } from '../generate-campaign-video-poller';

const mocks = vi.hoisted(() => ({
  checkVideoGenerationStatus: vi.fn(),
  getVideoService: vi.fn(),
}));

vi.mock('@/seed/ai/video-generator', () => ({
  checkVideoGenerationStatus: mocks.checkVideoGenerationStatus,
}));

vi.mock('@/land/services/factory', () => ({
  ServiceFactory: { getVideoService: mocks.getVideoService },
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('pollVideoStatus (F07)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes userId and getVideoService and uses injected durable sleep/runStep', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const runStepSpy = vi.fn();
    const runStep: CampaignRunStepFn = async (label, fn) => {
      runStepSpy(label, fn);
      return fn();
    };
    const customGetVideoService = vi.fn();

    mocks.checkVideoGenerationStatus
      .mockResolvedValueOnce({ status: 'processing' })
      .mockResolvedValueOnce({
        status: 'completed',
        output: {
          video_url: 'https://cdn.heygen.ai/final.mp4',
          thumbnail_url: 'https://cdn.heygen.ai/thumb.jpg',
        },
      });

    const result = await pollVideoStatus('job-123', 'PREMIUM', 'camp-1', {
      userId: 'user-42',
      topic: 'AI Skincare',
      onUpdate: vi.fn().mockResolvedValue(undefined),
      onNotify: vi.fn().mockResolvedValue(undefined),
      getVideoService: customGetVideoService,
      sleep,
      runStep,
    });

    expect(result).toEqual({
      video_url: 'https://cdn.heygen.ai/final.mp4',
      thumbnail_url: 'https://cdn.heygen.ai/thumb.jpg',
    });
    expect(mocks.checkVideoGenerationStatus).toHaveBeenNthCalledWith(
      1,
      'job-123',
      'PREMIUM',
      'user-42',
      customGetVideoService,
    );
    expect(runStepSpy).toHaveBeenCalledWith('poll-video-check-0', expect.any(Function));
    expect(sleep).toHaveBeenCalledWith('poll-video-wait-0', 5000);
    expect(runStepSpy).toHaveBeenCalledWith('poll-video-check-1', expect.any(Function));
  });

  it('retries once on transient network error and notifies on permanent failure', async () => {
    const sleep = vi.fn().mockResolvedValue(undefined);
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn().mockResolvedValue(undefined);

    mocks.checkVideoGenerationStatus
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockResolvedValueOnce({ status: 'failed', error: 'Invalid avatar' });

    await expect(
      pollVideoStatus('job-456', 'BASIC', 'camp-2', {
        userId: 'user-99',
        topic: 'Tech Gadgets',
        onUpdate,
        onNotify,
        sleep,
      }),
    ).rejects.toThrow('Invalid avatar');

    expect(sleep).toHaveBeenCalledWith('poll-video-retry-wait-0', 5000);
    expect(onUpdate).toHaveBeenCalledWith('failed', 70, { error_message: 'Invalid avatar' });
    expect(onNotify).toHaveBeenCalledWith(expect.stringContaining('Invalid avatar'));
  });
});
