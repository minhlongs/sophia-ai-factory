/**
 * Fair-Share GPU Scheduler: Job Lookup and Cancellation
 *
 * Layer: tree/queue (Domain services & algorithms)
 *
 * @module tree/queue/scheduler/job-lookup-cancel
 */

import type { D1Database } from '@/seed/db/client';
import type {
  VideoRenderJob,
  VideoRenderRow,
} from '@/seed/types/video-render-queue';
import { mapRowToJob } from '@/seed/types/video-render-queue';

function isInvalidTenantId(orgId: string | null | undefined): boolean {
  const normalized = orgId?.trim().toLowerCase();
  return !normalized || normalized === 'all' || normalized === '*';
}

/**
 * Cancel a job if it has not yet reached a terminal state.
 * orgId is now required — missing or invalid tenant context rejects before data access.
 */
export async function cancelJob(
  db: D1Database,
  jobId: string,
  orgId: string,
): Promise<boolean> {
  if (isInvalidTenantId(orgId)) {
    return false;
  }

  const now = Math.floor(Date.now() / 1000);
  const res = await db
    .prepare(
      `UPDATE video_render_jobs
               SET status = 'failed',
                   error_message = 'Cancelled by user or operator',
                   leased_by = NULL,
                   leased_until = NULL,
                   updated_at = ?
               WHERE id = ? AND org_id = ? AND status IN ('queued', 'leased')`,
    )
    .bind(now, jobId, orgId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

/**
 * Get job by ID with required tenant isolation check.
 * orgId is now required — missing tenant context rejects before data access.
 */
export async function getJobById(
  db: D1Database,
  jobId: string,
  orgId: string,
): Promise<VideoRenderJob | null> {
  if (isInvalidTenantId(orgId)) {
    return null;
  }

  const row = await db
    .prepare(`SELECT * FROM video_render_jobs WHERE id = ? AND org_id = ?`)
    .bind(jobId, orgId)
    .first<VideoRenderRow>();
  if (!row) return null;
  return mapRowToJob(row);
}
