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

const PROVIDERS_TAB_COPY = {
  vi: {
    title: 'Chi Tiết Chi Phí & Độ Tin Cậy Nhà Cung Cấp',
    subtitle: 'Theo dõi số lượng tác vụ, chi phí thực tế, tỷ lệ thành công và độ trễ phản hồi',
    empty: 'Chưa có dữ liệu chi phí nhà cung cấp trong kỳ theo dõi.',
    colProvider: 'Nhà Cung Cấp',
    colTotalJobs: 'Tổng Tác Vụ',
    colSuccess: 'Thành Công',
    colTotalCost: 'Tổng Chi Phí',
    colAvgJob: 'TB / Tác Vụ',
    colCostShare: 'Tỷ Trọng Chi Phí',
    colAvgLatency: 'Độ Trễ TB',
  },
  en: {
    title: 'AI Provider Cost & Reliability Breakdown',
    subtitle: 'Track job volume, aggregated COGS, success rates, and response latency per provider',
    empty: 'No provider cost records captured in the selected window.',
    colProvider: 'Provider',
    colTotalJobs: 'Total Jobs',
    colSuccess: 'Success',
    colTotalCost: 'Total Cost',
    colAvgJob: 'Avg / Job',
    colCostShare: 'Cost Share',
    colAvgLatency: 'Avg Latency',
  },
} as const;

function ProviderCostRow({
  provider,
  locale,
}: {
  provider: ProviderCostItem;
  locale: 'vi' | 'en';
}) {
  const successRatePct =
    provider.totalJobs > 0 ? (provider.successfulJobs / provider.totalJobs) * 100 : 0;

  return (
    <tr className="hover:bg-surface-container/60 transition-colors">
      <td className="py-3.5 px-4 font-body font-medium text-on-surface flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
        {provider.displayName}
      </td>
      <td className="py-3.5 px-4 text-on-surface font-mono tabular-nums">
        {formatDashboardInteger(provider.totalJobs, locale)}
      </td>
      <td className="py-3.5 px-4 text-secondary font-mono tabular-nums">
        {formatDashboardInteger(provider.successfulJobs, locale)} (
        {formatDashboardPercent(successRatePct, locale)})
      </td>
      <td className="py-3.5 px-4 font-mono font-bold text-on-surface tabular-nums">
        {formatDashboardCurrencyUsd(provider.totalCostUsd, locale, 2)}
      </td>
      <td className="py-3.5 px-4 font-mono text-on-surface-variant tabular-nums">
        {formatDashboardCurrencyUsd(provider.avgCostPerJobUsd, locale, 4)}
      </td>
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-2">
          <div className="w-16 h-2 bg-surface-container-high rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, provider.costSharePct))}%` }}
            />
          </div>
          <span className="text-xs font-mono text-on-surface-variant tabular-nums">
            {formatDashboardPercent(provider.costSharePct, locale)}
          </span>
        </div>
      </td>
      <td className="py-3.5 px-4 text-on-surface-variant font-mono tabular-nums">
        {formatDashboardInteger(provider.avgLatencyMs, locale)} ms
      </td>
    </tr>
  );
}

export function ProvidersTab({ providerCosts, locale }: ProvidersTabProps) {
  const copy = PROVIDERS_TAB_COPY[locale];

  return (
    <div className="bg-surface-container-low border border-outline-variant/25 rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-headline text-lg font-semibold text-on-surface flex items-center gap-2">
            <Activity className="w-5 h-5 text-secondary" aria-hidden="true" />
            {copy.title}
          </h3>
          <p className="font-body text-xs text-on-surface-variant mt-1">{copy.subtitle}</p>
        </div>
      </div>

      {providerCosts.length === 0 ? (
        <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/20 p-5 font-body text-sm text-on-surface-variant">
          {copy.empty}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-outline-variant/25 font-mono text-xs font-semibold uppercase text-on-surface-variant tracking-wider">
                <th className="py-3 px-4">{copy.colProvider}</th>
                <th className="py-3 px-4">{copy.colTotalJobs}</th>
                <th className="py-3 px-4">{copy.colSuccess}</th>
                <th className="py-3 px-4">{copy.colTotalCost}</th>
                <th className="py-3 px-4">{copy.colAvgJob}</th>
                <th className="py-3 px-4">{copy.colCostShare}</th>
                <th className="py-3 px-4">{copy.colAvgLatency}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {providerCosts.map((p) => (
                <ProviderCostRow key={p.provider} provider={p} locale={locale} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
