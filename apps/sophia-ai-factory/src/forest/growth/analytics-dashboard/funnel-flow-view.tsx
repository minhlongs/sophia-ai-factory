'use client';

/**
 * @file funnel-flow-view.tsx
 * @description 4-Stage visual conversion funnel section with stage filtering.
 * @layer forest
 */

import React from 'react';
import { Layers } from 'lucide-react';
import type { FunnelStageKey, GrowthAnalyticsSummary } from '@/seed/types/solutions-types';

interface FunnelFlowViewProps {
  funnelStages: GrowthAnalyticsSummary['funnelStages'];
  activeStageFilter: FunnelStageKey | 'all';
  setActiveStageFilter: (stage: FunnelStageKey | 'all') => void;
  isVi: boolean;
}

const STAGE_FILTER_LABELS: Record<'all' | 'leads' | 'trials' | 'paid', { vi: string; en: string }> = {
  all: { vi: 'Tất cả', en: 'All' },
  leads: { vi: 'Tiềm năng', en: 'Leads' },
  trials: { vi: 'Dùng thử', en: 'Trials' },
  paid: { vi: 'Trả phí', en: 'Paid' },
};

export function FunnelFlowView({
  funnelStages,
  activeStageFilter,
  setActiveStageFilter,
  isVi,
}: FunnelFlowViewProps) {
  const numLocale = isVi ? 'vi-VN' : 'en-US';

  return (
    <div className="rounded-2xl border border-outline-variant/25 bg-surface-container p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-outline-variant/25 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-secondary" aria-hidden="true" />
            <h3 className="text-lg font-bold text-on-surface">
              {isVi ? 'Phễu Chuyển Đổi Doanh Thu 4 Giai Đoạn' : '4-Stage Omnichannel Conversion Funnel'}
            </h3>
          </div>
          <p className="text-xs text-on-surface-variant mt-1">
            {isVi
              ? 'Đo lường từng điểm chạm từ tiếp cận người xem đến chốt hợp đồng trả phí trên hệ thống.'
              : 'Direct measurement from initial view impression to paid activation recorded in D1.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-on-surface-variant">
            {isVi ? 'Lọc theo giai đoạn:' : 'Filter stage:'}
          </span>
          <div className="inline-flex rounded-full bg-surface-container-high p-1 border border-outline-variant/25 text-xs">
            {(['all', 'leads', 'trials', 'paid'] as const).map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => setActiveStageFilter(stage)}
                className={`min-h-[44px] px-3.5 py-2 rounded-full transition font-medium ${
                  activeStageFilter === stage
                    ? 'bg-primary-container text-on-primary-container shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {isVi ? STAGE_FILTER_LABELS[stage].vi : STAGE_FILTER_LABELS[stage].en}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4 relative">
        {funnelStages.map((stage, idx) => {
          const isFirst = idx === 0;
          const badgeColors = [
            'bg-primary-container text-on-primary-container',
            'bg-tertiary/15 text-tertiary',
            'bg-surface-container-highest text-on-surface',
            'bg-secondary/15 text-secondary',
          ];

          return (
            <div
              key={stage.stage}
              className="rounded-2xl border border-outline-variant/25 bg-surface-container-low p-5 relative flex flex-col justify-between transition-all hover:border-outline-variant/50"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badgeColors[idx] ?? badgeColors[0]}`}>
                    {isVi ? `Giai đoạn ${idx + 1}` : `Stage ${idx + 1}`}
                  </span>
                  {!isFirst && (
                    <span className="text-xs font-semibold text-secondary tabular-nums">
                      {stage.conversionRateFromPrev.toLocaleString(numLocale)}%{' '}
                      {isVi ? 'chuyển đổi' : 'CR'}
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-semibold text-on-surface">
                  {isVi ? stage.labelVi : stage.labelEn}
                </h4>

                <div className="mt-4 text-3xl font-extrabold text-on-surface tracking-tight tabular-nums">
                  {stage.count.toLocaleString(numLocale)}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-outline-variant/20 text-xs flex justify-between items-center text-on-surface-variant">
                <span>{isVi ? 'Tỉ lệ rớt khách:' : 'Stage Drop-off:'}</span>
                <span
                  className={`font-medium tabular-nums ${
                    stage.dropoffRateFromPrev > 50 ? 'text-error' : 'text-on-surface'
                  }`}
                >
                  {stage.dropoffRateFromPrev.toLocaleString(numLocale)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
