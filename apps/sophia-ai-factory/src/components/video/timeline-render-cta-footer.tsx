/**
 * Production 4-state async render CTA footer for TimelineBrowserPreview.
 * @module components/video/timeline-render-cta-footer
 */

'use client';

import React from 'react';
import { CheckCircle2, Film, Loader2, Sparkles } from 'lucide-react';
import type { VideoRendererEngine } from '@/tree/video/render/video-renderer-port';

export interface TimelineRenderCtaFooterProps {
  productionRenderMode: boolean;
  locale: 'vi' | 'en';
  engine: VideoRendererEngine;
  isRendering: boolean;
  renderStatusMessage?: string | null;
  renderErrorMessage?: string | null;
  onTrigger: () => void;
  onOpenFlowNle?: () => void;
}

export function TimelineRenderCtaFooter({
  productionRenderMode,
  locale,
  engine,
  isRendering,
  renderStatusMessage,
  renderErrorMessage,
  onTrigger,
  onOpenFlowNle,
}: TimelineRenderCtaFooterProps): React.ReactElement {
  if (!productionRenderMode) {
    return (
      <button
        type="button"
        data-testid="trigger-mp4-render-btn"
        onClick={onTrigger}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
      >
        <Sparkles className="h-4 w-4" />
        <span>Render 1080x1920 MP4 ({engine})</span>
        <CheckCircle2 className="h-4 w-4" />
      </button>
    );
  }

  const isVi = locale === 'vi';
  const idleLabel = isVi
    ? '🚀 Duyệt & Render Video MP4 1080×1920 Ngay'
    : '🚀 Approve & Render 1080×1920 MP4 Now';
  const loadingLabel = isVi
    ? 'Đang kích hoạt render MP4 1080×1920...'
    : 'Starting 1080×1920 MP4 render...';
  const helperCopy = isVi
    ? 'Khung xem trước bố cục 5 cảnh này miễn phí ($0.00). Nhấn nút bên dưới để duyệt & chạy render MP4 1080×1920 trên cloud hoặc mở Flow NLE 60fps.'
    : 'This 5-scene layout preview is $0.00. Click below to approve & start the 1080×1920 cloud MP4 render or open Flow NLE 60fps.';

  return (
    <div className="space-y-2.5">
      <p className="text-xs leading-relaxed text-muted-foreground">{helperCopy}</p>

      {renderErrorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive"
        >
          {renderErrorMessage}
        </div>
      )}

      {renderStatusMessage && (
        <div
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs leading-relaxed text-foreground"
        >
          {renderStatusMessage}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          data-testid="trigger-mp4-render-btn"
          disabled={isRendering}
          aria-busy={isRendering}
          onClick={onTrigger}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold leading-relaxed text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {isRendering ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{isRendering ? loadingLabel : idleLabel}</span>
        </button>

        {onOpenFlowNle && (
          <button
            type="button"
            data-testid="timeline-open-flow-nle-btn"
            onClick={onOpenFlowNle}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-semibold leading-relaxed text-foreground transition-colors hover:bg-muted/60"
          >
            <Film className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi
                ? 'Mở Bàn Dựng Flow NLE (60fps WebCodecs)'
                : 'Open Flow NLE (60fps WebCodecs)'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
