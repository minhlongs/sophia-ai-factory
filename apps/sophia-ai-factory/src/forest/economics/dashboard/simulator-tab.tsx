/**
 * Unit Economics Dashboard Submodule: Simulator Tab.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/simulator-tab
 */

import React, { useState, useMemo } from 'react';
import { Zap } from 'lucide-react';
import { routeMultimodalCostArbitrage } from '@/tree/ai/multimodal-cost-router';
import { SimulatorControls } from './simulator-controls';
import { SimulatorResults } from './simulator-results';

interface SimulatorTabProps {
  locale: 'vi' | 'en';
}

export function SimulatorTab({ locale }: SimulatorTabProps) {
  const [simDuration, setSimDuration] = useState<number>(30);
  const [simBypassEdge, setSimBypassEdge] = useState<boolean>(false);

  const isVi = locale === 'vi';

  const simResult = useMemo(() => {
    return routeMultimodalCostArbitrage({
      targetDurationSeconds: simDuration,
      bypassEdge: simBypassEdge,
    });
  }, [simDuration, simBypassEdge]);

  const cloudSimResult = useMemo(() => {
    return routeMultimodalCostArbitrage({
      targetDurationSeconds: simDuration,
      bypassEdge: true,
    });
  }, [simDuration]);

  return (
    <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6 space-y-6">
      <div>
        <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2">
          <Zap className="w-5 h-5 text-secondary" aria-hidden="true" />
          {isVi
            ? 'Công Cụ Mô Phỏng Giá Vốn Chiến Dịch'
            : 'Interactive Campaign Cost & Arbitrage Simulator'}
        </h3>
        <p className="font-body text-xs text-on-surface-variant mt-1">
          {isVi
            ? 'Thay đổi thời lượng video để xem chi phí ước tính và mức tiết kiệm giữa Cloud thuần túy và nút biên lai'
            : 'Simulate per-second costs and savings across video durations comparing Pure Cloud vs Hybrid Mekong Edge'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SimulatorControls
          simDuration={simDuration}
          onDurationChange={setSimDuration}
          simBypassEdge={simBypassEdge}
          onBypassEdgeChange={setSimBypassEdge}
          simResult={simResult}
          locale={locale}
        />

        <SimulatorResults
          simResult={simResult}
          cloudSimResult={cloudSimResult}
          locale={locale}
        />
      </div>
    </div>
  );
}
