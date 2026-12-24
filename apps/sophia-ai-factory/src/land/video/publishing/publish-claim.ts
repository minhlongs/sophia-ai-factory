/**
 * Job claim logic for video publishing: fetch job, check retries, atomic claim.
 * @module land/video/publishing/publish-claim
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { PublishingJob } from '@/seed/types';

const MAX_RETRIES = 5;

export async function findJobById(db: ReturnType<typeof createServerClient>, jobId: string): Promise<PublishingJob | null> {
  const { data: jobData } = await db
    .from('publishing_jobs')
    .select('*')
    .eq('id', jobId)
    .single();
  const job = jobData as PublishingJob | null;
  return job;
}

export async function checkAndMarkMaxRetries(db: ReturnType<typeof createServerClient>, jobId: string, job: PublishingJob): Promise<boolean> {
  if (job.retry_count >= MAX_RETRIES) {
    await db.from('publishing_jobs').update({
      status: 'failed',
      error: 'Max retries exceeded',
    }).eq('id', jobId);

    logger.warn('[publishExecute] Max retries exceeded', { jobId, retryCount: job.retry_count });
    return true;
  }
  return false;
}

export async function atomicClaimJob(
  db: ReturnType<typeof createServerClient>,
  jobId: string,
  executionToken?: string,
): Promise<{ claimed: boolean; status: string }> {
  const unwrappable = db as unknown as { unwrap?: () => unknown; raw?: unknown; prepare?: unknown };
  const rawCandidate = typeof unwrappable.unwrap === 'function' ? unwrappable.unwrap() : unwrappable.raw || db;
  const rawDb = rawCandidate as { prepare?: (sql: string) => { bind: (...args: unknown[]) => { run: () => Promise<{ meta?: { changes?: number } }> } } };
  const now = Math.floor(Date.now() / 1000);
  let claimChanges = 0;

  if (rawDb && typeof rawDb.prepare === 'function') {
    if (executionToken) {
      const result = await rawDb
        .prepare(
          `UPDATE publishing_jobs
           SET status = CASE WHEN status = 'scheduled' THEN 'uploading' ELSE status END,
               reconciliation_state = CASE WHEN status = 'scheduled' THEN NULL ELSE reconciliation_state END,
               started_at = COALESCE(started_at, ?1),
               claim_token = ?2,
               claimed_at = ?1
           WHERE id = ?3
             AND (
               (status = 'scheduled' AND (reconciliation_state IS NULL OR reconciliation_state = 'reconciled_retry_safe'))
               OR
               (status IN ('uploading', 'processing') AND claim_token = ?2 AND reconciliation_state IS NULL)
             )`,
        )
        .bind(now, executionToken, jobId)
        .run();
      claimChanges = result?.meta?.changes ?? 0;
    } else {
      const result = await rawDb
        .prepare('UPDATE publishing_jobs SET status = ?, started_at = ? WHERE id = ? AND status = ?')
        .bind('uploading', now, jobId, 'scheduled')
        .run();
      claimChanges = result?.meta?.changes ?? 0;
    }
  } else {
    const claimUpdate = await db
      .from('publishing_jobs')
      .update({
        status: 'uploading',
        started_at: now,
      })
      .eq('id', jobId)
      .eq('status', 'scheduled');
    claimChanges = (claimUpdate as { meta?: { changes?: number } })?.meta?.changes ?? 0;
  }

  if (claimChanges === 0) {
    return { claimed: false, status: 'scheduled' };
  }
  return { claimed: true, status: 'uploading' };
}
