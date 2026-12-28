/**
 * Monetization Dashboard — server component
 * Fetches /api/monetization data and renders summary cards, channel table, and attribution.
 */

export const dynamic = 'force-dynamic';

import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { resolveOrgId } from '@/seed/auth/workspace-access';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { getWorkspaceROI, getTopROIChannels, type ROIAggregate } from '@/tree/roi';
import { aggregateRevenueAttribution } from '@/forest/analytics/queries/revenue-attribution';
import { getDynamicMultiplier } from '@/land/billing/dynamic-pricing-config';
import { VIDEO_MCU_COSTS } from '@/land/billing/video-mcu-cost-config';
import { ChannelTable } from './channel-table';
import {
  DashboardSubnavPills,
  MONETIZATION_SUBNAV_ITEMS,
} from '@/forest/dashboard/dashboard-subnav-pills';
import {
  createEmptyOpcWorkspaceSummary,
  loadOpcWorkspaceSummary,
  type OpcWorkspaceSummary,
} from '@/forest/b2b-vault/opc-workspace-summary';
import { OpcFiveStageAutopilotRail } from '@/components/opc/opc-five-stage-autopilot-rail';
import { OpcOwnedB2bVaultSection } from '@/components/opc/opc-owned-b2b-vault-section';
import { U28ScreenSwitch } from '@/components/stitch/v2/u28/u28-screen-switch';
import type {
  U28ChannelSummary,
  U28Locale,
  U28Metrics,
} from '@/components/stitch/v2/u28/u28-contract';

export interface MonetizationData {
  aggregate: {
    totalRevenueCents: number;
    totalCostCents: number;
    roi: number;
    unitCount: number;
    avgRevenuePerUnit: number;
    avgCostPerUnit: number;
  };
  topChannels: Array<{
    channel: string | null;
    totalRevenueCents: number;
    totalCostCents: number;
    roi: number;
    unitCount: number;
  }>;
  revenueAttribution: Array<{
    channel: string;
    network: string;
    revenueCents: number;
    costCents: number;
    roi: number;
    clicks: number;
    conversions: number;
  }>;
  dynamicPricing: {
    tier: string;
    baseCostMCU: number;
    adjustedCostMCU: number;
    multiplier: number;
  };
}

interface MonetizationPageProps {
  params?: Promise<{ locale?: string }>;
}

function formatUsdCents(cents: number, numberLocale: 'vi-VN' | 'en-US'): string {
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

function formatRoiPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

function buildU28ViewModel(
  data: MonetizationData,
  locale: U28Locale,
  numberLocale: 'vi-VN' | 'en-US',
): { metrics: U28Metrics; topChannels: U28ChannelSummary[] } {
  const totalFlowCents = data.aggregate.totalRevenueCents + data.aggregate.totalCostCents;
  const revenueProgressPercent =
    totalFlowCents > 0
      ? Math.min(100, Math.round((data.aggregate.totalRevenueCents / totalFlowCents) * 100))
      : 0;
  const costRatioPercent =
    totalFlowCents > 0
      ? Math.min(100, Math.round((data.aggregate.totalCostCents / totalFlowCents) * 100))
      : 0;
  const netProfitCents = data.aggregate.totalRevenueCents - data.aggregate.totalCostCents;

  const metrics: U28Metrics = {
    totalRevenueCents: data.aggregate.totalRevenueCents,
    totalCostCents: data.aggregate.totalCostCents,
    netProfitCents,
    roi: data.aggregate.roi,
    unitCount: data.aggregate.unitCount,
    totalRevenueFormatted: formatUsdCents(data.aggregate.totalRevenueCents, numberLocale),
    totalCostFormatted: formatUsdCents(data.aggregate.totalCostCents, numberLocale),
    netProfitFormatted: formatUsdCents(netProfitCents, numberLocale),
    avgRevenueFormatted: formatUsdCents(data.aggregate.avgRevenuePerUnit, numberLocale),
    avgCostFormatted: formatUsdCents(data.aggregate.avgCostPerUnit, numberLocale),
    roiFormatted: formatRoiPercent(data.aggregate.roi),
    unitCountFormatted: new Intl.NumberFormat(numberLocale).format(data.aggregate.unitCount),
    revenueProgressPercent,
    costRatioPercent,
    tier: data.dynamicPricing.tier,
    baseCostMCU: data.dynamicPricing.baseCostMCU,
    adjustedCostMCU: data.dynamicPricing.adjustedCostMCU,
    multiplier: data.dynamicPricing.multiplier,
    topChannelCount: data.topChannels.length,
    attributionCount: data.revenueAttribution.length,
    hasFinancialData:
      data.aggregate.totalRevenueCents > 0 ||
      data.aggregate.totalCostCents > 0 ||
      data.aggregate.unitCount > 0,
  };

  const directLabel = locale === 'vi' ? 'Trực tiếp' : 'Direct';
  const totalTopRevenueCents = data.topChannels.reduce(
    (acc, ch) => acc + Math.max(0, ch.totalRevenueCents),
    0,
  );
  const topChannels: U28ChannelSummary[] = data.topChannels.map((ch) => ({
    channel: ch.channel && ch.channel.trim().length > 0 ? ch.channel.trim() : directLabel,
    revenueFormatted: formatUsdCents(ch.totalRevenueCents, numberLocale),
    costFormatted: formatUsdCents(ch.totalCostCents, numberLocale),
    roiFormatted: formatRoiPercent(ch.roi),
    unitCount: ch.unitCount,
    revenueSharePercent:
      totalTopRevenueCents > 0
        ? Math.min(100, Math.round((Math.max(0, ch.totalRevenueCents) / totalTopRevenueCents) * 100))
        : 0,
  }));

  return { metrics, topChannels };
}

export default async function MonetizationPage(props?: MonetizationPageProps) {
  const resolvedParams = props?.params ? await props.params : undefined;
  const locale: U28Locale = resolvedParams?.locale === 'en' ? 'en' : 'vi';
  const numberLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const t = await getTranslations({ locale, namespace: 'monetization' });

  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <p role="alert" className="text-sm text-destructive">{t('loading')}</p>
      </div>
    );
  }

  const pageHeader = (
    <header className="mb-6">
      <h1 className="text-2xl font-bold text-foreground">{t('pageTitle')}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t('pageDescription')}</p>
    </header>
  );

  const db = await getD1();
  if (!db) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        {pageHeader}
        <div
          role="alert"
          className="rounded-2xl border border-destructive/35 bg-[var(--error-container)] p-4 text-sm text-[var(--on-error-container)]"
        >
          {t('dependencyUnavailable')}
        </div>
      </div>
    );
  }

  const workspaceId = await resolveOrgId(user.id, db);

  if (!workspaceId) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        {pageHeader}
        <div
          role="status"
          className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground"
        >
          {t('workspaceUnavailable')}
        </div>
      </div>
    );
  }

  let data: MonetizationData | null = null;
  let vaultSummary: OpcWorkspaceSummary = createEmptyOpcWorkspaceSummary();
  let error: string | null = null;

  try {
    const [roi, topChannels, revenueAttribution, tier, loadedVault] = await Promise.all([
      getWorkspaceROI(workspaceId),
      getTopROIChannels(workspaceId, 5),
      aggregateRevenueAttribution(workspaceId),
      resolveUserTier(user.id),
      loadOpcWorkspaceSummary(db, {
        userId: user.id,
        userRole: (user as { role?: string | null }).role ?? null,
        workspaceId,
      }),
    ]);
    vaultSummary = loadedVault;

    const roiData: ROIAggregate = roi ?? {
      workspaceId,
      totalRevenueCents: 0,
      totalCostCents: 0,
      roi: 0,
      unitCount: 0,
      avgRevenuePerUnit: 0,
      avgCostPerUnit: 0,
    };

    const multiplier = getDynamicMultiplier(tier, roiData.unitCount);
    const baseCostMCU = VIDEO_MCU_COSTS.VIDEO_CREATE;
    const adjustedCostMCU = Math.round(baseCostMCU * multiplier);

    data = {
      aggregate: {
        totalRevenueCents: roiData.totalRevenueCents,
        totalCostCents: roiData.totalCostCents,
        roi: roiData.roi,
        unitCount: roiData.unitCount,
        avgRevenuePerUnit: roiData.avgRevenuePerUnit,
        avgCostPerUnit: roiData.avgCostPerUnit,
      },
      topChannels: topChannels.map((c) => ({
        channel: c.channel ?? null,
        totalRevenueCents: c.totalRevenueCents,
        totalCostCents: c.totalCostCents,
        roi: c.roi,
        unitCount: c.unitCount,
      })),
      revenueAttribution,
      dynamicPricing: {
        tier,
        baseCostMCU,
        adjustedCostMCU,
        multiplier,
      },
    };
  } catch {
    error = t('fetchError');
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        {pageHeader}
        {error ? (
          <div
            role="alert"
            className="rounded-2xl border border-destructive/35 bg-[var(--error-container)] p-4 text-sm text-[var(--on-error-container)]"
          >
            {error}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        )}
      </div>
    );
  }

  const { metrics, topChannels } = buildU28ViewModel(data, locale, numberLocale);

  const channelTableSlot = (
    <ChannelTable
      topChannels={data.topChannels}
      revenueAttribution={data.revenueAttribution}
      locale={locale}
      t={(k) => t(k)}
    />
  );

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
        <OpcFiveStageAutopilotRail locale={locale} activeStage={5} />
      </div>
      <DashboardSubnavPills
        items={MONETIZATION_SUBNAV_ITEMS}
        activeId="monetization"
        isVi={locale === 'vi'}
        ariaLabelVi="Điều hướng doanh thu & hoa hồng"
        ariaLabelEn="Monetization & affiliate navigation"
      />
      <OpcOwnedB2bVaultSection locale={locale} summary={vaultSummary} />
      <U28ScreenSwitch
        locale={locale}
        title={t('pageTitle')}
        subtitle={t('pageDescription')}
        metrics={metrics}
        topChannels={topChannels}
        summaryCardsSlot={null}
        channelTableSlot={channelTableSlot}
        userName={user.full_name || user.email || undefined}
        embeddedInShell
      />
    </div>
  );
}
