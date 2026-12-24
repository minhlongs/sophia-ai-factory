/**
 * 1-Click AI Reframe 4-Aspect Selector (`9:16`, `16:9`, `1:1`, `4:5` + Dual-Zone 60/40).
 *
 * Zen Design OS V2: semantic tokens only (zero raw hex), bilingual VI/EN,
 * `>= 44px` touch targets, exact crop/safe-caption readout & 1-click Reframed FCPXML export.
 *
 * @module components/video-studio/pro-handover-toolbar/ai-reframe-multi-aspect-bar
 */

'use client';

import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Crop, FileCode2, LayoutPanelTop } from 'lucide-react';
import {
  buildHandoverProExportBundle,
  computeMultiPlatformReframePreset,
  PRO_ASPECT_PRESET_LIST,
  type HandoverWordTiming,
  type ProHandoverAspectRatio,
  type ReframeLayoutMode,
} from '@/tree/video/pro-handover-finisher';
import { triggerTextBlobDownload } from './pro-xml-and-srt-export-bar';

export interface AiReframeMultiAspectBarProps {
  readonly runId: string;
  readonly productName: string;
  readonly videoUrl: string;
  readonly durationSec?: number;
  readonly scriptText?: string;
  readonly wordTimings?: ReadonlyArray<HandoverWordTiming>;
  readonly sourceWidth?: number;
  readonly sourceHeight?: number;
  readonly selectedAspect?: ProHandoverAspectRatio;
  readonly onAspectChange?: (aspect: ProHandoverAspectRatio) => void;
  readonly locale: 'vi' | 'en';
}

type ActionFeedback = 'idle' | 'exported' | 'copied' | 'error';

const REFRAME_STATIC_COPY = {
  vi: {
    title: 'AI Reframe 4 Tỉ Lệ Khung Hình Đa Nền Tảng',
    subtitle:
      'Tự động tính tọa độ cắt pixel chuẩn Shorts, YouTube, X/LinkedIn và IG/FB Feed kèm vùng phụ đề an toàn.',
    groupLabel: 'Chọn tỉ lệ khung hình',
    splitLabel: 'Chia đôi 60/40 Giao diện + KOL',
    centerLabel: 'Bám Chủ Thể Giữa Khung',
    readoutLabel: 'Đầu ra & Vùng phụ đề an toàn:',
    exportPrefix: 'Xuất FCPXML Reframe',
    exportedPrefix: 'Đã xuất FCPXML',
    copyIdle: 'Sao chép Bộ lọc Reframe',
    copyDone: 'Đã sao chép Bộ lọc Reframe',
    exportFallbackError: 'Không thể xuất FCPXML đã reframe.',
    clipboardUnavailable: 'Trình duyệt chặn quyền Clipboard.',
    copyFallbackError: 'Không thể sao chép bộ lọc Reframe.',
  },
  en: {
    title: 'AI Reframe 4-Aspect Multi-Platform Selector',
    subtitle:
      'Computes pixel-exact crop coordinates and safe caption bands for Shorts, YouTube, X/LinkedIn, and IG/FB Feed.',
    groupLabel: 'Select aspect ratio',
    splitLabel: 'Split 60/40 UI + KOL',
    centerLabel: 'Auto Speaker Center',
    readoutLabel: 'Output & Safe Caption Band:',
    exportPrefix: 'Export Reframed FCPXML',
    exportedPrefix: 'Exported FCPXML',
    copyIdle: 'Copy Reframe Filter',
    copyDone: 'Copied Reframe Filter',
    exportFallbackError: 'Failed to export reframed FCPXML.',
    clipboardUnavailable: 'Clipboard API unavailable.',
    copyFallbackError: 'Unable to copy reframe filter.',
  },
} as const;

export function AiReframeMultiAspectBar({
  runId,
  productName,
  videoUrl,
  durationSec,
  scriptText,
  wordTimings,
  sourceWidth = 1920,
  sourceHeight = 1080,
  selectedAspect,
  onAspectChange,
  locale,
}: AiReframeMultiAspectBarProps) {
  const isVi = locale === 'vi';
  const copy = REFRAME_STATIC_COPY[locale];
  const [internalAspect, setInternalAspect] = useState<ProHandoverAspectRatio>('9:16');
  const [layoutMode, setLayoutMode] = useState<ReframeLayoutMode>('split_60_40_ui_kol');
  const [feedback, setFeedback] = useState<ActionFeedback>('idle');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const activeAspect = selectedAspect ?? internalAspect;
  const safeSourceWidth = Number.isFinite(sourceWidth) && sourceWidth >= 320 ? sourceWidth : 1920;
  const safeSourceHeight = Number.isFinite(sourceHeight) && sourceHeight >= 240 ? sourceHeight : 1080;
  const preset = useMemo(
    () =>
      computeMultiPlatformReframePreset({
        sourceWidth: safeSourceWidth,
        sourceHeight: safeSourceHeight,
        targetAspect: activeAspect,
        layoutMode,
      }),
    [safeSourceWidth, safeSourceHeight, activeAspect, layoutMode],
  );

  const handleSelectAspect = (aspect: ProHandoverAspectRatio) => {
    if (selectedAspect === undefined) setInternalAspect(aspect);
    onAspectChange?.(aspect);
    setFeedback('idle');
    setErrorDetail(null);
  };

  const handleExportReframedFcpxml = () => {
    setErrorDetail(null);
    try {
      const bundle = buildHandoverProExportBundle({
        runId,
        productName,
        videoUrl,
        durationSec,
        scriptText,
        wordTimings,
        aspectRatio: activeAspect,
      });
      triggerTextBlobDownload(bundle.fcpxml, bundle.filenames.fcpxml, 'application/xml;charset=utf-8');
      setFeedback('exported');
    } catch (err) {
      setFeedback('error');
      setErrorDetail(err instanceof Error ? err.message : copy.exportFallbackError);
    }
  };

  const handleCopyFilter = async () => {
    setErrorDetail(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error(copy.clipboardUnavailable);
      await navigator.clipboard.writeText(preset.ffmpegFilter);
      setFeedback('copied');
    } catch (err) {
      setFeedback('error');
      setErrorDetail(err instanceof Error ? err.message : copy.copyFallbackError);
    }
  };

  const splitSupported = activeAspect === '9:16';
  const splitActive = preset.resolvedLayoutMode === 'split_60_40_ui_kol';
  const centerActive = preset.resolvedLayoutMode === 'auto_speaker_center';
  const exportLabel = `${feedback === 'exported' ? copy.exportedPrefix : copy.exportPrefix} (${activeAspect})`;
  const copyLabel = feedback === 'copied' ? copy.copyDone : copy.copyIdle;

  return (
    <section aria-label={copy.title} className="rounded-2xl border border-border bg-card p-4 text-foreground shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold leading-[1.4] tracking-tight text-foreground">
            <Crop className="h-4 w-4 text-primary" aria-hidden="true" />
            {copy.title}
          </h4>
          <p className="text-xs leading-relaxed text-muted-foreground">{copy.subtitle}</p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
        >
          {preset.outputWidth}×{preset.outputHeight}
        </span>
      </div>

      <div role="group" aria-label={copy.groupLabel} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PRO_ASPECT_PRESET_LIST.map((item) => {
          const isSelected = activeAspect === item.aspect;
          return (
            <button
              key={item.aspect}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleSelectAspect(item.aspect)}
              className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-2.5 py-2 text-xs font-semibold leading-[1.4] transition-colors ${
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              {isVi ? item.labelVi : item.labelEn}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={!splitSupported}
          aria-pressed={splitActive}
          onClick={() => setLayoutMode('split_60_40_ui_kol')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold leading-[1.4] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            splitActive ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground hover:bg-muted'
          }`}
        >
          <LayoutPanelTop className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.splitLabel}</span>
        </button>
        <button
          type="button"
          aria-pressed={centerActive}
          onClick={() => setLayoutMode('auto_speaker_center')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold leading-[1.4] transition-colors ${
            centerActive ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground hover:bg-muted'
          }`}
        >
          <Crop className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.centerLabel}</span>
        </button>
      </div>

      <div className="mt-3 space-y-1.5 rounded-xl border border-border bg-muted/40 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground">{copy.readoutLabel}</span>
          <span className="font-mono text-[11px] font-medium text-foreground">
            {preset.outputWidth}×{preset.outputHeight} · Y:{preset.captionSafeBand.topY}–{preset.captionSafeBand.bottomY}px (max {preset.captionSafeBand.maxWidthPx}px)
          </span>
        </div>
        <p className="truncate font-mono text-[11px] text-muted-foreground" title={preset.ffmpegFilter}>
          {preset.ffmpegFilter}
        </p>
      </div>

      {feedback === 'error' && errorDetail && (
        <div role="alert" className="mt-2.5 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorDetail}</span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleExportReframedFcpxml}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold leading-[1.4] text-foreground transition-colors hover:bg-muted"
        >
          {feedback === 'exported' ? <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> : <FileCode2 className="h-4 w-4 text-primary" aria-hidden="true" />}
          <span>{exportLabel}</span>
        </button>
        <button
          type="button"
          onClick={() => void handleCopyFilter()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold leading-[1.4] text-foreground transition-colors hover:bg-muted"
        >
          {feedback === 'copied' ? <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> : <Copy className="h-4 w-4 text-primary" aria-hidden="true" />}
          <span>{copyLabel}</span>
        </button>
      </div>
    </section>
  );
}
