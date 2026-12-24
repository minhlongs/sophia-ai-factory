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

const SIMULATOR_RESULTS_COPY = {
  vi: {
    hybridTitle: 'Định Tuyến Tối Ưu (Nút Biên Lai)',
    gpuBadge: 'Tăng Tốc GPU',
    cloudByokBadge: 'Cloud Tự Cấp Khóa',
    perSecond: 'trên mỗi giây video',
    hybridLabels: {
      script: 'Kịch bản:',
      visuals: 'Khung hình:',
      audio: 'Giọng đọc:',
      render: 'Dựng video:',
    },
    savingsVsCloud: 'Tiết kiệm so với Cloud:',
    cloudTitle: 'Chuẩn Cloud Thuần Túy',
    fullByokBadge: '100% Tự Cấp Khóa',
    cloudLabels: {
      script: 'Kịch bản (DeepSeek):',
      visuals: 'Khung hình (fal Flux):',
      audio: 'Giọng đọc (ElevenLabs):',
      render: 'Dựng video (Worker):',
    },
    costFor1000Prefix: 'Chi phí cho',
    costFor1000Suffix: 'video:',
  },
  en: {
    hybridTitle: 'Arbitraged Hybrid Routing',
    gpuBadge: 'GPU Accelerated',
    cloudByokBadge: 'Cloud BYOK',
    perSecond: 'per second',
    hybridLabels: {
      script: 'Script Cost:',
      visuals: 'Visuals Cost:',
      audio: 'Audio Cost:',
      render: 'Render Cost:',
    },
    savingsVsCloud: 'Savings vs Cloud:',
    cloudTitle: 'Pure Cloud Baseline',
    fullByokBadge: '100% BYOK',
    cloudLabels: {
      script: 'Script (DeepSeek):',
      visuals: 'Visuals (fal Flux):',
      audio: 'Audio (ElevenLabs):',
      render: 'Render (Worker):',
    },
    costFor1000Prefix: 'Cost for',
    costFor1000Suffix: 'videos:',
  },
} as const;

export function SimulatorResults({
  simResult,
  cloudSimResult,
  locale,
}: SimulatorResultsProps) {
  const copy = SIMULATOR_RESULTS_COPY[locale];

  return (
    <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-5">
      {/* Box 1: Hybrid Mekong Edge Arbitrage */}
      <div className="bg-surface-container-lowest border border-primary/30 rounded-2xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold uppercase text-secondary tracking-wider">
              {copy.hybridTitle}
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container border border-primary/20 shrink-0">
              {simResult.isMekongGpuAccelerated ? copy.gpuBadge : copy.cloudByokBadge}
            </span>
          </div>

          <div className="mt-4">
            <div className="font-headline text-3xl sm:text-4xl font-bold text-primary tabular-nums lining-nums">
              {formatDashboardCurrencyUsd(simResult.totalEstimatedCostUsd, locale, 4)}
            </div>
            <div className="font-body text-xs text-on-surface-variant mt-1 tabular-nums">
              {formatDashboardCurrencyUsd(simResult.costPerSecondUsd, locale, 6)}{' '}
              {copy.perSecond}
            </div>
          </div>

          <StageCostBreakdown
            decision={simResult}
            locale={locale}
            labels={copy.hybridLabels}
          />
        </div>

        <div className="mt-5 p-3 bg-primary-container border border-primary/20 rounded-xl text-xs text-on-primary-container flex items-center justify-between gap-2">
          <span>{copy.savingsVsCloud}</span>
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
              {copy.cloudTitle}
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant shrink-0">
              {copy.fullByokBadge}
            </span>
          </div>

          <div className="mt-4">
            <div className="font-headline text-3xl sm:text-4xl font-bold text-on-surface tabular-nums lining-nums">
              {formatDashboardCurrencyUsd(cloudSimResult.totalEstimatedCostUsd, locale, 4)}
            </div>
            <div className="font-body text-xs text-on-surface-variant mt-1 tabular-nums">
              {formatDashboardCurrencyUsd(cloudSimResult.costPerSecondUsd, locale, 6)}{' '}
              {copy.perSecond}
            </div>
          </div>

          <StageCostBreakdown
            decision={cloudSimResult}
            locale={locale}
            labels={copy.cloudLabels}
          />
        </div>

        <div className="mt-5 p-3 bg-surface-container-low border border-outline-variant/20 rounded-xl text-xs text-on-surface-variant flex items-center justify-between gap-2">
          <span>
            {`${copy.costFor1000Prefix} ${formatDashboardInteger(1000, locale)} ${copy.costFor1000Suffix}`}
          </span>
          <span className="font-bold font-mono text-on-surface tabular-nums">
            {formatDashboardCurrencyUsd(cloudSimResult.totalEstimatedCostUsd * 1000, locale, 2)}
          </span>
        </div>
      </div>
    </div>
  );
}
