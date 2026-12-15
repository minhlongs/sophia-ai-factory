import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NonRetriableError } from 'inngest';
import { processSocialDirectPublishJob } from '../social-direct-publish-job';
import type { PlatformCredentialRecord } from '@/seed/types/social-publisher-types';
import * as vault from '@/seed/security/oauth-token-vault';
import * as credStore from '@/land/social/platform-credentials-store';
import * as jobStore from '@/land/social/publish-job-store';
import * as circuitBreaker from '@/seed/security/circuit-breaker';
import * as authSession from '@/seed/auth/better-auth-session';
import * as killSwitchStore from '@/tree/affiliate/kill-switch/kill-switch-store';
import * as byokKeyStore from '@/tree/byok/user-api-key-store';
import * as socialRelayAdapter from '@/tree/publishing/social-relay-adapter';
import {
  dispatchSocialPublishAction,
  listConnectedChannelsAction,
  toggleChannelKillSwitchAction,
  updateChannelCredentialsAction,
} from '@/land/social/actions/social-publisher-actions';

vi.mock('@/seed/security/oauth-token-vault');
vi.mock('@/land/social/platform-credentials-store');
vi.mock('@/land/social/publish-job-store');
vi.mock('@/seed/security/circuit-breaker');
vi.mock('@/seed/auth/better-auth-session');
vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: vi.fn(),
}));
vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: vi.fn().mockResolvedValue({ status: 'NOT_CONFIGURED' }),
}));
vi.mock('@/tree/publishing/social-relay-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/publishing/social-relay-adapter')>();
  return {
    ...actual,
    publishViaSocialRelay: vi.fn(),
  };
});
vi.mock('@/seed/inngest/client', () => ({
  inngest: { send: vi.fn().mockResolvedValue({ ids: ['evt_1'] }), createFunction: vi.fn() },
}));

// The publish approval gate sits between the upload claim and the provider
// call. It is mocked here so these tests exercise the publishing job around it
// rather than the human-decision ledger, which has its own coverage.
vi.mock('@/tree/publishing/approval', () => ({
  awaitPublishApproval: vi.fn().mockResolvedValue({ state: { outcome: 'allowed' } }),
}));

/**
 * YouTube's resumable-upload handshake answers with the session URL in a
 * Location header; the executor reads that header, then PUTs the media.
 */
function responseWithLocation(location: string): Response {
  return {
    ok: true,
    status: 200,
    headers: new Map([['location', location]]),
    json: async () => ({}),
  } as unknown as Response;
}

describe('socialDirectPublishJob & Server Actions', () => {
  const mockStep = {
    run: vi.fn().mockImplementation(async (_n: string, fn: () => Promise<unknown>) => fn()),
    sleep: vi.fn().mockResolvedValue(undefined),
    // The publish approval gate suspends here for a human decision. These
    // fixtures resolve an approved ledger row so the upload step is reached.
    sendEvent: vi.fn().mockResolvedValue({ ids: ['evt_1'] }),
    waitForEvent: vi.fn().mockResolvedValue({ data: { decision: 'approved', reviewerId: 'user_1' } }),
  };

  const sampleCred: PlatformCredentialRecord = {
    id: 'cred_1',
    userId: 'user_1',
    platform: 'YOUTUBE_SHORTS',
    channelId: 'chan_yt_1',
    channelName: 'Tech Channel',
    encryptedTokens: 'iv:tag:cipher',
    tokenExpiresAt: Date.now() + 3600000,
    dailyPostCount: 0,
    killSwitchActive: false,
    lockVersion: 1,
    updatedAt: Date.now(),
  };

  /**
   * Labelled provider fixture. Returns shape-copies of each platform's
   * documented success response so the executor has to read a REAL id out of
   * a REAL (simulated) body. The ids below are fixture values only — they are
   * never derived from a job id, which is exactly what the old fabricated
   * adapter did.
   */
  const fixtureFetch = vi.fn();
  const fixtureToken = 'fixture_access_token';

  /**
   * TikTok's creator_info preflight answer for an app that has passed audit.
   * Every TikTok upload runs it first, so a TikTok fixture list starts here.
   */
  const auditedTikTokCreator = () => ({
    ok: true,
    json: async () => ({
      data: { privacy_level_options: ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'] },
    }),
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    fixtureFetch.mockReset();
    vi.mocked(circuitBreaker.shouldAllowRequest).mockReturnValue(true);
    vi.mocked(credStore.getCredential).mockResolvedValue(sampleCred);
    vi.mocked(vault.decryptTokenVault).mockResolvedValue({
      accessToken: fixtureToken,
      expiresAt: Date.now() + 3600000,
    });
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({ status: 'PENDING' } as never);
    // The claim is the gate this delivery must win. Default it to won so the
    // happy-path cases exercise the upload; the claim-lost cases override it.
    vi.mocked(jobStore.claimPublishJobForUpload).mockResolvedValue({ status: 'UPLOADING' } as never);
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: false, known: true });
  });

  it('orchestrates direct publish with the decrypted token threaded into the upload', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_yt'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_yt_video_1' }) })
      .mockResolvedValueOnce(auditedTikTokCreator())
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { publish_id: 'provider_tt_publish_1' } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { status: 'SUCCESS_PUBLISH' } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_ig_media_1' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_ig_media_1' }) });

    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    const ytEvent = {
      data: {
        jobId: 'job_yt_1',
        userId: 'user_1',
        channelId: 'chan_yt_1',
        platform: 'YOUTUBE_SHORTS' as const,
        videoUrl: 'https://cdn.example.com/v.mp4',
        title: 'Epic Short',
        description: '#Shorts',
      },
    };
    const ytRes = await processSocialDirectPublishJob({ event: ytEvent, step: mockStep });
    expect(ytRes.status).toBe('PUBLISHED');
    expect((ytRes as { platformPostId: string }).platformPostId).toBe('provider_yt_video_1');
    expect((ytRes as { publishedUrl: string }).publishedUrl).toBe(
      'https://www.youtube.com/shorts/provider_yt_video_1',
    );
    expect(circuitBreaker.recordSuccess).toHaveBeenCalledWith('social_upload:YOUTUBE_SHORTS');
    // Ownership is taken by the claim, not by an inline status write, so the
    // provider is only reached after the guarded UPDATE actually won.
    expect(jobStore.claimPublishJobForUpload).toHaveBeenCalledWith('job_yt_1');

    const ttRes = await processSocialDirectPublishJob({
      event: { data: { ...ytEvent.data, jobId: 'job_tt_1', platform: 'TIKTOK_V2' as const } },
      step: mockStep,
    });
    expect((ttRes as { platformPostId: string }).platformPostId).toBe('provider_tt_publish_1');

    const igRes = await processSocialDirectPublishJob({
      event: { data: { ...ytEvent.data, jobId: 'job_ig_1', platform: 'INSTAGRAM_REELS' as const } },
      step: mockStep,
    });
    expect((igRes as { platformPostId: string }).platformPostId).toBe('provider_ig_media_1');
  });

  it('marks the job FAILED and records a failure — never a success — when the provider yields no id', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_yt'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ error: 'quotaExceeded' }) });

    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    await expect(processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_no_id',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'No Id',
          description: 'No Id',
        },
      },
      step: mockStep,
    })).rejects.toThrow(/PROVIDER_RESULT_UNVERIFIABLE/);

    expect(jobStore.updatePublishJobStatus).toHaveBeenCalledWith(
      'job_no_id',
      'FAILED',
      expect.objectContaining({ error: expect.stringContaining('PROVIDER_RESULT_UNVERIFIABLE') }),
    );
    expect(circuitBreaker.recordSuccess).not.toHaveBeenCalled();
    expect(circuitBreaker.recordFailure).toHaveBeenCalledTimes(1);
  });

  it('publishes once — a re-delivered event for a terminal job does not upload again', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_dup'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_yt_dup_1' }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({
      status: 'PUBLISHED',
      publishedUrl: 'https://www.youtube.com/shorts/provider_yt_dup_1',
      updatedAt: Date.now(),
    } as never);

    const event = {
      data: {
        jobId: 'job_already_published',
        userId: 'user_1',
        channelId: 'chan_yt_1',
        platform: 'YOUTUBE_SHORTS' as const,
        videoUrl: 'https://cdn.example.com/v.mp4',
        title: 'Already Done',
        description: 'Already Done',
      },
    };

    const res = await processSocialDirectPublishJob({ event, step: mockStep });
    expect(res.status).toBe('SKIPPED_ALREADY_UPLOADED');
    expect(fixtureFetch).not.toHaveBeenCalled();
    expect(jobStore.updatePublishJobStatus).not.toHaveBeenCalled();
  });

  it('publishes once — a retry that died mid-upload does not post the channel twice', async () => {
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    // Fresh: a prior delivery reached the provider moments ago, so this
    // retry must not send the same media a second time.
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({
      status: 'UPLOADING',
      updatedAt: Date.now(),
    } as never);

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_died_mid_upload',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Mid Upload',
          description: 'Mid Upload',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('SKIPPED_ALREADY_UPLOADED');
    expect(fixtureFetch).not.toHaveBeenCalled();
  });

  it('still publishes when the prior attempt only reached the pacing stage', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_paced'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_yt_from_paced' }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({ status: 'PENDING' } as never);

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_pending_retry',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Pending Retry',
          description: 'Pending Retry',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    expect((res as { platformPostId: string }).platformPostId).toBe('provider_yt_from_paced');
  });

  it('does not upload when another delivery won the claim on the same media', async () => {
    // Both deliveries read the row as PENDING, so both pass the pre-flight
    // guard. Only the guarded UPDATE decides the winner: this delivery loses it
    // and must not reach the provider at all.
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({ status: 'PENDING' } as never);
    vi.mocked(jobStore.claimPublishJobForUpload).mockResolvedValue(null as never);

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_claim_lost',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Claim Lost',
          description: 'Claim Lost',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('SKIPPED_CLAIM_LOST');
    expect(fixtureFetch).not.toHaveBeenCalled();
    expect(circuitBreaker.recordSuccess).not.toHaveBeenCalled();
    // A lost claim is not an error: the job must not be written FAILED, or the
    // delivery that actually owns the upload would have its status overwritten.
    expect(jobStore.updatePublishJobStatus).not.toHaveBeenCalledWith(
      'job_claim_lost',
      'FAILED',
      expect.anything(),
    );
  });

  it('sends the decrypted token to the provider, never the event payload field', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_tok'))
      .mockResolvedValue({ ok: true, json: async () => ({ id: 'provider_yt_token_1' }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    // A plaintext token is a credential. Whatever the event happens to carry,
    // the provider must see the freshly decrypted vault token instead.
    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_token_check',
          userId: 'user_1',
          accessToken: 'stale_token_that_must_not_be_sent',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Token Check',
          description: 'Token Check',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');

    const sentAuthHeaders = fixtureFetch.mock.calls
      .map((call) => (call[1] as { headers?: Record<string, string> } | undefined)?.headers)
      .filter(Boolean)
      .flatMap((headers) => Object.entries(headers as Record<string, string>))
      .filter(([key]) => /authoriz/i.test(key))
      .map(([, value]) => String(value));

    expect(sentAuthHeaders.length).toBeGreaterThan(0);
    for (const header of sentAuthHeaders) {
      expect(header).toContain(fixtureToken);
      expect(header).not.toContain('stale_token_that_must_not_be_sent');
    }
    // The token is decrypted on every delivery rather than trusted from the event.
    expect(vault.decryptTokenVault).toHaveBeenCalledTimes(1);
  });

  it('resumes a job stranded in UPLOADING by a worker that died mid-upload', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_stranded'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_yt_resumed' }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    // Written 20 minutes ago, well past the grace window: the delivery that
    // wrote it never reached a terminal status, so this one must proceed.
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({
      status: 'UPLOADING',
      updatedAt: Date.now() - 20 * 60 * 1000,
    } as never);

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_stranded',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Stranded',
          description: 'Stranded',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    expect((res as { platformPostId: string }).platformPostId).toBe('provider_yt_resumed');
  });

  it('retries a job the previous delivery marked FAILED — a provider error is not an upload', async () => {
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_retry'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_yt_retry' }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    // The previous attempt wrote FAILED on a 401 and rethrew. The function is
    // configured with three retries, so this delivery must be allowed to reach
    // the provider instead of being skipped as "already uploaded".
    vi.mocked(jobStore.getPublishJob).mockResolvedValue({
      status: 'FAILED',
      updatedAt: Date.now(),
    } as never);

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_failed_once',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Retry',
          description: 'Retry',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    expect((res as { platformPostId: string }).platformPostId).toBe('provider_yt_retry');
    expect(fixtureFetch).toHaveBeenCalled();
  });

  it('does not fabricate a post id or url when the upload transport fails outright', async () => {
    fixtureFetch.mockResolvedValue({ ok: false, status: 401, statusText: 'Unauthorized' });

    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    const result = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_http_401',
          userId: 'user_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'HTTP Fail',
          description: 'HTTP Fail',
        },
      },
      step: mockStep,
    }).catch((err: unknown) => ({ threw: err instanceof Error ? err.message : String(err) }));

    const text = JSON.stringify(result);
    expect(text).not.toContain('youtube.com/shorts/job_');
    expect(text).not.toContain('yt_job_');
    expect(jobStore.updatePublishJobStatus).toHaveBeenCalledWith(
      'job_http_401',
      'FAILED',
      expect.objectContaining({ error: 'HTTP_401' }),
    );
    expect(circuitBreaker.recordSuccess).not.toHaveBeenCalled();
  });

  it('handles pacing cap, cooldown sleep, and safety guards', async () => {
    vi.mocked(credStore.getCredential).mockResolvedValue({ ...sampleCred, dailyPostCount: 6 });
    const capped = await processSocialDirectPublishJob({
      event: { data: { jobId: 'j_cap', userId: 'u', channelId: 'c', platform: 'YOUTUBE_SHORTS' as const } },
      step: mockStep,
    });
    expect(capped.status).toBe('HALTED_DAILY_CAP');

    vi.mocked(credStore.getCredential).mockResolvedValue({ ...sampleCred, lastPublishedAt: Date.now() - 1000 });
    fixtureFetch
      .mockResolvedValueOnce(responseWithLocation('https://fixtures.googleapis.test/session_pace'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'provider_yt_pace_1' }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    const paced = await processSocialDirectPublishJob({
      event: { data: { jobId: 'j_pace', userId: 'u', channelId: 'c', platform: 'YOUTUBE_SHORTS' as const } },
      step: mockStep,
    });
    expect(mockStep.sleep).toHaveBeenCalled();
    expect(paced.status).toBe('PUBLISHED');

    vi.mocked(credStore.getCredential).mockResolvedValue({ ...sampleCred, killSwitchActive: true });
    const killed = await processSocialDirectPublishJob({
      event: { data: { jobId: 'j_kill', userId: 'u', channelId: 'c', platform: 'YOUTUBE_SHORTS' as const } },
      step: mockStep,
    });
    expect(killed.status).toBe('ABORTED_SAFETY');

    vi.mocked(credStore.getCredential).mockResolvedValue(sampleCred);
    vi.mocked(circuitBreaker.shouldAllowRequest).mockReturnValue(false);
    const cbOpen = await processSocialDirectPublishJob({
      event: { data: { jobId: 'j_cb', userId: 'u', channelId: 'c', platform: 'YOUTUBE_SHORTS' as const } },
      step: mockStep,
    });
    expect(cbOpen.status).toBe('ABORTED_SAFETY');
  });

  it('handles platform failure & server actions', async () => {
    vi.mocked(vault.decryptTokenVault).mockRejectedValue(new Error('Corrupted vault'));
    await expect(processSocialDirectPublishJob({
      event: { data: { jobId: 'j_err', userId: 'u', channelId: 'c', platform: 'YOUTUBE_SHORTS' as const } },
      step: mockStep,
    })).rejects.toThrow('Corrupted vault');

    vi.mocked(authSession.getCurrentUser).mockResolvedValue({ id: 'user_1', email: 'test@example.com', role: 'user' });
    vi.mocked(credStore.listUserCredentials).mockResolvedValue([sampleCred]);
    vi.mocked(credStore.setChannelKillSwitch).mockResolvedValue(true);
    vi.mocked(credStore.upsertCredential).mockResolvedValue(sampleCred);
    vi.mocked(vault.encryptTokenVault).mockResolvedValue('encrypted:tokens');
    vi.mocked(jobStore.createIdempotentPublishJob).mockResolvedValue({
      job: {
        id: 'pub_1', userId: 'user_1', channelId: 'c', platform: 'YOUTUBE_SHORTS',
        videoUrl: 'https://cdn.example.com/v.mp4', title: 'T', description: '',
        status: 'PENDING', createdAt: Date.now(), updatedAt: Date.now(),
      },
      deduplicated: false,
      idempotencyKey: 'pub_idem:v1:user_1:YOUTUBE_SHORTS:c:https%3A%2F%2Fcdn.example.com%2Fv.mp4',
    });
    vi.mocked(jobStore.toSocialPublishResult).mockReturnValue({ jobId: 'pub_1', platform: 'YOUTUBE_SHORTS', status: 'PENDING' });

    const dispatch = await dispatchSocialPublishAction({
      channelId: 'c', platform: 'YOUTUBE_SHORTS', videoUrl: 'https://cdn.example.com/v.mp4', title: 'Post',
    });
    expect(dispatch.success).toBe(true);

    const list = await listConnectedChannelsAction();
    expect(list.success).toBe(true);

    const toggle = await toggleChannelKillSwitchAction('c', true);
    expect(toggle.success).toBe(true);

    const update = await updateChannelCredentialsAction({
      platform: 'YOUTUBE_SHORTS', channelId: 'c', channelName: 'Chan', accessToken: 'token_1', tokenExpiresAt: Date.now() + 3600000,
    });
    expect(update.success).toBe(true);
  });

  it('aborts the upload — never releases it — when the kill-switch state is unreadable', async () => {
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({
      active: false,
      known: false,
      reason: 'KV read failed; D1 read failed',
    });

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_kill_unknown',
          userId: 'user_1',
          tenantId: 'ws_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Unknown Halt',
          description: 'Unknown Halt',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('ABORTED_SAFETY');
    expect((res as { reason: string }).reason).toBe('KILL_SWITCH_UNKNOWN');
    expect(fixtureFetch).not.toHaveBeenCalled();
    expect(jobStore.updatePublishJobStatus).toHaveBeenCalledWith(
      'job_kill_unknown',
      'FAILED',
      expect.objectContaining({ error: expect.stringContaining('unreadable') }),
    );
  });

  it('aborts the upload when the kill-switch is actively engaged', async () => {
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: true, known: true });

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_kill_active',
          userId: 'user_1',
          tenantId: 'ws_1',
          channelId: 'chan_yt_1',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Active Halt',
          description: 'Active Halt',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('ABORTED_SAFETY');
    expect((res as { reason: string }).reason).toBe('KILL_SWITCH_ACTIVE');
    expect(fixtureFetch).not.toHaveBeenCalled();
  });

  it('marks job FAILED and throws NonRetriableError without touching network or breaker when provenance blocks YouTube Shorts', async () => {
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    let thrown: unknown;
    try {
      await processSocialDirectPublishJob({
        event: {
          data: {
            jobId: 'job_prov_blocked',
            userId: 'user_1',
            tenantId: 'ws_1',
            channelId: 'chan_yt_1',
            platform: 'YOUTUBE_SHORTS' as const,
            videoUrl: 'https://cdn.example.com/v.mp4',
            title: 'Blocked Short',
            description: '#Shorts',
            provenance: {
              claims: [
                {
                  id: 'claim_1',
                  text: 'Unverified yield claim',
                  riskLevel: 'high',
                  sourceIds: [],
                  status: 'unsupported',
                },
              ],
            },
          },
        },
        step: mockStep,
      });
    } catch (err) {
      thrown = err;
    }

    expect(thrown).toBeInstanceOf(NonRetriableError);
    expect((thrown as Error).message).toMatch(/PROVENANCE_BLOCKED/);
    expect(fixtureFetch).not.toHaveBeenCalled();
    expect(circuitBreaker.shouldAllowRequest).not.toHaveBeenCalled();
    expect(vault.decryptTokenVault).not.toHaveBeenCalled();
    expect(jobStore.claimPublishJobForUpload).not.toHaveBeenCalled();
    expect(circuitBreaker.recordFailure).not.toHaveBeenCalled();
    expect(circuitBreaker.recordSuccess).not.toHaveBeenCalled();
    expect(jobStore.updatePublishJobStatus).toHaveBeenCalledWith(
      'job_prov_blocked',
      'FAILED',
      expect.objectContaining({ error: expect.stringContaining('PROVENANCE_BLOCKED') }),
    );
  });

  it('treats deterministic provenance invariant errors as NonRetriableError without touching breaker or approval', async () => {
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    let thrown: unknown;
    try {
      await processSocialDirectPublishJob({
        event: {
          data: {
            jobId: 'job_prov_invalid',
            userId: 'user_1',
            tenantId: 'ws_1',
            channelId: 'chan_yt_1',
            platform: 'YOUTUBE_SHORTS' as const,
            videoUrl: 'https://cdn.example.com/v.mp4',
            title: 'Invalid Provenance Short',
            description: '#Shorts',
            provenance: {
              sources: [],
              claims: [
                {
                  id: 'claim_1',
                  text: 'Supported claim missing verified source',
                  riskLevel: 'high',
                  sourceIds: [],
                  status: 'supported',
                },
              ],
            },
          },
        },
        step: mockStep,
      });
    } catch (err) {
      thrown = err;
    }

    expect(thrown).toBeInstanceOf(NonRetriableError);
    expect((thrown as Error).message).toMatch(/PROVENANCE_BLOCKED.*verified source/);
    expect(circuitBreaker.shouldAllowRequest).not.toHaveBeenCalled();
    expect(vault.decryptTokenVault).not.toHaveBeenCalled();
    expect(jobStore.claimPublishJobForUpload).not.toHaveBeenCalled();
    expect(jobStore.updatePublishJobStatus).toHaveBeenCalledWith(
      'job_prov_invalid',
      'FAILED',
      expect.objectContaining({ error: expect.stringContaining('PROVENANCE_BLOCKED') }),
    );
  });

  it('publishes via BYOK social_relay when BASIC user has social_relay key and NO native OAuth credential', async () => {
    vi.mocked(credStore.getCredential).mockResolvedValue(null);
    vi.mocked(byokKeyStore.lookupUserApiKey).mockResolvedValue({
      status: 'FOUND',
      key: JSON.stringify({ provider: 'upload_post', apiKey: 'up_basic_key', profileId: 'prof_basic' }),
    });
    vi.mocked(socialRelayAdapter.publishViaSocialRelay).mockResolvedValueOnce({
      success: true,
      postId: 'relay_yt_777',
      postUrl: 'https://youtube.com/shorts/relay_yt_777',
      provider: 'upload_post',
      platform: 'youtube',
    });

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_relay_basic',
          userId: 'basic_user',
          channelId: 'relay_default',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Basic Relay Short',
          description: 'Affiliate #Shorts',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    expect((res as { platformPostId: string }).platformPostId).toBe('relay_yt_777');
    expect((res as { publishedUrl: string }).publishedUrl).toBe('https://youtube.com/shorts/relay_yt_777');
    expect(vault.decryptTokenVault).not.toHaveBeenCalled();
    expect(socialRelayAdapter.publishViaSocialRelay).toHaveBeenCalledWith(
      expect.objectContaining({
        platform: 'youtube',
        videoUrl: 'https://cdn.example.com/v.mp4',
      }),
    );
  });

  it('aborts with CREDENTIAL_NOT_FOUND when both native OAuth and social_relay are absent', async () => {
    vi.mocked(credStore.getCredential).mockResolvedValue(null);
    vi.mocked(byokKeyStore.lookupUserApiKey).mockResolvedValue({ status: 'NOT_CONFIGURED' });

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_no_creds',
          userId: 'user_no_creds',
          channelId: 'chan_missing',
          platform: 'YOUTUBE_SHORTS' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Missing Creds',
          description: 'Missing Creds',
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('ABORTED_SAFETY');
    expect((res as { reason: string }).reason).toBe('CREDENTIAL_NOT_FOUND');
  });

  it('forwards TikTok inbox_draft publishMode cleanly without calling creator_info', async () => {
    fixtureFetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { publish_id: 'tt_inbox_job_1' } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { status: 'SEND_TO_USER_INBOX' } }) });
    vi.stubGlobal('fetch', fixtureFetch as unknown as typeof fetch);

    const res = await processSocialDirectPublishJob({
      event: {
        data: {
          jobId: 'job_tt_inbox_1',
          userId: 'user_1',
          channelId: 'chan_tt_1',
          platform: 'TIKTOK_V2' as const,
          videoUrl: 'https://cdn.example.com/v.mp4',
          title: 'Inbox Draft Short',
          description: 'Draft caption',
          publishMode: 'inbox_draft' as const,
          grantedScopes: ['user.info.basic', 'video.upload'],
        },
      },
      step: mockStep,
    });

    expect(res.status).toBe('PUBLISHED');
    expect((res as { platformPostId: string }).platformPostId).toBe('tt_inbox_job_1');
    expect(fixtureFetch).toHaveBeenCalledTimes(2);
    expect(String(fixtureFetch.mock.calls[0]?.[0])).toContain('/post/publish/inbox/video/init/');
  });
});
