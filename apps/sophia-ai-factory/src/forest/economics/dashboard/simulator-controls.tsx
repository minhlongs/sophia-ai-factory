/**
 * Unit Economics Dashboard Submodule: Simulator Input Controls.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/simulator-controls
 */

import React from 'react';
import type { CostArbitrageDecision } from '@/seed/types/unit-economics-types';
import { formatDashboardInteger } from './formatters';

interface SimulatorControlsProps {
  simDuration: number;
  onDurationChange: (duration: number) => void;
  simBypassEdge: boolean;
  onBypassEdgeChange: (bypass: boolean) => void;
  simResult: CostArbitrageDecision;
  locale: 'vi' | 'en';
}

export function SimulatorControls({
  simDuration,
  onDurationChange,
  simBypassEdge,
  onBypassEdgeChange,
  simResult,
  locale,
}: SimulatorControlsProps) {
  const isVi = locale === 'vi';

  return (
    <div className="space-y-5 bg-surface-container-lowest border border-outline-variant/20 rounded-2xl p-5">
      <div>
        <label
          htmlFor="unit-econ-duration-slider"
          className="font-mono text-xs font-semibold uppercase tracking-wider text-on-surface block mb-2"
        >
          {isVi
            ? `Thời lượng video: ${formatDashboardInteger(simDuration, locale)} giây`
            : `Video Duration: ${formatDashboardInteger(simDuration, locale)} seconds`}
        </label>
        <div className="min-h-[44px] flex items-center">
          <input
            id="unit-econ-duration-slider"
            type="range"
            min="10"
            max="90"
            step="5"
            value={simDuration}
            onChange={(e) => onDurationChange(Number(e.target.value))}
            className="w-full min-h-[44px] cursor-pointer accent-primary"
          />
        </div>
        <div className="flex justify-between text-[11px] text-on-surface-variant mt-1 font-mono tabular-nums">
          <span>10s</span>
          <span>30s</span>
          <span>60s</span>
          <span>90s</span>
        </div>
      </div>

      <div className="pt-4 border-t border-outline-variant/20">
        <label
          htmlFor="unit-econ-bypass-edge"
          className="flex min-h-[44px] items-center gap-3 cursor-pointer rounded-xl px-2 py-1.5 hover:bg-surface-container-low transition-colors"
        >
          <input
            id="unit-econ-bypass-edge"
            type="checkbox"
            checked={simBypassEdge}
            onChange={(e) => onBypassEdgeChange(e.target.checked)}
            className="w-5 h-5 shrink-0 rounded border-outline-variant accent-primary"
          />
          <div>
            <span className="font-body text-sm font-medium text-on-surface block">
              {isVi
                ? 'Bỏ qua Mekong GPU (Cloud thuần túy)'
                : 'Bypass Mekong GPU (Pure Cloud)'}
            </span>
            <p className="font-body text-xs text-on-surface-variant">
              {isVi
                ? 'Mô phỏng trường hợp tất cả nút GPU đều ngoại tuyến'
                : 'Force all stages to cloud BYOK'}
            </p>
          </div>
        </label>
      </div>

      <div className="p-4 bg-surface-container-low rounded-xl border border-outline-variant/20 text-xs space-y-2">
        <div className="font-headline font-semibold text-on-surface mb-1">
          {isVi ? 'Cấu hình định tuyến:' : 'Routing Matrix:'}
        </div>
        <div className="flex justify-between gap-2 text-on-surface-variant">
          <span>{isVi ? 'Kịch bản:' : 'Script:'}</span>
          <span className="text-on-surface font-mono truncate">
            {simResult.selectedStages.script.model}
          </span>
        </div>
        <div className="flex justify-between gap-2 text-on-surface-variant">
          <span>{isVi ? 'Khung hình:' : 'Visuals:'}</span>
          <span className="text-on-surface font-mono truncate">
            {simResult.selectedStages.visuals.model}
          </span>
        </div>
        <div className="flex justify-between gap-2 text-on-surface-variant">
          <span>{isVi ? 'Giọng đọc:' : 'Audio:'}</span>
          <span className="text-on-surface font-mono truncate">
            {simResult.selectedStages.audio.model}
          </span>
        </div>
        <div className="flex justify-between gap-2 text-on-surface-variant">
          <span>{isVi ? 'Dựng video:' : 'Render:'}</span>
          <span className="text-on-surface font-mono truncate">
            {simResult.selectedStages.render.model}
          </span>
        </div>
      </div>
    </div>
  );
}
