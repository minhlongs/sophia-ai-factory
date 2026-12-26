/**
 * Regression & Reconciliation Tests for SUBMISSION_UNKNOWN Anti-Duplicate Lock
 * and Read-Only Official API Reconciler (Real SQLite D1).
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { freshDb, makeD1 } from '@/__tests__/integration/shared-d1-shim';
import type { D1Database } from '@/seed/db/client';

vi.mock('@/seed/db/client', () => ({ getD1: vi.fn(), createServerClient: vi.fn() }));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  ensurePublishJobsTable,
  createPublishJob,
  createIdempotentPublishJob,
  claimPublishJobForUpload,
  updatePublishJobStatus,
} from '../publish-job-store';
import { reconcileUnknownPublishJob } from '../publish-unknown-reconciler';
import { isPublishJobAlreadyAttempted } from '@/forest/inngest/functions/social-direct-publish-steps';

describe('SUBMISSION_UNKNOWN Anti-Duplicate Lock & Read-Only Reconciler', () => {
  let d1: D1Database;

  const baseInput = {
    userId: 'tenant_w77',
    channelId: 'acct_main',
    platform: 'TIKTOK_V2' as const,
    videoUrl: 'https://r2.example.test/videos/w77-short.mp4',
    title: 'W77 Short',
    description: 'Affiliate demo',
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const rawDb = freshDb();
    d1 = makeD1(rawDb) as unknown as D1Database;
    await ensurePublishJobsTable(d1);
  });

  it('locks out createIdempotentPublishJob, claimPublishJobForUpload, and Inngest retries while SUBMISSION_UNKNOWN', async () => {
    const created = await createIdempotentPublishJob(baseInput, d1);
    await updatePublishJobStatus(
      created.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: 'v_pub_99', error: 'Final status poll timed out' },
      d1,
    );

    // 1. Idempotent re-dispatch deduplicates instead of re-arming
    const retryAttempt = await createIdempotentPublishJob(baseInput, d1);
    expect(retryAttempt.deduplicated).toBe(true);
    expect(retryAttempt.job.id).toBe(created.job.id);
    expect(retryAttempt.job.status).toBe('SUBMISSION_UNKNOWN');

    // 2. Sibling legacy random-ID job cannot claim while SUBMISSION_UNKNOWN exists
    const sibling = await createPublishJob(baseInput, d1);
    const siblingClaim = await claimPublishJobForUpload(sibling.id, d1);
    expect(siblingClaim).toBeNull();

    // 3. Inngest preflight guard permanently blocks re-upload even if row is hours old
    expect(
      isPublishJobAlreadyAttempted(
        { status: 'SUBMISSION_UNKNOWN', updatedAt: Date.now() - 4 * 60 * 60 * 1000 },
        Date.now(),
      ),
    ).toBe(true);
  });

  it('keeps SUBMISSION_UNKNOWN when platformPostId is absent', async () => {
    const created = await createIdempotentPublishJob(baseInput, d1);
    await updatePublishJobStatus(created.job.id, 'SUBMISSION_UNKNOWN', {}, d1);

    const fetchSpy = vi.fn();
    const res = await reconcileUnknownPublishJob({
      jobId: created.job.id,
      accessToken: 'tok_1',
      fetchImpl: fetchSpy as unknown as typeof fetch,
      overrideDb: d1,
    });

    expect(res.resolution).toBe('STILL_PROCESSING_OR_UNVERIFIABLE');
    expect(res.job.status).toBe('SUBMISSION_UNKNOWN');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reconciles YouTube SUBMISSION_UNKNOWN across CONFIRMED_PUBLISHED, CONFIRMED_ABSENT_MARKED_FAILED, and 429', async () => {
    const ytJob = await createIdempotentPublishJob(
      { ...baseInput, platform: 'YOUTUBE_SHORTS', channelId: 'yt_ch_1' },
      d1,
    );
    await updatePublishJobStatus(
      ytJob.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: 'yt_vid_777' },
      d1,
    );

    // HTTP 429 keeps SUBMISSION_UNKNOWN
    const rateLimited = await reconcileUnknownPublishJob({
      jobId: ytJob.job.id,
      accessToken: 'yt_tok',
      fetchImpl: (async () => ({ status: 429, json: async () => ({}) })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(rateLimited.resolution).toBe('STILL_PROCESSING_OR_UNVERIFIABLE');
    expect(rateLimited.job.status).toBe('SUBMISSION_UNKNOWN');

    // HTTP 200 with item -> CONFIRMED_PUBLISHED
    const confirmed = await reconcileUnknownPublishJob({
      jobId: ytJob.job.id,
      accessToken: 'yt_tok',
      fetchImpl: (async (url: string) => {
        expect(url).toBe('https://www.googleapis.com/youtube/v3/videos?part=status&id=yt_vid_777');
        return { status: 200, json: async () => ({ items: [{ id: 'yt_vid_777' }] }) };
      }) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(confirmed.resolution).toBe('CONFIRMED_PUBLISHED');
    expect(confirmed.job.status).toBe('PUBLISHED');
    expect(confirmed.job.publishedUrl).toBe('https://www.youtube.com/watch?v=yt_vid_777');

    // Absent video -> CONFIRMED_ABSENT_MARKED_FAILED -> unlocks safe retry
    const absentJob = await createIdempotentPublishJob(
      { ...baseInput, platform: 'YOUTUBE_SHORTS', channelId: 'yt_ch_2' },
      d1,
    );
    await updatePublishJobStatus(
      absentJob.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: 'yt_missing_1' },
      d1,
    );
    const absent = await reconcileUnknownPublishJob({
      jobId: absentJob.job.id,
      accessToken: 'yt_tok',
      fetchImpl: (async () => ({ status: 200, json: async () => ({ items: [] }) })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(absent.resolution).toBe('CONFIRMED_ABSENT_MARKED_FAILED');
    expect(absent.job.status).toBe('FAILED');
    expect(absent.job.error).toContain('safe to retry');

    const safeRetry = await createIdempotentPublishJob(
      { ...baseInput, platform: 'YOUTUBE_SHORTS', channelId: 'yt_ch_2' },
      d1,
    );
    expect(safeRetry.deduplicated).toBe(false);
    expect(safeRetry.job.status).toBe('PENDING');
  });

  it('reconciles TikTok v2 status/fetch across PROCESSING_UPLOAD, PUBLISH_COMPLETE, and FAILED', async () => {
    const ttJob = await createIdempotentPublishJob(baseInput, d1);
    await updatePublishJobStatus(
      ttJob.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: 'v_pub_99' },
      d1,
    );

    const processing = await reconcileUnknownPublishJob({
      jobId: ttJob.job.id,
      accessToken: 'tt_tok',
      fetchImpl: (async () => ({
        status: 200,
        json: async () => ({ data: { status: 'PROCESSING_UPLOAD' } }),
      })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(processing.resolution).toBe('STILL_PROCESSING_OR_UNVERIFIABLE');
    expect(processing.job.status).toBe('SUBMISSION_UNKNOWN');

    const published = await reconcileUnknownPublishJob({
      jobId: ttJob.job.id,
      accessToken: 'tt_tok',
      fetchImpl: (async (url: string, init?: RequestInit) => {
        expect(url).toBe('https://open.tiktokapis.com/v2/post/publish/status/fetch/');
        expect(init?.method).toBe('POST');
        expect(JSON.parse(String(init?.body))).toEqual({ publish_id: 'v_pub_99' });
        return {
          status: 200,
          json: async () => ({
            data: { status: 'PUBLISH_COMPLETE', publicaly_available_post_id: ['73899112233'] },
          }),
        };
      }) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(published.resolution).toBe('CONFIRMED_PUBLISHED');
    expect(published.job.status).toBe('PUBLISHED');
    expect(published.job.publishedUrl).toContain('73899112233');

    const ttFailedJob = await createIdempotentPublishJob(
      { ...baseInput, channelId: 'acct_tt_fail' },
      d1,
    );
    await updatePublishJobStatus(
      ttFailedJob.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: 'v_pub_fail' },
      d1,
    );
    const failed = await reconcileUnknownPublishJob({
      jobId: ttFailedJob.job.id,
      accessToken: 'tt_tok',
      fetchImpl: (async () => ({
        status: 200,
        json: async () => ({ data: { status: 'FAILED', fail_reason: 'duration_check_failed' } }),
      })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(failed.resolution).toBe('CONFIRMED_ABSENT_MARKED_FAILED');
    expect(failed.job.status).toBe('FAILED');
  });

  it('reconciles Instagram Reels Graph lookup across PUBLISHED, ERROR, and IN_PROGRESS', async () => {
    const igJob = await createIdempotentPublishJob(
      { ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_ch_1' },
      d1,
    );
    await updatePublishJobStatus(
      igJob.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: '179999000111' },
      d1,
    );

    const inProgress = await reconcileUnknownPublishJob({
      jobId: igJob.job.id,
      accessToken: 'ig_tok',
      fetchImpl: (async () => ({
        status: 200,
        json: async () => ({ id: '179999000111', status_code: 'IN_PROGRESS' }),
      })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(inProgress.resolution).toBe('STILL_PROCESSING_OR_UNVERIFIABLE');
    expect(inProgress.job.status).toBe('SUBMISSION_UNKNOWN');

    const published = await reconcileUnknownPublishJob({
      jobId: igJob.job.id,
      accessToken: 'ig_tok',
      fetchImpl: (async () => ({
        status: 200,
        json: async () => ({
          id: '179999000111',
          status_code: 'PUBLISHED',
          permalink: 'https://www.instagram.com/reel/CxW77Demo/',
        }),
      })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(published.resolution).toBe('CONFIRMED_PUBLISHED');
    expect(published.job.status).toBe('PUBLISHED');
    expect(published.job.publishedUrl).toBe('https://www.instagram.com/reel/CxW77Demo/');

    const igErrJob = await createIdempotentPublishJob(
      { ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_ch_2' },
      d1,
    );
    await updatePublishJobStatus(
      igErrJob.job.id,
      'SUBMISSION_UNKNOWN',
      { platformPostId: '179999000222' },
      d1,
    );
    const errored = await reconcileUnknownPublishJob({
      jobId: igErrJob.job.id,
      accessToken: 'ig_tok',
      fetchImpl: (async () => ({
        status: 200,
        json: async () => ({ id: '179999000222', status_code: 'EXPIRED' }),
      })) as unknown as typeof fetch,
      overrideDb: d1,
    });
    expect(errored.resolution).toBe('CONFIRMED_ABSENT_MARKED_FAILED');
    expect(errored.job.status).toBe('FAILED');
  });
});
