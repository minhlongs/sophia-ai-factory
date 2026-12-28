/**
 * Interactive 6-Window Post-Publish Canary Patrol & KOL GBrain Console (FE3).
 *
 * Cross-wires Wave 98's pure `evaluatePostPublishMultiPlatformFlywheel` engine
 * directly into `/dashboard/youtube/analytics` with explicit `DIAGNOSTIC_WORKBENCH`
 * labeling (`NO_FAKE_REALTIME = TRUE`), Brier calibration, and 4-state CLI copy.
 *
 * @module components/opc/opc-post-publish-patrol-console
 */

'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  evaluatePostPublishMultiPlatformFlywheel,
  type PlatformPostSnapshot,
  type PostPublishFlywheelEvaluation,
  type PostPublishPlatform,
  type PostPublishPrescription,
} from '@/tree/publishing/viral-distribution/post-publish-flywheel-evaluator';
import {
  PATROL_CHANNELS,
  PATROL_PRESETS,
  PATROL_WINDOWS,
  computeBrierScore,
  type PatrolPreset,
} from './opc-post-publish-patrol-presets';

export interface OpcPostPublishPatrolConsoleProps {
  readonly locale: 'vi' | 'en';
}

interface PatrolFormState {
  brandName: string;
  platform: PostPublishPlatform;
  elapsedHours: number;
  impressions: number;
  views: number;
  ctrPct: number;
  retention3sPct: number;
  bodyWatchPct: number;
  pinnedLinkAlive: boolean;
  bridgeClicks: number;
  commentsText: string;
  extraSnapshots: readonly PlatformPostSnapshot[];
}

function buildStateFromPreset(preset: PatrolPreset): PatrolFormState {
  return {
    brandName: preset.brandName,
    platform: preset.snapshot.platform,
    elapsedHours: preset.snapshot.elapsedHours,
    impressions: preset.snapshot.impressions,
    views: preset.snapshot.views,
    ctrPct: preset.snapshot.ctrPct ?? 4.5,
    retention3sPct: preset.snapshot.retention3sPct,
    bodyWatchPct: preset.snapshot.bodyWatchTimeSharePct ?? 50,
    pinnedLinkAlive: preset.snapshot.pinnedLinkAlive ?? true,
    bridgeClicks: preset.snapshot.bridgeClicks,
    commentsText: (preset.snapshot.topComments ?? []).join('\n'),
    extraSnapshots: preset.extraSnapshots ?? [],
  };
}

function PrescriptionCard({
  item,
  locale,
}: {
  item: PostPublishPrescription;
  locale: 'vi' | 'en';
}) {
  const isVi = locale === 'vi';
  const severityTone =
    item.severity === 'critical'
      ? 'border-destructive/50 bg-destructive/10 text-destructive'
      : item.severity === 'high'
        ? 'border-primary/40 bg-primary/10 text-primary'
        : 'border-border bg-muted/50 text-foreground';

  return (
    <li
      data-testid={`patrol-prescription-${item.code}`}
      className="space-y-1.5 rounded-xl border border-border bg-background p-3.5 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${severityTone}`}>
          {item.code}
        </span>
        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {item.platform}
        </span>
      </div>
      <p className="font-semibold text-foreground">{item.summary}</p>
      <p className="text-muted-foreground">{item.action}</p>
      {item.spinoffBrief?.suggestedGeoCompareSlug && (
        <Link
          href={`/${locale}${item.spinoffBrief.suggestedGeoCompareSlug}`}
          className="inline-flex min-h-[44px] items-center rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-primary hover:bg-primary/20"
        >
          {isVi ? 'Mở trang GEO:' : 'Open GEO page:'} /{locale}
          {item.spinoffBrief.suggestedGeoCompareSlug}
        </Link>
      )}
    </li>
  );
}

function PatrolInputsForm({
  isVi,
  form,
  onPatch,
}: {
  isVi: boolean;
  form: PatrolFormState;
  onPatch: (patch: Partial<PatrolFormState>) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-background p-4 text-xs lg:col-span-6">
      <div>
        <label htmlFor="patrol-brand" className="block font-medium text-muted-foreground">
          {isVi ? 'Thương hiệu SaaS' : 'SaaS Brand'}
        </label>
        <input
          id="patrol-brand"
          value={form.brandName}
          onChange={(e) => onPatch({ brandName: e.target.value })}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 text-foreground"
        />
      </div>
      <div>
        <label htmlFor="patrol-platform" className="block font-medium text-muted-foreground">
          {isVi ? 'Kênh xuất bản' : 'Platform'}
        </label>
        <select
          id="patrol-platform"
          value={form.platform}
          onChange={(e) => onPatch({ platform: e.target.value as PostPublishPlatform })}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 text-foreground"
        >
          {PATROL_CHANNELS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="patrol-elapsed" className="block font-medium text-muted-foreground">
          {isVi ? 'Số giờ sau đăng' : 'Elapsed Hours'}
        </label>
        <input
          id="patrol-elapsed"
          type="number"
          value={form.elapsedHours}
          onChange={(e) => onPatch({ elapsedHours: Number(e.target.value) || 0 })}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 tabular-nums text-foreground"
        />
      </div>
      <div>
        <label htmlFor="patrol-ctr" className="block font-medium text-muted-foreground">
          CTR (%)
        </label>
        <input
          id="patrol-ctr"
          type="number"
          step="0.1"
          value={form.ctrPct}
          onChange={(e) => onPatch({ ctrPct: Number(e.target.value) || 0 })}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 tabular-nums text-foreground"
        />
      </div>
      <div>
        <label htmlFor="patrol-views" className="block font-medium text-muted-foreground">
          {isVi ? 'Lượt xem (Views)' : 'Views'}
        </label>
        <input
          id="patrol-views"
          type="number"
          value={form.views}
          onChange={(e) => onPatch({ views: Number(e.target.value) || 0 })}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 tabular-nums text-foreground"
        />
      </div>
      <div>
        <label htmlFor="patrol-clicks" className="block font-medium text-muted-foreground">
          {isVi ? 'Click Cầu nối (Bridge)' : 'Bridge Clicks'}
        </label>
        <input
          id="patrol-clicks"
          type="number"
          value={form.bridgeClicks}
          onChange={(e) => onPatch({ bridgeClicks: Number(e.target.value) || 0 })}
          className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 tabular-nums text-foreground"
        />
      </div>
      <div className="col-span-2 flex min-h-[44px] items-center gap-2 pt-1">
        <input
          id="patrol-pinned-alive"
          type="checkbox"
          checked={form.pinnedLinkAlive}
          onChange={(e) => onPatch({ pinnedLinkAlive: e.target.checked })}
          className="h-4 w-4"
        />
        <label
          htmlFor="patrol-pinned-alive"
          className="inline-flex min-h-[44px] cursor-pointer items-center font-medium text-foreground"
        >
          {isVi ? 'Pinned Link Cầu nối đang hiển thị bình thường' : 'Pinned Micro-Bridge link is alive & visible'}
        </label>
      </div>
      <div className="col-span-2">
        <label htmlFor="patrol-comments" className="block font-medium text-muted-foreground">
          {isVi ? 'Bình luận nổi bật của người xem (1 dòng/comment)' : 'Top Viewer Comments (1 per line)'}
        </label>
        <textarea
          id="patrol-comments"
          rows={3}
          value={form.commentsText}
          onChange={(e) => onPatch({ commentsText: e.target.value })}
          placeholder="Cometly vs TripleWhale?"
          className="mt-1 w-full rounded-lg border border-border bg-card p-2.5 text-foreground"
        />
      </div>
    </div>
  );
}

function PatrolResultsAndBrier({
  locale,
  evaluation,
  forecastProb,
  observedOutcome,
  onForecastChange,
  onOutcomeChange,
}: {
  locale: 'vi' | 'en';
  evaluation: PostPublishFlywheelEvaluation;
  forecastProb: number;
  observedOutcome: number;
  onForecastChange: (v: number) => void;
  onOutcomeChange: (v: number) => void;
}) {
  const isVi = locale === 'vi';
  const brierScore = computeBrierScore(forecastProb, observedOutcome);

  return (
    <div className="space-y-4 lg:col-span-6">
      <div className="rounded-xl border border-border bg-background p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground">
            {isVi ? 'Phác đồ xử lý từ Engine' : 'Deterministic Engine Prescriptions'}
          </h3>
          <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
            {evaluation.activeWindow} · {evaluation.prescriptions.length}{' '}
            {isVi ? 'khuyến nghị' : 'actions'}
          </span>
        </div>
        {evaluation.prescriptions.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Không phát hiện lỗi bao bì hoặc link cầu nối ở mốc hiện tại.'
              : 'No packaging leaks or ghosted bridge alerts detected at this window.'}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {evaluation.prescriptions.map((item, idx) => (
              <PrescriptionCard key={`${item.code}-${idx}`} item={item} locale={locale} />
            ))}
          </ul>
        )}
      </div>

      <div
        data-testid="patrol-brier-calculator"
        className="space-y-3 rounded-xl border border-border bg-background p-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-foreground">
            {isVi ? 'Hiệu chuẩn GBrain · Brier Score' : 'GBrain Calibration · Brier Score'}
          </h3>
          <span
            data-testid="patrol-brier-value"
            className="rounded-md bg-primary/15 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-primary"
          >
            {brierScore.toFixed(4)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="brier-forecast" className="block font-medium text-muted-foreground">
              {isVi ? 'Xác suất cược trước đăng (0–1)' : 'Pre-Publish Bet Probability (0–1)'}
            </label>
            <input
              id="brier-forecast"
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={forecastProb}
              onChange={(e) => onForecastChange(Number(e.target.value))}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 tabular-nums text-foreground"
            />
          </div>
          <div>
            <label htmlFor="brier-outcome" className="block font-medium text-muted-foreground">
              {isVi ? 'Kết quả thực tế (0 hoặc 1)' : 'Observed Outcome (0 or 1)'}
            </label>
            <select
              id="brier-outcome"
              value={String(observedOutcome)}
              onChange={(e) => onOutcomeChange(Number(e.target.value))}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-border bg-card px-2.5 text-foreground"
            >
              <option value="1">1 — {isVi ? 'Đạt KPI thắng' : 'Won KPI target'}</option>
              <option value="0">0 — {isVi ? 'Chưa đạt' : 'Missed target'}</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OpcPostPublishPatrolConsole({ locale }: OpcPostPublishPatrolConsoleProps) {
  const isVi = locale === 'vi';
  const [form, setForm] = useState<PatrolFormState>(() => buildStateFromPreset(PATROL_PRESETS[0]!));
  const [forecastProb, setForecastProb] = useState(0.8);
  const [observedOutcome, setObservedOutcome] = useState(1);
  const [copyState, setCopyState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const patchForm = (patch: Partial<PatrolFormState>) =>
    setForm((prev) => ({ ...prev, ...patch, extraSnapshots: [] }));

  const evaluation = useMemo(() => {
    const topComments = form.commentsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const primary: PlatformPostSnapshot = {
      platform: form.platform,
      elapsedHours: form.elapsedHours,
      impressions: form.impressions,
      views: form.views,
      ctrPct: form.ctrPct,
      retention3sPct: form.retention3sPct,
      bodyWatchTimeSharePct: form.bodyWatchPct,
      pinnedLinkAlive: form.pinnedLinkAlive,
      bridgeClicks: form.bridgeClicks,
      topComments,
    };
    return evaluatePostPublishMultiPlatformFlywheel({
      brandName: form.brandName,
      snapshots: [primary, ...form.extraSnapshots],
    });
  }, [form]);

  const safeBrandArg =
    form.brandName.replace(/[^a-zA-Z0-9 ._-]/g, '').trim().slice(0, 60) || 'cometly';
  const cliCommand = `/zai-opc patrol --brand "${safeBrandArg}" --window ${evaluation.activeWindow}`;
  const handleCopyCli = async () => {
    setCopyState('loading');
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCopyState('success');
    } catch {
      setCopyState('error');
    }
  };

  return (
    <section
      data-testid="opc-post-publish-patrol-console"
      aria-label={isVi ? 'Trạm Tuần Tra Hậu Kỳ 6 Mốc & GBrain' : '6-Window Post-Publish Patrol & GBrain Console'}
      className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary">
              DIAGNOSTIC_WORKBENCH
            </span>
            <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              DIAGNOSTIC_SIMULATION
            </span>
          </div>
          <h2 className="text-lg font-bold text-foreground">
            {isVi
              ? 'Tuần Tra Hậu Xuất Bản 6 Mốc & Trạm Hiệu Chuẩn KOL GBrain'
              : '6-Window Post-Publish Canary Patrol & KOL GBrain Hub'}
          </h2>
          <p className="text-xs text-muted-foreground">
            {isVi
              ? 'Nhập chỉ số thực tế sau khi đăng hoặc chạy thử 4 kịch bản mẫu để nhận phác đồ xử lý tức thì ($0.00, không tạo dữ liệu ảo).'
              : 'Enter observed post-publish telemetry or rehearse 4 presets for deterministic prescriptions ($0.00, zero fake realtime data).'}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <button
            type="button"
            onClick={handleCopyCli}
            disabled={copyState === 'loading'}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-border bg-background px-3.5 py-2 font-mono text-xs font-semibold text-foreground hover:bg-muted/50"
          >
            {copyState === 'loading'
              ? isVi ? 'Đang chép...' : 'Copying...'
              : isVi ? 'Chép lệnh /zai-opc patrol' : 'Copy /zai-opc patrol'}
          </button>
          {copyState === 'success' && (
            <p role="status" className="text-[11px] text-primary">
              {isVi ? 'Đã chép lệnh CLI.' : 'Copied CLI command.'}
            </p>
          )}
          {copyState === 'error' && (
            <p role="alert" className="text-[11px] text-destructive">
              {isVi ? 'Không thể chép — hãy sao chép thủ công.' : 'Clipboard blocked — copy manually.'}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-foreground">
            {isVi ? 'Ma trận 6 mốc tuần tra' : '6-Window Patrol Matrix'}
          </span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {PATROL_CHANNELS.map((c) => c.label).join(' · ')}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {PATROL_WINDOWS.map((win) => (
            <div
              key={win.id}
              className={`rounded-xl border p-2.5 text-xs ${
                evaluation.activeWindow === win.id
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-background'
              }`}
            >
              <p className="font-mono font-bold text-foreground">{win.id}</p>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                {isVi ? win.focusVi : win.focusEn}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PATROL_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            data-testid={`patrol-preset-${preset.id}`}
            onClick={() => setForm(buildStateFromPreset(preset))}
            className="min-h-[44px] rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted/50"
          >
            {isVi ? preset.labelVi : preset.labelEn}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <PatrolInputsForm isVi={isVi} form={form} onPatch={patchForm} />
        <PatrolResultsAndBrier
          locale={locale}
          evaluation={evaluation}
          forecastProb={forecastProb}
          observedOutcome={observedOutcome}
          onForecastChange={setForecastProb}
          onOutcomeChange={setObservedOutcome}
        />
      </div>
    </section>
  );
}
