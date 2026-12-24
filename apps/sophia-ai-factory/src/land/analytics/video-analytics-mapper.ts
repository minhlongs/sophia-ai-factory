/**
 * Row schema and mapper for Video Analytics Store.
 * @module land/analytics/video-analytics-mapper
 */

import type {
  VideoAnalyticsSnapshot,
  ChannelAggregateMetrics,
} from '@/seed/types/video-analytics-types';

export const ANALYTICS_TABLE = 'video_analytics_snapshots';

export const INSERT_SNAPSHOT_SQL = `INSERT INTO ${ANALYTICS_TABLE} (
  id, job_id, user_id, channel_id, platform, platform_post_id, title,
  views, watch_time_seconds, avg_view_duration_seconds, avg_view_percentage,
  three_sec_view_rate, completion_rate, likes, comments, shares, saves,
  hook_score, retention_score, revenue_usd, cost_mcu, cost_usd, net_roi_usd,
  bandit_status, recorded_at, created_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

export const AGGREGATE_METRICS_SQL = `WITH latest_snapshots AS (
  SELECT
    job_id,
    platform,
    views,
    revenue_usd,
    cost_usd,
    hook_score,
    retention_score,
    ROW_NUMBER() OVER (
      PARTITION BY job_id, platform
      ORDER BY recorded_at DESC, created_at DESC, id DESC
    ) AS rn
  FROM ${ANALYTICS_TABLE}
  WHERE user_id = ?
)
SELECT
  COUNT(DISTINCT job_id) AS job_count,
  COALESCE(SUM(views), 0) AS total_views,
  COALESCE(SUM(revenue_usd), 0) AS total_revenue,
  COALESCE(SUM(cost_usd), 0) AS total_cost,
  COALESCE(AVG(hook_score), 0) AS avg_hook,
  COALESCE(AVG(retention_score), 0) AS avg_retention
FROM latest_snapshots
WHERE rn = 1`;

export interface AggregateQueryRow {
  job_count: number;
  total_views: number;
  total_revenue: number;
  total_cost: number;
  avg_hook: number;
  avg_retention: number;
}

export const EMPTY_AGGREGATE_METRICS: ChannelAggregateMetrics = {
  totalViews: 0,
  totalRevenueUsd: 0,
  totalCostUsd: 0,
  totalNetMarginUsd: 0,
  avgHookScore: 0,
  avgRetentionScore: 0,
  roiPercent: 0,
  publishedCount: 0,
};

export interface AnalyticsSnapshotRow {
  id: string;
  job_id: string;
  user_id: string;
  channel_id: string;
  platform: string;
  platform_post_id: string;
  title: string | null;
  views: number;
  watch_time_seconds: number;
  avg_view_duration_seconds: number;
  avg_view_percentage: number;
  three_sec_view_rate: number;
  completion_rate: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  hook_score: number;
  retention_score: number;
  revenue_usd: number;
  cost_mcu: number;
  cost_usd: number;
  net_roi_usd: number;
  bandit_status: string | null;
  recorded_at: number;
  created_at: number;
}

export function mapSnapshotRow(r: AnalyticsSnapshotRow): VideoAnalyticsSnapshot {
  return {
    id: r.id,
    jobId: r.job_id,
    userId: r.user_id,
    channelId: r.channel_id,
    platform: r.platform as VideoAnalyticsSnapshot['platform'],
    platformPostId: r.platform_post_id,
    title: r.title ?? undefined,
    views: r.views,
    watchTimeSeconds: r.watch_time_seconds,
    avgViewDurationSeconds: r.avg_view_duration_seconds,
    avgViewPercentage: r.avg_view_percentage,
    threeSecViewRate: r.three_sec_view_rate,
    completionRate: r.completion_rate,
    likes: r.likes,
    comments: r.comments,
    shares: r.shares,
    saves: r.saves,
    hookScore: r.hook_score,
    retentionScore: r.retention_score,
    revenueUsd: r.revenue_usd,
    costMcu: r.cost_mcu,
    costUsd: r.cost_usd,
    netRoiUsd: r.net_roi_usd,
    banditStatus: (r.bandit_status as VideoAnalyticsSnapshot['banditStatus']) ?? 'COLD_START',
    recordedAt: r.recorded_at,
    createdAt: r.created_at,
  };
}

function safeFinite(val: number | null | undefined, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Object.is(val, -0) ? 0 : val;
}

export function mapAggregateRow(row: AggregateQueryRow | null): ChannelAggregateMetrics {
  if (!row || !Number.isFinite(row.job_count) || row.job_count <= 0) return EMPTY_AGGREGATE_METRICS;
  const totalRevCents = Math.round(safeFinite(row.total_revenue) * 100);
  const totalCostCents = Math.max(0, Math.round(safeFinite(row.total_cost) * 100));
  const netMarginCents = totalRevCents - totalCostCents;
  const totalRev = totalRevCents / 100;
  const totalCost = totalCostCents / 100;
  const netMargin = netMarginCents / 100;
  const roiPct =
    totalCostCents > 0
      ? Math.round(((totalRevCents - totalCostCents) / totalCostCents) * 1000) / 10
      : totalRevCents > 0
        ? 1000
        : totalRevCents < 0
          ? -100
          : 0;

  const avgHook = Math.min(100, Math.max(0, safeFinite(row.avg_hook)));
  const avgRetention = Math.min(100, Math.max(0, safeFinite(row.avg_retention)));

  return {
    totalViews: Math.max(0, Math.trunc(safeFinite(row.total_views))),
    totalRevenueUsd: Object.is(totalRev, -0) ? 0 : totalRev,
    totalCostUsd: Object.is(totalCost, -0) ? 0 : totalCost,
    totalNetMarginUsd: Object.is(netMargin, -0) ? 0 : netMargin,
    avgHookScore: Math.round(avgHook * 10) / 10,
    avgRetentionScore: Math.round(avgRetention * 10) / 10,
    roiPercent: Object.is(roiPct, -0) ? 0 : roiPct,
    publishedCount: Math.trunc(row.job_count),
  };
}
