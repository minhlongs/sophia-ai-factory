/**
 * Fair-Share GPU Scheduler: Two-Lane Lease Arbitration Service
 *
 * Implements atomic CAS lease acquisition and fair-share queue priority.
 *
 * Layer: tree/queue (Domain services & algorithms)
 *
 * @module tree/queue/scheduler/lease-service
 */

import type { D1Database } from '@/seed/db/client';
import type {
  SchedulerConfig,
  LeaseJobResult,
  QueueLane,
} from '@/seed/types/video-render-queue';
import { DEFAULT_SCHEDULER_CONFIG } from '@/seed/types/video-render-queue';
import { logger } from '@/seed/utils/logger-utility';
import { recoverExpiredLeases } from './lease-recovery';
import {
  getTenantsActiveRenderCounts,
  getTenantConcurrencyLimit,
} from './tenant-concurrency';
import {
  fetchLaneCandidates,
  tryAtomicLeaseCandidate,
} from './lease-candidate-sql';
import { isInvalidTenantId } from './job-lookup-cancel';

async function scanLaneForLease(
  db: D1Database,
  lane: QueueLane,
  now: number,
  trimmedOrgId: string,
  workerId: string,
  leasedUntil: number,
  config: SchedulerConfig,
): Promise<{ job: LeaseJobResult['job'] | null; throttled: number }> {
  const rows = await fetchLaneCandidates(db, lane, now, trimmedOrgId);
  if (rows.length === 0) {
    return { job: null, throttled: 0 };
  }

  const orgIds = rows.map((r) => r.org_id);
  const tenantActiveCounts = await getTenantsActiveRenderCounts(db, orgIds, now);
  let throttled = 0;

  for (const candidate of rows) {
    const activeCount = tenantActiveCounts.get(candidate.org_id) ?? 0;
    const tenantLimit = getTenantConcurrencyLimit(candidate.tier, config);

    if (activeCount >= tenantLimit) {
      throttled++;
      continue;
    }

    const leasedJob = await tryAtomicLeaseCandidate(
      db,
      candidate,
      workerId,
      leasedUntil,
      now,
    );

    if (leasedJob) {
      logger.info(
        `[gpu-scheduler] Worker ${workerId} leased job ${candidate.id} (lane=${lane}, score=${candidate.priority_score})`,
      );
      return { job: leasedJob, throttled };
    }
  }

  return { job: null, throttled };
}

/**
 * Lease the next available job for a worker using atomic CAS and fair-share arbitration.
 * orgId is now required — missing tenant context rejects before data access.
 */
export async function leaseNextJob(
  db: D1Database,
  workerId: string,
  orgId: string,
  leaseDurationSeconds = 60,
  lanePreference?: QueueLane,
  customConfig?: Partial<SchedulerConfig>,
): Promise<LeaseJobResult> {
  if (isInvalidTenantId(orgId)) {
    return { leased: false, reason: 'TENANT_REQUIRED' };
  }

  const trimmedOrgId = orgId.trim();
  const config: SchedulerConfig = { ...DEFAULT_SCHEDULER_CONFIG, ...customConfig };
  const now = Math.floor(Date.now() / 1000);
  const leasedUntil = now + (leaseDurationSeconds || config.defaultLeaseDurationSeconds || 60);

  await recoverExpiredLeases(db, now);

  const lanesToScan: QueueLane[] = lanePreference
    ? [lanePreference, lanePreference === 'priority' ? 'standard' : 'priority']
    : ['priority', 'standard'];

  let throttledCount = 0;

  for (const lane of lanesToScan) {
    const outcome = await scanLaneForLease(
      db,
      lane,
      now,
      trimmedOrgId,
      workerId,
      leasedUntil,
      config,
    );
    throttledCount += outcome.throttled;
    if (outcome.job) {
      return {
        leased: true,
        job: outcome.job,
      };
    }
  }

  return {
    leased: false,
    reason: throttledCount > 0 ? 'TENANT_CONCURRENCY_LIMIT' : 'NO_JOBS',
  };
}
