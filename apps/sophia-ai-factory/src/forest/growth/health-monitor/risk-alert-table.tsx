/**
 * Customer Health & Risk Alert Table
 *
 * Layer: Forest (UI components & presentation)
 * Adheres strictly to the Sophia 4-layer architecture.
 *
 * @module forest/growth/health-monitor/risk-alert-table
 */

import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { CustomerHealthMetrics } from '@/seed/types/retention-types';
import { RiskAlertRow } from './risk-alert-row';
export { RiskAlertRow } from './risk-alert-row';

interface RiskAlertTableProps {
  loading: boolean;
  filteredCustomers: CustomerHealthMetrics[];
  isVi: boolean;
  onOpenIntervention: (cust: CustomerHealthMetrics) => void;
}

const RISK_ALERT_TABLE_COPY = {
  vi: {
    loading: 'Đang phân tích telemetry khách hàng...',
    empty: 'Không có khách hàng nào trong nhóm lọc này',
    colCustomer: 'Khách hàng',
    colHealthScore: 'Điểm Sức khỏe',
    colBreakdown: 'Chi tiết 4 Yếu tố',
    colStatus: 'Trạng thái',
    colAction: 'Can thiệp Founder',
  },
  en: {
    loading: 'Analyzing telemetry health metrics...',
    empty: 'No customers match the selected filter',
    colCustomer: 'Customer',
    colHealthScore: 'Health Score',
    colBreakdown: '4-Factor Breakdown',
    colStatus: 'Status',
    colAction: 'Action',
  },
} as const;

export function RiskAlertTable({
  loading,
  filteredCustomers,
  isVi,
  onOpenIntervention,
}: RiskAlertTableProps) {
  const copy = isVi ? RISK_ALERT_TABLE_COPY.vi : RISK_ALERT_TABLE_COPY.en;

  let content: React.ReactNode;
  if (loading) {
    content = (
      <div className="p-12 text-center text-zinc-500 text-xs">
        <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-zinc-400" />
        {copy.loading}
      </div>
    );
  } else if (filteredCustomers.length === 0) {
    content = (
      <div className="p-12 text-center text-zinc-500 text-xs">{copy.empty}</div>
    );
  } else {
    content = (
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-900/80 border-b border-zinc-800 text-zinc-400 uppercase tracking-wider text-[10px]">
            <tr>
              <th className="py-3 px-4">{copy.colCustomer}</th>
              <th className="py-3 px-4">{copy.colHealthScore}</th>
              <th className="py-3 px-4">{copy.colBreakdown}</th>
              <th className="py-3 px-4">{copy.colStatus}</th>
              <th className="py-3 px-4 text-right">{copy.colAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/60">
            {filteredCustomers.map((cust) => (
              <RiskAlertRow
                key={cust.userId}
                cust={cust}
                isVi={isVi}
                onOpenIntervention={onOpenIntervention}
              />
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 overflow-hidden shadow-sm">
      {content}
    </div>
  );
}
