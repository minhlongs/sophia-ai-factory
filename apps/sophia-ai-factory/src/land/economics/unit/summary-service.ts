/**
 * Unit Economics Submodule: Summary Service.
 * Layer: land (Domain service)
 *
 * @module land/economics/unit/summary-service
 */

import { getD1 } from '@/seed/db/client';
import { createLogger } from '@/seed/utils/logger-utility';
import type { D1Database } from '@cloudflare/workers-types';
import type { EconomicsProviderId, LtvCacMetrics } from '@/seed/types/unit-economics-types';
import type {
  ProviderStatsBucket,
  UnitEconomicsDataSource,
  UnitEconomicsSummaryWithProvenance,
} from './types';
import { calculateGrossMarginPct, calculateCogsPerVideo, calculateLtvCac } from './calculators';
import { buildProviderBreakdown, buildProviderCosts } from './provider-cost-aggregator';
import { buildTierEconomics } from './tier-economics-builder';
import {
  queryMediaJobs,
  queryLicenses,
  querySettledRevenue,
  queryAffiliateCommissions,
  queryActiveEdgeNodes,
} from './d1-queries';

const logger = createLogger('land/economics/unit/summary-service');

function createZeroProviderBuckets(): Record<EconomicsProviderId, ProviderStatsBucket> {
  return {
    fal: { jobs: 0, success: 0, costCents: 0, latencyTotal: 0 },
    elevenlabs: { jobs: 0, success: 0, costCents: 0, latencyTotal: 0 },
    openrouter: { jobs: 0, success: 0, costCents: 0, latencyTotal: 0 },
    mekong: { jobs: 0, success: 0, costCents: 0, latencyTotal: 0 },
  };
}

/**
 * Returns an honest zeroed unit economics snapshot when D1 has no records or errors.
 * Never fabricates benchmark revenue or completed video counts.
 */
export function createZeroedUnitEconomicsSummary(
  timeframeDays: number,
  dataSource: Exclude<UnitEconomicsDataSource, 'live_d1'>
): UnitEconomicsSummaryWithProvenance {
  const zeroBuckets = createZeroProviderBuckets();
  return {
    metrics: {
      grossMarginPct: 0,
      totalRevenueUsd: 0,
      totalCogsUsd: 0,
      cogsPerVideoUsd: 0,
      ltvUsd: 0,
      cacUsd: 0,
      ltvCacRatio: 0,
      breakdownByProvider: buildProviderBreakdown(zeroBuckets, 0),
    },
    timeframeDays,
    totalVideosCompleted: 0,
    activePayingCustomers: 0,
    arpuUsd: 0,
    activeEdgeNodes: 0,
    edgeNodeSavingsUsd: 0,
    tierEconomics: buildTierEconomics(
      { BASIC: 0, PREMIUM: 0, ENTERPRISE: 0, MASTER: 0 },
      0
    ),
    providerCosts: [],
    ltvCacMetrics: {
      ltvUsd: 0,
      cacUsd: 0,
      ltvCacRatio: 0,
      arpuUsd: 0,
      estimatedMonthlyChurnPct: 0,
      estimatedPaybackPeriodMonths: 0,
      affiliateCommissionCogsUsd: 0,
      directPromoDiscountCogsUsd: 0,
      organicPaidCustomers: 0,
      affiliateAcquiredCustomers: 0,
    },
    trends: [],
    generatedAt: new Date().toISOString(),
    dataSource,
  };
}

/**
 * Aggregates real-time unit economics across Cloudflare D1 tables.
 * Never throws: returns an explicit `dataSource` provenance marker on every path.
 */
export async function getUnitEconomicsSummary(
  timeframeDays = 30,
  dbOverride?: D1Database
): Promise<UnitEconomicsSummaryWithProvenance> {
  const db = dbOverride !== undefined ? dbOverride : await getD1();

  if (!db) {
    logger.warn('UNIT_ECONOMICS_D1_UNAVAILABLE — returning zeroed d1_error summary');
    return createZeroedUnitEconomicsSummary(timeframeDays, 'd1_error');
  }

  const windowStartSec = Math.floor((Date.now() - timeframeDays * 24 * 60 * 60 * 1000) / 1000);

  try {
    const [mediaJobsResult, licensesResult, settledRevenueUsd, totalCommissionsUsd, activeEdgeNodes] =
      await Promise.all([
        queryMediaJobs(db, windowStartSec),
        queryLicenses(db),
        querySettledRevenue(db),
        queryAffiliateCommissions(db),
        queryActiveEdgeNodes(db),
      ]);

    const { totalVideos, totalMediaJobsCogsCents, providerCounts } = mediaJobsResult;
    const { tierCounts, activeLicenseCount } = licensesResult;

    if (totalVideos === 0 && activeLicenseCount === 0 && settledRevenueUsd === 0) {
      return createZeroedUnitEconomicsSummary(timeframeDays, 'empty_d1');
    }

    const totalRevenueUsd = Number(settledRevenueUsd.toFixed(2));
    const totalCogsUsd = Number((totalMediaJobsCogsCents / 100).toFixed(2));
    const grossMarginPct = calculateGrossMarginPct(totalRevenueUsd, totalCogsUsd);
    const cogsPerVideoUsd = calculateCogsPerVideo(totalCogsUsd, totalVideos);

    const activePayingCustomers = activeLicenseCount;
    const arpuUsd =
      activePayingCustomers > 0
        ? Number((totalRevenueUsd / activePayingCustomers).toFixed(2))
        : 0;

    const churnPct = 5.0;
    const totalAcqSpend = Number(totalCommissionsUsd.toFixed(2));
    const { ltvUsd, cacUsd, ltvCacRatio, paybackMonths } =
      activePayingCustomers > 0
        ? calculateLtvCac({
            arpuUsd,
            grossMarginPct,
            monthlyChurnPct: churnPct,
            totalAcquisitionSpendUsd: totalAcqSpend,
            acquiredCustomersCount: activePayingCustomers,
          })
        : { ltvUsd: 0, cacUsd: 0, ltvCacRatio: 0, paybackMonths: 0 };

    const breakdownByProvider = buildProviderBreakdown(providerCounts, totalMediaJobsCogsCents);
    const providerCosts = buildProviderCosts(providerCounts, totalMediaJobsCogsCents);
    const edgeNodeSavingsUsd = Number((providerCounts.mekong.success * 0.112).toFixed(2));
    const tierEconomics = buildTierEconomics(tierCounts, cogsPerVideoUsd);

    const ltvCacMetrics: LtvCacMetrics = {
      ltvUsd,
      cacUsd,
      ltvCacRatio,
      arpuUsd,
      estimatedMonthlyChurnPct: activePayingCustomers > 0 ? churnPct : 0,
      estimatedPaybackPeriodMonths: paybackMonths,
      affiliateCommissionCogsUsd: totalCommissionsUsd,
      directPromoDiscountCogsUsd: 0,
      organicPaidCustomers: Math.round(activePayingCustomers * 0.7),
      affiliateAcquiredCustomers: Math.max(0, activePayingCustomers - Math.round(activePayingCustomers * 0.7)),
    };

    return {
      metrics: {
        grossMarginPct,
        totalRevenueUsd,
        totalCogsUsd,
        cogsPerVideoUsd,
        ltvUsd,
        cacUsd,
        ltvCacRatio,
        breakdownByProvider,
      },
      timeframeDays,
      totalVideosCompleted: totalVideos,
      activePayingCustomers,
      arpuUsd,
      activeEdgeNodes,
      edgeNodeSavingsUsd,
      tierEconomics,
      providerCosts,
      ltvCacMetrics,
      trends: [],
      generatedAt: new Date().toISOString(),
      dataSource: 'live_d1',
    };
  } catch (err) {
    logger.error('UNIT_ECONOMICS_SERVICE_ERROR', { error: String(err) });
    return createZeroedUnitEconomicsSummary(timeframeDays, 'd1_error');
  }
}
