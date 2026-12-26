/**
 * Publish Job Store — D1 persistence for social media video direct publishing
 * Tracks job lifecycle: PENDING / DRAFT -> PACED -> UPLOADING -> PUBLISHED / FAILED.
 * Layer: land/social | File size: < 200 LOC | Zero :any.
 * @module land/social/publish-job-store
 */

import type { D1Database } from '@/seed/db/client';
import type {
  PublishJobStatus,
  SocialPublishJobInput,
} from '@/seed/types/social-publisher-types';
import { computeDeterministicPublishJobId } from '@/tree/social/publisher/publish-idempotency';
import {
  PUBLISH_JOBS_TABLE,
  mapPublishJobRow,
  resolvePublishJobsDb,
  getPublishJob,
  findActiveOrPublishedDuplicateJob,
  type PublishJobRow,
  type StoredPublishJob,
} from './publish-job-queries';

export {
  PUBLISH_JOBS_TABLE,
  mapPublishJobRow,
  ensurePublishJobsTable,
  getPublishJob,
  findActiveOrPublishedDuplicateJob,
  toSocialPublishResult,
  type PublishDuplicateLookupScope,
  type PublishJobRow,
  type StoredPublishJob,
} from './publish-job-queries';

export interface IdempotentPublishJobResult {
  readonly job: StoredPublishJob;
  readonly deduplicated: boolean;
  readonly idempotencyKey: string;
}

export async function createPublishJob(input: SocialPublishJobInput, overrideDb?: D1Database): Promise<StoredPublishJob> {
  const db = await resolvePublishJobsDb(overrideDb);
  const now = Date.now();
  const id = `pub_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const tagsJson = input.tags ? JSON.stringify(input.tags) : null;
  const initialStatus = input.status ?? 'PENDING';

  await db.prepare(`INSERT INTO ${PUBLISH_JOBS_TABLE} (
    id, user_id, channel_id, platform, video_url, title, description,
    tags_json, status, scheduled_for, created_at, updated_at
  ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)`).bind(
    id, input.userId, input.channelId, input.platform, input.videoUrl,
    input.title, input.description, tagsJson, initialStatus, input.scheduledFor ?? null, now
  ).run();

  const job = await getPublishJob(id, overrideDb);
  if (!job) throw new Error('Failed to retrieve created publish job');
  return job;
}

/**
 * Atomically creates or deduplicates a short-form publish job scoped by
 * `(userId, videoUrl, platform, channelId)` using a deterministic SHA-256 PK
 * and `INSERT ... ON CONFLICT(id) DO NOTHING` (zero D1 migrations required).
 * If a previous attempt FAILED, atomically re-arms it to PENDING for retry.
 * Rows in SUBMISSION_UNKNOWN stay locked until read-only reconciliation confirms absence.
 */
export async function createIdempotentPublishJob(
  input: SocialPublishJobInput,
  overrideDb?: D1Database,
): Promise<IdempotentPublishJobResult> {
  const db = await resolvePublishJobsDb(overrideDb);
  const { jobId, idempotencyKey } = await computeDeterministicPublishJobId({
    tenantId: input.userId,
    videoId: input.videoUrl,
    platform: input.platform,
    accountId: input.channelId,
  });

  const activeDup = await findActiveOrPublishedDuplicateJob(
    {
      userId: input.userId,
      channelId: input.channelId,
      platform: input.platform,
      videoUrl: input.videoUrl,
    },
    db,
  );
  if (activeDup) {
    return { job: activeDup, deduplicated: true, idempotencyKey };
  }

  const now = Date.now();
  const tagsJson = input.tags ? JSON.stringify(input.tags) : null;
  const initialStatus = input.status ?? 'PENDING';

  const insertRes = await db.prepare(
    `INSERT INTO ${PUBLISH_JOBS_TABLE} (
      id, user_id, channel_id, platform, video_url, title, description,
      tags_json, status, scheduled_for, created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)
    ON CONFLICT(id) DO NOTHING`,
  )
    .bind(
      jobId, input.userId, input.channelId, input.platform, input.videoUrl,
      input.title, input.description, tagsJson, initialStatus, input.scheduledFor ?? null, now,
    )
    .run();

  if ((insertRes.meta?.changes ?? 0) > 0) {
    const created = await getPublishJob(jobId, db);
    if (!created) throw new Error('Failed to retrieve idempotent publish job');
    return { job: created, deduplicated: false, idempotencyKey };
  }

  const existing = await getPublishJob(jobId, db);
  if (!existing) throw new Error('Failed to resolve existing idempotent publish job');

  if (existing.status === 'FAILED' || (existing.status === 'DRAFT' && initialStatus !== 'DRAFT')) {
    const rearmRes = await db.prepare(
      `UPDATE ${PUBLISH_JOBS_TABLE}
       SET status = ?1, title = ?2, description = ?3, tags_json = ?4,
           scheduled_for = ?5, error_message = NULL, completed_at = NULL, updated_at = ?6
       WHERE id = ?7 AND status = ?8`,
    )
      .bind(
        initialStatus, input.title, input.description, tagsJson,
        input.scheduledFor ?? null, now, jobId, existing.status,
      )
      .run();
    const current = await getPublishJob(jobId, db);
    if (!current) throw new Error('Failed to retrieve re-armed publish job');
    return { job: current, deduplicated: (rearmRes.meta?.changes ?? 0) === 0, idempotencyKey };
  }

  return { job: existing, deduplicated: true, idempotencyKey };
}

export async function listUserDraftJobs(userId: string, limit = 20, overrideDb?: D1Database): Promise<StoredPublishJob[]> {
  const db = await resolvePublishJobsDb(overrideDb);
  const res = await db.prepare(
    `SELECT * FROM ${PUBLISH_JOBS_TABLE} WHERE user_id = ?1 AND status = 'DRAFT' ORDER BY created_at DESC, id DESC LIMIT ?2`
  ).bind(userId, limit).all<PublishJobRow>();
  return (res.results ?? []).map(mapPublishJobRow);
}

export async function transitionDraftToPending(id: string, userId: string, overrideDb?: D1Database): Promise<StoredPublishJob> {
  const db = await resolvePublishJobsDb(overrideDb);
  const now = Date.now();
  const res = await db.prepare(
    `UPDATE ${PUBLISH_JOBS_TABLE} SET status = 'PENDING', updated_at = ?1 WHERE id = ?2 AND user_id = ?3 AND status = 'DRAFT'`
  ).bind(now, id, userId).run();
  if ((res.meta?.changes ?? 0) === 0) {
    throw new Error(`Draft job not found, unauthorized, or not in DRAFT status: ${id}`);
  }
  const updated = await getPublishJob(id, overrideDb);
  if (!updated) throw new Error(`Draft job not found: ${id}`);
  return updated;
}

export async function updatePublishJobStatus(
  id: string,
  status: PublishJobStatus,
  patch?: { platformPostId?: string; publishedUrl?: string; error?: string; completedAt?: number },
  overrideDb?: D1Database,
): Promise<StoredPublishJob> {
  const db = await resolvePublishJobsDb(overrideDb);
  const now = Date.now();
  const completedAt = status === 'PUBLISHED' || status === 'FAILED' ? (patch?.completedAt ?? now) : null;

  await db.prepare(`UPDATE ${PUBLISH_JOBS_TABLE}
    SET status = ?1, platform_post_id = COALESCE(?2, platform_post_id),
        published_url = COALESCE(?3, published_url), error_message = COALESCE(?4, error_message),
        completed_at = COALESCE(?5, completed_at), updated_at = ?6
    WHERE id = ?7`)
    .bind(status, patch?.platformPostId ?? null, patch?.publishedUrl ?? null, patch?.error ?? null, completedAt, now, id)
    .run();

  const updated = await getPublishJob(id, overrideDb);
  if (!updated) throw new Error(`Job not found: ${id}`);
  return updated;
}

/**
 * Atomically transitions a row out of `SUBMISSION_UNKNOWN` to `PUBLISHED` or `FAILED`.
 * Prevents concurrent reconciler TOCTOU overwrites and clears stale timeout errors on `PUBLISHED`.
 */
export async function transitionUnknownPublishJobStatus(
  id: string,
  nextStatus: 'PUBLISHED' | 'FAILED',
  patch?: { publishedUrl?: string; error?: string; completedAt?: number },
  overrideDb?: D1Database,
): Promise<{ readonly job: StoredPublishJob; readonly transitioned: boolean }> {
  const db = await resolvePublishJobsDb(overrideDb);
  const now = Date.now();
  const completedAt = patch?.completedAt ?? now;
  const res =
    nextStatus === 'PUBLISHED'
      ? await db
          .prepare(
            `UPDATE ${PUBLISH_JOBS_TABLE}
             SET status = 'PUBLISHED',
                 published_url = COALESCE(?1, published_url),
                 error_message = NULL,
                 completed_at = COALESCE(?2, completed_at),
                 updated_at = ?3
             WHERE id = ?4 AND status = 'SUBMISSION_UNKNOWN'`,
          )
          .bind(patch?.publishedUrl ?? null, completedAt, now, id)
          .run()
      : await db
          .prepare(
            `UPDATE ${PUBLISH_JOBS_TABLE}
             SET status = 'FAILED',
                 error_message = COALESCE(?1, error_message),
                 completed_at = COALESCE(?2, completed_at),
                 updated_at = ?3
             WHERE id = ?4 AND status = 'SUBMISSION_UNKNOWN'`,
          )
          .bind(patch?.error ?? null, completedAt, now, id)
          .run();

  const current = await getPublishJob(id, overrideDb);
  if (!current) throw new Error(`Job not found: ${id}`);
  return { job: current, transitioned: (res.meta?.changes ?? 0) > 0 };
}

/** Statuses a delivery may still claim for upload. */
const CLAIMABLE_STATUSES: readonly PublishJobStatus[] = ['PENDING', 'PACED'];
/** Matches social-direct-publish-steps.ts: stranded UPLOADING rows older than 15m are resumable. */
const UPLOADING_STALE_AFTER_MS = 15 * 60 * 1000;

export async function claimPublishJobForUpload(id: string, overrideDb?: D1Database): Promise<StoredPublishJob | null> {
  const db = await resolvePublishJobsDb(overrideDb);
  const now = Date.now();
  const staleCutoff = now - UPLOADING_STALE_AFTER_MS;
  const placeholders = CLAIMABLE_STATUSES.map((_, i) => `?${i + 2}`).join(', ');
  const idParam = CLAIMABLE_STATUSES.length + 2;
  const cutoffParam = CLAIMABLE_STATUSES.length + 3;
  const res = await db.prepare(
    `UPDATE ${PUBLISH_JOBS_TABLE} SET status = 'UPLOADING', updated_at = ?1
     WHERE id = ?${idParam}
       AND status IN (${placeholders})
       AND NOT EXISTS (
         SELECT 1 FROM ${PUBLISH_JOBS_TABLE} AS dup
         WHERE dup.id != ${PUBLISH_JOBS_TABLE}.id
           AND dup.user_id = ${PUBLISH_JOBS_TABLE}.user_id
           AND dup.channel_id = ${PUBLISH_JOBS_TABLE}.channel_id
           AND dup.platform = ${PUBLISH_JOBS_TABLE}.platform
           AND dup.video_url = ${PUBLISH_JOBS_TABLE}.video_url
           AND (
             dup.status IN ('PUBLISHED', 'SUBMISSION_UNKNOWN')
             OR (dup.status = 'UPLOADING' AND dup.updated_at > ?${cutoffParam})
           )
       )`
  )
    .bind(now, ...CLAIMABLE_STATUSES, id, staleCutoff)
    .run();

  if ((res.meta?.changes ?? 0) === 0) return null;
  return getPublishJob(id, overrideDb);
}

/**
 * Atomically release a claimed UPLOADING job back to PENDING when publishing
 * quiescence defers dispatch before any provider mutation occurs.
 */
export async function releasePublishJobFromUpload(id: string, overrideDb?: D1Database): Promise<boolean> {
  const db = await resolvePublishJobsDb(overrideDb);
  const res = await db.prepare(
    `UPDATE ${PUBLISH_JOBS_TABLE} SET status = 'PENDING', updated_at = ?1
     WHERE id = ?2 AND status = 'UPLOADING' AND platform_post_id IS NULL`,
  )
    .bind(Date.now(), id)
    .run();

  return (res.meta?.changes ?? 0) > 0;
}

export async function listChannelPublishJobs(channelId: string, limit = 20, overrideDb?: D1Database): Promise<StoredPublishJob[]> {
  const db = await resolvePublishJobsDb(overrideDb);
  const res = await db.prepare(
    `SELECT * FROM ${PUBLISH_JOBS_TABLE} WHERE channel_id = ?1 ORDER BY created_at DESC LIMIT ?2`
  ).bind(channelId, limit).all<PublishJobRow>();
  return (res.results ?? []).map(mapPublishJobRow);
}
