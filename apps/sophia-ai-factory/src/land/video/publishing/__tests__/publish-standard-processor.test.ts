import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PublishingJob, PublishingChannel } from '@/seed/types';
import type { createServerClient } from '@/seed/db/client';
import type { Step } from '../publish-types';

const mockRevalidate = vi.hoisted(() => vi.fn());
const mockFetchChannel = vi.hoisted(() => vi.fn());
const mockEnsureFreshToken = vi.hoisted(() => vi.fn());
const mockUploadToProvider = vi.hoisted(() => vi.fn());
const mockPollStatusUntilFinal = vi.hoisted(() => vi.fn());
const mockAssertSafeVideoUrl = vi.hoisted(() => vi.fn());
const mockFinalizePublishResult = vi.hoisted(() => vi.fn());
const mockTryDispatchViaSocialRelay = vi.hoisted(() => vi.fn());

vi.mock('../publish-pre-dispatch-guard', () => ({
  revalidateBeforeProviderDispatch: mockRevalidate,
}));

vi.mock('../publish-upload', () => ({
  fetchChannelForJob: mockFetchChannel,
  ensureFreshToken: mockEnsureFreshToken,
  uploadToProvider: mockUploadToProvider,
  pollStatusUntilFinal: mockPollStatusUntilFinal,
}));

vi.mock('../publish-url-utils', () => ({
  assertSafeVideoUrl: mockAssertSafeVideoUrl,
}));

vi.mock('../publish-finalize', () => ({
  finalizePublishResult: mockFinalizePublishResult,
}));

vi.mock('../publish-social-relay-helper', () => ({
  tryDispatchViaSocialRelay: mockTryDispatchViaSocialRelay,
}));

import { processStandardProvider } from '../publish-standard-processor';

function makeJob(overrides: Partial<PublishingJob> = {}): PublishingJob {
  return {
    id: 'job_1',
    tenant_id: 'tenant_1',
    video_id: 'vid_1',
    channel_id: 'ch_1',
    provider: 'youtube',
    status: 'uploading',
    caption: 'Test caption',
    hashtags_json: '[]',
    title: 'Test title',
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

function makeChannel(): PublishingChannel {
  return {
    id: 'ch_1',
    tenant_id: 'tenant_1',
    user_id: 'user_1',
    provider: 'youtube',
    external_account_id: 'ext_ch_1',
    display_name: 'Test YT',
    access_token: 'enc',
    refresh_token: 'ref',
    expires_at: 9999999999,
    status: 'active',
    refreshing_at: null,
    created_at: 1000,
    updated_at: 1000,
  };
}

function makeStep(): { step: Step; stepNames: string[] } {
  const stepNames: string[] = [];
  const step: Step = {
    sleep: vi.fn(async () => {}),
    run: vi.fn(async (name, fn) => {
      stepNames.push(name);
      return fn();
    }),
  };
  return { step, stepNames };
}

function makeDb(throwOnUpdate = false) {
  const updates: Array<Record<string, unknown>> = [];
  const db = {
    from: vi.fn(() => ({
      update: vi.fn((payload: Record<string, unknown>) => {
        updates.push(payload);
        return {
          eq: vi.fn(async () => {
            if (throwOnUpdate) throw new Error('D1 transient write error');
            return { error: null };
          }),
        };
      }),
    })),
  };
  return { db: db as unknown as ReturnType<typeof createServerClient>, updates };
}

describe('processStandardProvider (3-phase durable steps)', () => {
  const scheduleRetry = vi.fn(async () => {});

  beforeEach(() => {
    vi.clearAllMocks();
    mockRevalidate.mockResolvedValue({ kind: 'proceed', job: makeJob() });
    mockFetchChannel.mockResolvedValue(makeChannel());
    mockEnsureFreshToken.mockResolvedValue('tok_fresh');
    mockAssertSafeVideoUrl.mockImplementation(() => {});
    mockUploadToProvider.mockResolvedValue({
      externalPostId: 'yt_post_1',
      shouldRetry: false,
      reconciliationRequired: false,
    });
    mockPollStatusUntilFinal.mockResolvedValue('live');
    mockFinalizePublishResult.mockResolvedValue(undefined);
    mockTryDispatchViaSocialRelay.mockResolvedValue({ attempted: false });
  });

  it('dispatches, persists external_post_id, polls, and finalizes to live', async () => {
    const { db, updates } = makeDb();
    const { step, stepNames } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      eventId: 'evt_1',
      executionToken: 'run_1',
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'live',
      externalPostId: 'yt_post_1',
      provider: 'youtube',
    });
    expect(stepNames).toEqual(['publish-dispatch-job_1-r0']);
    expect(mockUploadToProvider).toHaveBeenCalledWith(
      expect.objectContaining({ deferRetryScheduling: true, accessToken: 'tok_fresh' }),
    );
    expect(updates).toEqual([{ status: 'processing', external_post_id: 'yt_post_1' }]);
    expect(mockFinalizePublishResult).toHaveBeenCalledWith(
      expect.objectContaining({
        jobId: 'job_1',
        externalPostId: 'yt_post_1',
        finalStatus: 'live',
        eventId: 'evt_1',
        executionToken: 'run_1',
      }),
    );
  });

  it('continues to poll and finalize when best-effort external_post_id DB update throws', async () => {
    const { db } = makeDb(true);
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'live',
      externalPostId: 'yt_post_1',
      provider: 'youtube',
    });
    expect(mockPollStatusUntilFinal).toHaveBeenCalledTimes(1);
    expect(mockFinalizePublishResult).toHaveBeenCalledTimes(1);
  });

  it('short-circuits upload when guard returns already_dispatched', async () => {
    mockRevalidate.mockResolvedValue({ kind: 'already_dispatched', externalPostId: 'yt_existing' });
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(mockUploadToProvider).not.toHaveBeenCalled();
    expect(mockPollStatusUntilFinal).toHaveBeenCalledWith(
      expect.objectContaining({ externalPostId: 'yt_existing', provider: 'youtube' }),
    );
    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'live',
      externalPostId: 'yt_existing',
      provider: 'youtube',
    });
  });

  it('stops and returns failed when guard returns stop', async () => {
    mockRevalidate.mockResolvedValue({ kind: 'stop', error: 'CLAIM_OWNERSHIP_LOST' });
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: '',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'failed',
      externalPostId: '',
      provider: '',
      error: 'CLAIM_OWNERSHIP_LOST',
    });
    expect(mockUploadToProvider).not.toHaveBeenCalled();
    expect(mockPollStatusUntilFinal).not.toHaveBeenCalled();
  });

  it('schedules retry outside step when uploadResult.shouldRetry is true', async () => {
    mockUploadToProvider.mockResolvedValue({
      externalPostId: '',
      shouldRetry: true,
      retryDelayMs: 5000,
      error: 'RATE_LIMITED',
    });
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob({ retry_count: 1 }),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(scheduleRetry).toHaveBeenCalledWith('job_1', 'tenant_1', 'user_1', 3, 5000);
    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'scheduled',
      externalPostId: '',
      provider: '',
      error: 'RATE_LIMITED',
    });
    expect(mockPollStatusUntilFinal).not.toHaveBeenCalled();
  });

  it('returns failed when uploadResult.reconciliationRequired is true', async () => {
    mockUploadToProvider.mockResolvedValue({
      externalPostId: '',
      shouldRetry: false,
      reconciliationRequired: true,
      error: 'AMBIGUOUS_UPLOAD',
    });
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'failed',
      externalPostId: '',
      provider: '',
      error: 'AMBIGUOUS_UPLOAD',
    });
    expect(scheduleRetry).not.toHaveBeenCalled();
  });

  it('returns failed when uploadResult has no externalPostId', async () => {
    mockUploadToProvider.mockResolvedValue({
      externalPostId: '',
      shouldRetry: false,
      reconciliationRequired: false,
      error: 'PROVIDER_REJECTED',
    });
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'failed',
      externalPostId: '',
      provider: '',
      error: 'PROVIDER_REJECTED',
    });
  });

  it('returns failed when pollStatusUntilFinal does not return live', async () => {
    mockPollStatusUntilFinal.mockResolvedValue('timeout');
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(mockFinalizePublishResult).toHaveBeenCalledWith(
      expect.objectContaining({ finalStatus: 'timeout' }),
    );
    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'failed',
      externalPostId: '',
      provider: '',
    });
  });

  it('propagates draft_pending_manual and downgradeWarning without collapsing to live or failed', async () => {
    mockUploadToProvider.mockResolvedValueOnce({
      externalPostId: 'tt_inbox_1',
      shouldRetry: false,
      publishMode: 'inbox_draft',
      effectivePrivacyLevel: 'INBOX_DRAFT',
      downgradeWarning: 'Delivered to TikTok Creator Inbox as draft.',
    });
    mockPollStatusUntilFinal.mockResolvedValueOnce('draft_pending_manual');
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_tt_draft',
      job: makeJob({ id: 'job_tt_draft', provider: 'tiktok' }),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(mockPollStatusUntilFinal).toHaveBeenCalledWith(
      expect.objectContaining({
        externalPostId: 'tt_inbox_1',
        uploadMeta: expect.objectContaining({
          publishMode: 'inbox_draft',
          effectivePrivacyLevel: 'INBOX_DRAFT',
        }),
      }),
    );
    expect(mockFinalizePublishResult).toHaveBeenCalledWith(
      expect.objectContaining({
        finalStatus: 'draft_pending_manual',
        downgradeWarning: 'Delivered to TikTok Creator Inbox as draft.',
      }),
    );
    expect(result).toEqual({
      skipped: false,
      jobId: 'job_tt_draft',
      status: 'draft_pending_manual',
      externalPostId: 'tt_inbox_1',
      provider: 'youtube',
    });
  });

  it('propagates live_private and downgradeWarning without collapsing to live or failed', async () => {
    mockUploadToProvider.mockResolvedValueOnce({
      externalPostId: 'tt_priv_1',
      shouldRetry: false,
      publishMode: 'direct',
      effectivePrivacyLevel: 'SELF_ONLY',
      downgradeWarning: 'TikTok post published with SELF_ONLY privacy.',
    });
    mockPollStatusUntilFinal.mockResolvedValueOnce('live_private');
    const { db } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_tt_priv',
      job: makeJob({ id: 'job_tt_priv', provider: 'tiktok' }),
      tenantId: 'tenant_1',
      userId: 'user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(mockFinalizePublishResult).toHaveBeenCalledWith(
      expect.objectContaining({
        finalStatus: 'live_private',
        downgradeWarning: 'TikTok post published with SELF_ONLY privacy.',
      }),
    );
    expect(result).toEqual({
      skipped: false,
      jobId: 'job_tt_priv',
      status: 'live_private',
      externalPostId: 'tt_priv_1',
      provider: 'youtube',
    });
  });

  it('publishes via BYOK social_relay when native OAuth channel is absent (skips native polling)', async () => {
    mockFetchChannel.mockRejectedValueOnce(new Error('[publishExecute] Channel not found: ch_1'));
    mockTryDispatchViaSocialRelay.mockResolvedValueOnce({
      attempted: true,
      ok: true,
      externalPostId: 'relay_post_42',
      postUrl: 'https://youtube.com/shorts/relay_post_42',
    });
    const { db, updates } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'basic_user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'live',
      externalPostId: 'relay_post_42',
      provider: 'youtube',
    });
    expect(mockUploadToProvider).not.toHaveBeenCalled();
    expect(mockPollStatusUntilFinal).not.toHaveBeenCalled();
    expect(updates).toEqual([{ status: 'processing', external_post_id: 'relay_post_42' }]);
    expect(mockFinalizePublishResult).toHaveBeenCalledWith(
      expect.objectContaining({
        externalPostId: 'relay_post_42',
        finalStatus: 'live',
        postUrlOverride: 'https://youtube.com/shorts/relay_post_42',
      }),
    );
  });

  it('marks job failed and stops when BYOK social_relay returns an error', async () => {
    mockFetchChannel.mockRejectedValueOnce(new Error('[publishExecute] Channel not found: ch_1'));
    mockTryDispatchViaSocialRelay.mockResolvedValueOnce({
      attempted: true,
      ok: false,
      error: 'Social relay (upload_post) failed: HTTP 500',
    });
    const { db, updates } = makeDb();
    const { step } = makeStep();

    const result = await processStandardProvider({
      db,
      jobId: 'job_1',
      job: makeJob(),
      tenantId: 'tenant_1',
      userId: 'basic_user_1',
      step,
      now: 2000,
      videoUrl: 'https://cdn.example.com/v.mp4',
      scheduleRetry,
    });

    expect(result).toEqual({
      skipped: false,
      jobId: 'job_1',
      status: 'failed',
      externalPostId: '',
      provider: '',
      error: 'Social relay (upload_post) failed: HTTP 500',
    });
    expect(updates).toEqual([
      { status: 'failed', error: 'Social relay (upload_post) failed: HTTP 500', finished_at: 2000 },
    ]);
  });

  it('rethrows original native error when neither native OAuth nor social_relay is configured', async () => {
    mockFetchChannel.mockRejectedValueOnce(new Error('[publishExecute] Channel not found: ch_1'));
    mockTryDispatchViaSocialRelay.mockResolvedValueOnce({ attempted: false });
    const { db } = makeDb();
    const { step } = makeStep();

    await expect(
      processStandardProvider({
        db,
        jobId: 'job_1',
        job: makeJob(),
        tenantId: 'tenant_1',
        userId: 'user_no_relay',
        step,
        now: 2000,
        videoUrl: 'https://cdn.example.com/v.mp4',
        scheduleRetry,
      }),
    ).rejects.toThrow('[publishExecute] Channel not found: ch_1');
  });
});
