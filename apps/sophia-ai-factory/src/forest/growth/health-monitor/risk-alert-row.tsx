import React from 'react';
import { Gift } from 'lucide-react';
import type { CustomerHealthMetrics } from '@/seed/types/retention-types';
import {
  getScoreBadgeColor,
  getScoreProgressColor,
  renderStatusBadge,
} from './health-badges';

export interface RiskAlertRowProps {
  cust: CustomerHealthMetrics;
  isVi: boolean;
  onOpenIntervention: (cust: CustomerHealthMetrics) => void;
}

export function RiskAlertRow({
  cust,
  isVi,
  onOpenIntervention,
}: RiskAlertRowProps) {
  const initials = (cust.userName || cust.userEmail.split('@')[0])
    .slice(0, 2)
    .toUpperCase();

  return (
    <tr className="hover:bg-surface-container-high/40 transition group">
      {/* Customer info */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center font-bold text-on-surface text-[11px] border border-outline-variant/30 shrink-0">
            {initials}
          </div>
          <div>
            <div className="font-semibold text-on-surface">
              {cust.userName || cust.userEmail.split('@')[0]}
            </div>
            <div className="text-[11px] text-on-surface-variant">{cust.userEmail}</div>
            <div className="text-[10px] text-on-surface-variant font-mono">
              ID: {cust.userId.slice(0, 8)}...
            </div>
          </div>
        </div>
      </td>

      {/* Total Health Score Pill */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-md font-bold text-sm border font-mono ${getScoreBadgeColor(
              cust.totalHealthScore,
            )}`}
          >
            {cust.totalHealthScore}
            <span className="text-[10px] font-normal text-on-surface-variant">/100</span>
          </span>
        </div>
        <div className="w-24 bg-surface-container-high rounded-full h-1.5 mt-1.5 overflow-hidden">
          <div
            className={`h-1.5 rounded-full ${getScoreProgressColor(cust.totalHealthScore)}`}
            style={{ width: `${cust.totalHealthScore}%` }}
          />
        </div>
      </td>

      {/* 4 Factor Breakdown */}
      <td className="py-3.5 px-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
          <div>
            <span className="text-on-surface-variant">{isVi ? 'Đăng nhập:' : 'Recency:'}</span>{' '}
            <span className="font-semibold text-on-surface">{cust.recencyScore}/25</span>{' '}
            <span className="text-[10px] text-on-surface-variant">({cust.rawMetrics.daysSinceLastActive}d)</span>
          </div>
          <div>
            <span className="text-on-surface-variant">{isVi ? 'Sản lượng:' : 'Velocity:'}</span>{' '}
            <span className="font-semibold text-on-surface">{cust.velocityScore}/25</span>{' '}
            <span className="text-[10px] text-on-surface-variant">({cust.rawMetrics.videosCreated30d} vid)</span>
          </div>
          <div>
            <span className="text-on-surface-variant">{isVi ? 'MCU dư:' : 'Capacity:'}</span>{' '}
            <span className="font-semibold text-on-surface">{cust.capacityScore}/25</span>{' '}
            <span className="text-[10px] text-on-surface-variant">({cust.rawMetrics.creditsRemaining})</span>
          </div>
          <div>
            <span className="text-on-surface-variant">{isVi ? 'Độ ổn định:' : 'Reliability:'}</span>{' '}
            <span className="font-semibold text-on-surface">{cust.reliabilityScore}/25</span>{' '}
            <span className="text-[10px] text-on-surface-variant">
              ({Math.round(cust.rawMetrics.renderSuccessRate * 100)}%)
            </span>
          </div>
        </div>
      </td>

      {/* Status & Cooldown */}
      <td className="py-3.5 px-4">{renderStatusBadge(cust, isVi)}</td>

      {/* 1-Click Founder Action */}
      <td className="py-3.5 px-4 text-right">
        <button
          type="button"
          onClick={() => onOpenIntervention(cust)}
          className="inline-flex min-h-[44px] items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/30 text-xs font-medium transition shadow-sm"
        >
          <Gift className="w-3.5 h-3.5 text-emerald-400" />
          <span>{isVi ? 'Can thiệp 1-Click' : '1-Click Action'}</span>
        </button>
      </td>
    </tr>
  );
}
