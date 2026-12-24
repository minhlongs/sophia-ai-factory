import React from 'react';
import type { Metadata } from 'next';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import {
  getArbitrageMetrics,
  type ArbitrageDashboardMetrics,
} from '@/land/growth/arbitrage-coordinator';
import {
  ArbitrageCard,
  type ArbitrageMetricsData,
  type ArbitragePlatformRow,
} from '@/components/growth/arbitrage-card';
import {
  loadArbitrageComputeTelemetry,
  type ArbitrageComputeTelemetry,
} from './arbitrage-telemetry';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale === 'vi';

  return {
    title: isVi
      ? 'Chênh lệch Lan truyền & Chi phí Tính toán | Sophia AI Factory'
      : 'Cross-Platform Virality & Compute Arbitrage | Sophia AI Factory',
    description: isVi
      ? 'Hệ thống tự động hóa tối ưu hóa tiếp cận đa nền tảng TikTok, YouTube Shorts, IG Reels và điều phối tính toán ngoài giờ cao điểm.'
      : 'Automated reach multiplier across TikTok, YouTube Shorts, and IG Reels with opportunistic off-peak compute arbitrage.',
  };
}

function mapMetricsToCardData(
  metrics: ArbitrageDashboardMetrics,
  telemetry: ArbitrageComputeTelemetry,
): ArbitrageMetricsData {
  const platformMatrix: ArbitragePlatformRow[] = metrics.platformMatrix.map((item) => {
    let name = 'TikTok';
    if (item.platform === 'YOUTUBE_SHORTS') name = 'YouTube Shorts';
    if (item.platform === 'INSTAGRAM_REELS') name = 'Instagram Reels';

    return {
      platform: item.platform,
      name,
      governingMetric: item.governingMetric,
      calculatedScore: item.calculatedScore,
      hookMutation: item.hookMutation,
      status: item.status === 'OPTIMIZED' ? 'Optimized' : 'Queued',
    };
  });

  return {
    reachLiftPercentage: metrics.reachLiftPercentage,
    computeSavingsUsd: metrics.totalComputeSavingsUsd,
    activeHookDivergenceJsd: metrics.activeHookDivergenceJsd,
    shadowbanAvoidanceRate: metrics.shadowbanAvoidanceRate * 100,
    platformMatrix,
    computeHud: {
      regime: metrics.computeRegime === 'OFF_PEAK_QUEUE' ? 'OFF-PEAK QUEUE' : metrics.computeRegime,
      regimeDescription: telemetry.regimeDescription,
      heygenDispatched: telemetry.heygenDispatched,
      heygenCapacityPercent: telemetry.heygenCapacityPercent,
      didDispatched: telemetry.didDispatched,
      didCapacityPercent: telemetry.didCapacityPercent,
      circuitBreakerStatus: telemetry.circuitBreakerStatus,
    },
  };
}

export default async function ArbitrageDashboardPage({ params }: PageProps) {
  const { locale } = await params;
  const resolvedLocale = locale === 'vi' ? 'vi' : 'en';
  const user = await getCurrentUser();

  const tenantId = user?.id ?? 'default-tenant';
  const [metricsResult, telemetry] = await Promise.all([
    getArbitrageMetrics(tenantId),
    loadArbitrageComputeTelemetry(user?.id ?? null, resolvedLocale),
  ]);

  const cardData = metricsResult.ok
    ? mapMetricsToCardData(metricsResult.value, telemetry)
    : {
        reachLiftPercentage: 0,
        computeSavingsUsd: 0,
        activeHookDivergenceJsd: 0,
        shadowbanAvoidanceRate: 0,
        platformMatrix: [],
        computeHud: {
          regimeDescription: telemetry.regimeDescription,
          heygenDispatched: telemetry.heygenDispatched,
          heygenCapacityPercent: telemetry.heygenCapacityPercent,
          didDispatched: telemetry.didDispatched,
          didCapacityPercent: telemetry.didCapacityPercent,
          circuitBreakerStatus: telemetry.circuitBreakerStatus,
        },
      };

  return (
    <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
      <ArbitrageCard
        data={cardData}
        locale={resolvedLocale}
      />
    </main>
  );
}
