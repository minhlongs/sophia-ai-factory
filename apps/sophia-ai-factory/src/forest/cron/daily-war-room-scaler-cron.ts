/**
 * Daily War-Room Scaler Cron
 *
 * Queries verified campaign ROI metrics from D1 (`roi_records`) and dispatches
 * `autonomous.campaign.scaling.requested` events via Inngest per workspace.
 *
 * Layer: forest/cron (Infrastructure Orchestrator)
 * @module forest/cron/daily-war-room-scaler-cron
 */

import { getD1, type D1Database } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import type { AutonomousCampaignScalingRequestedEvent } from '@/seed/inngest/events/pipeline-autonomous-events';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { listPersonasByTenant } from '@/land/personas';
import { runPersonaHookOptimization } from '@/land/strategy/persona-hook-optimizer';
import {
  buildPerWorkspaceChinhKySummary,
  groupRowsByWorkspace,
  toEvaluatedMetric,
  type AggregatedRoiRow,
  type ChinhKyBudgetSummary,
} from './daily-war-room-scaler-helpers';

export type { ChinhKyBudgetSummary };

export const DEFAULT_LOOKBACK_HOURS = 72;
const DEFAULT_WEEKLY_VIDEO_SLOTS = 10;

type ScalingEventPayload = {
  readonly name: 'autonomous.campaign.scaling.requested';
  readonly data: AutonomousCampaignScalingRequestedEvent['data'];
};

export interface DailyWarRoomScalerDeps {
  readonly db?: D1Database | null;
  readonly sendEvent?: (event: ScalingEventPayload) => Promise<unknown>;
  readonly nowMs?: () => number;
  readonly lookbackHours?: number;
  readonly workspaceId?: string;
  readonly defaultScalingPermissionGranted?: boolean;
  readonly dailyBudgetCents?: number;
}

export interface DailyWarRoomScalerResult {
  readonly success: boolean;
  readonly workspacesScanned: number;
  readonly campaignsEvaluated: number;
  readonly positiveRoiCount: number;
  readonly negativeRoiCount: number;
  readonly eventsEmitted: number;
  readonly chinhKySummary?: ChinhKyBudgetSummary;
  readonly failedWorkspaces?: readonly string[];
  readonly error?: string;
}

interface ClickCountByEntityRow {
  readonly entity_id?: string;
  readonly click_count?: number;
}

interface ImpressionCountByEntityRow {
  readonly entity_id?: string;
  readonly impression_count?: number;
}

interface PendingTrialCountByEntityRow {
  readonly entity_id?: string;
  readonly pending_count?: number;
}

interface ActiveEntityRow {
  readonly workspace_id?: string;
  readonly entity_id?: string;
}

const ROI_COHORT_BATCH_SIZE = 50;

function toSqliteTimestamp(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

async function queryObservedClicksBatch(
  db: D1Database,
  workspaceId: string,
  batch: readonly string[],
  cutoffMs: number,
  counts: Map<string, number>,
): Promise<void> {
  const placeholders = batch.map(() => '?').join(', ');

  try {
    const res = await db
      .prepare(
        `SELECT campaign_id AS entity_id, COUNT(*) AS click_count
         FROM affiliate_clicks
         WHERE user_id = ? AND campaign_id IN (${placeholders}) AND created_at >= ?
         GROUP BY campaign_id`,
      )
      .bind(workspaceId, ...batch, toSqliteTimestamp(cutoffMs))
      .all<ClickCountByEntityRow>();
    for (const row of res.results ?? []) {
      if (typeof row.entity_id === 'string' && typeof row.click_count === 'number') {
        const added = Math.max(0, Math.round(row.click_count));
        counts.set(row.entity_id, (counts.get(row.entity_id) ?? 0) + added);
      }
    }
  } catch (err: unknown) {
    logger.warn('runDailyWarRoomScaler: affiliate_clicks lookup failed; defaulting clicks to 0', {
      workspaceId,
      error: toError(err).message,
    });
  }

  try {
    // tracking_clicks.ts is stored as ISO 8601 (with 'T'), so bind ISO cutoff rather than SQLite space format.
    const isoCutoff = new Date(cutoffMs).toISOString();
    let res: { results?: ClickCountByEntityRow[] };
    try {
      res = await db
        .prepare(
          `SELECT COALESCE(tc.source_campaign_id, tl.campaign_id) AS entity_id, COUNT(*) AS click_count
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND COALESCE(tc.source_campaign_id, tl.campaign_id) IN (${placeholders}) AND tc.ts >= ?
           GROUP BY COALESCE(tc.source_campaign_id, tl.campaign_id)`,
        )
        .bind(workspaceId, ...batch, isoCutoff)
        .all<ClickCountByEntityRow>();
    } catch {
      res = await db
        .prepare(
          `SELECT tl.campaign_id AS entity_id, COUNT(*) AS click_count
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND tl.campaign_id IN (${placeholders}) AND tc.ts >= ?
           GROUP BY tl.campaign_id`,
        )
        .bind(workspaceId, ...batch, isoCutoff)
        .all<ClickCountByEntityRow>();
    }
    for (const row of res.results ?? []) {
      if (typeof row.entity_id === 'string' && typeof row.click_count === 'number') {
        const added = Math.max(0, Math.round(row.click_count));
        counts.set(row.entity_id, (counts.get(row.entity_id) ?? 0) + added);
      }
    }
  } catch (err: unknown) {
    logger.warn('runDailyWarRoomScaler: tracking_clicks lookup failed; skipping tracking click sum', {
      workspaceId,
      error: toError(err).message,
    });
  }
}

async function queryObservedClicks(
  db: D1Database,
  workspaceId: string,
  entityIds: readonly string[],
  cutoffMs: number,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (entityIds.length === 0) return counts;

  for (let i = 0; i < entityIds.length; i += ROI_COHORT_BATCH_SIZE) {
    const batch = entityIds.slice(i, i + ROI_COHORT_BATCH_SIZE);
    await queryObservedClicksBatch(db, workspaceId, batch, cutoffMs, counts);
  }

  return counts;
}

async function queryObservedImpressions(
  db: D1Database,
  workspaceId: string,
  entityIds: readonly string[],
  cutoffMs: number,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (entityIds.length === 0) return counts;
  for (let i = 0; i < entityIds.length; i += ROI_COHORT_BATCH_SIZE) {
    const batch = entityIds.slice(i, i + ROI_COHORT_BATCH_SIZE);
    try {
      const placeholders = batch.map(() => '?').join(', ');
      const res = await db
        .prepare(
          `SELECT
             entity_id,
             COALESCE(SUM(max_views), 0) AS impression_count
           FROM (
             SELECT
               aer.campaign_id AS entity_id,
               latest.job_id,
               latest.platform,
               latest.max_views
             FROM (
               SELECT job_id, platform, MAX(views) AS max_views
               FROM video_analytics_snapshots
               WHERE user_id = ? AND recorded_at >= ?
               GROUP BY job_id, platform
             ) latest
             INNER JOIN publishing_jobs pj
               ON pj.id = latest.job_id AND pj.tenant_id = ?
             INNER JOIN affiliate_execution_runs aer
               ON aer.tenant_id = pj.tenant_id
               AND (pj.id = ('pub_' || aer.id) OR (aer.artifact_id IS NOT NULL AND aer.artifact_id = pj.video_id))
             WHERE aer.campaign_id IN (${placeholders})
             GROUP BY aer.campaign_id, latest.job_id, latest.platform
           ) deduped
           GROUP BY entity_id`,
        )
        .bind(workspaceId, cutoffMs, workspaceId, ...batch)
        .all<ImpressionCountByEntityRow>();
      for (const row of res.results ?? []) {
        if (typeof row.entity_id === 'string' && typeof row.impression_count === 'number') {
          const added = Math.max(0, Math.round(row.impression_count));
          counts.set(row.entity_id, (counts.get(row.entity_id) ?? 0) + added);
        }
      }
    } catch (err: unknown) {
      logger.warn(
        'runDailyWarRoomScaler: campaign impression join (video_analytics_snapshots -> publishing_jobs -> affiliate_execution_runs) unavailable; defaulting impressions to 0',
        {
          workspaceId,
          campaignCount: batch.length,
          error: toError(err).message,
        },
      );
    }
  }
  return counts;
}

async function queryPendingTrialsCount(
  db: D1Database,
  workspaceId: string,
  entityIds: readonly string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (entityIds.length === 0) return counts;

  const accumulateRows = (rows: readonly PendingTrialCountByEntityRow[] | undefined) => {
    for (const row of rows ?? []) {
      if (typeof row.entity_id === 'string' && typeof row.pending_count === 'number') {
        const added = Math.max(0, Math.round(row.pending_count));
        counts.set(row.entity_id, (counts.get(row.entity_id) ?? 0) + added);
      }
    }
  };

  for (let i = 0; i < entityIds.length; i += ROI_COHORT_BATCH_SIZE) {
    const batch = entityIds.slice(i, i + ROI_COHORT_BATCH_SIZE);
    const placeholders = batch.map(() => '?').join(', ');

    try {
      const res = await db
        .prepare(
          `SELECT campaign_id AS entity_id, COUNT(*) AS pending_count
           FROM conversion_events
           WHERE tenant_id = ? AND status = 'pending' AND campaign_id IN (${placeholders})
           GROUP BY campaign_id`,
        )
        .bind(workspaceId, ...batch)
        .all<PendingTrialCountByEntityRow>();
      accumulateRows(res.results);
    } catch (err: unknown) {
      logger.warn('runDailyWarRoomScaler: conversion_events pending lookup unavailable', {
        workspaceId,
        error: toError(err).message,
      });
    }

    try {
      const res = await db
        .prepare(
          `SELECT campaign_id AS entity_id, COUNT(*) AS pending_count
           FROM workspace_external_commissions
           WHERE tenant_id = ? AND status = 'pending' AND campaign_id IN (${placeholders})
           GROUP BY campaign_id`,
        )
        .bind(workspaceId, ...batch)
        .all<PendingTrialCountByEntityRow>();
      accumulateRows(res.results);
    } catch (err: unknown) {
      logger.warn('runDailyWarRoomScaler: workspace_external_commissions pending lookup unavailable', {
        workspaceId,
        error: toError(err).message,
      });
    }
  }

  return counts;
}

async function enrichWorkspaceRows(
  db: D1Database,
  workspaceId: string,
  workspaceRows: readonly AggregatedRoiRow[],
  cutoffMs: number,
): Promise<AggregatedRoiRow[]> {
  const missingClickIds = workspaceRows
    .filter((row) => row.click_count === undefined)
    .map((row) => row.entity_id);
  const missingImpressionIds = workspaceRows
    .filter((row) => row.impression_count === undefined)
    .map((row) => row.entity_id);
  const missingPendingIds = workspaceRows
    .filter((row) => row.pending_trials_count === undefined)
    .map((row) => row.entity_id);

  const [clicksByEntity, impressionsByEntity, pendingByEntity] = await Promise.all([
    queryObservedClicks(db, workspaceId, missingClickIds, cutoffMs),
    queryObservedImpressions(db, workspaceId, missingImpressionIds, cutoffMs),
    queryPendingTrialsCount(db, workspaceId, missingPendingIds),
  ]);

  return workspaceRows.map((row) => ({
    ...row,
    click_count: row.click_count ?? clicksByEntity.get(row.entity_id) ?? 0,
    impression_count: row.impression_count ?? impressionsByEntity.get(row.entity_id) ?? 0,
    pending_trials_count: row.pending_trials_count ?? pendingByEntity.get(row.entity_id) ?? 0,
  }));
}

/**
 * 2-step bounded lifetime cohort aggregation on `roi_records`:
 * 1) Discover distinct `(workspace_id, entity_id)` active within the 72h lookback window.
 * 2) Batch `entity_id`s (<= 50/chunk) per workspace via `idx_roi_entity(entity_type, entity_id)`
 *    so lifetime render costs (from day 0) stay paired with delayed 14-day SaaS conversions,
 *    and renewal rows (`roi_renew_*`) add to revenue without double-counting `conversion_count`.
 */
async function fetchActiveEntitiesByWorkspace(
  db: D1Database,
  cutoffMs: number,
  workspaceId?: string,
): Promise<Map<string, string[]>> {
  const activeQuery = workspaceId
    ? db
        .prepare(
          `SELECT DISTINCT workspace_id, entity_id
           FROM roi_records
           WHERE entity_type = 'campaign' AND recorded_at >= ? AND workspace_id = ?`,
        )
        .bind(cutoffMs, workspaceId)
    : db
        .prepare(
          `SELECT DISTINCT workspace_id, entity_id
           FROM roi_records
           WHERE entity_type = 'campaign' AND recorded_at >= ?`,
        )
        .bind(cutoffMs);

  const activeRes = await activeQuery.all<ActiveEntityRow>();
  const activeByWorkspace = new Map<string, string[]>();
  for (const row of activeRes.results ?? []) {
    if (typeof row.workspace_id !== 'string' || typeof row.entity_id !== 'string') continue;
    const list = activeByWorkspace.get(row.workspace_id);
    if (list) list.push(row.entity_id);
    else activeByWorkspace.set(row.workspace_id, [row.entity_id]);
  }
  return activeByWorkspace;
}

async function fetchLifetimeBatchForWorkspace(
  db: D1Database,
  wsId: string,
  batch: readonly string[],
): Promise<AggregatedRoiRow[]> {
  const placeholders = batch.map(() => '?').join(', ');
  const res = await db
    .prepare(
      `SELECT
         workspace_id,
         entity_id,
         COALESCE(SUM(revenue_cents), 0) AS total_revenue_cents,
         COALESCE(SUM(cost_cents), 0) AS total_cost_cents,
         COUNT(*) AS record_count,
         COALESCE(SUM(CASE WHEN revenue_cents > 0 AND id NOT LIKE 'roi_renew_%' THEN 1 ELSE 0 END), 0) AS conversion_count,
         MIN(recorded_at) AS first_recorded_at,
         MAX(channel) AS channel
       FROM roi_records
       WHERE entity_type = 'campaign'
         AND workspace_id = ?
         AND entity_id IN (${placeholders})
       GROUP BY workspace_id, entity_id`,
    )
    .bind(wsId, ...batch)
    .all<AggregatedRoiRow>();

  const batchSet = new Set(batch);
  return (res.results ?? []).filter(
    (row) => row.workspace_id === wsId && batchSet.has(row.entity_id),
  );
}

async function queryCampaignRoiRows(
  db: D1Database,
  cutoffMs: number,
  workspaceId?: string,
): Promise<AggregatedRoiRow[]> {
  const activeByWorkspace = await fetchActiveEntitiesByWorkspace(db, cutoffMs, workspaceId);
  const aggregated: AggregatedRoiRow[] = [];

  for (const [wsId, entityIds] of activeByWorkspace.entries()) {
    for (let i = 0; i < entityIds.length; i += ROI_COHORT_BATCH_SIZE) {
      const batch = entityIds.slice(i, i + ROI_COHORT_BATCH_SIZE);
      aggregated.push(...(await fetchLifetimeBatchForWorkspace(db, wsId, batch)));
    }
  }

  return aggregated.sort((a, b) => {
    const wsCmp = a.workspace_id.localeCompare(b.workspace_id);
    if (wsCmp !== 0) return wsCmp;
    const contribA = (Number(a.total_revenue_cents) || 0) - (Number(a.total_cost_cents) || 0);
    const contribB = (Number(b.total_revenue_cents) || 0) - (Number(b.total_cost_cents) || 0);
    return contribB - contribA;
  });
}

function resolveWorkspaceWeeklyBudgetCents(
  workspaceRows: readonly AggregatedRoiRow[],
  overrideDailyBudgetCents?: number,
): number {
  const hasOverride =
    typeof overrideDailyBudgetCents === 'number' &&
    Number.isFinite(overrideDailyBudgetCents) &&
    overrideDailyBudgetCents > 0;
  if (hasOverride) {
    return Math.floor(overrideDailyBudgetCents) * 7;
  }
  const observedCostCents = workspaceRows.reduce(
    (sum, row) => sum + Math.max(0, Math.round(Number(row.total_cost_cents) || 0)),
    0,
  );
  return observedCostCents * 7;
}

async function runBestEffortPersonaHookOptimization(
  db: D1Database,
  tenantId: string,
  weeklyBudgetCents: number,
): Promise<void> {
  try {
    const personas = await listPersonasByTenant(db, tenantId);
    for (const persona of personas) {
      if (typeof persona.id !== 'string' || persona.id.trim().length === 0) {
        continue;
      }
      try {
        const plan = await runPersonaHookOptimization(db, {
          tenantId,
          personaId: persona.id,
          weeklyBudgetCents,
          weeklyVideoSlots: DEFAULT_WEEKLY_VIDEO_SLOTS,
        });
        logger.info('runDailyWarRoomScaler: persona hook optimization completed', {
          tenantId,
          personaId: persona.id,
          hooksEvaluated: plan.roiSync.hooksEvaluated,
          hooksUpdated: plan.roiSync.hooksUpdated,
          chinhBinhHooks: plan.chinhBinhHooks.length,
          kyBinhHooks: plan.kyBinhHooks.length,
          allocatedSlots: plan.allocatedSlots,
        });
      } catch (personaErr: unknown) {
        logger.warn('runDailyWarRoomScaler: persona hook optimization failed for persona', {
          tenantId,
          personaId: persona.id,
          error: toError(personaErr).message,
        });
      }
    }
  } catch (err: unknown) {
    logger.warn(
      'runDailyWarRoomScaler: persona_profiles lookup failed; skipping persona hook optimization',
      {
        tenantId,
        error: toError(err).message,
      },
    );
  }
}

export async function runDailyWarRoomScaler(
  deps: DailyWarRoomScalerDeps = {},
): Promise<DailyWarRoomScalerResult> {
  const nowMs = (deps.nowMs ?? Date.now)();
  const lookbackHours =
    typeof deps.lookbackHours === 'number' &&
    Number.isFinite(deps.lookbackHours) &&
    deps.lookbackHours > 0
      ? deps.lookbackHours
      : DEFAULT_LOOKBACK_HOURS;
  const cutoffMs = nowMs - lookbackHours * 3_600_000;
  const sendEvent = deps.sendEvent ?? ((event: ScalingEventPayload) => inngest.send(event));
  const scalingPermissionGranted = deps.defaultScalingPermissionGranted ?? false;

  try {
    const db = deps.db !== undefined ? deps.db : await getD1();
    if (!db) {
      return {
        success: false,
        workspacesScanned: 0,
        campaignsEvaluated: 0,
        positiveRoiCount: 0,
        negativeRoiCount: 0,
        eventsEmitted: 0,
        error: 'D1_UNAVAILABLE',
      };
    }

    const rows = await queryCampaignRoiRows(db, cutoffMs, deps.workspaceId);
    const byWorkspace = groupRowsByWorkspace(rows);

    let positiveRoiCount = 0;
    let negativeRoiCount = 0;
    let eventsEmitted = 0;
    const failedWorkspaces: string[] = [];

    for (const [tenantId, workspaceRows] of byWorkspace.entries()) {
      const enrichedRows = await enrichWorkspaceRows(db, tenantId, workspaceRows, cutoffMs);
      const evaluatedMetrics = enrichedRows.map((row) => {
        const contribution =
          (Number(row.total_revenue_cents) || 0) - (Number(row.total_cost_cents) || 0);
        if (contribution > 0) positiveRoiCount++;
        else negativeRoiCount++;
        return toEvaluatedMetric(row, nowMs, scalingPermissionGranted);
      });

      try {
        await sendEvent({
          name: 'autonomous.campaign.scaling.requested',
          data: { tenantId, evaluatedMetrics },
        });
        eventsEmitted++;
      } catch (emitErr: unknown) {
        const error = toError(emitErr);
        failedWorkspaces.push(tenantId);
        logger.error('runDailyWarRoomScaler: failed to emit workspace scaling event', error, {
          tenantId,
        });
      }

      const weeklyBudgetCents = resolveWorkspaceWeeklyBudgetCents(
        workspaceRows,
        deps.dailyBudgetCents,
      );
      await runBestEffortPersonaHookOptimization(db, tenantId, weeklyBudgetCents);
    }

    const chinhKySummary = buildPerWorkspaceChinhKySummary(byWorkspace, deps.dailyBudgetCents);

    logger.info('runDailyWarRoomScaler: cycle completed', {
      workspacesScanned: byWorkspace.size,
      campaignsEvaluated: rows.length,
      positiveRoiCount,
      negativeRoiCount,
      eventsEmitted,
      failedWorkspaces: failedWorkspaces.length,
      chinhBinhBudgetCents: chinhKySummary.chinhBinhBudgetCents,
      kyBinhBudgetCents: chinhKySummary.kyBinhBudgetCents,
    });

    return {
      success: failedWorkspaces.length === 0,
      workspacesScanned: byWorkspace.size,
      campaignsEvaluated: rows.length,
      positiveRoiCount,
      negativeRoiCount,
      eventsEmitted,
      chinhKySummary,
      ...(failedWorkspaces.length > 0
        ? {
            failedWorkspaces,
            error: `Failed to emit scaling events for ${failedWorkspaces.length} workspace(s)`,
          }
        : {}),
    };
  } catch (err: unknown) {
    const error = toError(err);
    logger.error('runDailyWarRoomScaler: execution failed', error);
    return {
      success: false,
      workspacesScanned: 0,
      campaignsEvaluated: 0,
      positiveRoiCount: 0,
      negativeRoiCount: 0,
      eventsEmitted: 0,
      error: error.message,
    };
  }
}
