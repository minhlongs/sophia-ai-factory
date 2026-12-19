/**
 * Unit Tests for Wave 2 P1 Sun Tzu Strategy Engines:
 * - Tác Chiến Capital Ladder (`capital-ladder.ts`)
 * - Hư Thực Channel Router (`hu-thuc-channel-router.ts`)
 * - Cửu Biến Stop-Loss & 200-View Jail Detector (`cuu-bien-stop-loss.ts`)
 *
 * @module tree/strategy/__tests__/sun-tzu-p1-engines.test
 */

import { describe, it, expect } from 'vitest';
import {
  evaluateCapitalTier,
  TIER_0_SCOUT_COST_USD,
  TIER_1_PROBE_MIN_COST_USD,
  TIER_1_PROBE_MAX_COST_USD,
  TIER_1_MAX_PROBE_VIDEOS_72H,
  DEFAULT_TIER_2_VIDEO_COST_USD,
} from '../capital-ladder';
import {
  routeChannelStrategy,
  classifyChannelStrategy,
  buildSearchIntentTitleTemplates,
  MIN_COLD_FYP_COMMISSION_USD,
} from '../hu-thuc-channel-router';
import {
  classifyDistributionHealth,
  evaluateStopLoss,
  HARD_BYOK_SPEND_CAP_USD,
} from '../cuu-bien-stop-loss';

describe('Tác Chiến Capital Ladder (evaluateCapitalTier)', () => {
  it('starts at TIER_0_SCOUT ($0.005) when scout has not passed', () => {
    const decision = evaluateCapitalTier({});
    expect(decision.recommendedTier).toBe('TIER_0_SCOUT');
    expect(decision.canProduce).toBe(true);
    expect(decision.estimatedCostUsdRange).toEqual({
      min: TIER_0_SCOUT_COST_USD,
      max: TIER_0_SCOUT_COST_USD,
    });
    expect(decision.promoted).toBe(false);
    expect(decision.overrideAudited).toBe(false);
    expect(decision.reason).toBe('SCOUT_VALIDATION_REQUIRED');
  });

  it('advances from TIER_0_SCOUT to TIER_1_PROBE ($0.03-$0.12) once scout passes', () => {
    const decision = evaluateCapitalTier({
      currentTier: 'TIER_0_SCOUT',
      scoutPassed: true,
      probeVideosIn72h: 1,
    });
    expect(decision.recommendedTier).toBe('TIER_1_PROBE');
    expect(decision.canProduce).toBe(true);
    expect(decision.promoted).toBe(true);
    expect(decision.estimatedCostUsdRange).toEqual({
      min: TIER_1_PROBE_MIN_COST_USD,
      max: TIER_1_PROBE_MAX_COST_USD,
    });
    expect(decision.maxProbeVideosIn72h).toBe(TIER_1_MAX_PROBE_VIDEOS_72H);
    expect(decision.remainingProbeQuota72h).toBe(2);
    expect(decision.reason).toBe('TIER_1_PROBE_ACTIVE');
  });

  it('caps TIER_1_PROBE production at 3 probe videos per 72h', () => {
    const decision = evaluateCapitalTier({
      currentTier: 'TIER_1_PROBE',
      probeVideosIn72h: 3,
      clicks72h: 14,
      conversions: 0,
    });
    expect(decision.recommendedTier).toBe('TIER_1_PROBE');
    expect(decision.canProduce).toBe(false);
    expect(decision.remainingProbeQuota72h).toBe(0);
    expect(decision.reason).toBe('TIER_1_PROBE_72H_CAP_REACHED');
  });

  it('promotes to TIER_2_HEYGEN when clicks72h >= 15', () => {
    const decision = evaluateCapitalTier({
      currentTier: 'TIER_1_PROBE',
      clicks72h: 15,
      conversions: 0,
    });
    expect(decision.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(decision.canProduce).toBe(true);
    expect(decision.promoted).toBe(true);
    expect(decision.overrideAudited).toBe(false);
    expect(decision.reason).toBe('TIER_2_QUALIFIED_CLICKS_72H');
    expect(decision.estimatedCostUsdRange).toEqual({
      min: DEFAULT_TIER_2_VIDEO_COST_USD,
      max: DEFAULT_TIER_2_VIDEO_COST_USD,
    });
  });

  it('promotes to TIER_2_HEYGEN when conversions >= 1', () => {
    const decision = evaluateCapitalTier({
      currentTier: 'TIER_1_PROBE',
      clicks72h: 3,
      conversions: 1,
      tier2VideoCostUsd: 3.5,
    });
    expect(decision.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(decision.promoted).toBe(true);
    expect(decision.overrideAudited).toBe(false);
    expect(decision.reason).toBe('TIER_2_QUALIFIED_CONVERSIONS');
    expect(decision.estimatedCostUsdRange).toEqual({ min: 3.5, max: 3.5 });
  });

  it('promotes to TIER_2_HEYGEN when estimatedEpmvUsd >= 2 * (tier2VideoCostUsd / 1000)', () => {
    // tier2VideoCostUsd = 2.0 => threshold = 2 * (2.0 / 1000) = 0.004
    const below = evaluateCapitalTier({
      currentTier: 'TIER_1_PROBE',
      estimatedEpmvUsd: 0.0039,
      tier2VideoCostUsd: 2.0,
    });
    expect(below.recommendedTier).toBe('TIER_1_PROBE');

    const atThreshold = evaluateCapitalTier({
      currentTier: 'TIER_1_PROBE',
      estimatedEpmvUsd: 0.004,
      tier2VideoCostUsd: 2.0,
    });
    expect(atThreshold.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(atThreshold.promoted).toBe(true);
    expect(atThreshold.reason).toBe('TIER_2_QUALIFIED_EPMV');
  });

  it('honors explicit forceTier2Override with overrideAudited: true', () => {
    const decision = evaluateCapitalTier({
      currentTier: 'TIER_0_SCOUT',
      scoutPassed: false,
      forceTier2Override: true,
      tier2VideoCostUsd: 2.5,
    });
    expect(decision.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(decision.canProduce).toBe(true);
    expect(decision.promoted).toBe(true);
    expect(decision.overrideAudited).toBe(true);
    expect(decision.reason).toBe('EXPLICIT_TIER_2_OVERRIDE');
  });

  it('sanitizes negative and non-finite inputs safely', () => {
    const decision = evaluateCapitalTier({
      currentTier: 'TIER_1_PROBE',
      probeVideosIn72h: -5,
      clicks72h: Number.NaN,
      conversions: Number.NEGATIVE_INFINITY,
      estimatedEpmvUsd: -1,
      tier2VideoCostUsd: -10,
    });
    expect(decision.recommendedTier).toBe('TIER_1_PROBE');
    expect(decision.remainingProbeQuota72h).toBe(3);
  });
});

describe('Hư Thực Channel Router (routeChannelStrategy)', () => {
  it('returns RED warning and recommends SEARCH_HIGH_INTENT when targeting FEED_COLD_FYP with commissionUsd < 25', () => {
    const decision = routeChannelStrategy({
      targetStrategy: 'FEED_COLD_FYP',
      commissionUsd: 18,
    });
    expect(decision.warningLevel).toBe('RED');
    expect(decision.shouldSwitch).toBe(true);
    expect(decision.recommendedStrategy).toBe('SEARCH_HIGH_INTENT');
    expect(decision.reason).toBe('LOW_COMMISSION_COLD_FYP_RISK');
    expect(decision.searchIntentTitleTemplates).toEqual([
      '[Product] vs [Alt] 2026',
      'Honest [Product] Review',
      '[Product] Pricing & Worth It?',
    ]);
  });

  it('interpolates productName, alternativeName, and year into search-intent templates', () => {
    const templates = buildSearchIntentTitleTemplates('Notion AI', 'Obsidian', 2026);
    expect(templates).toEqual([
      'Notion AI vs Obsidian 2026',
      'Honest Notion AI Review',
      'Notion AI Pricing & Worth It?',
    ]);

    const fallbackYear = buildSearchIntentTitleTemplates('  ', '  ', 1999);
    expect(fallbackYear).toEqual([
      '[Product] vs [Alt] 2026',
      'Honest [Product] Review',
      '[Product] Pricing & Worth It?',
    ]);
  });

  it('allows FEED_COLD_FYP with NONE warning when commissionUsd >= 25', () => {
    const decision = routeChannelStrategy({
      targetStrategy: 'FEED_COLD_FYP',
      commissionUsd: MIN_COLD_FYP_COMMISSION_USD,
    });
    expect(decision.warningLevel).toBe('NONE');
    expect(decision.shouldSwitch).toBe(false);
    expect(decision.recommendedStrategy).toBe('FEED_COLD_FYP');
    expect(decision.searchIntentTitleTemplates).toEqual([]);
  });

  it('keeps SEARCH_HIGH_INTENT aligned with templates and NONE warning', () => {
    const decision = routeChannelStrategy({
      targetStrategy: 'SEARCH_HIGH_INTENT',
      commissionUsd: 12,
      productName: 'ClickFunnels',
      alternativeName: 'Systeme.io',
    });
    expect(decision.warningLevel).toBe('NONE');
    expect(decision.shouldSwitch).toBe(false);
    expect(decision.recommendedStrategy).toBe('SEARCH_HIGH_INTENT');
    expect(decision.searchIntentTitleTemplates).toEqual([
      'ClickFunnels vs Systeme.io 2026',
      'Honest ClickFunnels Review',
      'ClickFunnels Pricing & Worth It?',
    ]);
  });

  it('classifies default strategy based on $25 commission threshold', () => {
    expect(classifyChannelStrategy(10)).toBe('SEARCH_HIGH_INTENT');
    expect(classifyChannelStrategy(-5)).toBe('SEARCH_HIGH_INTENT');
    expect(classifyChannelStrategy(Number.NaN)).toBe('SEARCH_HIGH_INTENT');
    expect(classifyChannelStrategy(25)).toBe('FEED_COLD_FYP');
    expect(classifyChannelStrategy(80)).toBe('FEED_COLD_FYP');
  });
});

describe('Cửu Biến Stop-Loss & 200-View Jail Detector', () => {
  describe('classifyDistributionHealth', () => {
    it('classifies views24h < 300 and avgViewPercentage < 50 as HOOK_FAILURE', () => {
      expect(
        classifyDistributionHealth({
          views24h: 180,
          avgViewPercentage: 38,
          engagementRate: 0.02,
          shortsFeedShare: 0.85,
        }),
      ).toBe('HOOK_FAILURE');
    });

    it('classifies views24h < 300 with high retention (>=70%) and engagement (>=5%) as DISTRIBUTION_SUPPRESSION', () => {
      expect(
        classifyDistributionHealth({
          views24h: 210,
          avgViewPercentage: 76,
          engagementRate: 0.06,
          shortsFeedShare: 0.5,
        }),
      ).toBe('DISTRIBUTION_SUPPRESSION');
    });

    it('classifies views24h < 300 with shortsFeedShare === 0 as DISTRIBUTION_SUPPRESSION', () => {
      expect(
        classifyDistributionHealth({
          views24h: 45,
          avgViewPercentage: 30,
          engagementRate: 0.01,
          shortsFeedShare: 0,
        }),
      ).toBe('DISTRIBUTION_SUPPRESSION');
    });

    it('classifies >= 300 views24h or mid-band retention as HEALTHY', () => {
      expect(
        classifyDistributionHealth({
          views24h: 300,
          avgViewPercentage: 30,
          engagementRate: 0.01,
          shortsFeedShare: 0,
        }),
      ).toBe('HEALTHY');

      expect(
        classifyDistributionHealth({
          views24h: 220,
          avgViewPercentage: 62,
          engagementRate: 0.03,
          shortsFeedShare: 0.7,
        }),
      ).toBe('HEALTHY');
    });
  });

  describe('evaluateStopLoss', () => {
    it('triggers PAUSED_DISTRIBUTION_DEAD when consecutiveZeroClickVideos >= 3', () => {
      const decision = evaluateStopLoss({
        consecutiveZeroClickVideos: 3,
        consecutiveSuppressedVideos: 0,
        totalByokSpendUsd: 0.5,
        commissionUsd: 40,
        conversions: 0,
      });
      expect(decision.status).toBe('PAUSED_DISTRIBUTION_DEAD');
      expect(decision.shouldPause).toBe(true);
      expect(decision.reason).toBe('CONSECUTIVE_ZERO_CLICK_VIDEOS');
      expect(decision.pivotOptions).toHaveLength(3);
    });

    it('triggers PAUSED_DISTRIBUTION_DEAD when consecutiveSuppressedVideos >= 3', () => {
      const decision = evaluateStopLoss({
        consecutiveZeroClickVideos: 1,
        consecutiveSuppressedVideos: 3,
        totalByokSpendUsd: 0.5,
        commissionUsd: 40,
        conversions: 0,
      });
      expect(decision.status).toBe('PAUSED_DISTRIBUTION_DEAD');
      expect(decision.shouldPause).toBe(true);
      expect(decision.reason).toBe('CONSECUTIVE_DISTRIBUTION_SUPPRESSION');
      expect(decision.pivotOptions).toHaveLength(3);
    });

    it('triggers PAUSED_STOP_LOSS when spend exceeds min(10, 1.5 * commissionUsd) with 0 conversions', () => {
      // Low commission ($4): cap = min(10, 6) = $6
      const lowComm = evaluateStopLoss({
        consecutiveZeroClickVideos: 1,
        consecutiveSuppressedVideos: 0,
        totalByokSpendUsd: 6.01,
        commissionUsd: 4,
        conversions: 0,
      });
      expect(lowComm.status).toBe('PAUSED_STOP_LOSS');
      expect(lowComm.shouldPause).toBe(true);
      expect(lowComm.spendCapUsd).toBe(6);
      expect(lowComm.pivotOptions).toHaveLength(3);

      // High commission ($50): cap = min(10, 75) = $10
      const highComm = evaluateStopLoss({
        consecutiveZeroClickVideos: 0,
        consecutiveSuppressedVideos: 0,
        totalByokSpendUsd: 10.5,
        commissionUsd: 50,
        conversions: 0,
      });
      expect(highComm.status).toBe('PAUSED_STOP_LOSS');
      expect(highComm.spendCapUsd).toBe(HARD_BYOK_SPEND_CAP_USD);
      expect(highComm.pivotOptions).toHaveLength(3);
    });

    it('stays ACTIVE when conversions >= 1 or spend is within cap', () => {
      const withConversion = evaluateStopLoss({
        consecutiveZeroClickVideos: 0,
        consecutiveSuppressedVideos: 0,
        totalByokSpendUsd: 15,
        commissionUsd: 40,
        conversions: 1,
      });
      expect(withConversion.status).toBe('ACTIVE');
      expect(withConversion.shouldPause).toBe(false);
      expect(withConversion.pivotOptions).toEqual([]);

      const withinCap = evaluateStopLoss({
        consecutiveZeroClickVideos: 2,
        consecutiveSuppressedVideos: 2,
        totalByokSpendUsd: 5,
        commissionUsd: 40,
        conversions: 0,
      });
      expect(withinCap.status).toBe('ACTIVE');
      expect(withinCap.shouldPause).toBe(false);
    });
  });
});
