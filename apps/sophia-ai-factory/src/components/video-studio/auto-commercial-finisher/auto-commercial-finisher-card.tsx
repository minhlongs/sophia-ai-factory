'use client';

/**
 * Zen Design OS V2 Bilingual Commercial Master Finisher Card.
 *
 * Strictly semantic CSS tokens, `min-h-[44px]` touch targets, and 4 visible async states.
 *
 * @module components/video-studio/auto-commercial-finisher/auto-commercial-finisher-card
 */

import { isValidHttpUrl, sanitizeCommercialCopy } from './auto-commercial-copy-sanitizer';
import type {
  AutoCommercialFinisherInput,
  AutoCommercialLayout,
} from './auto-commercial-finisher-compiler';
import { getAutoCommercialFinisherCopy } from './auto-commercial-finisher-copy';
import {
  useAutoCommercialWebCodecs,
  type AutoCommercialFinisherStatus,
  type CommercialMasterExporterFn,
} from './use-auto-commercial-webcodecs';

export interface AutoCommercialFinisherCardProps {
  readonly input: AutoCommercialFinisherInput;
  readonly autoRunOnReady?: boolean;
  readonly exporter?: CommercialMasterExporterFn;
  readonly isWebCodecsSupported?: () => boolean;
}

function resolveStatusBadge(
  status: AutoCommercialFinisherStatus,
  copy: ReturnType<typeof getAutoCommercialFinisherCopy>,
): { readonly label: string; readonly className: string } {
  if (status === 'mastering') {
    return { label: copy.badgeMastering, className: 'border-border bg-muted text-foreground' };
  }
  if (status === 'completed') {
    return { label: copy.badgeCompleted, className: 'border-border bg-primary/10 text-primary' };
  }
  if (status === 'fallback_cloud_only') {
    return {
      label: copy.badgeFallback,
      className: 'border-border bg-destructive/10 text-destructive',
    };
  }
  return { label: copy.badgeIdle, className: 'border-border bg-muted text-foreground' };
}

export function AutoCommercialFinisherCard({
  input,
  autoRunOnReady = true,
  exporter,
  isWebCodecsSupported,
}: AutoCommercialFinisherCardProps) {
  const copy = getAutoCommercialFinisherCopy(input.locale);
  const {
    status,
    progressPct,
    layout,
    masteredBlobUrl,
    byteSize,
    durationSec,
    triggerReMaster,
  } = useAutoCommercialWebCodecs({ input, autoRunOnReady, exporter, isWebCodecsSupported });

  const isMastering = status === 'mastering';
  const isCompleted = status === 'completed' && Boolean(masteredBlobUrl);
  const isFallback = status === 'fallback_cloud_only';
  const badge = resolveStatusBadge(status, copy);
  const safeFilename = `${input.runId.replace(/[^a-zA-Z0-9_-]/g, '') || 'sophia'}-commercial-master-1080x1920.mp4`;
  const sizeLabel = byteSize && byteSize > 0 ? `${(byteSize / (1024 * 1024)).toFixed(2)} MB` : null;
  const safeCloudUrl = isValidHttpUrl(input.cloudVideoUrl) ? input.cloudVideoUrl : undefined;
  const safeActiveVideoUrl = masteredBlobUrl ?? safeCloudUrl;
  const safeProductLabel = sanitizeCommercialCopy(input.productName) || 'Commercial Video';

  const selectLayout = (next: AutoCommercialLayout) => {
    if (!isMastering) void triggerReMaster(next);
  };

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-border bg-card p-5 text-foreground shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h3 className="text-base font-semibold tracking-tight text-foreground">{copy.title}</h3>
          <p className="text-sm text-muted-foreground">{copy.subtitle}</p>
        </div>
        <span
          role="status"
          aria-live="polite"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{copy.progressAriaLabel}</span>
          <span className="font-mono tabular-nums text-foreground">{progressPct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={copy.progressAriaLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPct}
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-150"
            style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">{copy.layoutLabel}:</span>
        {(['pip_bottom_right', 'split_bottom_40'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            disabled={isMastering}
            aria-pressed={layout === mode}
            onClick={() => selectLayout(mode)}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-xl border px-4 text-sm font-medium transition-colors ${
              layout === mode
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background text-foreground hover:bg-muted'
            }`}
          >
            {mode === 'pip_bottom_right' ? copy.layoutPip : copy.layoutSplit}
          </button>
        ))}
        <button
          type="button"
          disabled={isMastering}
          onClick={() => void triggerReMaster()}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
        >
          {isMastering ? copy.masteringButton : copy.reMasterButton}
        </button>
      </div>

      {isFallback ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-border bg-destructive/10 p-3 text-sm text-foreground"
        >
          <p className="font-medium text-destructive">{copy.fallbackNoticeTitle}</p>
          <p className="mt-1 text-xs text-muted-foreground">{copy.fallbackNoticeBody}</p>
        </div>
      ) : null}

      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-background">
        <video
          key={safeActiveVideoUrl ?? 'empty'}
          src={safeActiveVideoUrl}
          controls
          playsInline
          aria-label={copy.videoAriaLabel}
          className="mx-auto aspect-[9/16] max-h-[420px] w-full bg-background object-contain"
        />
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-muted-foreground tabular-nums">
          {isCompleted && sizeLabel && durationSec
            ? `${copy.metaSpecPrefix} • ${durationSec}s • ${sizeLabel}`
            : safeProductLabel}
        </div>
        <a
          href={isCompleted && masteredBlobUrl ? masteredBlobUrl : safeCloudUrl}
          download={isCompleted ? safeFilename : undefined}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95"
        >
          {isCompleted ? copy.downloadMasterButton : copy.downloadCloudFallbackButton}
        </a>
      </div>
    </section>
  );
}
