import React from 'react';
import type { WarRoomVerdict } from '@/seed/strategy/mieu-toan-types';

export type { WarRoomVerdict };
export type WarRoomLocale = 'vi' | 'en';

export interface WarRoomVerdictBadgeProps {
  readonly verdict: WarRoomVerdict;
  readonly estimatedBreakEvenViews: number | null;
  readonly locale?: WarRoomLocale;
  readonly className?: string;
}

interface VerdictVisualConfig {
  readonly pillClass: string;
  readonly dotClass: string;
  readonly label: Record<WarRoomLocale, string>;
}

const VERDICT_CONFIG: Record<WarRoomVerdict, VerdictVisualConfig> = {
  GREEN_GO: {
    pillClass:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    label: {
      vi: 'Nên chạy ngay',
      en: 'Ready to launch',
    },
  },
  YELLOW_PROBE_ONLY: {
    pillClass:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    label: {
      vi: 'Thử nghiệm nhỏ trước',
      en: 'Small test only',
    },
  },
  RED_VETO: {
    pillClass:
      'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
    label: {
      vi: 'Tạm dừng — chưa có lãi',
      en: 'Pause — not profitable',
    },
  },
  INSUFFICIENT_DATA: {
    pillClass:
      'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25',
    dotClass: 'bg-slate-500 dark:bg-slate-400',
    label: {
      vi: 'Chưa đủ dữ liệu',
      en: 'Insufficient data',
    },
  },
};

function formatViews(views: number | null, locale: WarRoomLocale): string | null {
  if (typeof views !== 'number' || !Number.isFinite(views) || views <= 0) {
    return null;
  }
  const rounded = Math.round(views);
  return rounded.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function WarRoomVerdictBadge({
  verdict,
  estimatedBreakEvenViews,
  locale = 'vi',
  className = '',
}: WarRoomVerdictBadgeProps) {
  const config = VERDICT_CONFIG[verdict];
  const formattedViews = formatViews(estimatedBreakEvenViews, locale);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-col gap-1 font-sans leading-[1.4] ${className}`.trim()}
    >
      <span
        className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.pillClass}`}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${config.dotClass}`} aria-hidden="true" />
        {config.label[locale]}
      </span>
      <p className="text-xs text-slate-600 dark:text-slate-300">
        {formattedViews ? (
          locale === 'vi' ? (
            <>
              Ước tính cần{' '}
              <span className="font-semibold tabular-nums lining-nums">~{formattedViews}</span>{' '}
              lượt xem để hòa vốn
            </>
          ) : (
            <>
              Est.{' '}
              <span className="font-semibold tabular-nums lining-nums">~{formattedViews}</span>{' '}
              views to break even
            </>
          )
        ) : locale === 'vi' ? (
          'Chưa đủ dữ liệu ước tính lượt xem hòa vốn'
        ) : (
          'Not enough data to estimate break-even views'
        )}
      </p>
    </div>
  );
}
