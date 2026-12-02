import * as React from 'react';
import { useTranslations } from 'next-intl';

interface TimelineEvent {
  date: string;
  revenue: number;
  label: string;
}

interface AttributionChartProps {
  data: TimelineEvent[];
  locale?: 'vi' | 'en';
  className?: string;
}

function formatRevenueUsd(amount: number, locale: 'vi' | 'en'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function AttributionChart({
  data,
  locale = 'en',
  className = '',
}: AttributionChartProps) {
  const t = useTranslations('Growth');

  if (!data || data.length === 0) {
    const emptyText = t.has('chart_empty') ? t('chart_empty') : 'No data available';
    return (
      <div
        className={`rounded-2xl border border-outline-variant/25 bg-surface-container-low px-4 py-4 text-sm text-on-surface-variant ${className}`}
      >
        {emptyText}
      </div>
    );
  }

  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);

  return (
    <div
      className={`space-y-4 rounded-2xl border border-outline-variant/25 bg-surface-container-low p-4 ${className}`}
    >
      {data.map((item, index) => {
        const percentage = Math.min((item.revenue / maxRevenue) * 100, 100);
        return (
          <div key={index} className="flex flex-col gap-1">
            <div className="mb-1 flex justify-between gap-2 text-xs text-on-surface-variant">
              <span>{item.date} - {item.label}</span>
              <span className="font-mono font-semibold tabular-nums text-on-surface">
                {formatRevenueUsd(item.revenue, locale)}
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
              <div
                className="h-2.5 rounded-full bg-tertiary transition-[width]"
                style={{ width: `${percentage}%` }}
                role="progressbar"
                aria-label={`${item.date} - ${item.label}`}
                aria-valuenow={item.revenue}
                aria-valuemin={0}
                aria-valuemax={maxRevenue}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
