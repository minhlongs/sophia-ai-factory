/**
 * Video Render Queue Status, Cancel & Lease Server Actions
 *
 * Layer: land/video/queue-actions
 */

'use server';

import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { isUserAdminWithRole } from '@/seed/auth/is-user-admin';
import { getD1 } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/resolve-org-id';
import type { QueueLane } from '@/seed/types/video-render-queue';
import {
  leaseNextJob,
  getJobById,
  cancelJob,
  getQueueMetrics,
} from '@/tree/queue/fair-share-gpu-scheduler';
import { isInvalidTenantId } from '@/tree/queue/scheduler/job-lookup-cancel';
import { logger } from '@/seed/utils/logger-utility';
import type {
  GetQueueStatusResult,
  CancelVideoJobResult,
  LeaseNextJobResult,
} from './types';

const NonEmptyIdSchema = z.string().trim().min(1).max(128);
const QueueLaneSchema = z.enum(['priority', 'standard']);

/**
 * Get queue metrics or a specific job status with tenant isolation and per-user ownership enforcement
 */
export async function getQueueStatusAction(
  jobId?: string,
): Promise<GetQueueStatusResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'unauthorized' };
    }

    if (jobId !== undefined && !NonEmptyIdSchema.safeParse(jobId).success) {
      return { success: false, error: 'invalid_job_id' };
    }

    const d1 = await getD1();
    if (!d1) {
      return { success: false, error: 'database_unavailable' };
    }

    const orgId = await resolveOrgId(user.id, d1);
    if (isInvalidTenantId(orgId)) {
      return { success: false, error: 'tenant_required' };
    }
    const validOrgId = orgId!.trim();
    const { isAdmin } = await isUserAdminWithRole(user);

    if (jobId) {
      const job = await getJobById(d1, jobId, validOrgId, {
        userId: user.id,
        isAdmin,
      });
      if (!job) {
        return { success: false, error: 'job_not_found' };
      }
      return { success: true, job };
    }

    const metrics = await getQueueMetrics(d1, validOrgId);
    return { success: true, metrics };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[video-queue-actions] getQueueStatusAction failed', { error: msg });
    return { success: false, error: 'internal_error' };
  }
}

/**
 * Cancel a pending or leased video job belonging to the authenticated tenant organization and owner
 */
export async function cancelVideoJobAction(
  jobId: string,
): Promise<CancelVideoJobResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'unauthorized' };
    }

    const parsedJobId = NonEmptyIdSchema.safeParse(jobId);
    if (!parsedJobId.success) {
      return { success: false, error: 'invalid_job_id' };
    }

    const d1 = await getD1();
    if (!d1) {
      return { success: false, error: 'database_unavailable' };
    }

    const orgId = await resolveOrgId(user.id, d1);
    if (isInvalidTenantId(orgId)) {
      return { success: false, error: 'tenant_required' };
    }
    const validOrgId = orgId!.trim();
    const { isAdmin } = await isUserAdminWithRole(user);

    const cancelled = await cancelJob(d1, parsedJobId.data, validOrgId, {
      userId: user.id,
      isAdmin,
    });

    if (!cancelled) {
      return { success: false, error: 'job_not_cancellable_or_not_found' };
    }

    logger.info('[video-queue-actions] cancelVideoJobAction success', {
      jobId: parsedJobId.data,
      orgId: validOrgId,
    });
    return { success: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[video-queue-actions] cancelVideoJobAction failed', { error: msg });
    return { success: false, error: 'internal_error' };
  }
}

/**
 * Worker action: lease the next available job using fair-share arbitration.
 * Restricted to DB-verified admin/operator role to prevent same-tenant non-admin users
 * from hijacking or reading another user's queued render job payload.
 */
export async function leaseNextJobAction(
  workerId: string,
  leaseDurationSeconds = 60,
  lanePreference?: QueueLane,
): Promise<LeaseNextJobResult> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { success: false, error: 'unauthorized' };
    }

    const { isAdmin } = await isUserAdminWithRole(user);
    if (!isAdmin) {
      return { success: false, error: 'forbidden' };
    }

    const parsedWorkerId = NonEmptyIdSchema.safeParse(workerId);
    if (!parsedWorkerId.success) {
      return { success: false, error: 'invalid_worker_id' };
    }

    if (lanePreference !== undefined && !QueueLaneSchema.safeParse(lanePreference).success) {
      return { success: false, error: 'invalid_lane_preference' };
    }

    const d1 = await getD1();
    if (!d1) {
      return { success: false, error: 'database_unavailable' };
    }

    const orgId = await resolveOrgId(user.id, d1);
    if (isInvalidTenantId(orgId)) {
      return { success: false, error: 'tenant_required' };
    }
    const validOrgId = orgId!.trim();
    const boundedLeaseSeconds = Number.isFinite(leaseDurationSeconds)
      ? Math.min(600, Math.max(10, Math.floor(leaseDurationSeconds)))
      : 60;

    const result = await leaseNextJob(
      d1,
      parsedWorkerId.data,
      validOrgId,
      boundedLeaseSeconds,
      lanePreference,
    );
    return { success: true, result };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[video-queue-actions] leaseNextJobAction failed', { error: msg });
    return { success: false, error: 'internal_error' };
  }
}
