/**
 * Unit Economics Dashboard Submodule: Simulator Comparison Results.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/simulator-results
 */

import React from 'react';
import type { CostArbitrageDecision } from '@/seed/types/unit-economics-types';
import { StageCostBreakdown } from './simulator-stage-breakdown';
import {
  formatDashboardCurrencyUsd,
  formatDashboardInteger,
  formatDashboardPercent,
} from './formatters';

interface SimulatorResultsProps {
  simResult: CostArbitrageDecision;
  cloudSimResult: CostArbitrageDecision;
  locale: 'vi' | 'en';
}

export function SimulatorResults({
  simResult,
  cloudSimResult,
  locale,
}: SimulatorResultsProps) {
  const isVi = locale === 'vi';

  return (
    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-5">
      {/* Box 1: Hybrid Mekong Edge Arbitrage */}
      <div className="bg-surface-container-lowest border border-primary/30 rounded-2xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold uppercase text-secondary tracking-wider">
              {isVi ? 'Định Tuyến Tối Ưu (Nút Biên Lai)' : 'Arbitraged Hybrid Routing'}
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container border border-primary/20 shrink-0">
              {simResult.isMekongGpuAccelerated
                ? isVi
                  ? 'Tăng Tốc GPU'
                  : 'GPU Accelerated'
                : isVi
                  ? 'Cloud Tự Cấp Khóa'
                  : 'Cloud BYOK'}
            </span>
          </div>

          <div className="mt-4">
            <div className="font-headline text-3xl sm:text-4xl font-bold text-primary tabular-nums lining-nums">
              {formatDashboardCurrencyUsd(simResult.totalEstimatedCostUsd, locale, 4)}
            </div>
            <div className="font-body text-xs text-on-surface-variant mt-1 tabular-nums">
              {formatDashboardCurrencyUsd(simResult.costPerSecondUsd, locale, 6)}{' '}
              {isVi ? 'trên mỗi giây video' : 'per second'}
            </div>
          </div>

          <StageCostBreakdown
            decision={simResult}
            locale={locale}
            labels={{
              script: isVi ? 'Kịch bản:' : 'Script Cost:',
              visuals: isVi ? 'Khung hình:' : 'Visuals Cost:',
              audio: isVi ? 'Giọng đọc:' : 'Audio Cost:',
              render: isVi ? 'Dựng video:' : 'Render Cost:',
            }}
          />
        </div>

        <div className="mt-5 p-3 bg-primary-container border border-primary/20 rounded-xl text-xs text-on-primary-container flex items-center justify-between gap-2">
          <span>{isVi ? 'Tiết kiệm so với Cloud:' : 'Savings vs Cloud:'}</span>
          <span className="font-bold font-mono tabular-nums">
            {formatDashboardCurrencyUsd(simResult.savingsVsCloudUsd, locale, 4)} (
            {formatDashboardPercent(simResult.savingsPercentage, locale)})
          </span>
        </div>
      </div>

      {/* Box 2: Pure Cloud Baseline */}
      <div className="bg-surface-container-lowest border border-outline-variant/25 rounded-2xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold uppercase text-on-surface-variant tracking-wider">
              {isVi ? 'Chuẩn Cloud Thuần Túy' : 'Pure Cloud Baseline'}
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant shrink-0">
              {isVi ? '100% Tự Cấp Khóa' : '100% BYOK'}
            </span>
          </div>

          <div className="mt-4">
            <div className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tabular-nums lining-nums">
              {formatDashboardCurrencyUsd(cloudSimResult.totalEstimatedCostUsd, locale, 4)}
            </div>
            <div className="font-body text-xs text-on-surface-variant mt-1 tabular-nums">
              {formatDashboardCurrencyUsd(cloudSimResult.costPerSecondUsd, locale, 6)}{' '}
              {isVi ? 'trên mỗi giây video' : 'per second'}
            </div>
          </div>

          <StageCostBreakdown
            decision={cloudSimResult}
            locale={locale}
            labels={{
              script: isVi ? 'Kịch bản (DeepSeek):' : 'Script (DeepSeek):',
              visuals: isVi ? 'Khung hình (fal Flux):' : 'Visuals (fal Flux):',
              audio: isVi ? 'Giọng đọc (ElevenLabs):' : 'Audio (ElevenLabs):',
              render: isVi ? 'Dựng video (Worker):' : 'Render (Worker):',
            }}
          />
        </div>

        <div className="mt-5 p-3 bg-surface-container-low border border-outline-variant/20 rounded-xl text-xs text-on-surface-variant flex items-center justify-between gap-2">
          <span>
            {isVi
              ? `Chi phí cho ${formatDashboardInteger(1000, locale)} video:`
              : `Cost for ${formatDashboardInteger(1000, locale)} videos:`}
          </span>
          <span className="font-bold font-mono text-on-surface tabular-nums">
            {formatDashboardCurrencyUsd(cloudSimResult.totalEstimatedCostUsd * 1000, locale, 2)}
          </span>
        </div>
      </div>
    </div>
  );
}
