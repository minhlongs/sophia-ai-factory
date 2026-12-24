/**
 * Stuck publishing job reconciler (Lane B).
 * Converges stale `uploading` / `processing` rows via 3-way CAS without double-publishing.
 * @module land/video/publishing/publish-reconciler
 */

import { createServerClient, type D1Database } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';

export interface ReconcileStuckJobsOptions {
  nowSec?: number;
  staleClaimTtlSec?: number;
  limit?: number;
}

export interface ReconcileStuckJobsResult {
  inspected: number;
  reconciledLive: number;
  quarantined: number;
  resetRetrySafe: number;
  skippedPendingApproval: number;
}

interface StuckJobRow {
  id: string;
  tenant_id: string;
  channel_id: string;
  provider: string;
  status: string;
  external_post_id: string | null;
  claim_token: string | null;
}

function unwrapRawD1(db: ReturnType<typeof createServerClient> | D1Database): D1Database | null {
  const candidate = db as unknown as { unwrap?: () => unknown; raw?: unknown; prepare?: unknown };
  const raw = typeof candidate.unwrap === 'function' ? candidate.unwrap() : candidate.raw ?? db;
  return raw && typeof (raw as { prepare?: unknown }).prepare === 'function' ? (raw as D1Database) : null;
}

type ReconcileOutcomeKey =
  | 'reconciledLive'
  | 'skippedPendingApproval'
  | 'quarantined'
  | 'resetRetrySafe';

async function hasUnexpiredPendingApproval(
  rawDb: D1Database,
  row: StuckJobRow,
  nowSec: number,
): Promise<boolean> {
  try {
    const pendingApproval = await rawDb
      .prepare(
        `SELECT idempotency_key FROM publish_ledger
         WHERE tenant_id = ?1 AND channel_id = ?2 AND platform = ?3
           AND decision = 'pending'
           AND (expires_at IS NULL OR expires_at > ?4)
         LIMIT 1`,
      )
      .bind(row.tenant_id, row.channel_id, row.provider, nowSec)
      .first<{ idempotency_key: string }>();
    return Boolean(pendingApproval);
  } catch {
    // publish_ledger may not exist in minimal test schemas
    return false;
  }
}

async function reconcileSingleStuckJob(
  rawDb: D1Database,
  row: StuckJobRow,
  nowSec: number,
): Promise<ReconcileOutcomeKey | null> {
  // 1. Check if a publishing_results row already exists -> converge to live
  const existingResult = await rawDb
    .prepare(`SELECT id FROM publishing_results WHERE publishing_job_id = ?1 LIMIT 1`)
    .bind(row.id)
    .first<{ id: string }>();

  if (existingResult) {
    const updateRes = await rawDb
      .prepare(
        `UPDATE publishing_jobs
         SET status = 'live',
             reconciliation_state = 'reconciled_live',
             claim_token = NULL,
             claimed_at = NULL,
             finished_at = COALESCE(finished_at, ?1),
             error = NULL
         WHERE id = ?2 AND status = ?3`,
      )
      .bind(nowSec, row.id, row.status)
      .run();
    return (updateRes.meta?.changes ?? 0) > 0 ? 'reconciledLive' : null;
  }

  // 2. Skip leased `uploading` rows waiting on an unexpired pending approval in publish_ledger
  if (row.status === 'uploading' && !row.external_post_id && await hasUnexpiredPendingApproval(rawDb, row, nowSec)) {
    return 'skippedPendingApproval';
  }

  // 3. Dispatched, processing, or unleased (claim_token IS NULL) rows cannot be blindly retried -> quarantine
  if (row.external_post_id || row.status === 'processing' || !row.claim_token) {
    const updateRes = await rawDb
      .prepare(
        `UPDATE publishing_jobs
         SET status = 'failed',
             reconciliation_state = 'reconciliation_required',
             claim_token = NULL,
             claimed_at = NULL,
             finished_at = COALESCE(finished_at, ?1),
             error = COALESCE(error, 'Stuck publish job quarantined for reconciliation')
         WHERE id = ?2 AND status = ?3`,
      )
      .bind(nowSec, row.id, row.status)
      .run();
    return (updateRes.meta?.changes ?? 0) > 0 ? 'quarantined' : null;
  }

  // 4. Pre-dispatch leased `uploading` row with no external_post_id -> safe to reset to scheduled
  const resetRes = await rawDb
    .prepare(
      `UPDATE publishing_jobs
       SET status = 'scheduled',
           started_at = NULL,
           claim_token = NULL,
           claimed_at = NULL,
           reconciliation_state = 'reconciled_retry_safe'
       WHERE id = ?1 AND status = 'uploading' AND external_post_id IS NULL AND claim_token IS NOT NULL`,
    )
    .bind(row.id)
    .run();
  return (resetRes.meta?.changes ?? 0) > 0 ? 'resetRetrySafe' : null;
}

export async function reconcileStuckPublishingJobs(
  db: ReturnType<typeof createServerClient> | D1Database,
  options?: ReconcileStuckJobsOptions,
): Promise<ReconcileStuckJobsResult> {
  const result: ReconcileStuckJobsResult = {
    inspected: 0,
    reconciledLive: 0,
    quarantined: 0,
    resetRetrySafe: 0,
    skippedPendingApproval: 0,
  };

  const rawDb = unwrapRawD1(db);
  if (!rawDb) {
    return result;
  }

  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const staleClaimTtlSec = options?.staleClaimTtlSec ?? 900;
  const limit = options?.limit ?? 50;
  const cutoffSec = nowSec - staleClaimTtlSec;

  const staleRows = await rawDb
    .prepare(
      `SELECT id, tenant_id, channel_id, provider, status, external_post_id, claim_token
       FROM publishing_jobs
       WHERE status IN ('uploading', 'processing')
         AND COALESCE(claimed_at, started_at, created_at) <= ?1
       ORDER BY COALESCE(claimed_at, started_at, created_at) ASC
       LIMIT ?2`,
    )
    .bind(cutoffSec, limit)
    .all<StuckJobRow>();

  const rows = staleRows.results ?? [];
  result.inspected = rows.length;

  for (const row of rows) {
    const outcome = await reconcileSingleStuckJob(rawDb, row, nowSec);
    if (outcome) {
      result[outcome] += 1;
    }
  }

  if (result.reconciledLive > 0 || result.quarantined > 0 || result.resetRetrySafe > 0) {
    logger.info('[PublishReconciler] Reconciled stuck publishing jobs', { ...result });
  }

  return result;
}
