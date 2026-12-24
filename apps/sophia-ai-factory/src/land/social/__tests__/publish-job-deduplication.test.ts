/**
 * Cross-Channel Video Deduplication Regression Tests (Real SQLite D1)
 *
 * Proves 0 duplicate publishes across YouTube Shorts, TikTok v2, and Instagram Reels
 * under retries, concurrent dispatches, URL normalization drift, and multi-job races,
 * with zero new D1 migrations.
 *
 * @module land/social/__tests__/publish-job-deduplication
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
  listChannelPublishJobs,
} from '../publish-job-store';

describe('Publish Job Store — Cross-Channel Video Deduplication (0 Duplicate Publishes)', () => {
  let rawDb: ReturnType<typeof freshDb>;
  let d1: D1Database;

  const baseInput = {
    userId: 'tenant_alpha',
    channelId: 'acct_yt_01',
    platform: 'YOUTUBE_SHORTS' as const,
    videoUrl: 'https://r2.example.test/videos/affiliate-short-001.mp4',
    title: 'Top 3 AI Tools #Shorts',
    description: 'Affiliate short-form demo',
    tags: ['Shorts', 'Affiliate'],
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    rawDb = freshDb();
    d1 = makeD1(rawDb) as unknown as D1Database;
    await ensurePublishJobsTable(d1);
  });

  it('deduplicates repeated dispatches for the same tenant + video + platform + account', async () => {
    const first = await createIdempotentPublishJob(baseInput, d1);
    const second = await createIdempotentPublishJob(baseInput, d1);

    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.job.id).toBe(first.job.id);
    expect(second.idempotencyKey).toBe(first.idempotencyKey);

    const rows = await listChannelPublishJobs(baseInput.channelId, 20, d1);
    expect(rows).toHaveLength(1);
  });

  it('normalizes video URL host casing and trailing slashes to the same deterministic job ID', async () => {
    const first = await createIdempotentPublishJob(baseInput, d1);
    const variant = await createIdempotentPublishJob(
      { ...baseInput, videoUrl: 'https://R2.EXAMPLE.TEST/videos/affiliate-short-001.mp4/' },
      d1,
    );

    expect(first.deduplicated).toBe(false);
    expect(variant.deduplicated).toBe(true);
    expect(variant.job.id).toBe(first.job.id);
  });

  it('handles concurrent dispatch races atomically with exactly one winner', async () => {
    const results = await Promise.all([
      createIdempotentPublishJob(baseInput, d1),
      createIdempotentPublishJob(baseInput, d1),
      createIdempotentPublishJob(baseInput, d1),
    ]);

    const winners = results.filter((r) => !r.deduplicated);
    const duplicates = results.filter((r) => r.deduplicated);

    expect(winners).toHaveLength(1);
    expect(duplicates).toHaveLength(2);
    expect(new Set(results.map((r) => r.job.id)).size).toBe(1);
  });

  it('allows clean retry after a previous attempt reached FAILED status', async () => {
    const first = await createIdempotentPublishJob(baseInput, d1);
    await updatePublishJobStatus(first.job.id, 'FAILED', { error: 'HTTP_503' }, d1);

    const retry = await createIdempotentPublishJob({ ...baseInput, title: 'Retry Title' }, d1);
    expect(retry.deduplicated).toBe(false);
    expect(retry.job.id).toBe(first.job.id);
    expect(retry.job.status).toBe('PENDING');
    expect(retry.job.error).toBeUndefined();
    expect(retry.job.title).toBe('Retry Title');
  });

  it('allows the same video across YouTube Shorts, TikTok v2, and Instagram Reels independently', async () => {
    const yt = await createIdempotentPublishJob({ ...baseInput, platform: 'YOUTUBE_SHORTS', channelId: 'yt_1' }, d1);
    const tt = await createIdempotentPublishJob({ ...baseInput, platform: 'TIKTOK_V2', channelId: 'tt_1' }, d1);
    const ig = await createIdempotentPublishJob({ ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_1' }, d1);

    expect(yt.deduplicated).toBe(false);
    expect(tt.deduplicated).toBe(false);
    expect(ig.deduplicated).toBe(false);
    expect(new Set([yt.job.id, tt.job.id, ig.job.id]).size).toBe(3);
  });

  it('isolates deduplication strictly by tenant and account', async () => {
    const tenantA = await createIdempotentPublishJob({ ...baseInput, userId: 'tenant_alpha' }, d1);
    const tenantB = await createIdempotentPublishJob({ ...baseInput, userId: 'tenant_beta' }, d1);
    const account2 = await createIdempotentPublishJob({ ...baseInput, channelId: 'acct_yt_02' }, d1);

    expect(tenantA.deduplicated).toBe(false);
    expect(tenantB.deduplicated).toBe(false);
    expect(account2.deduplicated).toBe(false);
    expect(new Set([tenantA.job.id, tenantB.job.id, account2.job.id]).size).toBe(3);
  });

  it('blocks claimPublishJobForUpload on a second job when same video is already UPLOADING or PUBLISHED', async () => {
    // Simulate two legacy random-ID jobs created for the exact same target
    const j1 = await createPublishJob({ ...baseInput, platform: 'TIKTOK_V2', channelId: 'tt_acct_1' }, d1);
    const j2 = await createPublishJob({ ...baseInput, platform: 'TIKTOK_V2', channelId: 'tt_acct_1' }, d1);
    // Different tenant with same video/platform/channelId must still be allowed
    const otherTenantJob = await createPublishJob(
      { ...baseInput, userId: 'tenant_beta', platform: 'TIKTOK_V2', channelId: 'tt_acct_1' },
      d1,
    );

    const claim1 = await claimPublishJobForUpload(j1.id, d1);
    expect(claim1?.status).toBe('UPLOADING');

    // J2 must be blocked while J1 is UPLOADING -> 0 duplicate publishes
    const claim2WhileUploading = await claimPublishJobForUpload(j2.id, d1);
    expect(claim2WhileUploading).toBeNull();

    // Mark J1 PUBLISHED -> J2 must STILL be blocked!
    await updatePublishJobStatus(
      j1.id,
      'PUBLISHED',
      { platformPostId: 'tt_post_999', publishedUrl: 'https://www.tiktok.com/@tt_acct_1/video/tt_post_999' },
      d1,
    );
    const claim2AfterPublished = await claimPublishJobForUpload(j2.id, d1);
    expect(claim2AfterPublished).toBeNull();

    // Other tenant is unaffected
    const otherClaim = await claimPublishJobForUpload(otherTenantJob.id, d1);
    expect(otherClaim?.status).toBe('UPLOADING');
  });

  it('promotes a DRAFT job to PENDING cleanly instead of stranding it as deduplicated', async () => {
    const draft = await createIdempotentPublishJob({ ...baseInput, status: 'DRAFT' }, d1);
    expect(draft.deduplicated).toBe(false);
    expect(draft.job.status).toBe('DRAFT');

    const promoted = await createIdempotentPublishJob({ ...baseInput, status: 'PENDING', scheduledFor: 999_000 }, d1);
    expect(promoted.deduplicated).toBe(false);
    expect(promoted.job.id).toBe(draft.job.id);
    expect(promoted.job.status).toBe('PENDING');
    expect(promoted.job.scheduledFor).toBe(999_000);
  });

  it('recovers from a stale UPLOADING row (>15 min old) without deadlocking', async () => {
    const j1 = await createPublishJob({ ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_stale_1' }, d1);
    const j2 = await createPublishJob({ ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_stale_1' }, d1);

    await claimPublishJobForUpload(j1.id, d1);
    // Simulate a worker crash 20 minutes ago
    const twentyMinAgo = Date.now() - 20 * 60 * 1000;
    await d1.prepare('UPDATE social_publish_jobs SET updated_at = ?1 WHERE id = ?2').bind(twentyMinAgo, j1.id).run();

    const recoveredClaim = await claimPublishJobForUpload(j2.id, d1);
    expect(recoveredClaim?.status).toBe('UPLOADING');
  });

  it('allows claiming a second job after the first attempt FAILED', async () => {
    const j1 = await createPublishJob({ ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_acct_1' }, d1);
    const j2 = await createPublishJob({ ...baseInput, platform: 'INSTAGRAM_REELS', channelId: 'ig_acct_1' }, d1);

    await claimPublishJobForUpload(j1.id, d1);
    await updatePublishJobStatus(j1.id, 'FAILED', { error: 'HTTP_500' }, d1);

    const claim2 = await claimPublishJobForUpload(j2.id, d1);
    expect(claim2?.status).toBe('UPLOADING');
  });
});
