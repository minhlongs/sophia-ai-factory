import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PublishingJob } from '@/seed/types';

const mockLookupUserApiKey = vi.hoisted(() => vi.fn());
const mockPublishViaSocialRelay = vi.hoisted(() => vi.fn());

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mockLookupUserApiKey,
}));

vi.mock('@/tree/publishing/social-relay-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/publishing/social-relay-adapter')>();
  return {
    ...actual,
    publishViaSocialRelay: mockPublishViaSocialRelay,
  };
});

import {
  isSocialRelayPlatform,
  tryDispatchViaSocialRelay,
} from '../publish-social-relay-helper';
import { finalizePublishResult } from '../publish-finalize';

function makeJob(overrides: Partial<PublishingJob> = {}): PublishingJob {
  return {
    id: 'job_relay_1',
    tenant_id: 'tenant_1',
    video_id: 'vid_1',
    channel_id: 'ch_1',
    provider: 'youtube',
    status: 'uploading',
    caption: 'Affiliate caption #ad',
    hashtags_json: '[]',
    title: 'Affiliate Video',
    product_link: null,
    privacy_status: 'public',
    scheduled_at: 1000,
    retry_count: 0,
    claim_token: 'run_1',
    claimed_at: 1000,
    external_post_id: null,
    reconciliation_state: null,
    created_at: 1000,
    updated_at: 1000,
    ...overrides,
  };
}

describe('publish-social-relay-helper', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.R2_PUBLIC_HOSTNAME = 'cdn.example.com';
  });

  it('recognizes supported social relay platforms only', () => {
    expect(isSocialRelayPlatform('youtube')).toBe(true);
    expect(isSocialRelayPlatform('tiktok')).toBe(true);
    expect(isSocialRelayPlatform('instagram')).toBe(true);
    expect(isSocialRelayPlatform('facebook')).toBe(false);
  });

  it('returns attempted: false for unsupported provider or missing/invalid relay key', async () => {
    expect(
      await tryDispatchViaSocialRelay({
        userId: 'user_1',
        jobId: 'job_1',
        job: makeJob({ provider: 'facebook' }),
        videoUrl: 'https://cdn.example.com/v.mp4',
      }),
    ).toEqual({ attempted: false });

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'NOT_CONFIGURED' });
    expect(
      await tryDispatchViaSocialRelay({
        userId: 'user_1',
        jobId: 'job_1',
        job: makeJob(),
        videoUrl: 'https://cdn.example.com/v.mp4',
      }),
    ).toEqual({ attempted: false });

    mockLookupUserApiKey.mockResolvedValueOnce({ status: 'FOUND', key: 'not-json' });
    expect(
      await tryDispatchViaSocialRelay({
        userId: 'user_1',
        jobId: 'job_1',
        job: makeJob(),
        videoUrl: 'https://cdn.example.com/v.mp4',
      }),
    ).toEqual({ attempted: false });
  });

  it('dispatches via publishViaSocialRelay when BYOK social_relay key is configured', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'upload_post', apiKey: 'up_live_key', profileId: 'prof_1' }),
    });
    mockPublishViaSocialRelay.mockResolvedValueOnce({
      success: true,
      postId: 'up_post_99',
      postUrl: 'https://youtube.com/shorts/up_post_99',
      provider: 'upload_post',
      platform: 'youtube',
    });

    const res = await tryDispatchViaSocialRelay({
      userId: 'basic_user_1',
      jobId: 'job_relay_1',
      job: makeJob(),
      videoUrl: 'https://cdn.example.com/v.mp4',
    });

    expect(res).toEqual({
      attempted: true,
      ok: true,
      externalPostId: 'up_post_99',
      postUrl: 'https://youtube.com/shorts/up_post_99',
    });
    expect(mockPublishViaSocialRelay).toHaveBeenCalledWith(
      expect.objectContaining({
        platform: 'youtube',
        videoUrl: 'https://cdn.example.com/v.mp4',
        title: 'Affiliate Video',
        caption: 'Affiliate caption #ad',
      }),
    );
  });

  it('returns structured failure when social relay upstream fails', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'late', apiKey: 'late_key' }),
    });
    mockPublishViaSocialRelay.mockResolvedValueOnce({
      success: false,
      provider: 'late',
      platform: 'tiktok',
      error: 'Social relay (late) failed: HTTP 502',
    });

    const res = await tryDispatchViaSocialRelay({
      userId: 'basic_user_1',
      jobId: 'job_relay_2',
      job: makeJob({ provider: 'tiktok', title: null, caption: '' }),
      videoUrl: 'https://cdn.example.com/v.mp4',
    });

    expect(res).toEqual({
      attempted: true,
      ok: false,
      error: 'Social relay (late) failed: HTTP 502',
    });
  });

  it('finalizePublishResult preserves postUrlOverride in publishing_results.post_url', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const single = vi.fn().mockResolvedValue({ data: null, error: null });
    const eqChain = { eq: vi.fn(), single };
    eqChain.eq.mockReturnValue(eqChain);
    const db = {
      from: vi.fn((table: string) => {
        if (table === 'publishing_results') return { upsert };
        if (table === 'publishing_channels') return { select: vi.fn().mockReturnValue(eqChain) };
        return { update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }) };
      }),
    };
    const step = {
      run: vi.fn(async (_name: string, fn: () => Promise<unknown>) => fn()),
      sleep: vi.fn(async () => {}),
    };

    await finalizePublishResult({
      step,
      db: db as never,
      jobId: 'job_relay_fin',
      tenantId: 'tenant_1',
      provider: 'youtube',
      externalPostId: 'relay_post_99',
      finalStatus: 'live',
      postUrlOverride: 'https://relay.example.com/posts/relay_post_99',
    });

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        publishing_job_id: 'job_relay_fin',
        channel_post_id: 'relay_post_99',
        post_url: 'https://relay.example.com/posts/relay_post_99',
      }),
    );
  });

  it('forwards future scheduled_at as ISO scheduledAt plus isAigc, shareToFeed (instagram), and hashtags', async () => {
    const futureSec = Math.floor(Date.now() / 1000) + 3600;
    mockLookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'postiz', apiKey: 'pz_live_key', profileId: 'int_ig_1' }),
    });
    mockPublishViaSocialRelay.mockResolvedValueOnce({
      success: true,
      postId: 'pz_post_ig_1',
      provider: 'postiz',
      platform: 'instagram',
    });

    const res = await tryDispatchViaSocialRelay({
      userId: 'basic_user_1',
      jobId: 'job_relay_sched',
      job: makeJob({
        provider: 'instagram',
        scheduled_at: futureSec,
        hashtags_json: JSON.stringify(['reels', 'aivideo']),
      }),
      videoUrl: 'https://cdn.example.com/reel.mp4',
    });

    expect(res).toEqual({
      attempted: true,
      ok: true,
      externalPostId: 'pz_post_ig_1',
    });
    expect(mockPublishViaSocialRelay).toHaveBeenCalledWith(
      expect.objectContaining({
        platform: 'instagram',
        scheduledAt: new Date(futureSec * 1000).toISOString(),
        isAigc: true,
        shareToFeed: true,
        hashtags: ['reels', 'aivideo'],
      }),
    );
  });

  it('omits scheduledAt for past/imminent timestamps and omits shareToFeed for non-instagram platforms', async () => {
    const imminentSec = Math.floor(Date.now() / 1000) + 10;
    mockLookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'upload_post', apiKey: 'up_live_key' }),
    });
    mockPublishViaSocialRelay.mockResolvedValueOnce({
      success: true,
      postId: 'up_post_tt_1',
      provider: 'upload_post',
      platform: 'tiktok',
    });

    await tryDispatchViaSocialRelay({
      userId: 'basic_user_1',
      jobId: 'job_relay_now',
      job: makeJob({
        provider: 'tiktok',
        scheduled_at: imminentSec,
        hashtags_json: 'not-valid-json',
      }),
      videoUrl: 'https://cdn.example.com/clip.mp4',
    });

    const callArg = mockPublishViaSocialRelay.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(callArg.scheduledAt).toBeUndefined();
    expect(callArg.shareToFeed).toBeUndefined();
    expect(callArg.hashtags).toBeUndefined();
    expect(callArg.isAigc).toBe(true);
  });

  it('ignores non-finite or out-of-range scheduled_at and trims whitespace around hashtags', async () => {
    mockLookupUserApiKey.mockResolvedValueOnce({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'late', apiKey: 'late_live_key' }),
    });
    mockPublishViaSocialRelay.mockResolvedValueOnce({
      success: true,
      postId: 'late_post_safe',
      provider: 'late',
      platform: 'youtube',
    });

    await tryDispatchViaSocialRelay({
      userId: 'basic_user_1',
      jobId: 'job_relay_overflow',
      job: makeJob({
        provider: 'youtube',
        scheduled_at: 9e15,
        hashtags_json: JSON.stringify(['  shorts ', '', '  ai  ']),
      }),
      videoUrl: 'https://cdn.example.com/short.mp4',
    });

    const callArg = mockPublishViaSocialRelay.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(callArg.scheduledAt).toBeUndefined();
    expect(callArg.hashtags).toEqual(['shorts', 'ai']);
  });
});
