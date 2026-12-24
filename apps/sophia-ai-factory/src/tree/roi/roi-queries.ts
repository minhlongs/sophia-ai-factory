/**
 * ROI Aggregation Queries
 * Layer: tree/roi
 *
 * @module tree/roi/roi-queries
 */

import { getD1 } from '@/seed/db/client';
import { PerformanceError } from '@/tree/performance/errors';
import { computeRoiPercent, sanitizeCents, type ROIAggregate } from './tracker';

function roundAvg(total: number, count: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(count) || count <= 0) return 0;
  const val = Math.round((total / count) * 100) / 100;
  return Object.is(val, -0) ? 0 : val;
}

function clampLimit(limit: number): number {
  if (!Number.isFinite(limit)) return 10;
  return Math.min(100, Math.max(1, Math.trunc(limit)));
}

export async function getWorkspaceROI(
  workspaceId: string,
  opts?: { channel?: string; since?: number },
): Promise<ROIAggregate | null> {
  const safeWorkspaceId = workspaceId.trim();
  if (!safeWorkspaceId) return null;

  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const conditions: string[] = ['workspace_id = ?'];
  const params: unknown[] = [safeWorkspaceId];

  const channel = opts?.channel?.trim();
  if (channel) {
    conditions.push('channel = ?');
    params.push(channel);
  }
  if (opts?.since !== undefined && Number.isFinite(opts.since) && opts.since >= 0) {
    conditions.push('recorded_at >= ?');
    params.push(Math.trunc(opts.since));
  }

  const where = conditions.join(' AND ');
  const rows = await db
    .prepare(
      `SELECT SUM(revenue_cents) AS total_revenue, SUM(cost_cents) AS total_cost, COUNT(*) AS unit_count
       FROM roi_records WHERE ${where}`,
    )
    .bind(...params)
    .all<{ total_revenue: number | null; total_cost: number | null; unit_count: number }>();

  const row = rows.results?.[0];
  if (!row || !Number.isFinite(row.unit_count) || row.unit_count <= 0) return null;

  const totalRevenueCents = sanitizeCents(row.total_revenue ?? 0, true);
  const totalCostCents = sanitizeCents(row.total_cost ?? 0, false);
  const roi = computeRoiPercent(totalRevenueCents, totalCostCents);

  return {
    workspaceId: safeWorkspaceId,
    channel,
    totalRevenueCents,
    totalCostCents,
    roi,
    unitCount: row.unit_count,
    avgRevenuePerUnit: roundAvg(totalRevenueCents, row.unit_count),
    avgCostPerUnit: roundAvg(totalCostCents, row.unit_count),
  };
}

export async function getTopROIChannels(
  workspaceId: string,
  limit = 10,
  since?: number,
): Promise<ROIAggregate[]> {
  const safeWorkspaceId = workspaceId.trim();
  if (!safeWorkspaceId) return [];

  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const conditions = ['workspace_id = ?', "channel IS NOT NULL", "channel != ''"];
  const params: unknown[] = [safeWorkspaceId];
  if (since !== undefined && Number.isFinite(since) && since >= 0) {
    conditions.push('recorded_at >= ?');
    params.push(Math.trunc(since));
  }

  const safeLimit = clampLimit(limit);

  const rows = await db
    .prepare(
      `SELECT channel, SUM(revenue_cents) AS total_revenue, SUM(cost_cents) AS total_cost, COUNT(*) AS unit_count
       FROM roi_records WHERE ${conditions.join(' AND ')}
       GROUP BY channel ORDER BY total_revenue DESC LIMIT ?`,
    )
    .bind(...params, safeLimit)
    .all<{
      channel: string | null;
      total_revenue: number | null;
      total_cost: number | null;
      unit_count: number;
    }>();

  return (rows.results ?? [])
    .filter((r) => Boolean(r.channel) && Number.isFinite(r.unit_count) && r.unit_count > 0)
    .map((r) => {
      const rev = sanitizeCents(r.total_revenue ?? 0, true);
      const cost = sanitizeCents(r.total_cost ?? 0, false);
      const roi = computeRoiPercent(rev, cost);
      return {
        workspaceId: safeWorkspaceId,
        channel: r.channel ?? undefined,
        totalRevenueCents: rev,
        totalCostCents: cost,
        roi,
        unitCount: r.unit_count,
        avgRevenuePerUnit: roundAvg(rev, r.unit_count),
        avgCostPerUnit: roundAvg(cost, r.unit_count),
      };
    });
}
