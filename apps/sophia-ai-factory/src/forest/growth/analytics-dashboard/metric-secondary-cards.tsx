'use client';

/**
 * @file metric-secondary-cards.tsx
 * @description Secondary milestone metric cards for ARPU and runway velocity.
 * @layer forest
 */

import React from 'react';
import { TrendingUp, Zap } from 'lucide-react';
import type { GrowthAnalyticsSummary } from '@/seed/types/solutions-types';

interface SecondaryMetricCardsProps {
  mrrProgress: GrowthAnalyticsSummary['mrrProgress'];
  isVi: boolean;
}

export function ArpuMetricCard({ mrrProgress, isVi }: SecondaryMetricCardsProps) {
  const arpuFormatted = isVi
    ? `${mrrProgress.arpu.toLocaleString('vi-VN')} USD`
    : `$${mrrProgress.arpu.toLocaleString('en-US')}`;

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-5 relative overflow-hidden group hover:border-outline-variant/50 transition">
      <div className="flex items-center justify-between text-on-surface-variant mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider">
          {isVi ? 'Doanh Thu TB / Khách' : 'Average Revenue (ARPU)'}
        </span>
        <div className="p-2 rounded-xl bg-tertiary/10 text-tertiary">
          <TrendingUp className="w-4 h-4" aria-hidden="true" />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold text-on-surface tracking-tight tabular-nums">
          {arpuFormatted}
        </span>
        <span className="text-sm font-medium text-on-surface-variant">
          / {isVi ? 'tháng' : 'month'}
        </span>
      </div>
      <p className="text-xs text-on-surface-variant mt-4">
        {isVi
          ? 'Tỉ trọng: Starter (199 USD), Growth (399 USD), Premium (799 USD).'
          : 'Weighted across Starter ($199), Growth ($399), Premium ($799).'}
      </p>
      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-tertiary font-medium">
        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isVi ? 'Lợi nhuận gộp biên độ cao' : 'High-margin SaaS profile'}</span>
      </div>
    </div>
  );
}

export function RunwayVelocityMetricCard({ mrrProgress, isVi }: SecondaryMetricCardsProps) {
  const numLocale = isVi ? 'vi-VN' : 'en-US';
  const velocityFormatted = `${mrrProgress.runwayVelocityPct.toLocaleString(numLocale)}%`;

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-5 relative overflow-hidden group hover:border-outline-variant/50 transition flex items-center justify-between">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant block mb-1">
          {isVi ? 'Tốc Độ Cán Đích 5.000 USD' : 'Runway Velocity'}
        </span>
        <div className="text-2xl font-bold text-on-surface tabular-nums">
          {velocityFormatted}
        </div>
        <p className="text-xs text-on-surface-variant mt-1 max-w-[130px]">
          {isVi ? 'Dựa trên tốc độ chuyển đổi 30 ngày qua' : 'Based on 30-day cohort run rate'}
        </p>
      </div>

      <div className="relative w-18 h-18 flex items-center justify-center">
        <svg className="w-18 h-18 transform -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
          <path
            className="text-surface-container-highest"
            strokeWidth="3.5"
            stroke="currentColor"
            fill="none"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          />
          <path
            className="text-secondary transition-all duration-700"
            strokeDasharray={`${Math.min(100, mrrProgress.runwayVelocityPct)}, 100`}
            strokeWidth="3.5"
            strokeLinecap="round"
            stroke="currentColor"
            fill="none"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          />
        </svg>
        <div className="absolute text-[11px] font-bold text-on-surface tabular-nums">
          {velocityFormatted}
        </div>
      </div>
    </div>
  );
}
