/**
 * Distribution Analytics Aggregator — pure per-short-form-channel metrics rollup.
 *
 * Computes views, weighted retention rate, affiliate click-through rate (CTR),
 * conversions, affiliate revenue, and publish success rate strictly for
 * YouTube Shorts (`youtube`), TikTok (`tiktok`), and Instagram Reels (`instagram`).
 *
 * Layer: tree (domain-specific reusable). Pure — no DB or network calls.
 *
 * @module tree/distribution/analytics
 */

import type { DistributionAsset } from '@/seed/types/creative-domain';
import {
  SHORT_FORM_VIDEO_CHANNELS,
  normalizeShortFormChannel,
  normalizeTimestampMs,
  type ShortFormVideoChannel,
} from './pipeline-monitor';

export interface ChannelDistributionAnalytics {
  channel: ShortFormVideoChannel;
  totalAssets: number;
  publishedAssets: number;
  failedAssets: number;
  publishSuccessRate: number;
  views: number;
  averageRetentionRate: number;
  affiliateClicks: number;
  affiliateClickThroughRate: number;
  affiliateConversions: number;
  affiliateRevenueUsd: number;
}

export interface DistributionAnalyticsSummary {
  workspaceId: string;
  windowDays: number;
  totals: {
    totalAssets: number;
    publishedAssets: number;
    failedAssets: number;
    publishSuccessRate: number;
    views: number;
    averageRetentionRate: number;
    affiliateClicks: number;
    affiliateClickThroughRate: number;
    affiliateConversions: number;
    affiliateRevenueUsd: number;
  };
  byChannel: Record<ShortFormVideoChannel, ChannelDistributionAnalytics>;
}

function readNonNegativeNumber(record: Record<string, unknown>, keys: readonly string[]): number {
  for (const key of keys) {
    const raw = record[key];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      return raw;
    }
  }
  return 0;
}

function readRate01(record: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const raw = record[key];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
      // Accept [0, 1] fraction or [0, 100] percentage
      const normalized = raw > 1 && raw <= 100 ? raw / 100 : raw;
      return Math.min(1, Math.max(0, normalized));
    }
  }
  return null;
}

function round6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

interface ChannelAccumulator {
  totalAssets: number;
  publishedAssets: number;
  failedAssets: number;
  views: number;
  retentionWeightedSum: number;
  retentionWeightTotal: number;
  retentionSimpleSum: number;
  retentionSampleCount: number;
  affiliateClicks: number;
  affiliateConversions: number;
  affiliateRevenueUsd: number;
}

function createAccumulator(): ChannelAccumulator {
  return {
    totalAssets: 0,
    publishedAssets: 0,
    failedAssets: 0,
    views: 0,
    retentionWeightedSum: 0,
    retentionWeightTotal: 0,
    retentionSimpleSum: 0,
    retentionSampleCount: 0,
    affiliateClicks: 0,
    affiliateConversions: 0,
    affiliateRevenueUsd: 0,
  };
}

function finalizeAccumulator(
  channel: ShortFormVideoChannel,
  acc: ChannelAccumulator,
): ChannelDistributionAnalytics {
  const averageRetentionRate =
    acc.retentionWeightTotal > 0
      ? round6(acc.retentionWeightedSum / acc.retentionWeightTotal)
      : acc.retentionSampleCount > 0
        ? round6(acc.retentionSimpleSum / acc.retentionSampleCount)
        : 0;

  const affiliateClickThroughRate =
    acc.views > 0 ? round6(Math.min(1, acc.affiliateClicks / acc.views)) : 0;

  const publishSuccessRate =
    acc.totalAssets > 0 ? round6(acc.publishedAssets / acc.totalAssets) : 0;

  return {
    channel,
    totalAssets: acc.totalAssets,
    publishedAssets: acc.publishedAssets,
    failedAssets: acc.failedAssets,
    publishSuccessRate,
    views: Math.round(acc.views),
    averageRetentionRate,
    affiliateClicks: Math.round(acc.affiliateClicks),
    affiliateClickThroughRate,
    affiliateConversions: Math.round(acc.affiliateConversions),
    affiliateRevenueUsd: round2(acc.affiliateRevenueUsd),
  };
}

function accumulateAssetMetrics(acc: ChannelAccumulator, asset: DistributionAsset): void {
  acc.totalAssets += 1;
  if (asset.status === 'posted') {
    acc.publishedAssets += 1;
  } else if (asset.status === 'failed') {
    acc.failedAssets += 1;
  }

  const metrics = asset.analytics ?? {};
  const views = readNonNegativeNumber(metrics, ['views', 'impressions', 'playCount']);
  const retention = readRate01(metrics, [
    'retentionRate',
    'averageRetentionRate',
    'completionRate',
    'avgViewPercentage',
  ]);

  acc.views += views;
  if (retention !== null) {
    if (views > 0) {
      acc.retentionWeightedSum += retention * views;
      acc.retentionWeightTotal += views;
    }
    acc.retentionSimpleSum += retention;
    acc.retentionSampleCount += 1;
  }
  acc.affiliateClicks += readNonNegativeNumber(metrics, ['affiliateClicks', 'clicks', 'linkClicks']);
  acc.affiliateConversions += readNonNegativeNumber(metrics, ['affiliateConversions', 'conversions']);
  acc.affiliateRevenueUsd += readNonNegativeNumber(metrics, ['affiliateRevenueUsd', 'revenueUsd', 'revenue']);
}

function mergeAccumulators(
  accumulators: Record<ShortFormVideoChannel, ChannelAccumulator>,
): ChannelAccumulator {
  const total = createAccumulator();
  for (const ch of SHORT_FORM_VIDEO_CHANNELS) {
    const src = accumulators[ch];
    total.totalAssets += src.totalAssets;
    total.publishedAssets += src.publishedAssets;
    total.failedAssets += src.failedAssets;
    total.views += src.views;
    total.retentionWeightedSum += src.retentionWeightedSum;
    total.retentionWeightTotal += src.retentionWeightTotal;
    total.retentionSimpleSum += src.retentionSimpleSum;
    total.retentionSampleCount += src.retentionSampleCount;
    total.affiliateClicks += src.affiliateClicks;
    total.affiliateConversions += src.affiliateConversions;
    total.affiliateRevenueUsd += src.affiliateRevenueUsd;
  }
  return total;
}

/**
 * Aggregate short-form video distribution analytics strictly scoped to `workspaceId`.
 * Any asset belonging to another workspace or off-mission platform is excluded.
 */
export function aggregateDistributionAnalytics(
  assets: readonly DistributionAsset[],
  options: {
    workspaceId: string;
    windowDays: number;
    channelFilter?: ShortFormVideoChannel;
    nowMs?: number;
  },
): DistributionAnalyticsSummary {
  const nowMs = options.nowMs ?? Date.now();
  const cutoffMs = nowMs - options.windowDays * 24 * 60 * 60 * 1000;

  const accumulators: Record<ShortFormVideoChannel, ChannelAccumulator> = {
    youtube: createAccumulator(),
    tiktok: createAccumulator(),
    instagram: createAccumulator(),
  };

  for (const asset of assets) {
    if (asset.workspaceId !== options.workspaceId) continue;

    const channel = normalizeShortFormChannel(asset.channel);
    if (!channel) continue;
    if (options.channelFilter && channel !== options.channelFilter) continue;

    const createdMs = normalizeTimestampMs(asset.createdAt);
    if (createdMs <= 0 || createdMs < cutoffMs) continue;

    accumulateAssetMetrics(accumulators[channel], asset);
  }

  const byChannel: Record<ShortFormVideoChannel, ChannelDistributionAnalytics> = {
    youtube: finalizeAccumulator('youtube', accumulators.youtube),
    tiktok: finalizeAccumulator('tiktok', accumulators.tiktok),
    instagram: finalizeAccumulator('instagram', accumulators.instagram),
  };

  const totalsFinal = finalizeAccumulator('youtube', mergeAccumulators(accumulators));

  return {
    workspaceId: options.workspaceId,
    windowDays: options.windowDays,
    totals: {
      totalAssets: totalsFinal.totalAssets,
      publishedAssets: totalsFinal.publishedAssets,
      failedAssets: totalsFinal.failedAssets,
      publishSuccessRate: totalsFinal.publishSuccessRate,
      views: totalsFinal.views,
      averageRetentionRate: totalsFinal.averageRetentionRate,
      affiliateClicks: totalsFinal.affiliateClicks,
      affiliateClickThroughRate: totalsFinal.affiliateClickThroughRate,
      affiliateConversions: totalsFinal.affiliateConversions,
      affiliateRevenueUsd: totalsFinal.affiliateRevenueUsd,
    },
    byChannel,
  };
}
