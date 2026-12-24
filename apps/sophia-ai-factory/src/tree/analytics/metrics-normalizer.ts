/**
 * Cross-Platform Video Metrics Normalizer
 * Computes composite Hook Score (0-100) and Retention Score (0-100).
 * Layer: tree (domain algorithms) | LOC: < 200 | Zero :any
 * @module tree/analytics/metrics-normalizer
 */

import type { PlatformRawMetrics, NormalizedVideoMetrics } from '@/seed/types/video-analytics-types';

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(Math.max(val, min), max);
}

function safeNonNegative(val: number | undefined): number {
  if (val === undefined || !Number.isFinite(val) || val <= 0) return 0;
  return val;
}

export function calculateThreeSecRate(raw: PlatformRawMetrics): number {
  const views = safeNonNegative(raw.views);
  if (raw.threeSecViews !== undefined && views > 0) {
    return clamp(safeNonNegative(raw.threeSecViews) / views, 0, 1);
  }
  const avgPct = safeNonNegative(raw.avgViewPercentage);
  if (avgPct > 0) {
    return clamp(avgPct / 70, 0, 1);
  }
  return 0;
}

export function calculateFirstQuartileRate(raw: PlatformRawMetrics): number {
  const views = safeNonNegative(raw.views);
  if (raw.firstQuartileViews !== undefined && views > 0) {
    return clamp(safeNonNegative(raw.firstQuartileViews) / views, 0, 1);
  }
  return clamp(calculateThreeSecRate(raw) * 0.85, 0, 1);
}

export function calculateCompletionRate(raw: PlatformRawMetrics): number {
  const views = safeNonNegative(raw.views);
  if (raw.completionCount !== undefined && views > 0) {
    return clamp(safeNonNegative(raw.completionCount) / views, 0, 1);
  }
  const avgPct = safeNonNegative(raw.avgViewPercentage);
  if (avgPct >= 100) {
    return clamp(0.5 + (avgPct - 100) / 100, 0, 1);
  }
  return clamp((avgPct / 100) * 0.5, 0, 1);
}

export function calculateEngagementRate(raw: PlatformRawMetrics): number {
  const views = safeNonNegative(raw.views);
  if (views <= 0) return 0;
  const weightedEngagements =
    safeNonNegative(raw.likes) +
    safeNonNegative(raw.comments) * 2 +
    safeNonNegative(raw.shares) * 3 +
    safeNonNegative(raw.saves) * 2;
  const rate = weightedEngagements / views;
  return Number.isFinite(rate) ? rate : 0;
}

export function computeHookScore(threeSecRate: number, firstQuartileRate: number): number {
  const safeThreeSec = clamp(threeSecRate, 0, 1);
  const safeQ1 = clamp(firstQuartileRate, 0, 1);
  const q1Survival = Math.min(1, safeQ1 / 0.60);
  const rawScore = 100 * (0.70 * safeThreeSec + 0.30 * q1Survival);
  return Math.round(clamp(rawScore, 0, 100) * 10) / 10;
}

export function computeRetentionScore(
  avgViewPercentage: number,
  completionRate: number,
  engagementRate: number,
): number {
  const safeAvgPct = safeNonNegative(avgViewPercentage);
  const safeCompletion = clamp(completionRate, 0, 1);
  const safeEngagement = safeNonNegative(engagementRate);
  const loopBonus = Math.min(1.5, safeAvgPct / 100);
  const engBonus = Math.min(1, safeEngagement / 0.10);
  const rawScore = 100 * (0.50 * loopBonus + 0.35 * safeCompletion + 0.15 * engBonus);
  return Math.round(clamp(rawScore, 0, 100) * 10) / 10;
}

export function normalizeVideoMetrics(raw: PlatformRawMetrics): NormalizedVideoMetrics {
  const safeAvgPct = safeNonNegative(raw.avgViewPercentage);
  const threeSecViewRate = calculateThreeSecRate(raw);
  const firstQuartileRate = calculateFirstQuartileRate(raw);
  const completionRate = calculateCompletionRate(raw);
  const engagementRate = calculateEngagementRate(raw);
  const hookScore = computeHookScore(threeSecViewRate, firstQuartileRate);
  const retentionScore = computeRetentionScore(safeAvgPct, completionRate, engagementRate);

  return {
    hookScore,
    retentionScore,
    threeSecViewRate: Math.round(threeSecViewRate * 1000) / 1000,
    firstQuartileRate: Math.round(firstQuartileRate * 1000) / 1000,
    completionRate: Math.round(completionRate * 1000) / 1000,
    avgViewPercentage: Math.round(safeAvgPct * 10) / 10,
    engagementRate: Math.round(engagementRate * 10000) / 10000,
  };
}
