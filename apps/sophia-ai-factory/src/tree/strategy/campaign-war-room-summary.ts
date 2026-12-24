/**
 * Campaign War-Room Summary View-Model Helper
 *
 * Combines Miếu Toán ROI evaluation, Tác Chiến Capital Ladder, and Hư Thực
 * Channel Router into a plain-language No-Tech verdict for Campaigns UI cards.
 *
 * Layer: tree/strategy (pure domain logic — imports seed & tree/strategy only)
 * @module tree/strategy/campaign-war-room-summary
 */

import type { WarRoomVerdict } from '@/seed/strategy/mieu-toan-types';
import { evaluateMieuToan } from './mieu-toan-evaluator';
import {
  DEFAULT_TIER_2_VIDEO_COST_USD,
  evaluateCapitalTier,
  type CapitalTier,
} from './capital-ladder';
import {
  routeChannelStrategy,
  type ChannelStrategy,
  type ChannelWarningLevel,
} from './hu-thuc-channel-router';

export interface CampaignWarRoomInput {
  readonly campaignId: string;
  readonly title: string;
  readonly channel: string;
  readonly channels: readonly string[];
  readonly clicksText?: string;
  readonly revenueText?: string;
  readonly cvrText?: string;
  /** Optional real video views text when available from platform analytics. */
  readonly viewsText?: string;
  /** Optional real click-through rate text (clicks / views) when available. */
  readonly ctrText?: string;
  readonly estimatedVideoCostUsd?: number;
  readonly commissionUsd?: number;
  readonly probeVideosIn72h?: number;
  readonly clicks72h?: number;
  readonly conversions?: number;
  readonly hasByokCap?: boolean;
}

export interface CampaignWarRoomSummary {
  readonly verdict: WarRoomVerdict;
  readonly breakEvenViews: number | null;
  readonly recommendedTier: CapitalTier;
  readonly channelWarningLevel: ChannelWarningLevel;
  readonly score: number;
}

const METRIC_SUFFIX_MULTIPLIERS: Record<string, number> = {
  K: 1_000,
  M: 1_000_000,
  B: 1_000_000_000,
};

export function parseCompactMetric(raw?: string): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[$,%\s,]/g, '').toUpperCase();
  if (!cleaned || cleaned === '-' || cleaned === 'N/A') return null;

  const suffix = cleaned.slice(-1);
  const multiplier = METRIC_SUFFIX_MULTIPLIERS[suffix] ?? 1;
  const numericPart = multiplier > 1 ? cleaned.slice(0, -1) : cleaned;
  const parsed = Number(numericPart);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed * multiplier;
}

function parseCtrDecimal(raw?: string): number | undefined {
  const pct = parseCompactMetric(raw);
  if (pct === null || pct <= 0 || pct > 100) return undefined;
  return pct / 100;
}

function resolveTargetChannelStrategy(
  channel: string,
  channels: readonly string[],
): ChannelStrategy {
  const normalizedChannel = channel.toLowerCase();
  const hasYouTube =
    channels.some((ch) => ch.toLowerCase() === 'youtube') ||
    normalizedChannel.includes('youtube') ||
    normalizedChannel.includes('search') ||
    normalizedChannel.includes('review');
  return hasYouTube ? 'SEARCH_HIGH_INTENT' : 'FEED_COLD_FYP';
}

function resolveObservedCommissionUsd(
  input: CampaignWarRoomInput,
  parsedRevenueUsd: number,
): { hasExplicitCommission: boolean; commissionUsd: number } {
  const hasExplicitCommission =
    typeof input.commissionUsd === 'number' &&
    Number.isFinite(input.commissionUsd) &&
    input.commissionUsd > 0;
  if (hasExplicitCommission) {
    return { hasExplicitCommission: true, commissionUsd: input.commissionUsd as number };
  }
  const hasObservedConversions =
    typeof input.conversions === 'number' &&
    Number.isFinite(input.conversions) &&
    input.conversions > 0;
  const inferred =
    parsedRevenueUsd > 0 && hasObservedConversions
      ? parsedRevenueUsd / (input.conversions as number)
      : 0;
  return { hasExplicitCommission: false, commissionUsd: inferred };
}

export function buildCampaignWarRoomSummary(
  input: CampaignWarRoomInput,
): CampaignWarRoomSummary {
  const parsedClicks = parseCompactMetric(input.clicksText) ?? 0;
  const parsedRevenueUsd = parseCompactMetric(input.revenueText) ?? 0;
  const parsedCtr = parseCtrDecimal(input.ctrText);
  const parsedCvr = parseCtrDecimal(input.cvrText);
  const { hasExplicitCommission, commissionUsd } = resolveObservedCommissionUsd(
    input,
    parsedRevenueUsd,
  );

  const estimatedVideoCostUsd =
    typeof input.estimatedVideoCostUsd === 'number' &&
    Number.isFinite(input.estimatedVideoCostUsd) &&
    input.estimatedVideoCostUsd >= 0
      ? input.estimatedVideoCostUsd
      : DEFAULT_TIER_2_VIDEO_COST_USD;

  const targetStrategy = resolveTargetChannelStrategy(input.channel, input.channels);

  const channelDecision = routeChannelStrategy({
    targetStrategy,
    commissionUsd,
    productName: input.title,
  });

  if (!hasExplicitCommission && commissionUsd <= 0) {
    return {
      verdict: 'INSUFFICIENT_DATA',
      breakEvenViews: null,
      recommendedTier: 'TIER_0_SCOUT',
      channelWarningLevel: channelDecision.warningLevel,
      score: 0,
    };
  }

  const mieuToan = evaluateMieuToan({
    offerId: input.campaignId,
    estimatedVideoCostUsd,
    commissionUsd,
    ctr: parsedCtr,
    conversionRate: parsedCvr,
    channelIntent: targetStrategy,
    hasByokCap: input.hasByokCap ?? true,
  });

  const clicks72h = input.clicks72h ?? (parsedClicks > 0 ? Math.round(parsedClicks) : 0);
  const conversions = input.conversions ?? (parsedRevenueUsd > 0 ? 1 : 0);

  const capitalDecision = evaluateCapitalTier({
    scoutPassed: mieuToan.verdict !== 'RED_VETO',
    probeVideosIn72h: input.probeVideosIn72h ?? 0,
    clicks72h,
    conversions,
    estimatedEpmvUsd: Number.isFinite(mieuToan.metrics.epmv) ? mieuToan.metrics.epmv : 0,
    tier2VideoCostUsd: estimatedVideoCostUsd,
  });

  const verdict: WarRoomVerdict =
    channelDecision.warningLevel === 'RED' && mieuToan.verdict === 'GREEN_GO'
      ? 'YELLOW_PROBE_ONLY'
      : mieuToan.verdict;

  const breakEvenViews = Number.isFinite(mieuToan.metrics.breakEvenViews)
    ? Math.ceil(mieuToan.metrics.breakEvenViews)
    : null;

  return {
    verdict,
    breakEvenViews,
    recommendedTier: capitalDecision.recommendedTier,
    channelWarningLevel: channelDecision.warningLevel,
    score: mieuToan.score,
  };
}
