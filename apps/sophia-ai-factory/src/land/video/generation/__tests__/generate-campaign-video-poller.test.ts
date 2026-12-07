import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockCheckVideoGenerationStatus = vi.fn();

vi.mock('@/seed/ai/video-generator', () => ({
  checkVideoGenerationStatus: (...args: unknown[]) => mockCheckVideoGenerationStatus(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { pollVideoStatus } from '../generate-campaign-video-poller';

describe('pollVideoStatus', () => {
  const onUpdate = vi.fn().mockResolvedValue(undefined);
  const onNotify = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns video output immediately when status is completed', async () => {
    mockCheckVideoGenerationStatus.mockResolvedValueOnce({
      status: 'completed',
      output: { video_url: 'https://cdn.example.com/v.mp4', thumbnail_url: 'https://cdn.example.com/t.jpg' },
    });

    const result = await pollVideoStatus('job-1', 'PREMIUM', 'camp-1', {
      onUpdate,
      onNotify,
      topic: 'AI Shorts',
    });

    expect(result).toEqual({
      video_url: 'https://cdn.example.com/v.mp4',
      thumbnail_url: 'https://cdn.example.com/t.jpg',
    });
  });

  it('retries once on transient error and succeeds on retry', async () => {
    mockCheckVideoGenerationStatus
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockResolvedValueOnce({
        status: 'completed',
        output: { video_url: 'https://cdn.example.com/v2.mp4', thumbnail_url: 'https://cdn.example.com/t2.jpg' },
      });

    const promise = pollVideoStatus('job-2', 'PREMIUM', 'camp-2', {
      onUpdate,
      onNotify,
      topic: 'Affiliate Video',
    });
    await vi.advanceTimersByTimeAsync(5000);
    const result = await promise;

    expect(result.video_url).toBe('https://cdn.example.com/v2.mp4');
    expect(mockCheckVideoGenerationStatus).toHaveBeenCalledTimes(2);
  });

  it('continues polling when transient retry also fails, then completes', async () => {
    mockCheckVideoGenerationStatus
      .mockRejectedValueOnce(new Error('network timeout'))
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce({ status: 'processing' })
      .mockResolvedValueOnce({
        status: 'completed',
        output: { video_url: 'https://cdn.example.com/v3.mp4', thumbnail_url: 'https://cdn.example.com/t3.jpg' },
      });

    const promise = pollVideoStatus('job-3', 'PREMIUM', 'camp-3', {
      onUpdate,
      onNotify,
      topic: 'SaaS Demo',
    });
    await vi.advanceTimersByTimeAsync(20000);
    const result = await promise;

    expect(result.video_url).toBe('https://cdn.example.com/v3.mp4');
    expect(mockCheckVideoGenerationStatus).toHaveBeenCalledTimes(4);
  });

  it('updates status, notifies, and throws on permanent error', async () => {
    mockCheckVideoGenerationStatus.mockRejectedValueOnce(new Error('Invalid API key'));

    await expect(
      pollVideoStatus('job-4', 'PREMIUM', 'camp-4', { onUpdate, onNotify, topic: 'Bad Key' }),
    ).rejects.toThrow('Invalid API key');

    expect(onUpdate).toHaveBeenCalledWith('failed', 70, { error_message: 'Invalid API key' });
    expect(onNotify).toHaveBeenCalledOnce();
  });

  it('updates status, notifies, and throws when provider reports failed status', async () => {
    mockCheckVideoGenerationStatus.mockResolvedValueOnce({
      status: 'failed',
      error: 'Avatar render error',
    });

    await expect(
      pollVideoStatus('job-5', 'PREMIUM', 'camp-5', { onUpdate, onNotify, topic: 'Failed Render' }),
    ).rejects.toThrow('Avatar render error');

    expect(onUpdate).toHaveBeenCalledWith('failed', 70, { error_message: 'Avatar render error' });
    expect(onNotify).toHaveBeenCalledOnce();
  });
});
