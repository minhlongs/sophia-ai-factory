/**
 * Real-Time Growth Analytics Orchestration Service
 *
 * Layer: Land (Domain service & data aggregation, imports seed only)
 * Adheres strictly to the Sophia 4-layer architecture.
 *
 * @module land/growth/analytics-service/growth-analytics-service
 */

import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { ChannelAttributionItem } from '@/seed/types/solutions-types';
import type {
  GrowthAnalyticsDataSource,
  GrowthAnalyticsSummaryWithSource,
} from './types';
import { calculateFunnelStages } from './funnel-calculator';
import { calculateMrrProgress } from './mrr-calculator';
import { fetchStageCounts } from './stage-queries';
import { fetchChannelAttributionData, fetchRecentLeads } from './channel-queries';

function buildZeroChannelAttribution(): ChannelAttributionItem[] {
  return [
    {
      channel: 'viral_videos',
      channelLabelEn: 'Viral Videos (TikTok, Shorts, X)',
      channelLabelVi: 'Video Viral (TikTok, Shorts, X)',
      visitors: 0,
      leads: 0,
      trials: 0,
      paid: 0,
      conversionRatePct: 0,
      mrrContributionUsd: 0,
    },
    {
      channel: 'telegram_bot',
      channelLabelEn: 'Telegram Bot Automated Sales',
      channelLabelVi: 'Bot Telegram Tư Vấn & Chốt Sales',
      visitors: 0,
      leads: 0,
      trials: 0,
      paid: 0,
      conversionRatePct: 0,
      mrrContributionUsd: 0,
    },
    {
      channel: 'programmatic_seo',
      channelLabelEn: 'Programmatic SEO Solutions',
      channelLabelVi: 'Trang Giải Pháp SEO Theo Ngành',
      visitors: 0,
      leads: 0,
      trials: 0,
      paid: 0,
      conversionRatePct: 0,
      mrrContributionUsd: 0,
    },
    {
      channel: 'affiliate_partners',
      channelLabelEn: 'Affiliate Partner Program',
      channelLabelVi: 'Đối Tác Tiếp Thị Liên Kết',
      visitors: 0,
      leads: 0,
      trials: 0,
      paid: 0,
      conversionRatePct: 0,
      mrrContributionUsd: 0,
    },
  ];
}

function buildZeroAnalyticsSummary(
  windowStartMs: number,
  dataSource: GrowthAnalyticsDataSource,
): GrowthAnalyticsSummaryWithSource {
  return {
    fromTimestamp: windowStartMs,
    toTimestamp: Date.now(),
    totalVisitors: 0,
    totalLeads: 0,
    totalTrials: 0,
    totalPaid: 0,
    overallConversionRatePct: 0,
    funnelStages: calculateFunnelStages({
      visitors: 0,
      leads: 0,
      trials: 0,
      paid: 0,
    }),
    mrrProgress: calculateMrrProgress({
      tierCounts: { basic: 0, premium: 0, enterprise: 0, master: 0 },
    }),
    channelAttribution: buildZeroChannelAttribution(),
    recentLeads: [],
    dataSource,
  };
}

/**
 * Fetch real-time growth analytics summary from Cloudflare D1.
 * Gracefully aggregates live tables:
 * - viral_funnel_links & click_events (Visitors)
 * - growth_leads & telegram_leads (Leads)
 * - growth_leads/telegram_leads with demos + videos (Trials)
 * - raas_licenses & payment_events (Paid Customers & MRR)
 *
 * Never throws in financial code; returns truthful zeroed counts with
 * explicit `dataSource` status when D1 is unavailable, errored, or empty.
 */
export async function getGrowthAnalyticsSummary(
  days: number = 30,
): Promise<GrowthAnalyticsSummaryWithSource> {
  const windowStartMs = Date.now() - days * 86400000;

  try {
    const db = await getD1();

    if (!db) {
      logger.warn('[GrowthAnalyticsService] D1 binding unavailable, returning zeroed error summary');
      return buildZeroAnalyticsSummary(windowStartMs, 'd1_error');
    }

    const {
      totalVisitors,
      totalLeads,
      totalTrials,
      totalPaid,
      tierCounts,
    } = await fetchStageCounts(db, windowStartMs);

    if (totalVisitors === 0 && totalLeads === 0 && totalTrials === 0 && totalPaid === 0) {
      return buildZeroAnalyticsSummary(windowStartMs, 'empty_d1');
    }

    const funnelStages = calculateFunnelStages({
      visitors: totalVisitors,
      leads: totalLeads,
      trials: totalTrials,
      paid: totalPaid,
    });

    const mrrProgress = calculateMrrProgress({ tierCounts });

    const rawChannels = await fetchChannelAttributionData(db, windowStartMs);

    const channelAttribution: ChannelAttributionItem[] = rawChannels.map((item) => {
      const crPct = item.visitors > 0 ? Number(((item.paid / item.visitors) * 100).toFixed(2)) : 0;
      const mrrContributionUsd =
        totalPaid > 0 ? Math.round(mrrProgress.currentMrrUsd * (item.paid / totalPaid)) : 0;

      return {
        channel: item.channel,
        channelLabelEn: item.channelLabelEn,
        channelLabelVi: item.channelLabelVi,
        visitors: item.visitors,
        leads: item.leads,
        trials: item.trials,
        paid: item.paid,
        conversionRatePct: crPct,
        mrrContributionUsd,
      };
    });

    const recentLeads = await fetchRecentLeads(db);

    return {
      fromTimestamp: windowStartMs,
      toTimestamp: Date.now(),
      totalVisitors,
      totalLeads,
      totalTrials,
      totalPaid,
      overallConversionRatePct:
        totalVisitors > 0 ? Number(((totalPaid / totalVisitors) * 100).toFixed(2)) : 0,
      funnelStages,
      mrrProgress,
      channelAttribution,
      recentLeads,
      dataSource: 'live_d1',
    };
  } catch (error) {
    logger.error('[GrowthAnalyticsService] Failed to aggregate metrics', { error });
    return buildZeroAnalyticsSummary(windowStartMs, 'd1_error');
  }
}
