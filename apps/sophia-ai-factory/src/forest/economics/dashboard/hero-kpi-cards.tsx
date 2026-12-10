/**
 * Unit Economics Dashboard Submodule: Hero KPI Cards.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/hero-kpi-cards
 */

import React from 'react';
import { TrendingUp, Zap, DollarSign, Cpu } from 'lucide-react';
import type { UnitEconomicsSummary } from '@/seed/types/unit-economics-types';
import {
  formatDashboardCurrencyUsd,
  formatDashboardInteger,
  formatDashboardPercent,
  formatDashboardRatio,
} from './formatters';

interface HeroKpiCardsProps {
  data: UnitEconomicsSummary;
  locale: 'vi' | 'en';
}

function pickLocalized(isVi: boolean, vi: string, en: string): string {
  return isVi ? vi : en;
}

function getThresholdBadgeLabel(
  isHigh: boolean,
  isVi: boolean,
  highLabels: readonly [string, string],
  lowLabels: readonly [string, string],
): string {
  const pair = isHigh ? highLabels : lowLabels;
  return pickLocalized(isVi, pair[0], pair[1]);
}

interface KpiCardItemProps {
  hoverBorderClass: string;
  title: string;
  iconWrapperClass: string;
  icon: React.ReactNode;
  value: string;
  valueColorClass: string;
  badgeClass: string;
  badgeLabel: string;
  footer: React.ReactNode;
}

function KpiCardItem({
  hoverBorderClass,
  title,
  iconWrapperClass,
  icon,
  value,
  valueColorClass,
  badgeClass,
  badgeLabel,
  footer,
}: KpiCardItemProps) {
  return (
    <div className={`bg-surface-container-low border border-outline-variant/25 rounded-2xl p-5 relative overflow-hidden transition-colors ${hoverBorderClass}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface-variant">
          {title}
        </span>
        <div className={`p-2 rounded-xl ${iconWrapperClass}`}>
          {icon}
        </div>
      </div>
      <div className="mt-4 flex items-baseline gap-2 flex-wrap">
        <span className={`font-headline text-3xl font-bold ${valueColorClass} tabular-nums lining-nums`}>
          {value}
        </span>
        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${badgeClass}`}>
          {badgeLabel}
        </span>
      </div>
      <p className="mt-2 font-body text-xs text-on-surface-variant">
        {footer}
      </p>
    </div>
  );
}

export function HeroKpiCards({ data, locale }: HeroKpiCardsProps) {
  const isVi = locale === 'vi';
  const { metrics } = data;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {/* KPI 1: Gross Margin % */}
      <KpiCardItem
        hoverBorderClass="hover:border-primary/40"
        title={pickLocalized(isVi, 'Biên Lợi Nhuận Gộp', 'Platform Gross Margin')}
        iconWrapperClass="bg-primary/10 text-primary"
        icon={<TrendingUp className="w-4 h-4" aria-hidden="true" />}
        value={formatDashboardPercent(metrics.grossMarginPct, locale)}
        valueColorClass="text-primary"
        badgeClass="bg-primary-container text-on-primary-container"
        badgeLabel={getThresholdBadgeLabel(metrics.grossMarginPct >= 75, isVi, ['Tối Ưu', 'Optimal'], ['Đạt Chuẩn', 'Healthy'])}
        footer={
          <>
            {pickLocalized(isVi, 'Doanh thu:', 'Revenue:')}{' '}
            {formatDashboardCurrencyUsd(metrics.totalRevenueUsd, locale, 2)} |{' '}
            {pickLocalized(isVi, 'Giá vốn:', 'COGS:')}{' '}
            {formatDashboardCurrencyUsd(metrics.totalCogsUsd, locale, 2)}
          </>
        }
      />

      {/* KPI 2: COGS per Video */}
      <KpiCardItem
        hoverBorderClass="hover:border-secondary/40"
        title={pickLocalized(isVi, 'Giá Vốn Mỗi Video', 'COGS Per Video')}
        iconWrapperClass="bg-secondary/10 text-secondary"
        icon={<Zap className="w-4 h-4" aria-hidden="true" />}
        value={formatDashboardCurrencyUsd(metrics.cogsPerVideoUsd, locale, 4)}
        valueColorClass="text-on-surface"
        badgeClass="bg-secondary/15 text-secondary"
        badgeLabel={getThresholdBadgeLabel(metrics.cogsPerVideoUsd < 0.1, isVi, ['Cực Thấp', 'Ultra-Low'], ['Tiêu Chuẩn', 'Standard'])}
        footer={
          <>
            {pickLocalized(isVi, 'Tổng sản lượng:', 'Total Completed:')}{' '}
            {formatDashboardInteger(data.totalVideosCompleted, locale)}{' '}
            {pickLocalized(isVi, 'video', 'videos')}
          </>
        }
      />

      {/* KPI 3: LTV:CAC Ratio */}
      <KpiCardItem
        hoverBorderClass="hover:border-tertiary/40"
        title={pickLocalized(isVi, 'Tỷ Lệ LTV : CAC', 'LTV : CAC Ratio')}
        iconWrapperClass="bg-tertiary/10 text-tertiary"
        icon={<DollarSign className="w-4 h-4" aria-hidden="true" />}
        value={formatDashboardRatio(metrics.ltvCacRatio, locale)}
        valueColorClass="text-on-surface"
        badgeClass="bg-tertiary/15 text-tertiary"
        badgeLabel={getThresholdBadgeLabel(metrics.ltvCacRatio >= 3.0, isVi, ['Xuất Sắc', 'Outstanding'], ['Theo Mục Tiêu', 'Target'])}
        footer={
          <>
            LTV: {formatDashboardCurrencyUsd(metrics.ltvUsd, locale, 2)} | CAC:{' '}
            {formatDashboardCurrencyUsd(metrics.cacUsd, locale, 2)}
          </>
        }
      />

      {/* KPI 4: Mekong GPU Edge Savings */}
      <KpiCardItem
        hoverBorderClass="hover:border-primary/40"
        title={pickLocalized(isVi, 'Tiết Kiệm Mekong GPU', 'Mekong GPU Savings')}
        iconWrapperClass="bg-primary/10 text-primary"
        icon={<Cpu className="w-4 h-4" aria-hidden="true" />}
        value={formatDashboardCurrencyUsd(data.edgeNodeSavingsUsd, locale, 2)}
        valueColorClass="text-on-surface"
        badgeClass="bg-surface-container-high text-on-surface-variant"
        badgeLabel={`${formatDashboardInteger(data.activeEdgeNodes, locale)} ${pickLocalized(isVi, 'Nút Hoạt Động', 'Nodes Active')}`}
        footer={pickLocalized(
          isVi,
          'Chi phí biên: 0,00 USD trên nút biên nội bộ',
          'Marginal Cost: $0.00 unmetered local edge',
        )}
      />
    </div>
  );
}
