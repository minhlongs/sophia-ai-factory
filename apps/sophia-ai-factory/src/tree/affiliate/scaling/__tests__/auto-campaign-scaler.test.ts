import { describe, it, expect } from 'vitest';
import {
  evaluateCampaignScaling,
  type CampaignPerformanceMetrics,
} from '../auto-campaign-scaler';

describe('Auto Campaign Scaler & Frequency Manager', () => {
  it('identifies winning hooks and triggers aggressive scaling', () => {
    const winnerMetrics: CampaignPerformanceMetrics = {
      campaignId: 'camp_win_1',
      hookName: 'AI replaces Developers in 2026',
      niche: 'saas_global',
      impressions: 10000,
      clicks: 800, // 8% CTR
      conversions: 40, // 5% CVR
      totalEarningsCents: 80000, // EPC = 100 cents = $1.00
      totalCostCents: 20000,
      observedWindowHours: 72,
      scalingPermissionGranted: true,
      publishedVideosCount: 2,
    };

    const decision = evaluateCampaignScaling(winnerMetrics);

    expect(decision.action).toBe('SCALE_AGGRESSIVE');
    expect(decision.recommendedDailyVideos).toBe(4);
    expect(decision.ctrPercent).toBe(8);
    expect(decision.cvrPercent).toBe(5);
  });

  it('does NOT scale a high-CTR hook with negative contribution or unknown cost', () => {
    const highCtr: CampaignPerformanceMetrics = {
      campaignId: 'camp_negative', hookName: 'Viral but loss-making', niche: 'saas_global',
      impressions: 10000, clicks: 800, conversions: 40, totalEarningsCents: 80000,
      totalCostCents: 120000, observedWindowHours: 72, scalingPermissionGranted: true,
      publishedVideosCount: 2,
    };
    const negative = evaluateCampaignScaling(highCtr);
    expect(negative.contributionCents).toBe(-40000);
    expect(negative.action).toBe('MAINTAIN_STEADY');

    const unknownCost = evaluateCampaignScaling({ ...highCtr, totalCostCents: undefined });
    expect(unknownCost.costKnown).toBe(false);
    expect(unknownCost.action).toBe('MAINTAIN_STEADY');

    const noPermission = evaluateCampaignScaling({ ...highCtr, scalingPermissionGranted: false });
    expect(noPermission.action).toBe('MAINTAIN_STEADY');
  });

  it('prunes poor performing hooks with no conversions', () => {
    const loserMetrics: CampaignPerformanceMetrics = {
      campaignId: 'camp_lose_1',
      hookName: 'Boring Product Announcement',
      niche: 'ecommerce_tiktok',
      impressions: 2000,
      clicks: 60, // 60 clicks
      conversions: 0, // 0 conversions
      totalEarningsCents: 0,
      publishedVideosCount: 5,
    };

    const decision = evaluateCampaignScaling(loserMetrics);

    expect(decision.action).toBe('KILL_PRUNE');
    expect(decision.recommendedDailyVideos).toBe(0);
    expect(decision.reason).toContain('Hiệu quả kém');
  });

  it('maintains steady pace when sample size is low', () => {
    const lowSampleMetrics: CampaignPerformanceMetrics = {
      campaignId: 'camp_new_1',
      hookName: 'New Angle Test',
      niche: 'crypto_global',
      impressions: 50,
      clicks: 2,
      conversions: 0,
      totalEarningsCents: 0,
      publishedVideosCount: 1,
    };

    const decision = evaluateCampaignScaling(lowSampleMetrics);

    expect(decision.action).toBe('MAINTAIN_STEADY');
    expect(decision.recommendedDailyVideos).toBe(1);
    expect(decision.reason).toContain('Sample size < 100');
  });

  it('scales low-CTR/low-absolute-EPC niche when contribution > 0 and EPC >= 1.5x break-even', () => {
    const nicheWinner: CampaignPerformanceMetrics = {
      campaignId: 'camp_niche_econ',
      hookName: 'Quiet B2B Workflow Demo',
      niche: 'ecommerce_tiktok',
      impressions: 10000,
      clicks: 150, // 1.5% CTR (below old hardcoded 5%)
      conversions: 2, // 1.33% CVR (below old hardcoded 2%)
      totalEarningsCents: 4500, // EPC = 30 cents (below old hardcoded 50)
      totalCostCents: 2250, // break-even EPC = 15 cents -> 1.5x = 22.5 <= 30
      observedWindowHours: 48,
      scalingPermissionGranted: true,
      publishedVideosCount: 3,
    };

    const decision = evaluateCampaignScaling(nicheWinner);

    expect(decision.action).toBe('SCALE_AGGRESSIVE');
    expect(decision.contributionCents).toBe(2250);
    expect(decision.breakEvenEpcCents).toBe(15);
    expect(decision.recommendedDailyVideos).toBe(4);
  });

  it('holds steady when contribution > 0 but EPC is below 1.5x break-even EPC', () => {
    const thinMargin: CampaignPerformanceMetrics = {
      campaignId: 'camp_thin_margin',
      hookName: 'Thin Margin Offer',
      niche: 'saas_global',
      impressions: 5000,
      clicks: 200,
      conversions: 10,
      totalEarningsCents: 5600, // EPC = 28 cents
      totalCostCents: 4000, // break-even EPC = 20 cents -> 1.5x = 30 > 28
      observedWindowHours: 48,
      scalingPermissionGranted: true,
      publishedVideosCount: 2,
    };

    const decision = evaluateCampaignScaling(thinMargin);

    expect(decision.action).toBe('MAINTAIN_STEADY');
    expect(decision.contributionCents).toBe(1600);
    expect(decision.breakEvenEpcCents).toBe(20);
    expect(decision.reason).toContain('1.5x');
  });

  it('honors explicit breakEvenEpcCents and contributionCents overrides', () => {
    const explicit: CampaignPerformanceMetrics = {
      campaignId: 'camp_explicit',
      hookName: 'Explicit Unit Economics',
      niche: 'crypto_global',
      impressions: 1000,
      clicks: 100,
      conversions: 5,
      totalEarningsCents: 6000, // EPC = 60 cents
      breakEvenEpcCents: 35, // 1.5 * 35 = 52.5 <= 60
      contributionCents: 2500,
      observedWindowHours: 36,
      scalingPermissionGranted: true,
      publishedVideosCount: 2,
    };

    const decision = evaluateCampaignScaling(explicit);
    expect(decision.action).toBe('SCALE_AGGRESSIVE');
    expect(decision.breakEvenEpcCents).toBe(35);
    expect(decision.contributionCents).toBe(2500);
  });

  it('does NOT scale when clicks === 0 or EPC === 0 even with breakEvenEpcCents === 0', () => {
    const zeroClick: CampaignPerformanceMetrics = {
      campaignId: 'camp_zero_click',
      hookName: 'Zero Click Organic',
      niche: 'saas_global',
      impressions: 1000,
      clicks: 0,
      conversions: 0,
      totalEarningsCents: 0,
      totalCostCents: 0,
      breakEvenEpcCents: 0,
      contributionCents: 100,
      observedWindowHours: 72,
      scalingPermissionGranted: true,
      publishedVideosCount: 2,
    };

    const decision = evaluateCampaignScaling(zeroClick);
    expect(decision.action).not.toBe('SCALE_AGGRESSIVE');

    const zeroEpc: CampaignPerformanceMetrics = {
      ...zeroClick,
      clicks: 20,
      conversions: 1,
      totalEarningsCents: 0,
    };
    const zeroEpcDecision = evaluateCampaignScaling(zeroEpc);
    expect(zeroEpcDecision.action).toBe('MAINTAIN_STEADY');
  });
});
