import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const { mockFetchNewCheckpoints, mockFetchCampaign, mockLoggerError } = vi.hoisted(() => ({
  mockFetchNewCheckpoints: vi.fn(),
  mockFetchCampaign: vi.fn(),
  mockLoggerError: vi.fn(),
}));

vi.mock('../campaign-queries', () => ({
  fetchNewCheckpoints: mockFetchNewCheckpoints,
  fetchCampaign: mockFetchCampaign,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: mockLoggerError,
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

import { campaignStream } from '../campaign-stream-manager';
import {
  DEFAULT_POLL_MS,
  MAX_CONSECUTIVE_ERRORS,
  MAX_STREAM_DURATION_MS,
  type CampaignStreamEvent,
} from '../types';

async function collectAll(gen: AsyncGenerator<CampaignStreamEvent>): Promise<CampaignStreamEvent[]> {
  const events: CampaignStreamEvent[] = [];
  let done = false;
  while (!done) {
    const nextPromise = gen.next();
    await vi.advanceTimersByTimeAsync(DEFAULT_POLL_MS);
    const res = await nextPromise;
    if (res.done) {
      done = true;
    } else {
      events.push(res.value);
    }
  }
  return events;
}

describe('campaignStream', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('streams checkpoints, status changes, progress updates, and ends on completed', async () => {
    mockFetchNewCheckpoints
      .mockResolvedValueOnce([
        {
          type: 'step_complete',
          timestamp: '2026-06-01T00:00:01.000Z',
          campaignId: 'camp-1',
          step: 'script',
          completedAt: '2026-06-01T00:00:01.000Z',
          metadata: {},
        },
      ])
      .mockResolvedValueOnce([]);

    mockFetchCampaign
      .mockResolvedValueOnce({ status: 'running', progress: 40 })
      .mockResolvedValueOnce({ status: 'completed', progress: 100 });

    const events = await collectAll(campaignStream('camp-1'));

    expect(events[0]).toMatchObject({ type: 'progress_update', progress: 0, label: 'Connecting…' });
    expect(events.some((e) => e.type === 'heartbeat')).toBe(true);
    expect(events.some((e) => e.type === 'step_complete' && e.step === 'script')).toBe(true);
    expect(
      events.some(
        (e) => e.type === 'status_change' && e.previousStatus === 'running' && e.status === 'completed',
      ),
    ).toBe(true);
    expect(events.some((e) => e.type === 'progress_update' && e.progress === 40)).toBe(true);
    expect(events.some((e) => e.type === 'progress_update' && e.progress === 100)).toBe(true);
    expect(events[events.length - 1]).toMatchObject({
      type: 'stream_end',
      finalStatus: 'completed',
      finalProgress: 100,
    });
  });

  it('yields CAMPAIGN_FAILED error and stream_end when campaign fails', async () => {
    mockFetchNewCheckpoints.mockResolvedValueOnce([]);
    mockFetchCampaign.mockResolvedValueOnce({ status: 'failed', progress: 25 });

    const events = await collectAll(campaignStream('camp-fail'));

    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'error',
          code: 'CAMPAIGN_FAILED',
          terminal: true,
        }),
        expect.objectContaining({
          type: 'stream_end',
          finalStatus: 'failed',
          finalProgress: 25,
        }),
      ]),
    );
  });

  it('does not drop checkpoint events on transient fetchCampaign error', async () => {
    const checkpointEvent: CampaignStreamEvent = {
      type: 'step_complete',
      timestamp: '2026-06-01T00:00:02.000Z',
      campaignId: 'camp-retry',
      step: 'tts',
      completedAt: '2026-06-01T00:00:02.000Z',
      metadata: { durationSec: 12 },
    };

    mockFetchNewCheckpoints
      .mockResolvedValueOnce([checkpointEvent])
      .mockResolvedValueOnce([checkpointEvent]);

    mockFetchCampaign
      .mockRejectedValueOnce(new Error('Transient D1 timeout'))
      .mockResolvedValueOnce({ status: 'completed', progress: 100 });

    const events = await collectAll(campaignStream('camp-retry'));

    expect(mockFetchNewCheckpoints).toHaveBeenCalledTimes(2);
    const firstCursor = mockFetchNewCheckpoints.mock.calls[0][1];
    const secondCursor = mockFetchNewCheckpoints.mock.calls[1][1];
    expect(secondCursor).toBe(firstCursor);

    const stepCompletes = events.filter((e) => e.type === 'step_complete');
    expect(stepCompletes).toHaveLength(1);
    expect(stepCompletes[0]).toMatchObject({ step: 'tts', completedAt: '2026-06-01T00:00:02.000Z' });
    expect(events[events.length - 1]).toMatchObject({ type: 'stream_end', finalStatus: 'completed' });
  });

  it('continues polling when fetchCampaign returns null and ends on video_timeout', async () => {
    mockFetchNewCheckpoints.mockResolvedValue([]);
    mockFetchCampaign
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: 'video_timeout', progress: 80 });

    const events = await collectAll(campaignStream('camp-null'));
    expect(events[events.length - 1]).toMatchObject({
      type: 'stream_end',
      finalStatus: 'video_timeout',
      finalProgress: 80,
    });
    expect(events.some((e) => e.type === 'error')).toBe(false);
  });

  it('terminates with STREAM_ERROR after MAX_CONSECUTIVE_ERRORS', async () => {
    mockFetchNewCheckpoints.mockRejectedValueOnce('non-error-failure');
    mockFetchNewCheckpoints.mockRejectedValue(new Error('Persistent DB outage'));

    const events = await collectAll(campaignStream('camp-err'));

    expect(mockLoggerError).toHaveBeenCalledTimes(MAX_CONSECUTIVE_ERRORS);
    expect(events[events.length - 2]).toMatchObject({
      type: 'error',
      code: 'STREAM_ERROR',
      terminal: true,
    });
    expect(events[events.length - 1]).toMatchObject({
      type: 'stream_end',
      finalStatus: 'unknown',
      finalProgress: -1,
    });
  });

  it('terminates with STREAM_TIMEOUT when MAX_STREAM_DURATION_MS is exceeded', async () => {
    mockFetchNewCheckpoints.mockResolvedValue([]);
    mockFetchCampaign.mockImplementation(async () => {
      vi.advanceTimersByTime(MAX_STREAM_DURATION_MS + 1_000);
      return { status: 'running', progress: 50 };
    });

    const events = await collectAll(campaignStream('camp-timeout'));

    expect(events[events.length - 2]).toMatchObject({
      type: 'error',
      code: 'STREAM_TIMEOUT',
      terminal: false,
    });
    expect(events[events.length - 1]).toMatchObject({
      type: 'stream_end',
      finalStatus: 'running',
      finalProgress: 50,
    });
  });
});
