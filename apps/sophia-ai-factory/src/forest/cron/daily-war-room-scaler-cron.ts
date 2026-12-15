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
import {
  buildPerWorkspaceChinhKySummary,
  groupRowsByWorkspace,
  toEvaluatedMetric,
  type AggregatedRoiRow,
  type ChinhKyBudgetSummary,
} from './daily-war-room-scaler-helpers';

export type { ChinhKyBudgetSummary };

export const DEFAULT_LOOKBACK_HOURS = 72;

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

async function queryCampaignRoiRows(
  db: D1Database,
  cutoffMs: number,
  workspaceId?: string,
): Promise<AggregatedRoiRow[]> {
  const baseSelect = `
    SELECT
      workspace_id,
      entity_id,
      COALESCE(SUM(revenue_cents), 0) AS total_revenue_cents,
      COALESCE(SUM(cost_cents), 0) AS total_cost_cents,
      COUNT(*) AS record_count,
      MIN(recorded_at) AS first_recorded_at,
      MAX(channel) AS channel
    FROM roi_records
    WHERE entity_type = 'campaign'
      AND recorded_at >= ?1`;

  if (workspaceId) {
    const res = await db
      .prepare(
        `${baseSelect}
         AND workspace_id = ?2
         GROUP BY workspace_id, entity_id
         ORDER BY workspace_id ASC, (SUM(revenue_cents) - SUM(cost_cents)) DESC`,
      )
      .bind(cutoffMs, workspaceId)
      .all<AggregatedRoiRow>();
    return res.results ?? [];
  }

  const res = await db
    .prepare(
      `${baseSelect}
       GROUP BY workspace_id, entity_id
       ORDER BY workspace_id ASC, (SUM(revenue_cents) - SUM(cost_cents)) DESC`,
    )
    .bind(cutoffMs)
    .all<AggregatedRoiRow>();
  return res.results ?? [];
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
      const evaluatedMetrics = workspaceRows.map((row) => {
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
