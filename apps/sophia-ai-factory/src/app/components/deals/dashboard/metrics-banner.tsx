'use client';

/**
 * Deals Admin Dashboard Metrics Summary Banner
 *
 * Layer: forest/deals
 *
 * @module app/components/deals/dashboard/metrics-banner
 */

import React from 'react';
import { useLocale } from 'next-intl';
import { DollarSign, Flame, BarChart3, Trophy, Cpu } from 'lucide-react';
import type { EnterpriseDeal } from '@/seed/types/enterprise-deal';

export interface MetricsBannerProps {
  deals: EnterpriseDeal[];
  isVi?: boolean;
}

export function MetricsBanner({ deals, isVi }: MetricsBannerProps) {
  const activeLocale = useLocale();
  const effectiveIsVi = isVi ?? activeLocale === 'vi';
  const numberLocale = effectiveIsVi ? 'vi-VN' : 'en-US';

  const totalValue = deals.reduce((sum, d) => sum + (d.dealValueEstimateCents || 0), 0);
  const hotCount = deals.filter((d) => d.pipelineTier === 'hot').length;
  const wonCount = deals.filter((d) => d.dealStage === 'closed_won').length;
  const avgBant =
    deals.length > 0 ? Math.round(deals.reduce((sum, d) => sum + d.bantScore, 0) / deals.length) : 0;
  const totalMcu = deals.reduce((sum, d) => sum + (d.requestedMcuMonthly || 0), 0);

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{effectiveIsVi ? 'Tổng Giá Trị Phễu' : 'Pipeline Value'}</span>
          <DollarSign className="w-4 h-4 text-secondary" aria-hidden="true" />
        </div>
        <div className="text-xl font-bold text-on-surface tabular-nums">
          ${(totalValue / 100).toLocaleString(numberLocale)}
        </div>
        <div className="text-[11px] text-on-surface-variant">
          {effectiveIsVi
            ? `${deals.length.toLocaleString(numberLocale)} thương vụ doanh nghiệp đang hoạt động`
            : `${deals.length.toLocaleString(numberLocale)} active enterprise deals`}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{effectiveIsVi ? 'Deal Nóng (BANT ≥75)' : 'Hot Deals'}</span>
          <Flame className="w-4 h-4 text-tertiary" aria-hidden="true" />
        </div>
        <div className="text-xl font-bold text-tertiary tabular-nums">
          {hotCount.toLocaleString(numberLocale)}
        </div>
        <div className="text-[11px] text-on-surface-variant">
          {effectiveIsVi ? 'Tự động phân công trợ lý AI' : 'Auto-assigned AI executive'}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{effectiveIsVi ? 'Điểm BANT Trung Bình' : 'Avg BANT Score'}</span>
          <BarChart3 className="w-4 h-4 text-secondary" aria-hidden="true" />
        </div>
        <div className="text-xl font-bold text-on-surface tabular-nums">
          {avgBant.toLocaleString(numberLocale)} / 100
        </div>
        <div className="text-[11px] text-on-surface-variant">
          {effectiveIsVi ? 'Chấm điểm 4 yếu tố xác định' : 'Deterministic 4-factor'}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{effectiveIsVi ? 'Đã Chốt (Closed Won)' : 'Closed Won'}</span>
          <Trophy className="w-4 h-4 text-secondary" aria-hidden="true" />
        </div>
        <div className="text-xl font-bold text-on-surface tabular-nums">
          {wonCount.toLocaleString(numberLocale)}
        </div>
        <div className="text-[11px] text-on-surface-variant">
          {effectiveIsVi ? 'Hợp đồng SLA đang hiệu lực' : 'SLA contract active'}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1 col-span-2 md:col-span-1">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{effectiveIsVi ? 'Dung Lượng Đề Xuất' : 'MCU Capacity'}</span>
          <Cpu className="w-4 h-4 text-secondary" aria-hidden="true" />
        </div>
        <div className="text-xl font-bold text-on-surface tabular-nums">
          {totalMcu.toLocaleString(numberLocale)}
        </div>
        <div className="text-[11px] text-on-surface-variant">
          {effectiveIsVi ? 'MCU yêu cầu/tháng' : 'Requested MCU/month'}
        </div>
      </div>
    </div>
  );
}
