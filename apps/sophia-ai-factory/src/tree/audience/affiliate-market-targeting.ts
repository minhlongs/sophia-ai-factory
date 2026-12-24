/**
 * Affiliate Audience Targeting v1 — short-form hook/retention & multi-market scorer.
 *
 * Covers 5 major affiliate markets (US, VN, GB [UK], DE [EU], SG [SEA]) strictly
 * for short-form affiliate video channels (YouTube Shorts, TikTok, Instagram Reels).
 *
 * Pure and deterministic: every score is explainable (sum of bounded components),
 * and cross-tenant segments/metrics are strictly excluded by workspaceId.
 *
 * Layer: tree (domain-reusable). Imports seed/zod and tree-local modules only.
 *
 * @module tree/audience/affiliate-market-targeting
 */

import { z } from 'zod/v4';
import type { AudienceMetrics, AudienceSegment, ScoreComponent } from './types';
import { clamp01, round6 } from './targeting-weights';

export const AFFILIATE_SHORT_FORM_CHANNELS = ['youtube', 'tiktok', 'instagram'] as const;
export type AffiliateShortFormChannel = (typeof AFFILIATE_SHORT_FORM_CHANNELS)[number];

export const AFFILIATE_MARKET_CODES = ['US', 'VN', 'GB', 'DE', 'SG'] as const;
export type AffiliateMarketCode = (typeof AFFILIATE_MARKET_CODES)[number];

export const SHORT_FORM_CTA_STYLES = [
  'pinned_comment',
  'bio_link',
  'description_link',
  'shop_tag',
] as const;
export type ShortFormCtaStyle = (typeof SHORT_FORM_CTA_STYLES)[number];

export interface AffiliateMarketProfile {
  code: AffiliateMarketCode;
  name: string;
  region: 'NA' | 'SEA' | 'UK' | 'EU';
  primaryLanguages: readonly string[];
  defaultCurrency: 'USD' | 'VND' | 'GBP' | 'EUR' | 'SGD';
  peakShortFormHoursUtc: readonly number[];
  affiliateRpmMultiplier: number;
  preferredChannels: readonly AffiliateShortFormChannel[];
  optimalHookDurationSec: { min: number; max: number };
  targetRetentionRate: number;
}

export const AFFILIATE_MARKET_PROFILES: Record<AffiliateMarketCode, AffiliateMarketProfile> = {
  US: {
    code: 'US',
    name: 'United States',
    region: 'NA',
    primaryLanguages: ['en'],
    defaultCurrency: 'USD',
    peakShortFormHoursUtc: [16, 17, 18, 23, 0, 1],
    affiliateRpmMultiplier: 1.0,
    preferredChannels: ['youtube', 'tiktok', 'instagram'],
    optimalHookDurationSec: { min: 1.5, max: 3.0 },
    targetRetentionRate: 0.68,
  },
  VN: {
    code: 'VN',
    name: 'Vietnam',
    region: 'SEA',
    primaryLanguages: ['vi'],
    defaultCurrency: 'VND',
    peakShortFormHoursUtc: [4, 5, 11, 12, 13, 14],
    affiliateRpmMultiplier: 0.72,
    preferredChannels: ['tiktok', 'youtube', 'instagram'],
    optimalHookDurationSec: { min: 1.0, max: 2.5 },
    targetRetentionRate: 0.72,
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    region: 'UK',
    primaryLanguages: ['en'],
    defaultCurrency: 'GBP',
    peakShortFormHoursUtc: [12, 13, 18, 19, 20],
    affiliateRpmMultiplier: 0.92,
    preferredChannels: ['youtube', 'tiktok', 'instagram'],
    optimalHookDurationSec: { min: 1.5, max: 3.0 },
    targetRetentionRate: 0.66,
  },
  DE: {
    code: 'DE',
    name: 'Germany (EU)',
    region: 'EU',
    primaryLanguages: ['de', 'en'],
    defaultCurrency: 'EUR',
    peakShortFormHoursUtc: [11, 12, 17, 18, 19],
    affiliateRpmMultiplier: 0.88,
    preferredChannels: ['youtube', 'instagram', 'tiktok'],
    optimalHookDurationSec: { min: 1.5, max: 3.2 },
    targetRetentionRate: 0.65,
  },
  SG: {
    code: 'SG',
    name: 'Singapore (SEA)',
    region: 'SEA',
    primaryLanguages: ['en', 'zh'],
    defaultCurrency: 'SGD',
    peakShortFormHoursUtc: [4, 5, 11, 12, 13],
    affiliateRpmMultiplier: 0.85,
    preferredChannels: ['tiktok', 'instagram', 'youtube'],
    optimalHookDurationSec: { min: 1.2, max: 2.8 },
    targetRetentionRate: 0.7,
  },
};

export const AFFILIATE_TARGETING_WEIGHTS = {
  channelPresence: 0.25,
  shortFormFit: 0.2,
  marketAlignment: 0.25,
  hookRetentionFit: 0.15,
  engagementYield: 0.15,
} as const;

export const AffiliateTargetingInputSchema = z.object({
  workspaceId: z.string().trim().min(1, 'Workspace ID is required').max(128),
  channel: z.enum(AFFILIATE_SHORT_FORM_CHANNELS),
  market: z.enum(AFFILIATE_MARKET_CODES),
  hookDurationSec: z.number().finite().min(0.5).max(10).default(2.0),
  expectedRetentionRate: z.number().finite().min(0).max(1).default(0.65),
  ctaStyle: z.enum(SHORT_FORM_CTA_STYLES).default('pinned_comment'),
});

export type AffiliateTargetingInput = z.infer<typeof AffiliateTargetingInputSchema>;

export interface RankedAffiliateSegment {
  segment: AudienceSegment;
  channel: AffiliateShortFormChannel;
  market: AffiliateMarketCode;
  ctaStyle: ShortFormCtaStyle;
  score: number;
  components: ScoreComponent[];
}

export function getAffiliateMarketProfile(market: AffiliateMarketCode): AffiliateMarketProfile {
  return AFFILIATE_MARKET_PROFILES[market];
}

function computeMarketAlignment(
  segment: AudienceSegment,
  market: AffiliateMarketCode,
  metrics?: AudienceMetrics,
): { ratio: number; reason: string } {
  const normalizedCountries = segment.countries.map((c) => c.trim().toUpperCase());
  const declaresAll = normalizedCountries.length === 0;
  const targetsMarket = declaresAll || normalizedCountries.includes(market);

  const demoCountries = metrics?.demographics.countries;
  let marketShare = 0;
  if (demoCountries) {
    for (const [code, share] of Object.entries(demoCountries)) {
      if (code.trim().toUpperCase() === market && Number.isFinite(share) && share > 0) {
        marketShare = clamp01(share);
        break;
      }
    }
  }

  if (!targetsMarket) {
    return { ratio: 0, reason: `Segment does not target market ${market}` };
  }

  // Explicit market match gets 0.6 base + up to 0.4 from verified demographic share;
  // global (empty countries) gets 0.4 base + up to 0.6 from verified demographic share.
  const ratio = declaresAll
    ? clamp01(0.4 + 0.6 * marketShare)
    : clamp01(0.6 + 0.4 * marketShare);

  const reason = declaresAll
    ? `Global segment with ${(marketShare * 100).toFixed(1)}% ${market} audience share`
    : `Targets ${market} (${(marketShare * 100).toFixed(1)}% verified audience share)`;

  return { ratio, reason };
}

function computeHookRetentionFit(
  hookDurationSec: number,
  expectedRetentionRate: number,
  profile: AffiliateMarketProfile,
): { ratio: number; reason: string } {
  const { min, max } = profile.optimalHookDurationSec;
  let hookFit = 1;
  if (hookDurationSec < min) {
    hookFit = clamp01(hookDurationSec / min);
  } else if (hookDurationSec > max) {
    hookFit = clamp01(1 - (hookDurationSec - max) / Math.max(1, 10 - max));
  }

  const retentionFit = clamp01(expectedRetentionRate / profile.targetRetentionRate);
  const ratio = clamp01(0.45 * hookFit + 0.55 * retentionFit);

  return {
    ratio,
    reason: `Hook ${hookDurationSec.toFixed(1)}s (optimal ${min}-${max}s), retention ${(expectedRetentionRate * 100).toFixed(0)}% vs ${(profile.targetRetentionRate * 100).toFixed(0)}% ${profile.code} benchmark`,
  };
}

/**
 * Score one segment for short-form affiliate targeting in a specific market.
 * Fails closed on cross-tenant metrics (ignores metrics from another workspace).
 */
export function scoreAffiliateMarketFit(
  segment: AudienceSegment,
  input: AffiliateTargetingInput,
  metrics?: AudienceMetrics,
): RankedAffiliateSegment {
  const profile = AFFILIATE_MARKET_PROFILES[input.market];
  const scopedMetrics =
    metrics && metrics.workspaceId === input.workspaceId && metrics.platform === input.channel
      ? metrics
      : undefined;

  const components: ScoreComponent[] = [];

  const onChannel = segment.platforms.includes(input.channel);
  components.push({
    name: 'channel_presence',
    contribution: onChannel ? AFFILIATE_TARGETING_WEIGHTS.channelPresence : 0,
    maxContribution: AFFILIATE_TARGETING_WEIGHTS.channelPresence,
    reason: onChannel
      ? `Segment active on ${input.channel}`
      : `Segment not active on ${input.channel}`,
  });

  const fitsShortForm = segment.contentTypes.includes('short_video');
  components.push({
    name: 'short_form_fit',
    contribution: fitsShortForm ? AFFILIATE_TARGETING_WEIGHTS.shortFormFit : 0,
    maxContribution: AFFILIATE_TARGETING_WEIGHTS.shortFormFit,
    reason: fitsShortForm
      ? 'Segment targets short_video format'
      : 'Segment does not target short_video format',
  });

  const marketEval = computeMarketAlignment(segment, input.market, scopedMetrics);
  components.push({
    name: 'market_alignment',
    contribution: round6(marketEval.ratio * AFFILIATE_TARGETING_WEIGHTS.marketAlignment),
    maxContribution: AFFILIATE_TARGETING_WEIGHTS.marketAlignment,
    reason: marketEval.reason,
  });

  const hookEval = computeHookRetentionFit(
    input.hookDurationSec,
    input.expectedRetentionRate,
    profile,
  );
  components.push({
    name: 'hook_retention_fit',
    contribution: round6(hookEval.ratio * AFFILIATE_TARGETING_WEIGHTS.hookRetentionFit),
    maxContribution: AFFILIATE_TARGETING_WEIGHTS.hookRetentionFit,
    reason: hookEval.reason,
  });

  const engagementRatio = scopedMetrics
    ? clamp01((scopedMetrics.engagementRate / 0.1) * profile.affiliateRpmMultiplier)
    : 0;
  components.push({
    name: 'engagement_yield',
    contribution: round6(engagementRatio * AFFILIATE_TARGETING_WEIGHTS.engagementYield),
    maxContribution: AFFILIATE_TARGETING_WEIGHTS.engagementYield,
    reason: scopedMetrics
      ? `${(scopedMetrics.engagementRate * 100).toFixed(1)}% engagement × ${profile.affiliateRpmMultiplier}x ${profile.code} RPM`
      : `No ${input.channel} metrics for workspace`,
  });

  const score = round6(components.reduce((sum, c) => sum + c.contribution, 0));

  return {
    segment,
    channel: input.channel,
    market: input.market,
    ctaStyle: input.ctaStyle,
    score,
    components,
  };
}

/**
 * Rank segments for short-form affiliate targeting.
 * Enforces strict tenant isolation: segments from other workspaces are excluded.
 */
export function rankAffiliateSegments(
  segments: readonly AudienceSegment[],
  input: AffiliateTargetingInput,
  metricsByPlatform?: Partial<Record<AffiliateShortFormChannel, AudienceMetrics>>,
): RankedAffiliateSegment[] {
  const tenantSegments = segments.filter((s) => s.workspaceId === input.workspaceId);
  const channelMetrics = metricsByPlatform?.[input.channel];

  const ranked = tenantSegments.map((segment) =>
    scoreAffiliateMarketFit(segment, input, channelMetrics),
  );

  ranked.sort((a, b) => b.score - a.score || a.segment.id.localeCompare(b.segment.id));
  return ranked;
}
