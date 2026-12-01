/**
 * Unit Economics Dashboard Submodule: Providers Tab.
 * Layer: forest (Presentation component)
 *
 * @module forest/economics/dashboard/providers-tab
 */

import React from 'react';
import { Activity } from 'lucide-react';
import type { ProviderCostItem } from '@/seed/types/unit-economics-types';
import {
  formatDashboardCurrencyUsd,
  formatDashboardInteger,
  formatDashboardPercent,
} from './formatters';

interface ProvidersTabProps {
  providerCosts: ProviderCostItem[];
  locale: 'vi' | 'en';
}

export function ProvidersTab({ providerCosts, locale }: ProvidersTabProps) {
  const isVi = locale === 'vi';

  return (
    <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2">
            <Activity className="w-5 h-5 text-secondary" aria-hidden="true" />
            {isVi
              ? 'Chi Tiết Chi Phí & Độ Tin Cậy Nhà Cung Cấp'
              : 'AI Provider Cost & Reliability Breakdown'}
          </h3>
          <p className="font-body text-xs text-on-surface-variant mt-1">
            {isVi
              ? 'Theo dõi số lượng tác vụ, chi phí thực tế, tỷ lệ thành công và độ trễ phản hồi'
              : 'Track job volume, aggregated COGS, success rates, and response latency per provider'}
          </p>
        </div>
      </div>

      {providerCosts.length === 0 ? (
        <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/20 p-5 font-body text-sm text-on-surface-variant">
          {isVi
            ? 'Chưa có dữ liệu chi phí nhà cung cấp trong kỳ theo dõi.'
            : 'No provider cost records captured in the selected window.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-outline-variant/25 font-mono text-xs font-semibold uppercase text-on-surface-variant tracking-wider">
                <th className="py-3 px-4">{isVi ? 'Nhà Cung Cấp' : 'Provider'}</th>
                <th className="py-3 px-4">{isVi ? 'Tổng Tác Vụ' : 'Total Jobs'}</th>
                <th className="py-3 px-4">{isVi ? 'Thành Công' : 'Success'}</th>
                <th className="py-3 px-4">{isVi ? 'Tổng Chi Phí' : 'Total Cost'}</th>
                <th className="py-3 px-4">{isVi ? 'TB / Tác Vụ' : 'Avg / Job'}</th>
                <th className="py-3 px-4">{isVi ? 'Tỷ Trọng Chi Phí' : 'Cost Share'}</th>
                <th className="py-3 px-4">{isVi ? 'Độ Trễ TB' : 'Avg Latency'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {providerCosts.map((p) => {
                const successRatePct =
                  p.totalJobs > 0 ? (p.successfulJobs / p.totalJobs) * 100 : 0;
                return (
                  <tr
                    key={p.provider}
                    className="hover:bg-surface-container/60 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-body font-medium text-on-surface flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full bg-primary shrink-0"
                        aria-hidden="true"
                      />
                      {p.displayName}
                    </td>
                    <td className="py-3.5 px-4 text-on-surface font-mono tabular-nums">
                      {formatDashboardInteger(p.totalJobs, locale)}
                    </td>
                    <td className="py-3.5 px-4 text-secondary font-mono tabular-nums">
                      {formatDashboardInteger(p.successfulJobs, locale)} (
                      {formatDashboardPercent(successRatePct, locale)})
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-on-surface tabular-nums">
                      {formatDashboardCurrencyUsd(p.totalCostUsd, locale, 2)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-on-surface-variant tabular-nums">
                      {formatDashboardCurrencyUsd(p.avgCostPerJobUsd, locale, 4)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-surface-container-high rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, p.costSharePct))}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-on-surface-variant tabular-nums">
                          {formatDashboardPercent(p.costSharePct, locale)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-on-surface-variant font-mono tabular-nums">
                      {formatDashboardInteger(p.avgLatencyMs, locale)} ms
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
