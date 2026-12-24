import { describe, expect, it } from 'vitest';
import {
  buildCampaignWarRoomSummary,
  parseCompactMetric,
} from '../campaign-war-room-summary';

describe('parseCompactMetric', () => {
  it('parses currency, percentages, K/M/B suffixes, and rejects placeholders', () => {
    expect(parseCompactMetric('12.4K')).toBe(12_400);
    expect(parseCompactMetric('$847')).toBe(847);
    expect(parseCompactMetric('$1.2M')).toBe(1_200_000);
    expect(parseCompactMetric('2.5B')).toBe(2_500_000_000);
    expect(parseCompactMetric('3.2%')).toBe(3.2);
    expect(parseCompactMetric('-')).toBeNull();
    expect(parseCompactMetric('N/A')).toBeNull();
    expect(parseCompactMetric(undefined)).toBeNull();
  });
});

describe('buildCampaignWarRoomSummary', () => {
  it('returns GREEN_GO + TIER_2_HEYGEN + NONE channel warning for profitable high-intent YouTube campaign', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_yt_001',
      title: 'Best AI Video Tool Review',
      channel: 'Faceless YouTube',
      channels: ['youtube'],
      viewsText: '12.4K',
      revenueText: '$847',
      ctrText: '3.2%',
      conversions: 10,
    });

    expect(summary.verdict).toBe('GREEN_GO');
    expect(summary.breakEvenViews).not.toBeNull();
    expect(summary.breakEvenViews).toBeGreaterThan(0);
    expect(summary.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(summary.channelWarningLevel).toBe('NONE');
    expect(summary.score).toBeGreaterThanOrEqual(75);
  });

  it('does not treat total revenue as single-order commission when conversions and commissionUsd are absent', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_yt_no_conv',
      title: 'Best AI Video Tool Review',
      channel: 'Faceless YouTube',
      channels: ['youtube'],
      viewsText: '12.4K',
      revenueText: '$847',
      ctrText: '3.2%',
    });

    expect(summary.verdict).not.toBe('GREEN_GO');
    expect(summary.breakEvenViews).toBeNull();
  });

  it('flags RED channel warning for low-commission cold FYP TikTok campaign and prevents GREEN_GO', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_tt_low',
      title: 'Budget Gadget Promo',
      channel: 'TikTok FYP',
      channels: ['tiktok'],
      viewsText: '5K',
      revenueText: '$12',
      ctrText: '2.0%',
      commissionUsd: 12,
      estimatedVideoCostUsd: 0.1,
    });

    expect(summary.channelWarningLevel).toBe('RED');
    expect(summary.verdict).not.toBe('GREEN_GO');
    expect(summary.breakEvenViews).not.toBeNull();
  });

  it('returns INSUFFICIENT_DATA with null breakEvenViews and TIER_0_SCOUT when draft has no real revenue data', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_draft_1',
      title: 'Daily Stoicism',
      channel: 'Motivational',
      channels: [],
      viewsText: '-',
      revenueText: '-',
      ctrText: '-',
    });

    expect(summary.verdict).toBe('INSUFFICIENT_DATA');
    expect(summary.breakEvenViews).toBeNull();
    expect(summary.recommendedTier).toBe('TIER_0_SCOUT');
    expect(summary.channelWarningLevel).toBe('RED');
  });

  it('returns YELLOW_PROBE_ONLY when Miếu Toán score is in marginal range', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_probe_1',
      title: 'SaaS Pricing Comparison',
      channel: 'YouTube Search',
      channels: ['youtube'],
      viewsText: '100',
      revenueText: '-',
      ctrText: '1.5%',
      commissionUsd: 2,
      estimatedVideoCostUsd: 2.0,
      hasByokCap: false,
      clicks72h: 2,
      conversions: 0,
      probeVideosIn72h: 1,
    });

    expect(summary.verdict).toBe('YELLOW_PROBE_ONLY');
    expect(summary.channelWarningLevel).toBe('NONE');
    expect(summary.breakEvenViews).not.toBeNull();
  });

  it('returns TIER_1_PROBE when scout passes on zero-cost probe without Tier 2 clicks or conversions', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_probe_free',
      title: 'Free Probe Script',
      channel: 'YouTube Search',
      channels: ['youtube'],
      viewsText: '100',
      revenueText: '-',
      ctrText: '1.5%',
      commissionUsd: 15,
      estimatedVideoCostUsd: 0,
      clicks72h: 2,
      conversions: 0,
      probeVideosIn72h: 1,
    });

    expect(summary.recommendedTier).toBe('TIER_1_PROBE');
    expect(summary.channelWarningLevel).toBe('NONE');
  });

  it('derives per-conversion commissionUsd by dividing parsedRevenueUsd by conversions when commissionUsd is omitted', () => {
    const multiSale = buildCampaignWarRoomSummary({
      campaignId: 'camp_tt_multi',
      title: 'Low-Ticket Accessories',
      channel: 'TikTok FYP',
      channels: ['tiktok'],
      viewsText: '10K',
      revenueText: '$100',
      ctrText: '2.0%',
      conversions: 10,
      estimatedVideoCostUsd: 0.1,
    });

    // $100 / 10 conversions = $10 per conversion (< $25 cold FYP threshold) -> RED channel warning
    expect(multiSale.channelWarningLevel).toBe('RED');
    expect(multiSale.verdict).not.toBe('GREEN_GO');

    const singleSale = buildCampaignWarRoomSummary({
      campaignId: 'camp_tt_single',
      title: 'High-Ticket Offer',
      channel: 'TikTok FYP',
      channels: ['tiktok'],
      viewsText: '10K',
      revenueText: '$100',
      ctrText: '2.0%',
      conversions: 1,
      estimatedVideoCostUsd: 0.1,
    });

    // $100 / 1 conversion = $100 per conversion (>= $25 cold FYP threshold) -> NONE warning
    expect(singleSale.channelWarningLevel).toBe('NONE');
  });

  it('uses clicksText and conversions directly without multiplying clicks by CVR', () => {
    const summary = buildCampaignWarRoomSummary({
      campaignId: 'camp_clicks_direct',
      title: 'Direct Clicks Campaign',
      channel: 'YouTube Search',
      channels: ['youtube'],
      clicksText: '120',
      revenueText: '$200',
      cvrText: '2.5%',
      conversions: 3,
      estimatedVideoCostUsd: 0.5,
    });

    expect(summary.verdict).toBe('GREEN_GO');
    expect(summary.recommendedTier).toBe('TIER_2_HEYGEN');
    expect(summary.breakEvenViews).not.toBeNull();
  });
});
