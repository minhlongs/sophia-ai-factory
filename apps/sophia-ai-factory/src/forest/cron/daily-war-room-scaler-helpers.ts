/**
 * Daily War-Room Scaler Helpers
 *
 * Pure row-mapping and per-workspace 80/20 Chính Binh / Kỳ Binh budget
 * aggregation helpers. Keeps tenant budget pools strictly isolated.
 *
 * Layer: forest/cron (Infrastructure Orchestrator helper)
 * @module forest/cron/daily-war-room-scaler-helpers
 */

import type { AutonomousCampaignScalingRequestedEvent } from '@/seed/inngest/events/pipeline-autonomous-events';
import {
  allocateChinhKyBudget,
  type ChinhKyCampaignCandidate,
} from '@/tree/strategy/chinh-ky-allocator';

export interface AggregatedRoiRow {
  readonly workspace_id: string;
  readonly entity_id: string;
  readonly total_revenue_cents: number;
  readonly total_cost_cents: number;
  readonly record_count: number;
  readonly conversion_count?: number;
  readonly pending_trials_count?: number;
  readonly click_count?: number;
  readonly impression_count?: number;
  readonly first_recorded_at: number;
  readonly channel: string | null;
}

export interface ChinhKyBudgetSummary {
  readonly totalBudgetCents: number;
  readonly chinhBinhBudgetCents: number;
  readonly kyBinhBudgetCents: number;
  readonly chinhBinhCount: number;
  readonly kyBinhCount: number;
}

type CampaignNiche = 'saas_global' | 'crypto_global' | 'ecommerce_tiktok';

function resolveNiche(channel: string | null): CampaignNiche {
  if (!channel) return 'saas_global';
  const normalized = channel.toLowerCase();
  if (normalized.includes('crypto') || normalized.includes('cex')) return 'crypto_global';
  if (normalized.includes('tiktok') || normalized.includes('ecom')) return 'ecommerce_tiktok';
  return 'saas_global';
}

export function groupRowsByWorkspace(
  rows: readonly AggregatedRoiRow[],
): Map<string, AggregatedRoiRow[]> {
  const grouped = new Map<string, AggregatedRoiRow[]>();
  for (const row of rows) {
    const existing = grouped.get(row.workspace_id);
    if (existing) existing.push(row);
    else grouped.set(row.workspace_id, [row]);
  }
  return grouped;
}

export function toEvaluatedMetric(
  row: AggregatedRoiRow,
  nowMs: number,
  scalingPermissionGranted: boolean,
): AutonomousCampaignScalingRequestedEvent['data']['evaluatedMetrics'][number] {
  const revenueCents = Math.round(Number(row.total_revenue_cents) || 0);
  const costCents = Math.max(0, Math.round(Number(row.total_cost_cents) || 0));
  const recordCount = Math.max(0, Math.round(Number(row.record_count) || 0));
  const impressions = Math.max(0, Math.round(Number(row.impression_count) || 0));
  const clicks = Math.max(0, Math.round(Number(row.click_count) || 0));
  const conversions = Math.max(0, Math.round(Number(row.conversion_count) || 0));
  const pendingTrialsCount = Math.max(0, Math.round(Number(row.pending_trials_count) || 0));
  const firstRecordedAt = Number(row.first_recorded_at) || nowMs;
  const observedWindowHours = Math.max(0, Math.floor((nowMs - firstRecordedAt) / 3_600_000));

  return {
    campaignId: row.entity_id,
    hookName: row.entity_id,
    niche: resolveNiche(row.channel),
    impressions,
    clicks,
    conversions,
    totalEarningsCents: revenueCents,
    totalCostCents: costCents,
    observedWindowHours,
    scalingPermissionGranted,
    publishedVideosCount: recordCount,
    ...(pendingTrialsCount > 0 ? { pendingTrialsCount } : {}),
  };
}

/**
 * Computes 80/20 Chính Binh / Kỳ Binh budget allocations strictly per workspace
 * (never pooling campaigns across workspaces) and sums the isolated results.
 */
export function buildPerWorkspaceChinhKySummary(
  byWorkspace: ReadonlyMap<string, readonly AggregatedRoiRow[]>,
  overrideBudgetCents?: number,
): ChinhKyBudgetSummary {
  let totalBudgetCents = 0;
  let chinhBinhBudgetCents = 0;
  let kyBinhBudgetCents = 0;
  let chinhBinhCount = 0;
  let kyBinhCount = 0;

  const hasOverride =
    typeof overrideBudgetCents === 'number' &&
    Number.isFinite(overrideBudgetCents) &&
    overrideBudgetCents > 0;

  for (const workspaceRows of byWorkspace.values()) {
    const observedCostCents = workspaceRows.reduce(
      (sum, row) => sum + Math.max(0, Math.round(Number(row.total_cost_cents) || 0)),
      0,
    );
    const workspaceBudgetCents = hasOverride
      ? Math.floor(overrideBudgetCents)
      : observedCostCents;

    const candidates: ChinhKyCampaignCandidate[] = workspaceRows.map((row) => ({
      campaignId: row.entity_id,
      contributionCents:
        Math.round(Number(row.total_revenue_cents) || 0) -
        Math.max(0, Math.round(Number(row.total_cost_cents) || 0)),
    }));

    const allocation = allocateChinhKyBudget({
      totalBudgetCents: workspaceBudgetCents,
      campaigns: candidates,
    });

    totalBudgetCents += allocation.totalBudgetCents;
    chinhBinhBudgetCents += allocation.chinhBinhBudgetCents;
    kyBinhBudgetCents += allocation.kyBinhBudgetCents;
    chinhBinhCount += allocation.chinhBinh.length;
    kyBinhCount += allocation.kyBinh.length;
  }

  return {
    totalBudgetCents,
    chinhBinhBudgetCents,
    kyBinhBudgetCents,
    chinhBinhCount,
    kyBinhCount,
  };
}
