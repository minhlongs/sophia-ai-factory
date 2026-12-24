'use client';

/**
 * @file metric-cards.tsx
 * @description Milestone metric cards for MRR, customers, ARPU, and velocity.
 * @layer forest
 */

import React from 'react';
import { DollarSign, Users } from 'lucide-react';
import type { GrowthAnalyticsSummary } from '@/seed/types/solutions-types';
import { ArpuMetricCard, RunwayVelocityMetricCard } from './metric-secondary-cards';

interface MilestoneMetricCardsProps {
  mrrProgress: GrowthAnalyticsSummary['mrrProgress'];
  isVi: boolean;
}

export function MilestoneMetricCards({ mrrProgress, isVi }: MilestoneMetricCardsProps) {
  const numLocale = isVi ? 'vi-VN' : 'en-US';
  const formatUsd = (value: number) =>
    isVi ? `${value.toLocaleString('vi-VN')} USD` : `$${value.toLocaleString('en-US')}`;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
      {/* Metric Card 1: MRR Milestone */}
      <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-5 relative overflow-hidden group hover:border-outline-variant/50 transition">
        <div className="flex items-center justify-between text-on-surface-variant mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            {isVi ? 'Cột Mốc Doanh Thu Định Kỳ' : 'MRR Milestone Goal'}
          </span>
          <div className="p-2 rounded-xl bg-secondary/10 text-secondary">
            <DollarSign className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-on-surface tracking-tight tabular-nums">
            {formatUsd(mrrProgress.currentMrrUsd)}
          </span>
          <span className="text-sm font-medium text-on-surface-variant tabular-nums">
            / {formatUsd(mrrProgress.targetMrrUsd)}
          </span>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-on-surface-variant">{isVi ? 'Tiến độ' : 'Progress'}</span>
            <span className="text-secondary font-semibold tabular-nums">
              {mrrProgress.progressPct.toLocaleString(numLocale)}%
            </span>
          </div>
          <div className="w-full bg-surface-container-highest rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-secondary h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, mrrProgress.progressPct)}%` }}
            />
          </div>
          <div className="text-[11px] text-on-surface-variant flex justify-between pt-1 tabular-nums">
            <span>
              {isVi ? 'Còn thiếu:' : 'Remaining gap:'} {formatUsd(mrrProgress.gapToTargetUsd)}
            </span>
            <span>{isVi ? 'Mục tiêu: 5.000 USD' : 'Target: $5K'}</span>
          </div>
        </div>
      </div>

      {/* Metric Card 2: 10 Paying Customers Milestone */}
      <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-5 relative overflow-hidden group hover:border-outline-variant/50 transition">
        <div className="flex items-center justify-between text-on-surface-variant mb-2">
          <span className="text-xs font-semibold uppercase tracking-wider">
            {isVi ? 'Mục Tiêu 10 Khách Trả Phí' : 'First 10 Customers'}
          </span>
          <div className="p-2 rounded-xl bg-primary-container text-on-primary-container">
            <Users className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-on-surface tracking-tight tabular-nums">
            {mrrProgress.currentPayingCustomers.toLocaleString(numLocale)}
          </span>
          <span className="text-sm font-medium text-on-surface-variant tabular-nums">
            / {mrrProgress.targetPayingCustomers.toLocaleString(numLocale)}{' '}
            {isVi ? 'khách' : 'active'}
          </span>
        </div>

        <div className="mt-4 space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-on-surface-variant">{isVi ? 'Tiến độ' : 'Progress'}</span>
            <span className="text-secondary font-semibold tabular-nums">
              {mrrProgress.customerProgressPct.toLocaleString(numLocale)}%
            </span>
          </div>
          <div className="w-full bg-surface-container-highest rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-primary h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, mrrProgress.customerProgressPct)}%` }}
            />
          </div>
          <div className="text-[11px] text-on-surface-variant flex justify-between pt-1 tabular-nums">
            <span>
              {isVi ? 'Còn lại:' : 'Remaining:'}{' '}
              {mrrProgress.customerGap.toLocaleString(numLocale)} {isVi ? 'khách' : 'users'}
            </span>
            <span>{isVi ? 'Mục tiêu 10 khách hàng' : '10 Customers Goal'}</span>
          </div>
        </div>
      </div>

      {/* Metric Card 3: ARPU */}
      <ArpuMetricCard mrrProgress={mrrProgress} isVi={isVi} />

      {/* Metric Card 4: Radial Runway Velocity */}
      <RunwayVelocityMetricCard mrrProgress={mrrProgress} isVi={isVi} />
    </div>
  );
}
