'use client';

/**
 * 39/39 Engine Verified Receipt Card (MD3 Expressive + AEO Citation Surface).
 *
 * Screenshot-ready proof card rendered when a live pipeline run completes.
 * Displays real server compute metrics, honest telemetry source badge
 * (LIVE D1 DATA vs STANDARD SAMPLE BRIEF), SubID HMAC seal, BigInt ledger
 * verdict, and a 4-state Copy Receipt button.
 *
 * @module components/studio-kit/pipeline-verified-receipt-card
 */

import { useState } from 'react';
import {
  formatReceiptClipboardText,
  type PipelineVerifiedReceipt,
} from '@/seed/ui/pipeline-stage-manifest';

export interface PipelineVerifiedReceiptCardProps {
  readonly locale: 'vi' | 'en';
  readonly receipt: PipelineVerifiedReceipt | null;
}

type CopyState = 'idle' | 'copying' | 'copied' | 'error';

function pickLocale(locale: 'vi' | 'en', vi: string, en: string): string {
  return locale === 'vi' ? vi : en;
}

function getReceiptHeadline(
  isComplete: boolean,
  evaluatedCount: number,
  totalEngines: number,
  locale: 'vi' | 'en',
): string {
  if (isComplete) {
    return pickLocale(
      locale,
      `BIÊN NHẬN XÁC THỰC ${evaluatedCount}/${totalEngines} ĐỘNG CƠ • SOPHIA AI FACTORY`,
      `${evaluatedCount}/${totalEngines} ENGINE VERIFIED RECEIPT • SOPHIA AI FACTORY`,
    );
  }
  return pickLocale(
    locale,
    `BIÊN NHẬN CHƯA ĐẦY ĐỦ (${evaluatedCount}/${totalEngines} ĐỘNG CƠ) • SOPHIA AI FACTORY`,
    `INCOMPLETE PIPELINE RECEIPT (${evaluatedCount}/${totalEngines} ENGINES) • SOPHIA AI FACTORY`,
  );
}

function getTelemetryBadge(
  source: PipelineVerifiedReceipt['telemetrySource'],
  locale: 'vi' | 'en',
): { readonly className: string; readonly label: string } {
  if (source === 'live_d1') {
    return {
      className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      label: pickLocale(locale, 'DỮ LIỆU D1 THỰC TẾ', 'LIVE D1 DATA'),
    };
  }
  if (source === 'customer_input') {
    return {
      className: 'bg-primary/15 text-primary',
      label: pickLocale(locale, 'DỮ LIỆU KHÁCH HÀNG NHẬP', 'CUSTOMER INPUT DATA'),
    };
  }
  return {
    className: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    label: pickLocale(locale, 'MẪU GIẢ LẬP (DEMO)', 'SYNTHETIC DEMO SAMPLE'),
  };
}

function getCopyButtonLabel(copyState: CopyState, locale: 'vi' | 'en'): string {
  if (copyState === 'copying') return pickLocale(locale, 'Đang sao chép…', 'Copying…');
  if (copyState === 'copied') return pickLocale(locale, 'Đã sao chép!', 'Copied!');
  return pickLocale(locale, 'Sao chép Biên nhận', 'Copy Verified Receipt');
}

function getCopyErrorMessage(err: unknown, locale: 'vi' | 'en'): string {
  if (err instanceof Error) return err.message;
  return pickLocale(locale, 'Không thể sao chép biên nhận.', 'Failed to copy receipt.');
}

function ReceiptMetricsGrid({
  locale,
  receipt,
}: {
  readonly locale: 'vi' | 'en';
  readonly receipt: PipelineVerifiedReceipt;
}) {
  return (
    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-xl border border-border bg-card/80 p-3">
        <div className="text-[11px] text-muted-foreground">
          {pickLocale(locale, 'Động cơ đạt chuẩn', 'Engines Verified')}
        </div>
        <div className="font-code md3-tabular-nums mt-0.5 text-sm font-bold text-foreground">
          {receipt.passedCount}/{receipt.totalEngines} Passed
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card/80 p-3">
        <div className="text-[11px] text-muted-foreground">
          {pickLocale(locale, 'Thời gian Edge', 'Edge Compute')}
        </div>
        <div className="font-code md3-tabular-nums mt-0.5 text-sm font-bold text-foreground">
          {receipt.totalComputeMs.toFixed(1)} ms
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card/80 p-3">
        <div className="text-[11px] text-muted-foreground">
          {pickLocale(locale, 'Dấu SubID HMAC', 'S2S SubID Seal')}
        </div>
        <div className="font-code mt-0.5 truncate text-xs font-bold text-foreground">
          {receipt.subIdWatermark}
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card/80 p-3">
        <div className="text-[11px] text-muted-foreground">
          {pickLocale(locale, 'Sổ cái BigInt', 'BigInt Ledger')}
        </div>
        <div className="font-code mt-0.5 truncate text-xs font-bold text-emerald-700 dark:text-emerald-300">
          {receipt.waterfallSplit} • {receipt.reconciliationVerdict}
        </div>
      </div>
    </div>
  );
}

export function PipelineVerifiedReceiptCard({
  locale,
  receipt,
}: PipelineVerifiedReceiptCardProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [copyError, setCopyError] = useState<string | null>(null);

  if (!receipt) return null;

  const evaluatedCount = receipt.passedCount + receipt.warningCount + receipt.blockedCount;
  const isComplete = evaluatedCount === receipt.totalEngines;
  const badge = getTelemetryBadge(receipt.telemetrySource, locale);

  async function handleCopy() {
    if (!receipt || copyState === 'copying') return;
    setCopyState('copying');
    setCopyError(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error(
          pickLocale(
            locale,
            'Trình duyệt không hỗ trợ sao chép tự động.',
            'Clipboard API unavailable in this browser.',
          ),
        );
      }
      await navigator.clipboard.writeText(formatReceiptClipboardText(receipt, locale));
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2200);
    } catch (err) {
      setCopyState('error');
      setCopyError(getCopyErrorMessage(err, locale));
    }
  }

  return (
    <section
      data-testid="pipeline-verified-receipt-card"
      aria-label={pickLocale(locale, 'Biên nhận xác thực 39 động cơ', '39-Engine Verified Receipt')}
      className="md3-surface-tonal aeo-citation-surface rounded-2xl border border-amber-500/35 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-code text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              {getReceiptHeadline(isComplete, evaluatedCount, receipt.totalEngines, locale)}
            </span>
            <span
              data-testid="receipt-telemetry-source"
              className={`font-code rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
            >
              {badge.label}
            </span>
          </div>
          <p className="font-code md3-tabular-nums text-[11px] text-muted-foreground">
            {receipt.executedAt}
          </p>
        </div>

        <button
          type="button"
          data-testid="copy-verified-receipt-btn"
          disabled={copyState === 'copying'}
          onClick={() => void handleCopy()}
          className="md3-pill-button inline-flex min-h-[44px] items-center border border-primary/35 bg-primary/10 px-4 text-xs font-semibold text-primary-text transition-colors hover:bg-primary/20 disabled:opacity-50"
        >
          {getCopyButtonLabel(copyState, locale)}
        </button>
      </div>

      {copyError ? (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {copyError}
        </p>
      ) : null}

      <ReceiptMetricsGrid locale={locale} receipt={receipt} />
    </section>
  );
}
