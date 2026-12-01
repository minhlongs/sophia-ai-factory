/**
 * Unit Economics Simulator Stage Cost Breakdown Subcomponent.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/simulator-stage-breakdown
 */

import React from 'react';
import type { CostArbitrageDecision } from '@/seed/types/unit-economics-types';
import { formatDashboardCurrencyUsd, type DashboardLocale } from './formatters';

export interface StageCostBreakdownProps {
  decision: CostArbitrageDecision;
  locale: DashboardLocale;
  labels: {
    script: string;
    visuals: string;
    audio: string;
    render: string;
  };
}

export function StageCostBreakdown({
  decision,
  locale,
  labels,
}: StageCostBreakdownProps) {
  return (
    <div className="mt-5 space-y-2 text-xs">
      <div className="flex justify-between text-on-surface-variant py-1 border-b border-outline-variant/20">
        <span>{labels.script}</span>
        <span className="text-on-surface font-mono tabular-nums">
          {formatDashboardCurrencyUsd(decision.selectedStages.script.estimatedCostUsd, locale, 4)}
        </span>
      </div>
      <div className="flex justify-between text-on-surface-variant py-1 border-b border-outline-variant/20">
        <span>{labels.visuals}</span>
        <span className="text-on-surface font-mono tabular-nums">
          {formatDashboardCurrencyUsd(decision.selectedStages.visuals.estimatedCostUsd, locale, 4)}
        </span>
      </div>
      <div className="flex justify-between text-on-surface-variant py-1 border-b border-outline-variant/20">
        <span>{labels.audio}</span>
        <span className="text-on-surface font-mono tabular-nums">
          {formatDashboardCurrencyUsd(decision.selectedStages.audio.estimatedCostUsd, locale, 4)}
        </span>
      </div>
      <div className="flex justify-between text-on-surface-variant py-1">
        <span>{labels.render}</span>
        <span className="text-on-surface font-mono tabular-nums">
          {formatDashboardCurrencyUsd(decision.selectedStages.render.estimatedCostUsd, locale, 4)}
        </span>
      </div>
    </div>
  );
}
