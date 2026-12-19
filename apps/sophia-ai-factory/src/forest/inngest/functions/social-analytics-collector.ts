/**
 * Inngest Function: Social Analytics Collector
 * Periodic collector (T+2h, T+6h, T+24h, T+48h, T+7d) for video metrics.
 * Prefers real D1 attribution metrics (`d1_attribution`, `isFixture: false`)
 * and blocks persisting `mock_fixture` rows when `NODE_ENV === 'production'`.
 *
 * Layer: forest/inngest/functions | LOC: < 200 | Zero :any
 * @module forest/inngest/functions/social-analytics-collector
 */

import { inngest } from '@/seed/inngest/client';
import { getD1 } from '@/seed/db/client';
import { normalizeVideoMetrics } from '@/tree/analytics/metrics-normalizer';
import { calculateFinancialAttribution } from '@/tree/analytics/roi-calculator';
import { upsertAnalyticsSnapshot } from '@/land/analytics/video-analytics-store';
import type { PlatformRawMetrics } from '@/seed/types/video-analytics-types';
import {
  buildRawMetricsFromAttribution,
  fetchMockPlatformMetrics,
  fetchRealAttributionMetrics,
  type AnalyticsMetricsSource,
  type AnalyticsSyncPayload,
  type RealAttributionMetrics,
} from './social-analytics-metrics-fetcher';

export {
  fetchMockPlatformMetrics,
  fetchRealAttributionMetrics,
  type AnalyticsMetricsSource,
  type AnalyticsSyncPayload,
  type RealAttributionMetrics,
};

interface InngestStepContext {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  sleep: (id: string, duration: string | number) => Promise<void>;
}

interface FetchedMetricsBundle {
  raw: PlatformRawMetrics | null;
  source: AnalyticsMetricsSource;
  isFixture: boolean;
  attribution: RealAttributionMetrics | null;
}

export interface SocialAnalyticsCollectorResult {
  synced: boolean;
  snapshotId: string;
  hookScore: number;
  source: AnalyticsMetricsSource;
  skippedReason?: string;
}

async function resolveMetricsBundle(
  data: AnalyticsSyncPayload,
): Promise<FetchedMetricsBundle> {
  let db: D1Database | null = null;
  try {
    db = await getD1();
  } catch {
    db = null;
  }

  if (db) {
    const attribution = await fetchRealAttributionMetrics(
      db,
      data.jobId,
      data.platformPostId,
      { userId: data.userId, workspaceId: data.tenantId ?? data.userId },
    );
    if (attribution.hasObservedData) {
      return {
        raw: buildRawMetricsFromAttribution(attribution),
        source: 'd1_attribution',
        isFixture: false,
        attribution,
      };
    }
  }

  if (process.env.NODE_ENV === 'production') {
    return {
      raw: null,
      source: 'mock_fixture',
      isFixture: true,
      attribution: null,
    };
  }

  const raw = await fetchMockPlatformMetrics(data.platform, data.platformPostId);
  return {
    raw,
    source: 'mock_fixture',
    isFixture: true,
    attribution: null,
  };
}

export const EXCLUDED_REACH_DIAGNOSTIC_STATUSES = [
  'draft_pending_manual',
  'live_private',
] as const;

export type ExcludedReachDiagnosticStatus =
  (typeof EXCLUDED_REACH_DIAGNOSTIC_STATUSES)[number];

export function isExcludedFromReachDiagnostics(
  status?: string | null,
): status is ExcludedReachDiagnosticStatus {
  return status === 'draft_pending_manual' || status === 'live_private';
}

async function resolvePublishingJobStatus(
  data: AnalyticsSyncPayload & { publishStatus?: string },
): Promise<string | null> {
  if (typeof data.publishStatus === 'string' && data.publishStatus.trim().length > 0) {
    return data.publishStatus.trim();
  }
  let db: D1Database | null = null;
  try {
    db = await getD1();
  } catch {
    return null;
  }
  if (!db) return null;

  try {
    const tenantScope = data.tenantId ?? data.userId;
    const row = await db
      .prepare(
        `SELECT status
         FROM publishing_jobs
         WHERE tenant_id = ? AND (id = ? OR external_post_id = ?)
         LIMIT 1`,
      )
      .bind(tenantScope, data.jobId, data.platformPostId)
      .first<{ status?: string | null }>();
    return row?.status ?? null;
  } catch {
    return null;
  }
}

export async function processSocialAnalyticsCollector({
  event,
  step,
}: {
  event: { data: unknown };
  step: InngestStepContext;
}): Promise<SocialAnalyticsCollectorResult> {
  const data = event.data as AnalyticsSyncPayload & { publishStatus?: string };

  const publishStatus = await step.run('check-publishing-status', async () => {
    return resolvePublishingJobStatus(data);
  });

  if (isExcludedFromReachDiagnostics(publishStatus)) {
    return {
      synced: false,
      snapshotId: '',
      hookScore: 0,
      source: 'd1_attribution',
      skippedReason:
        publishStatus === 'draft_pending_manual'
          ? 'EXCLUDED_DRAFT_PENDING_MANUAL'
          : 'EXCLUDED_LIVE_PRIVATE',
    };
  }

  const fetched = await step.run('fetch-platform-metrics', async () => {
    return resolveMetricsBundle(data);
  });

  if (fetched.raw === null) {
    return {
      synced: false,
      snapshotId: '',
      hookScore: 0,
      source: 'mock_fixture',
      skippedReason: 'PRODUCTION_MOCK_FIXTURE_BLOCKED',
    };
  }

  const raw = fetched.raw;
  const attribution = fetched.attribution;

  const normalized = await step.run('normalize-metrics', async () => {
    return normalizeVideoMetrics(raw);
  });

  const financials = await step.run('calculate-attribution', async () => {
    const resolvedByokCostUsd =
      attribution && attribution.costCents > 0
        ? attribution.costUsd
        : (data.byokCostUsd ?? 0.02);
    const resolvedRevenueUsd = attribution
      ? attribution.revenueUsd
      : (data.revenueUsd ?? 0);

    return calculateFinancialAttribution({
      mcuCost: data.mcuCost ?? 10,
      byokCostUsd: resolvedByokCostUsd,
      revenueUsd: resolvedRevenueUsd,
    });
  });

  const snapshot = await step.run('persist-snapshot', async () => {
    return upsertAnalyticsSnapshot({
      jobId: data.jobId,
      userId: data.userId,
      channelId: data.channelId,
      platform: data.platform,
      platformPostId: data.platformPostId,
      title: data.title,
      views: raw.views,
      watchTimeSeconds: raw.watchTimeSeconds,
      avgViewDurationSeconds: raw.avgViewDurationSeconds,
      avgViewPercentage: raw.avgViewPercentage,
      threeSecViewRate: normalized.threeSecViewRate,
      completionRate: normalized.completionRate,
      likes: raw.likes,
      comments: raw.comments,
      shares: raw.shares,
      saves: raw.saves,
      hookScore: normalized.hookScore,
      retentionScore: normalized.retentionScore,
      revenueUsd: financials.revenueUsd,
      costMcu: financials.mcuCost,
      costUsd: financials.totalCostUsd,
      netRoiUsd: financials.netMarginUsd,
      banditStatus: normalized.hookScore >= 75 ? 'WINNING_ARM' : 'ACTIVE_ARM',
      recordedAt: Date.now(),
    });
  });

  await step.run('dispatch-flywheel-feedback', async () => {
    const conversions = attribution
      ? attribution.conversions
      : (financials.revenueUsd > 0 ? 1 : 0);

    await inngest.send({
      name: 'social.analytics.feedback_evaluated',
      data: {
        userId: data.userId,
        tenantId: data.tenantId ?? data.userId,
        jobId: data.jobId,
        platform: data.platform,
        hookScore: normalized.hookScore,
        retentionScore: normalized.retentionScore,
        netRoiUsd: financials.netMarginUsd,
        conversions,
        revenueUsd: financials.revenueUsd,
        impressions: raw.views,
        costUsd: financials.totalCostUsd,
        clicks: attribution?.clicks,
        epcUsd: attribution?.epcUsd,
        source: fetched.source,
        isFixture: fetched.isFixture,
      },
    });
    return { dispatched: true };
  });

  return {
    synced: true,
    snapshotId: snapshot.id,
    hookScore: normalized.hookScore,
    source: fetched.source,
  };
}

export const socialAnalyticsCollectorJob = inngest.createFunction(
  {
    id: 'social-analytics-collector',
    name: 'Social Analytics Collector & Metric Normalizer',
    retries: 3,
  },
  { event: 'social.analytics.sync_requested' },
  processSocialAnalyticsCollector,
);
