/**
 * Zen Design OS V2.1.0 Virality & Affiliate Conversion 0–99 Score Inspector Card (`Tree-14A`).
 * Uses semantic Tailwind tokens exclusively (zero raw hex literals).
 *
 * @module components/video-studio/opus-smooth-inspector/opus-virality-score-card
 */

'use client';

import React from 'react';
import { CheckCircle2, Sparkles, Wand2 } from 'lucide-react';
import type {
  OpusAutoFixAction,
  OpusConversionScoreAxes,
  OpusConversionScoreResult,
  OpusScoreLocale,
  OpusScoreTier,
} from '@/tree/video/opus-smoothness';

export interface OpusViralityScoreCardProps {
  result: OpusConversionScoreResult;
  locale: OpusScoreLocale;
  onApplyAutoFix?: (action: OpusAutoFixAction) => void;
  applyingAction?: OpusAutoFixAction | null;
}

const AXIS_ORDER: readonly (keyof OpusConversionScoreAxes)[] = [
  'hookPower',
  'narrativeFlow',
  'pacingSmoothness',
  'valueAndCouponClarity',
  'promptRelevance',
];

const AXIS_LABELS: Record<keyof OpusConversionScoreAxes, { vi: string; en: string; weight: string }> = {
  hookPower: { vi: 'Sức bật Hook (30%)', en: 'Hook Power (30%)', weight: '30%' },
  narrativeFlow: { vi: 'Mạch 3 hồi (20%)', en: 'Narrative Flow (20%)', weight: '20%' },
  pacingSmoothness: { vi: 'Nhịp & khoảng lặng (20%)', en: 'Pacing Smoothness (20%)', weight: '20%' },
  valueAndCouponClarity: { vi: 'Bằng chứng UI & Mã (20%)', en: 'UI Proof & Coupon (20%)', weight: '20%' },
  promptRelevance: { vi: 'Độ khớp Prompt (10%)', en: 'Prompt Relevance (10%)', weight: '10%' },
};

const AUTO_FIX_LABELS: Record<OpusAutoFixAction, { vi: string; en: string }> = {
  trim_dead_air: { vi: 'Cắt khoảng lặng > 350ms', en: 'Trim Dead-Air > 350ms' },
  strip_filler_words: { vi: 'Lọc từ đệm ờ/à/uh/um', en: 'Strip Filler Words' },
  sharpen_opening_hook: { vi: 'Sắc hóa Hook 3s đầu', en: 'Sharpen Opening Hook' },
  inject_broll_jumpcut_bridge: { vi: 'Chèn B-Roll che Jump-Cut', en: 'Inject B-Roll Bridge' },
  lock_coupon_cta: { vi: 'Khóa Mã giảm giá & CTA', en: 'Lock Coupon CTA' },
};

function tierBadgeClasses(tier: OpusScoreTier): string {
  switch (tier) {
    case 'S+':
      return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
    case 'A':
      return 'border-primary/30 bg-primary/15 text-primary';
    case 'B':
      return 'border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-400';
    default:
      return 'border-destructive/30 bg-destructive/15 text-destructive';
  }
}

function barFillClasses(value: number): string {
  if (value >= 85) return 'bg-emerald-500';
  if (value >= 75) return 'bg-primary';
  if (value >= 60) return 'bg-amber-500';
  return 'bg-destructive';
}

export function OpusViralityScoreCard({
  result,
  locale,
  onApplyAutoFix,
  applyingAction = null,
}: OpusViralityScoreCardProps) {
  const isVi = locale === 'vi';
  const summary = isVi ? result.summaryVi : result.summaryEn;

  return (
    <section
      data-testid="opus-virality-score-card"
      aria-label={isVi ? 'Chỉ số Virality & Chuyển đổi 0–99' : '0–99 Virality & Conversion Score'}
      className="rounded-2xl border border-border bg-card p-4 shadow-sm space-y-4"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-foreground leading-snug">
              {isVi ? 'Chỉ số Virality & Chuyển đổi' : 'Virality & Conversion Index'}
            </h3>
            <p className="text-xs text-muted-foreground tabular-nums">
              {isVi ? `Nhịp nói: ${result.wordsPerMinute} WPM` : `Cadence: ${result.wordsPerMinute} WPM`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            data-testid="opus-score-value"
            className="text-2xl font-bold tracking-tight text-foreground tabular-nums"
          >
            {result.score}
            <span className="text-xs font-medium text-muted-foreground">/99</span>
          </span>
          <span
            data-testid="opus-score-tier"
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${tierBadgeClasses(result.tier)}`}
          >
            {result.tier}
          </span>
        </div>
      </header>

      <div className="space-y-2.5">
        {AXIS_ORDER.map((axisKey) => {
          const val = result.axes[axisKey];
          const label = isVi ? AXIS_LABELS[axisKey].vi : AXIS_LABELS[axisKey].en;
          return (
            <div key={axisKey} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">{label}</span>
                <span className="font-semibold text-foreground tabular-nums">{val}/99</span>
              </div>
              <div
                role="progressbar"
                aria-label={label}
                aria-valuenow={val}
                aria-valuemin={0}
                aria-valuemax={99}
                className="h-2 w-full overflow-hidden rounded-full bg-muted"
              >
                <div
                  className={`h-full rounded-full transition-all duration-150 ${barFillClasses(val)}`}
                  style={{ width: `${Math.min(100, Math.max(0, Math.round((val / 99) * 100)))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p
        data-testid="opus-score-summary"
        className="rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-muted-foreground leading-relaxed"
      >
        {summary}
      </p>

      {result.autoFixes.length === 0 ? (
        <div
          data-testid="opus-autofix-clean"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-600 dark:text-emerald-400"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {isVi
              ? 'Cả 5 trục đều mượt — Sẵn sàng xuất bản.'
              : 'All 5 axes are smooth — Ready to publish.'}
          </span>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-foreground">
            {isVi ? 'Tối ưu 1 chạm' : '1-Click Auto-Fix'}
          </p>
          <div className="flex flex-wrap gap-2">
            {result.autoFixes.map((action) => {
              const label = isVi ? AUTO_FIX_LABELS[action].vi : AUTO_FIX_LABELS[action].en;
              const isBusy = applyingAction === action;
              return (
                <button
                  key={action}
                  type="button"
                  data-testid={`opus-autofix-${action}`}
                  disabled={isBusy || !onApplyAutoFix}
                  aria-busy={isBusy}
                  onClick={() => onApplyAutoFix?.(action)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
                >
                  <Wand2 className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
