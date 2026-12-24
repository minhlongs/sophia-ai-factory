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

const FORBIDDEN_TENANT_TOKENS = new Set([
  'all',
  'all-tenants',
  'all_tenants',
  'any',
  'wildcard',
  '*',
]);

export interface JobOwnershipScope {
  userId?: string;
  isAdmin?: boolean;
}

/**
 * Validate tenant/org identifier before any data-layer access.
 * Rejects missing, blank, wildcard, or "all"-style bypass tokens.
 */
export function isInvalidTenantId(orgId: string | null | undefined): boolean {
  if (typeof orgId !== 'string') return true;
  const normalized = orgId.trim().toLowerCase();
  if (!normalized) return true;
  if (FORBIDDEN_TENANT_TOKENS.has(normalized)) return true;
  if (normalized.includes('*') || normalized.includes('%')) return true;
  return false;
}

/**
 * Cancel a job if it has not yet reached a terminal state.
 * Requires valid tenant context (orgId) and, when user ownership scope is provided
 * for a non-admin caller, enforces same-tenant per-user ownership in SQL so
 * unauthorized attempts perform zero DB mutation.
 */
export async function cancelJob(
  db: D1Database,
  jobId: string,
  orgId: string,
  owner?: JobOwnershipScope,
): Promise<boolean> {
  if (isInvalidTenantId(orgId) || !jobId?.trim()) {
    return false;
  }

  const trimmedOrgId = orgId.trim();
  const now = Math.floor(Date.now() / 1000);

  if (owner && !owner.isAdmin) {
    const trimmedUserId = owner.userId?.trim();
    if (!trimmedUserId) {
      return false;
    }

    const res = await db
      .prepare(
        `UPDATE video_render_jobs
         SET status = 'failed',
             error_message = 'Cancelled by user or operator',
             leased_by = NULL,
             leased_until = NULL,
             updated_at = ?
         WHERE id = ?
           AND org_id = ?
           AND status IN ('queued', 'leased')
           AND json_valid(payload) = 1
           AND COALESCE(
             json_extract(payload, '$.requestedBy'),
             json_extract(payload, '$.userId'),
             json_extract(payload, '$.user_id')
           ) = ?`,
      )
      .bind(now, jobId, trimmedOrgId, trimmedUserId)
      .run();
    return (res.meta?.changes ?? 0) > 0;
  }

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
    .bind(now, jobId, trimmedOrgId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

/**
 * Get job by ID with required tenant isolation (and optional per-user ownership) check.
 * Returns null without leaking existence when unauthorized.
 */
export async function getJobById(
  db: D1Database,
  jobId: string,
  orgId: string,
  owner?: JobOwnershipScope,
): Promise<VideoRenderJob | null> {
  if (isInvalidTenantId(orgId) || !jobId?.trim()) {
    return null;
  }

  const trimmedOrgId = orgId.trim();

  if (owner && !owner.isAdmin) {
    const trimmedUserId = owner.userId?.trim();
    if (!trimmedUserId) {
      return null;
    }

    const row = await db
      .prepare(
        `SELECT * FROM video_render_jobs
         WHERE id = ?
           AND org_id = ?
           AND json_valid(payload) = 1
           AND COALESCE(
             json_extract(payload, '$.requestedBy'),
             json_extract(payload, '$.userId'),
             json_extract(payload, '$.user_id')
           ) = ?`,
      )
      .bind(jobId, trimmedOrgId, trimmedUserId)
      .first<VideoRenderRow>();
    if (!row) return null;
    return mapRowToJob(row);
  }

  const row = await db
    .prepare(`SELECT * FROM video_render_jobs WHERE id = ? AND org_id = ?`)
    .bind(jobId, trimmedOrgId)
    .first<VideoRenderRow>();
  if (!row) return null;
  return mapRowToJob(row);
}
