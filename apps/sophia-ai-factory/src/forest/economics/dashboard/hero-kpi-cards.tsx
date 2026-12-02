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

export function HeroKpiCards({ data, locale }: HeroKpiCardsProps) {
  const isVi = locale === 'vi';
  const { metrics } = data;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {/* KPI 1: Gross Margin % */}
      <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-5 relative overflow-hidden transition-colors hover:border-primary/40">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface-variant">
            {isVi ? 'Biên Lợi Nhuận Gộp' : 'Platform Gross Margin'}
          </span>
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <TrendingUp className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-4 flex items-baseline gap-2 flex-wrap">
          <span className="font-headline text-3xl font-bold text-primary tabular-nums lining-nums">
            {formatDashboardPercent(metrics.grossMarginPct, locale)}
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container">
            {metrics.grossMarginPct >= 75
              ? isVi
                ? 'Tối Ưu'
                : 'Optimal'
              : isVi
                ? 'Đạt Chuẩn'
                : 'Healthy'}
          </span>
        </div>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {isVi ? 'Doanh thu:' : 'Revenue:'}{' '}
          {formatDashboardCurrencyUsd(metrics.totalRevenueUsd, locale, 2)} |{' '}
          {isVi ? 'Giá vốn:' : 'COGS:'}{' '}
          {formatDashboardCurrencyUsd(metrics.totalCogsUsd, locale, 2)}
        </p>
      </div>

      {/* KPI 2: COGS per Video */}
      <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-5 relative overflow-hidden transition-colors hover:border-secondary/40">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface-variant">
            {isVi ? 'Giá Vốn Mỗi Video' : 'COGS Per Video'}
          </span>
          <div className="p-2 rounded-xl bg-secondary/10 text-secondary">
            <Zap className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-4 flex items-baseline gap-2 flex-wrap">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums lining-nums">
            {formatDashboardCurrencyUsd(metrics.cogsPerVideoUsd, locale, 4)}
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary">
            {metrics.cogsPerVideoUsd < 0.1
              ? isVi
                ? 'Cực Thấp'
                : 'Ultra-Low'
              : isVi
                ? 'Tiêu Chuẩn'
                : 'Standard'}
          </span>
        </div>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {isVi ? 'Tổng sản lượng:' : 'Total Completed:'}{' '}
          {formatDashboardInteger(data.totalVideosCompleted, locale)}{' '}
          {isVi ? 'video' : 'videos'}
        </p>
      </div>

      {/* KPI 3: LTV:CAC Ratio */}
      <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-5 relative overflow-hidden transition-colors hover:border-tertiary/40">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface-variant">
            {isVi ? 'Tỷ Lệ LTV : CAC' : 'LTV : CAC Ratio'}
          </span>
          <div className="p-2 rounded-xl bg-tertiary/10 text-tertiary">
            <DollarSign className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-4 flex items-baseline gap-2 flex-wrap">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums lining-nums">
            {formatDashboardRatio(metrics.ltvCacRatio, locale)}
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-tertiary/15 text-tertiary">
            {metrics.ltvCacRatio >= 3.0
              ? isVi
                ? 'Xuất Sắc'
                : 'Outstanding'
              : isVi
                ? 'Theo Mục Tiêu'
                : 'Target'}
          </span>
        </div>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          LTV: {formatDashboardCurrencyUsd(metrics.ltvUsd, locale, 2)} | CAC:{' '}
          {formatDashboardCurrencyUsd(metrics.cacUsd, locale, 2)}
        </p>
      </div>

      {/* KPI 4: Mekong GPU Edge Savings */}
      <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-5 relative overflow-hidden transition-colors hover:border-primary/40">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-medium uppercase tracking-wider text-on-surface-variant">
            {isVi ? 'Tiết Kiệm Mekong GPU' : 'Mekong GPU Savings'}
          </span>
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <Cpu className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="mt-4 flex items-baseline gap-2 flex-wrap">
          <span className="font-headline text-3xl font-bold text-on-surface tabular-nums lining-nums">
            {formatDashboardCurrencyUsd(data.edgeNodeSavingsUsd, locale, 2)}
          </span>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
            {formatDashboardInteger(data.activeEdgeNodes, locale)}{' '}
            {isVi ? 'Nút Hoạt Động' : 'Nodes Active'}
          </span>
        </div>
        <p className="mt-2 font-body text-xs text-on-surface-variant">
          {isVi
            ? 'Chi phí biên: 0,00 USD trên nút biên nội bộ'
            : 'Marginal Cost: $0.00 unmetered local edge'}
        </p>
      </div>
    </div>
  );
}
