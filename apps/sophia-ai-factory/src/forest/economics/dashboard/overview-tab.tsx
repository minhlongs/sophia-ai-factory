/**
 * Unit Economics Dashboard Submodule: Overview Tab.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/overview-tab
 */

import React from 'react';
import { BarChart3, Sparkles } from 'lucide-react';
import type { UnitEconomicsSummary } from '@/seed/types/unit-economics-types';
import { ArbitrageMatrixCard, MekongEdgeStatusCard } from './overview-sections';
import {
  formatDashboardCurrencyUsd,
  formatDashboardDecimal,
  formatDashboardPercent,
  formatDashboardRatio,
} from './formatters';

interface OverviewTabProps {
  data: UnitEconomicsSummary;
  locale: 'vi' | 'en';
}

export function OverviewTab({ data, locale }: OverviewTabProps) {
  const isVi = locale === 'vi';
  const { metrics, ltvCacMetrics } = data;
  const hasLiveCohortData = data.activePayingCustomers > 0 || metrics.totalRevenueUsd > 0;

  return (
    <div className="space-y-6">
      <ArbitrageMatrixCard locale={locale} />

      {/* Section: LTV : CAC Unit Economics Deep Dive */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6">
          <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2 mb-4">
            <BarChart3 className="w-5 h-5 text-primary" aria-hidden="true" />
            {isVi ? 'Phân Tích Chỉ Số LTV:CAC & Hoàn Vốn' : 'LTV:CAC & Payback Analysis'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
              <span className="font-body text-xs text-on-surface-variant">
                {isVi ? 'Doanh Thu TB (ARPU)' : 'ARPU'}
              </span>
              <div className="font-headline text-xl font-bold text-on-surface tabular-nums lining-nums mt-1">
                {formatDashboardCurrencyUsd(ltvCacMetrics.arpuUsd, locale, 2)}
              </div>
              <span className="font-body text-[11px] text-on-surface-variant">
                {isVi ? '/tháng /khách' : '/mo /client'}
              </span>
            </div>
            <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
              <span className="font-body text-xs text-on-surface-variant">
                {isVi ? 'Tỷ Lệ Rời Bỏ Tháng' : 'Monthly Churn'}
              </span>
              <div className="font-headline text-xl font-bold text-secondary tabular-nums lining-nums mt-1">
                {formatDashboardPercent(ltvCacMetrics.estimatedMonthlyChurnPct, locale)}
              </div>
              <span className="font-body text-[11px] text-on-surface-variant">
                {isVi ? 'ước tính ổn định' : 'estimated stable'}
              </span>
            </div>
            <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
              <span className="font-body text-xs text-on-surface-variant">
                {isVi ? 'Thời Gian Hoàn Vốn' : 'Payback Period'}
              </span>
              <div className="font-headline text-xl font-bold text-primary tabular-nums lining-nums mt-1">
                {formatDashboardDecimal(ltvCacMetrics.estimatedPaybackPeriodMonths, locale, 1)}{' '}
                {isVi ? 'tháng' : 'mo'}
              </div>
              <span className="font-body text-[11px] text-on-surface-variant">
                {isVi ? 'chu kỳ thu hồi vốn' : 'capital recovery'}
              </span>
            </div>
            <div className="p-3.5 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
              <span className="font-body text-xs text-on-surface-variant">
                {isVi ? 'Hoa Hồng Đối Tác' : 'Affiliate CAC'}
              </span>
              <div className="font-headline text-xl font-bold text-tertiary tabular-nums lining-nums mt-1">
                {formatDashboardCurrencyUsd(ltvCacMetrics.affiliateCommissionCogsUsd, locale, 2)}
              </div>
              <span className="font-body text-[11px] text-on-surface-variant">
                {isVi ? 'hoa hồng đã ghi nhận' : 'commission recorded'}
              </span>
            </div>
          </div>

          <div className="mt-5 p-4 rounded-xl bg-primary/5 border border-primary/20 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-xs text-on-surface-variant leading-relaxed">
              {!hasLiveCohortData
                ? isVi
                  ? 'Chưa có khách hàng trả phí hoặc doanh thu quyết toán trong kỳ theo dõi. Phân tích LTV:CAC và chu kỳ hoàn vốn sẽ tự động cập nhật khi phát sinh giao dịch thực tế.'
                  : 'No active paying customers or settled revenue recorded in this window yet. LTV:CAC and payback analysis will populate automatically once live transactions settle.'
                : isVi
                  ? `Tỷ lệ LTV:CAC hiện tại đạt ${formatDashboardRatio(metrics.ltvCacRatio, locale)} với thời gian hoàn vốn ${formatDashboardDecimal(ltvCacMetrics.estimatedPaybackPeriodMonths, locale, 1)} tháng và biên lợi nhuận gộp ${formatDashboardPercent(metrics.grossMarginPct, locale)}.`
                  : `Current LTV:CAC ratio is ${formatDashboardRatio(metrics.ltvCacRatio, locale)} with a ${formatDashboardDecimal(ltvCacMetrics.estimatedPaybackPeriodMonths, locale, 1)}-month payback period and ${formatDashboardPercent(metrics.grossMarginPct, locale)} gross margin.`}
            </p>
          </div>
        </div>

        <MekongEdgeStatusCard
          locale={locale}
          activeEdgeNodes={data.activeEdgeNodes}
          edgeNodeSavingsUsd={data.edgeNodeSavingsUsd}
        />
      </div>
    </div>
  );
}
