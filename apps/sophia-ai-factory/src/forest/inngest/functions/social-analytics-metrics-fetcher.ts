/**
 * Social Analytics Platform Metrics Fetcher & Types
 * Layer: forest/inngest/functions | LOC: < 200 | Zero :any
 * @module forest/inngest/functions/social-analytics-metrics-fetcher
 */

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { FailureKind } from '@/seed/types/failure-kind';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import type { PlatformRawMetrics } from '@/seed/types/video-analytics-types';
import { logger } from '@/seed/utils/logger-utility';

export type AnalyticsMetricsSource = 'd1_attribution' | 'mock_fixture';

export interface AnalyticsSyncPayload {
  userId: string;
  /** Server-resolved workspace id; falls back to userId for legacy callers. */
  tenantId?: string;
  jobId: string;
  channelId: string;
  platform: SocialPlatform;
  platformPostId: string;
  title?: string;
  mcuCost: number;
  byokCostUsd?: number;
  revenueUsd?: number;
}

export interface AttributionQueryScope {
  userId?: string;
  workspaceId?: string;
}

export interface RealAttributionMetrics {
  clicks: number;
  conversions: number;
  revenueCents: number;
  costCents: number;
  revenueUsd: number;
  costUsd: number;
  contributionCents: number;
  epcUsd: number;
  source: 'd1_attribution';
  hasObservedData: boolean;
}

interface ClickCountRow {
  click_count: number | null;
}

interface RoiAggregateRow {
  record_count: number | null;
  conversion_count: number | null;
  revenue_cents: number | null;
  cost_cents: number | null;
}

/** Legacy fixture source label for non-production fallback metrics. */
export const ANALYTICS_METRICS_SOURCE = 'mock_fixture' as const;

async function queryAffiliateClicksCount(
  db: D1Database,
  jobId: string,
  videoId?: string,
  userId?: string,
): Promise<number> {
  try {
    let row: ClickCountRow | null;
    if (userId) {
      row = videoId
        ? await db
            .prepare(
              `SELECT COUNT(*) AS click_count
               FROM affiliate_clicks
               WHERE user_id = ? AND (campaign_id = ? OR offer_id = ? OR short_code = ?)`,
            )
            .bind(userId, jobId, jobId, videoId)
            .first<ClickCountRow>()
        : await db
            .prepare(
              `SELECT COUNT(*) AS click_count
               FROM affiliate_clicks
               WHERE user_id = ? AND (campaign_id = ? OR offer_id = ?)`,
            )
            .bind(userId, jobId, jobId)
            .first<ClickCountRow>();
    } else {
      row = videoId
        ? await db
            .prepare(
              `SELECT COUNT(*) AS click_count
               FROM affiliate_clicks
               WHERE campaign_id = ? OR offer_id = ? OR short_code = ?`,
            )
            .bind(jobId, jobId, videoId)
            .first<ClickCountRow>()
        : await db
            .prepare(
              `SELECT COUNT(*) AS click_count
               FROM affiliate_clicks
               WHERE campaign_id = ? OR offer_id = ?`,
            )
            .bind(jobId, jobId)
            .first<ClickCountRow>();
    }
    return Number(row?.click_count ?? 0);
  } catch (err: unknown) {
    logger.warn('[social-analytics-metrics-fetcher] affiliate_clicks query failed', {
      jobId,
      error: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}

async function queryRoiAggregate(
  db: D1Database,
  jobId: string,
  videoId?: string,
  workspaceId?: string,
): Promise<{ recordCount: number; conversions: number; revenueCents: number; costCents: number }> {
  try {
    const secondaryId = videoId || jobId;
    const row = workspaceId
      ? await db
          .prepare(
            `SELECT
               COUNT(*) AS record_count,
               COALESCE(SUM(CASE WHEN revenue_cents > 0 THEN 1 ELSE 0 END), 0) AS conversion_count,
               COALESCE(SUM(revenue_cents), 0) AS revenue_cents,
               COALESCE(SUM(cost_cents), 0) AS cost_cents
             FROM roi_records
             WHERE workspace_id = ? AND entity_id IN (?, ?)`,
          )
          .bind(workspaceId, jobId, secondaryId)
          .first<RoiAggregateRow>()
      : await db
          .prepare(
            `SELECT
               COUNT(*) AS record_count,
               COALESCE(SUM(CASE WHEN revenue_cents > 0 THEN 1 ELSE 0 END), 0) AS conversion_count,
               COALESCE(SUM(revenue_cents), 0) AS revenue_cents,
               COALESCE(SUM(cost_cents), 0) AS cost_cents
             FROM roi_records
             WHERE entity_id IN (?, ?)`,
          )
          .bind(jobId, secondaryId)
          .first<RoiAggregateRow>();
    return {
      recordCount: Number(row?.record_count ?? 0),
      conversions: Number(row?.conversion_count ?? 0),
      revenueCents: Number(row?.revenue_cents ?? 0),
      costCents: Number(row?.cost_cents ?? 0),
    };
  } catch (err: unknown) {
    logger.warn('[social-analytics-metrics-fetcher] roi_records query failed', {
      jobId,
      error: err instanceof Error ? err.message : String(err),
    });
    return { recordCount: 0, conversions: 0, revenueCents: 0, costCents: 0 };
  }
}

/**
 * Fetch real D1-backed attribution metrics from `affiliate_clicks` and `roi_records`.
 * Enforces tenant/workspace isolation whenever `scope` is provided.
 * Never fabricates random numbers; `hasObservedData` is true only when real D1 rows exist.
 */
export async function fetchRealAttributionMetrics(
  db: D1Database,
  jobId: string,
  videoId?: string,
  scope?: AttributionQueryScope,
): Promise<RealAttributionMetrics> {
  const [clicks, roi] = await Promise.all([
    queryAffiliateClicksCount(db, jobId, videoId, scope?.userId),
    queryRoiAggregate(db, jobId, videoId, scope?.workspaceId),
  ]);

  const revenueUsd = Math.round(roi.revenueCents) / 100;
  const costUsd = Math.round(roi.costCents) / 100;
  const contributionCents = roi.revenueCents - roi.costCents;
  const epcUsd = clicks > 0 ? Math.round((revenueUsd / clicks) * 10000) / 10000 : 0;

  return {
    clicks,
    conversions: roi.conversions,
    revenueCents: roi.revenueCents,
    costCents: roi.costCents,
    revenueUsd,
    costUsd,
    contributionCents,
    epcUsd,
    source: 'd1_attribution',
    hasObservedData: clicks > 0 || roi.recordCount > 0,
  };
}

/**
 * Convert real D1 attribution counts into deterministic raw metrics for snapshot storage.
 */
export function buildRawMetricsFromAttribution(
  attribution: RealAttributionMetrics,
): PlatformRawMetrics {
  const views = Math.max(attribution.clicks, attribution.conversions);
  return {
    views,
    watchTimeSeconds: 0,
    avgViewDurationSeconds: 0,
    avgViewPercentage: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0,
  };
}

export async function fetchMockPlatformMetrics(
  platform: SocialPlatform,
  _postId: string,
): Promise<PlatformRawMetrics> {
  const allowed = await shouldAllowRequest(`analytics_${platform}`);
  if (!allowed) {
    throw new Error(`Circuit breaker open for ${platform} analytics`);
  }

  try {
    const views = Math.floor(Math.random() * 5000) + 100;
    const watchTime = views * (15 + Math.random() * 20);
    const avgPct = 60 + Math.random() * 45;
    const metrics: PlatformRawMetrics = {
      views,
      watchTimeSeconds: Math.round(watchTime),
      avgViewDurationSeconds: Math.round(watchTime / views),
      avgViewPercentage: Math.round(avgPct * 10) / 10,
      threeSecViews: Math.round(views * (0.65 + Math.random() * 0.25)),
      firstQuartileViews: Math.round(views * (0.50 + Math.random() * 0.25)),
      completionCount: Math.round(views * (0.35 + Math.random() * 0.30)),
      likes: Math.round(views * 0.08),
      comments: Math.round(views * 0.015),
      shares: Math.round(views * 0.02),
      saves: Math.round(views * 0.03),
    };
    await recordSuccess(`analytics_${platform}`);
    return metrics;
  } catch (err: unknown) {
    await recordFailure(`analytics_${platform}`, FailureKind.SERVER_ERROR);
    throw err;
  }
}
