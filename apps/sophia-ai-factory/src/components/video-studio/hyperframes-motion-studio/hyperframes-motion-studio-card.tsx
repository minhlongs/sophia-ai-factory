'use client';

/**
 * Sophia HyperFrames Motion Studio — Interactive Browser GPU WebCodecs 60fps B-Roll Exporter.
 *
 * Strictly complies with Zen Design OS V2.1.0 & Sophia Design DNA DS-MKT-01:
 * semantic Tailwind tokens only, 44px touch targets, Vietnamese-safe leading-relaxed,
 * tabular-nums for metrics, JetBrains Mono for technical readouts, and 4-state async CTA.
 *
 * @module components/video-studio/hyperframes-motion-studio/hyperframes-motion-studio-card
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  paintHyperFramesStudioFrame,
  resolveHyperFramesStudioPalette,
} from './hyperframes-studio-canvas-painter';
import {
  HYPERFRAMES_SEAM_TRANSITIONS,
  HYPERFRAMES_STUDIO_PRESETS,
  createDefaultHyperFramesConfig,
  formatTruncatedFrameTimestamp,
  getHyperFramesPresetById,
  parseCustomFrameCutsJson,
  resolveHyperFramesDimensions,
  type HyperFramesAspectRatio,
  type HyperFramesBlockId,
  type HyperFramesDurationSec,
  type HyperFramesFps,
  type HyperFramesSeamTransition,
  type HyperFramesStudioConfig,
  type HyperFramesStudioLocale,
} from './hyperframes-studio-presets';
import {
  exportHyperFramesMotionToMp4,
  isHyperFramesWebCodecsSupported,
  type HyperFramesExportResult,
} from './hyperframes-webcodecs-mp4-exporter';

export interface HyperFramesMotionStudioCardProps {
  readonly locale?: HyperFramesStudioLocale;
  readonly initialPresetId?: HyperFramesBlockId;
  readonly onBrollMp4Exported?: (result: HyperFramesExportResult) => void;
  readonly className?: string;
}

type ExportPhase =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly progressPct: number }
  | { readonly status: 'success'; readonly result: HyperFramesExportResult; readonly downloadUrl: string }
  | { readonly status: 'error'; readonly message: string };

const STUDIO_COPY = {
  vi: {
    badge: 'Apache-2.0 · $0.00 WebCodecs GPU',
    title: 'HyperFrames Motion Studio (60fps B-Roll)',
    subtitle:
      'Xuất clip SaaS Motion B-Roll chuẩn sắc nét ngay trên GPU trình duyệt — 0đ phí server, sẵn sàng ghép vào Flow NLE.',
    presetLabel: '1. Chọn khối Motion SaaS (6 mẫu Apache-2.0)',
    aspectLabel: 'Tỷ lệ khung hình',
    aspectShorts: '9:16 Shorts (1080×1920)',
    aspectYoutube: '16:9 YouTube (1920×1080)',
    fpsLabel: 'Tốc độ khung hình',
    fps60: '60fps Mượt',
    fps30: '30fps Tiêu chuẩn',
    durationLabel: 'Thời lượng',
    headlineLabel: 'Tiêu đề chính (Hỗ trợ dấu tiếng Việt)',
    kpiLabel: 'Chỉ số KPI / Hoa hồng',
    couponLabel: 'Mã ưu đãi (Vanity Coupon)',
    seamLabel: 'Hiệu ứng chuyển cảnh (Seam Transition)',
    cutsLabel: 'Mốc cắt GEC Lab JSON (tùy chọn)',
    cutsPlaceholder: '[{"frame": 83, "label": "BEAT CUT"}]',
    cutsInvalid: 'JSON mốc cắt không hợp lệ — cần mảng các đối tượng có trường số "frame".',
    previewLabel: 'Xem trước khung hình chính xác',
    scrubAria: 'Thanh tua khung hình chính xác',
    framePrefix: 'Khung',
    exportIdle: (fps: number) => `⚡ Xuất Clip B-Roll MP4 ${fps}fps ($0.00 WebCodecs)`,
    exportLoading: (pct: number) => `Đang mã hóa GPU WebCodecs... ${pct}%`,
    cancelExport: 'Hủy xuất',
    exportSuccessTitle: 'Xuất MP4 thành công (0 bytes máy chủ)',
    downloadCta: 'Tải xuống MP4',
    webcodecsUnsupported:
      'Trình duyệt hiện tại chưa hỗ trợ WebCodecs GPU (VideoEncoder/VideoFrame). Vui lòng dùng Chrome/Edge/Safari mới nhất.',
    exportAborted: 'Đã hủy quá trình xuất MP4 theo yêu cầu.',
    exportFailedPrefix: 'Không thể xuất MP4 WebCodecs:',
  },
  en: {
    badge: 'Apache-2.0 · $0.00 WebCodecs GPU',
    title: 'HyperFrames Motion Studio (60fps B-Roll)',
    subtitle:
      'Export crisp commercial SaaS Motion B-Roll directly on your browser GPU — $0.00 server COGS, ready for Sophia Flow NLE.',
    presetLabel: '1. Select SaaS Motion Block (6 Apache-2.0 Presets)',
    aspectLabel: 'Aspect Ratio',
    aspectShorts: '9:16 Shorts (1080×1920)',
    aspectYoutube: '16:9 YouTube (1920×1080)',
    fpsLabel: 'Frame Rate',
    fps60: '60fps Smooth',
    fps30: '30fps Standard',
    durationLabel: 'Duration',
    headlineLabel: 'Headline (Vietnamese-Safe Line Height)',
    kpiLabel: 'KPI / Commission Metric',
    couponLabel: 'Vanity Coupon Code',
    seamLabel: 'Seam Transition',
    cutsLabel: 'GEC Lab Frame-Cut JSON (optional)',
    cutsPlaceholder: '[{"frame": 83, "label": "BEAT CUT"}]',
    cutsInvalid: 'Invalid frame-cut JSON — expected an array of objects with numeric "frame".',
    previewLabel: 'Frame-Accurate Live Preview',
    scrubAria: 'Frame-accurate preview scrubber',
    framePrefix: 'Frame',
    exportIdle: (fps: number) => `⚡ Export ${fps}fps B-Roll MP4 ($0.00 WebCodecs)`,
    exportLoading: (pct: number) => `Encoding on Browser GPU... ${pct}%`,
    cancelExport: 'Cancel',
    exportSuccessTitle: 'MP4 Ready ($0.00 Server COGS)',
    downloadCta: 'Download MP4',
    webcodecsUnsupported:
      'Browser GPU WebCodecs (VideoEncoder/VideoFrame) is unavailable in this browser. Please use latest Chrome, Edge, or Safari.',
    exportAborted: 'MP4 export was cancelled.',
    exportFailedPrefix: 'WebCodecs MP4 export failed:',
  },
} as const;

function formatByteSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function revokeUrlSafe(url: string | null): void {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

type StudioCopy = (typeof STUDIO_COPY)[HyperFramesStudioLocale];

function PresetSelectorGrid({
  copy,
  locale,
  activePresetId,
  onSelectPreset,
}: {
  readonly copy: StudioCopy;
  readonly locale: HyperFramesStudioLocale;
  readonly activePresetId: HyperFramesBlockId;
  readonly onSelectPreset: (id: HyperFramesBlockId) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider leading-relaxed text-muted-foreground">
        {copy.presetLabel}
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {HYPERFRAMES_STUDIO_PRESETS.map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectPreset(preset.id)}
              className={`min-h-[44px] rounded-xl border p-3 text-left transition-colors ${
                active
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-muted-foreground">
                  {preset.badge}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-primary">
                  {preset.defaultKpiMetric}
                </span>
              </div>
              <div className="mt-1 text-sm font-semibold leading-relaxed">
                {locale === 'vi' ? preset.titleVi : preset.titleEn}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {locale === 'vi' ? preset.descriptionVi : preset.descriptionEn}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StudioFormatControls({
  copy,
  config,
  onAspectChange,
  onFpsChange,
  onDurationChange,
}: {
  readonly copy: StudioCopy;
  readonly config: HyperFramesStudioConfig;
  readonly onAspectChange: (ratio: HyperFramesAspectRatio) => void;
  readonly onFpsChange: (fps: HyperFramesFps) => void;
  readonly onDurationChange: (sec: HyperFramesDurationSec) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.aspectLabel}
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {(['9:16', '16:9'] as const).map((ratio) => (
            <button
              key={ratio}
              type="button"
              aria-pressed={config.aspectRatio === ratio}
              onClick={() => onAspectChange(ratio)}
              className={`min-h-[44px] rounded-lg border px-2 text-xs font-medium leading-relaxed transition-colors ${
                config.aspectRatio === ratio
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              {ratio === '9:16' ? copy.aspectShorts : copy.aspectYoutube}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.fpsLabel}
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {([60, 30] as const).map((fpsOpt) => (
            <button
              key={fpsOpt}
              type="button"
              aria-pressed={config.fps === fpsOpt}
              onClick={() => onFpsChange(fpsOpt)}
              className={`min-h-[44px] rounded-lg border px-2 text-xs font-medium leading-relaxed transition-colors ${
                config.fps === fpsOpt
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              {fpsOpt === 60 ? copy.fps60 : copy.fps30}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.durationLabel}
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {([4, 6] as const).map((sec) => (
            <button
              key={sec}
              type="button"
              aria-pressed={config.durationSec === sec}
              onClick={() => onDurationChange(sec)}
              className={`min-h-[44px] rounded-lg border px-2 font-mono text-xs font-medium tabular-nums transition-colors ${
                config.durationSec === sec
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function StudioCopyFields({
  copy,
  locale,
  config,
  cutsInput,
  cutsError,
  onPatchConfig,
  onCutsInputChange,
}: {
  readonly copy: StudioCopy;
  readonly locale: HyperFramesStudioLocale;
  readonly config: HyperFramesStudioConfig;
  readonly cutsInput: string;
  readonly cutsError: boolean;
  readonly onPatchConfig: (patch: Partial<HyperFramesStudioConfig>) => void;
  readonly onCutsInputChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="space-y-1.5 sm:col-span-2">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.headlineLabel}
        </span>
        <input
          type="text"
          value={config.headline}
          onChange={(e) => onPatchConfig({ headline: e.target.value })}
          className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-sm leading-relaxed text-foreground focus:border-primary focus:outline-none"
        />
      </label>

      <label className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.kpiLabel}
        </span>
        <input
          type="text"
          value={config.kpiMetric}
          onChange={(e) => onPatchConfig({ kpiMetric: e.target.value })}
          className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold tabular-nums text-foreground focus:border-primary focus:outline-none"
        />
      </label>

      <label className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.couponLabel}
        </span>
        <input
          type="text"
          value={config.vanityCoupon}
          onChange={(e) => onPatchConfig({ vanityCoupon: e.target.value.toUpperCase() })}
          className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm text-foreground focus:border-primary focus:outline-none"
        />
      </label>

      <label className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.seamLabel}
        </span>
        <select
          value={config.seamTransition}
          onChange={(e) =>
            onPatchConfig({ seamTransition: e.target.value as HyperFramesSeamTransition })
          }
          className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
        >
          {HYPERFRAMES_SEAM_TRANSITIONS.map((item) => (
            <option key={item.id} value={item.id}>
              {locale === 'vi' ? item.labelVi : item.labelEn}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1.5">
        <span className="block text-xs font-medium leading-relaxed text-muted-foreground">
          {copy.cutsLabel}
        </span>
        <input
          type="text"
          value={cutsInput}
          placeholder={copy.cutsPlaceholder}
          onChange={(e) => onCutsInputChange(e.target.value)}
          className="min-h-[44px] w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
        />
        {cutsError && (
          <p role="alert" className="text-xs leading-relaxed text-destructive">
            {copy.cutsInvalid}
          </p>
        )}
      </label>
    </div>
  );
}

function StudioPreviewExportPanel({
  copy,
  config,
  dims,
  canvasRef,
  clampedFrame,
  totalFrames,
  truncatedTimestamp,
  exportPhase,
  onScrubFrame,
  onExportMp4,
  onCancelExport,
}: {
  readonly copy: StudioCopy;
  readonly config: HyperFramesStudioConfig;
  readonly dims: { readonly width: number; readonly height: number };
  readonly canvasRef: React.RefObject<HTMLCanvasElement | null>;
  readonly clampedFrame: number;
  readonly totalFrames: number;
  readonly truncatedTimestamp: string;
  readonly exportPhase: ExportPhase;
  readonly onScrubFrame: (frame: number) => void;
  readonly onExportMp4: () => void;
  readonly onCancelExport: () => void;
}) {
  const isExporting = exportPhase.status === 'loading';

  return (
    <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-border bg-background p-4 lg:col-span-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-relaxed text-muted-foreground">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            {copy.previewLabel}
          </span>
          <span
            data-testid="hyperframes-frame-readout"
            className="rounded-md bg-muted px-2 py-1 font-mono text-xs leading-relaxed tabular-nums text-foreground"
          >
            {copy.framePrefix} {clampedFrame} / {totalFrames - 1} · {truncatedTimestamp}
          </span>
        </div>

        <div className="flex items-center justify-center overflow-hidden rounded-xl border border-border bg-muted p-2">
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            data-testid="hyperframes-preview-canvas"
            className={
              config.aspectRatio === '9:16'
                ? 'aspect-[9/16] max-h-[340px] w-auto rounded-lg'
                : 'aspect-video w-full rounded-lg'
            }
          />
        </div>

        <div className="space-y-1">
          <input
            type="range"
            aria-label={copy.scrubAria}
            min={0}
            max={totalFrames - 1}
            step={1}
            value={clampedFrame}
            onChange={(e) => onScrubFrame(Number(e.target.value))}
            className="min-h-[44px] w-full cursor-pointer accent-primary"
          />
          <div className="flex justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
            <span>0.000000s</span>
            <span>{formatTruncatedFrameTimestamp(totalFrames - 1, config.fps)}</span>
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={onExportMp4}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold leading-relaxed text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span className="tabular-nums">{copy.exportLoading(exportPhase.progressPct)}</span>
              </>
            ) : (
              <span>{copy.exportIdle(config.fps)}</span>
            )}
          </button>

          {isExporting && (
            <button
              type="button"
              onClick={onCancelExport}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-border bg-muted px-3 text-xs font-medium leading-relaxed text-foreground hover:bg-card"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{copy.cancelExport}</span>
            </button>
          )}
        </div>

        {exportPhase.status === 'loading' && (
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${Math.min(100, Math.max(4, exportPhase.progressPct))}%` }}
            />
          </div>
        )}

        {exportPhase.status === 'success' && (
          <div
            data-testid="hyperframes-export-success"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3"
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold leading-relaxed text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{copy.exportSuccessTitle}</span>
              </div>
              <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {formatByteSize(exportPhase.result.byteSize)} · {exportPhase.result.codec} ·{' '}
                {exportPhase.result.totalFrames}f
              </p>
            </div>

            <a
              href={exportPhase.downloadUrl}
              download={exportPhase.result.fileName}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold leading-relaxed text-primary-foreground hover:opacity-90"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{copy.downloadCta}</span>
            </a>
          </div>
        )}

        {exportPhase.status === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{exportPhase.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function StudioHeaderBar({
  copy,
  dims,
  fps,
  durationSec,
}: {
  readonly copy: StudioCopy;
  readonly dims: { readonly width: number; readonly height: number };
  readonly fps: HyperFramesFps;
  readonly durationSec: HyperFramesDurationSec;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3 py-1 font-mono text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          {copy.badge}
        </span>
        <h2 className="text-xl font-semibold tracking-tight leading-relaxed text-foreground">
          {copy.title}
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {copy.subtitle}
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs tabular-nums text-muted-foreground">
        <Film className="h-4 w-4 text-primary" aria-hidden="true" />
        <span>
          {dims.width}×{dims.height} · {fps}fps · {durationSec}s
        </span>
      </div>
    </div>
  );
}

function useHyperFramesExportController(
  config: HyperFramesStudioConfig,
  copy: StudioCopy,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  onBrollMp4Exported?: (result: HyperFramesExportResult) => void,
) {
  const [exportPhase, setExportPhase] = useState<ExportPhase>({ status: 'idle' });
  const abortControllerRef = useRef<AbortController | null>(null);
  const downloadUrlRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortControllerRef.current?.abort();
      revokeUrlSafe(downloadUrlRef.current);
      downloadUrlRef.current = null;
    };
  }, []);

  const handleExportMp4 = useCallback(async () => {
    if (!isHyperFramesWebCodecsSupported()) {
      setExportPhase({ status: 'error', message: copy.webcodecsUnsupported });
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setExportPhase({ status: 'loading', progressPct: 0 });

    try {
      const palette = resolveHyperFramesStudioPalette(canvasRef.current);
      const result = await exportHyperFramesMotionToMp4(config, {
        palette,
        signal: controller.signal,
        onProgress: (pct) => {
          if (!isMountedRef.current || abortControllerRef.current !== controller || controller.signal.aborted) {
            return;
          }
          setExportPhase({ status: 'loading', progressPct: pct });
        },
      });

      if (!isMountedRef.current || abortControllerRef.current !== controller || controller.signal.aborted) {
        return;
      }

      revokeUrlSafe(downloadUrlRef.current);
      const downloadUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(result.blob)
          : '#';
      downloadUrlRef.current = downloadUrl === '#' ? null : downloadUrl;

      setExportPhase({ status: 'success', result, downloadUrl });
      onBrollMp4Exported?.(result);
    } catch (error) {
      if (!isMountedRef.current || abortControllerRef.current !== controller) {
        return;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        setExportPhase({ status: 'error', message: copy.exportAborted });
        return;
      }
      const detail = error instanceof Error ? error.message : String(error);
      setExportPhase({ status: 'error', message: `${copy.exportFailedPrefix} ${detail}` });
    }
  }, [config, copy, canvasRef, onBrollMp4Exported]);

  const handleCancelExport = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  return { exportPhase, handleExportMp4, handleCancelExport };
}

export function HyperFramesMotionStudioCard({
  locale = 'vi',
  initialPresetId = 'apple_money_count',
  onBrollMp4Exported,
  className = '',
}: HyperFramesMotionStudioCardProps) {
  const copy = STUDIO_COPY[locale];
  const [config, setConfig] = useState<HyperFramesStudioConfig>(() =>
    createDefaultHyperFramesConfig(initialPresetId, locale),
  );
  const [currentFrame, setCurrentFrame] = useState(0);
  const [cutsInput, setCutsInput] = useState('');
  const [cutsError, setCutsError] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { exportPhase, handleExportMp4, handleCancelExport } = useHyperFramesExportController(
    config,
    copy,
    canvasRef,
    onBrollMp4Exported,
  );

  const totalFrames = Math.max(1, config.durationSec * config.fps);
  const clampedFrame = Math.min(currentFrame, totalFrames - 1);
  const dims = useMemo(() => resolveHyperFramesDimensions(config.aspectRatio), [config.aspectRatio]);
  const truncatedTimestamp = useMemo(
    () => formatTruncatedFrameTimestamp(clampedFrame, config.fps),
    [clampedFrame, config.fps],
  );

  useEffect(() => {
    setConfig((prev) => {
      if (prev.locale === locale) return prev;
      const preset = getHyperFramesPresetById(prev.presetId);
      const prevDefault = prev.locale === 'vi' ? preset.defaultHeadlineVi : preset.defaultHeadlineEn;
      const nextDefault = locale === 'vi' ? preset.defaultHeadlineVi : preset.defaultHeadlineEn;
      return {
        ...prev,
        locale,
        headline: prev.headline === prevDefault ? nextDefault : prev.headline,
      };
    });
  }, [locale]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const atMs = (clampedFrame * 1000) / config.fps;
    const palette = resolveHyperFramesStudioPalette(canvas);
    paintHyperFramesStudioFrame(ctx, config, atMs, {
      palette,
      width: dims.width,
      height: dims.height,
    });
  }, [config, clampedFrame, dims.width, dims.height]);

  const handlePatchConfig = useCallback((patch: Partial<HyperFramesStudioConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectPreset = useCallback(
    (presetId: HyperFramesBlockId) => {
      const preset = getHyperFramesPresetById(presetId);
      const reparsedCuts = cutsInput.trim()
        ? parseCustomFrameCutsJson(cutsInput, preset.defaultFps)
        : [];
      setConfig((prev) => ({
        ...prev,
        presetId: preset.id,
        aspectRatio: preset.defaultAspectRatio,
        fps: preset.defaultFps,
        durationSec: preset.defaultDurationSec,
        seamTransition: preset.defaultSeamTransition,
        headline: locale === 'vi' ? preset.defaultHeadlineVi : preset.defaultHeadlineEn,
        kpiMetric: preset.defaultKpiMetric,
        vanityCoupon: preset.vanityCoupon,
        ...(reparsedCuts !== null ? { customFrameCuts: reparsedCuts } : {}),
      }));
      setCurrentFrame(0);
    },
    [locale, cutsInput],
  );

  const handleCutsInputChange = useCallback(
    (value: string) => {
      setCutsInput(value);
      const parsed = parseCustomFrameCutsJson(value, config.fps);
      if (parsed === null) {
        setCutsError(true);
        return;
      }
      setCutsError(false);
      setConfig((prev) => ({ ...prev, customFrameCuts: parsed }));
    },
    [config.fps],
  );

  return (
    <section
      aria-label={copy.title}
      className={`rounded-2xl border border-border bg-card p-5 text-foreground shadow-sm sm:p-6 ${className}`}
    >
      <StudioHeaderBar
        copy={copy}
        dims={dims}
        fps={config.fps}
        durationSec={config.durationSec}
      />

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <PresetSelectorGrid
            copy={copy}
            locale={locale}
            activePresetId={config.presetId}
            onSelectPreset={handleSelectPreset}
          />

          <StudioFormatControls
            copy={copy}
            config={config}
            onAspectChange={(aspectRatio) => handlePatchConfig({ aspectRatio })}
            onFpsChange={(fps) => {
              const reparsed = cutsInput.trim() ? parseCustomFrameCutsJson(cutsInput, fps) : [];
              handlePatchConfig({
                fps,
                ...(reparsed !== null ? { customFrameCuts: reparsed } : {}),
              });
              setCurrentFrame(0);
            }}
            onDurationChange={(durationSec) => {
              handlePatchConfig({ durationSec });
              setCurrentFrame(0);
            }}
          />

          <StudioCopyFields
            copy={copy}
            locale={locale}
            config={config}
            cutsInput={cutsInput}
            cutsError={cutsError}
            onPatchConfig={handlePatchConfig}
            onCutsInputChange={handleCutsInputChange}
          />
        </div>

        <StudioPreviewExportPanel
          copy={copy}
          config={config}
          dims={dims}
          canvasRef={canvasRef}
          clampedFrame={clampedFrame}
          totalFrames={totalFrames}
          truncatedTimestamp={truncatedTimestamp}
          exportPhase={exportPhase}
          onScrubFrame={setCurrentFrame}
          onExportMp4={handleExportMp4}
          onCancelExport={handleCancelExport}
        />
      </div>
    </section>
  );
}
