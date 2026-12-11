import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processHeyGenPayload } from '../event-processor';
import type { HeyGenWebhookPayload } from '../types';

const mockEq2 = vi.fn().mockResolvedValue({ data: null, error: null });
const mockEq1 = vi.fn(() => ({
  eq: mockEq2,
  then: (resolve: (val: unknown) => void) => resolve({ data: null, error: null }),
}));
const mockUpdate = vi.fn(() => ({ eq: mockEq1 }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(() => ({
    from: mockFrom,
  })),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

const mockCompleteVideoFromWebhook = vi.fn();
const mockFailVideoFromWebhook = vi.fn();
vi.mock('@/land/fulfillment/complete-video-from-webhook', () => ({
  completeVideoFromWebhook: (...args: unknown[]) => mockCompleteVideoFromWebhook(...args),
  failVideoFromWebhook: (...args: unknown[]) => mockFailVideoFromWebhook(...args),
}));

const mockHandleOnboardingDelivery = vi.fn();
vi.mock('../onboarding-delivery', () => ({
  handleOnboardingDelivery: (...args: unknown[]) => mockHandleOnboardingDelivery(...args),
}));

describe('heygen event-processor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCompleteVideoFromWebhook.mockResolvedValue(undefined);
    mockFailVideoFromWebhook.mockResolvedValue(undefined);
    mockHandleOnboardingDelivery.mockResolvedValue(undefined);
    mockEq2.mockResolvedValue({ data: null, error: null });
  });

  it('handles avatar_video.success event with event_data', async () => {
    const payload: HeyGenWebhookPayload = {
      event_type: 'avatar_video.success',
      event_data: {
        video_id: 'hg-1',
        video_url: 'https://cdn.heygen.com/v1.mp4',
        thumbnail_url: 'https://cdn.heygen.com/t1.jpg',
        duration: 30,
      },
    };
    const res = await processHeyGenPayload(payload, 'hg-1', 'user-1');
    expect(await res.json()).toEqual({ ok: true });
    expect(mockCompleteVideoFromWebhook).toHaveBeenCalledWith(
      {
        video_id: 'hg-1',
        video_url: 'https://cdn.heygen.com/v1.mp4',
        thumbnail_url: 'https://cdn.heygen.com/t1.jpg',
        duration: 30,
      },
      'user-1',
    );
    expect(mockHandleOnboardingDelivery).toHaveBeenCalledWith(
      'hg-1',
      'https://cdn.heygen.com/v1.mp4',
      'user-1',
    );
  });

  it('handles avatar_video.fail event', async () => {
    const payload: HeyGenWebhookPayload = {
      event_type: 'avatar_video.fail',
      event_data: {
        video_id: 'hg-2',
        error: 'render timeout',
      },
    };
    const res = await processHeyGenPayload(payload, 'hg-2', 'user-2');
    expect(await res.json()).toEqual({ ok: true });
    expect(mockFailVideoFromWebhook).toHaveBeenCalledWith(
      { video_id: 'hg-2', error: 'render timeout' },
      'user-2',
    );
  });

  it('ignores legacy event without heygenJobId', async () => {
    const res = await processHeyGenPayload({ status: 'completed' }, undefined, null);
    expect(await res.json()).toEqual({ ok: true, ignored: 'no_video_id' });
  });

  it('ignores non-terminal processing status in legacy flow', async () => {
    const res = await processHeyGenPayload({ status: 'processing' }, 'hg-3', 'user-1');
    expect(await res.json()).toEqual({ ok: true, ignored: 'non_terminal' });
  });

  it('persists legacy completed status with ownerUserId and triggers onboarding delivery', async () => {
    const payload: HeyGenWebhookPayload = {
      status: 'completed',
      video_url: 'https://cdn.heygen.com/legacy.mp4',
      thumbnail_url: 'https://cdn.heygen.com/legacy.jpg',
      duration: 45,
    };
    const res = await processHeyGenPayload(payload, 'hg-4', 'user-4');
    expect(await res.json()).toEqual({ ok: true });
    expect(mockEq2).toHaveBeenCalledWith('user_id', 'user-4');
    expect(mockHandleOnboardingDelivery).toHaveBeenCalledWith(
      'hg-4',
      'https://cdn.heygen.com/legacy.mp4',
      'user-4',
    );
  });

  it('handles avatar_video.success and avatar_video.fail with flat payload fallbacks', async () => {
    const resSuccess = await processHeyGenPayload(
      { event_type: 'avatar_video.success' },
      undefined,
      null,
    );
    expect(await resSuccess.json()).toEqual({ ok: true });
    expect(mockCompleteVideoFromWebhook).toHaveBeenCalledWith(
      {
        video_id: '',
        video_url: '',
        thumbnail_url: undefined,
        duration: undefined,
      },
      null,
    );

    const resFail = await processHeyGenPayload(
      { event_type: 'avatar_video.fail' },
      undefined,
      null,
    );
    expect(await resFail.json()).toEqual({ ok: true });
    expect(mockFailVideoFromWebhook).toHaveBeenCalledWith(
      { video_id: '', error: undefined },
      null,
    );
  });

  it('persists legacy failed status without ownerUserId and handles D1 errors gracefully', async () => {
    const res1 = await processHeyGenPayload({ status: 'failed', error: 'bad input' }, 'hg-5', null);
    expect(await res1.json()).toEqual({ ok: true });
    expect(mockHandleOnboardingDelivery).not.toHaveBeenCalled();

    mockEq2.mockRejectedValueOnce(new Error('D1 write error'));
    const res2 = await processHeyGenPayload({ status: 'completed' }, 'hg-6', 'user-6');
    expect(await res2.json()).toEqual({ ok: true });

    mockEq2.mockRejectedValueOnce('raw non-error');
    const res3 = await processHeyGenPayload({ status: 'completed' }, 'hg-7', 'user-7');
    expect(await res3.json()).toEqual({ ok: true });
  });
});
