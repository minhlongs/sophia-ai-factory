'use client';

/**
 * Sophia Flow SceneBuilder — 60fps 9:16 Preview Player & GPU MP4 Export CTA.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-preview-player
 */

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, Pause, Play, RotateCcw } from 'lucide-react';
import {
  clampNum,
  computeAcceleratedVideoTimeSec,
  resolveScenePalette,
} from './scenebuilder-canvas-math';
import type { SceneBuilderCopy } from './scenebuilder-copy';
import { paintSceneBuilderFrame } from './scenebuilder-frame-painter';
import {
  DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
  type ExportSceneBuilderResult,
  type SceneBuilderProject,
} from './scenebuilder-types';
import { exportSceneBuilderProjectToMp4 } from './scenebuilder-webcodecs-exporter';

export interface SceneBuilderPreviewPlayerProps {
  readonly project: SceneBuilderProject;
  readonly copy: SceneBuilderCopy;
  readonly currentMs: number;
  readonly isPlaying: boolean;
  readonly onTogglePlay: () => void;
  readonly onRestart: () => void;
}

type ExportStatus = 'idle' | 'exporting' | 'success' | 'error';

function formatByteSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function triggerMp4Download(url: string, projectId: string): void {
  if (typeof document === 'undefined' || !url) return;
  const link = document.createElement('a');
  link.href = url;
  link.download = `${projectId}-1080x1920.mp4`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function SceneBuilderPreviewPlayer({
  project,
  copy,
  currentMs,
  isPlaying,
  onTogglePlay,
  onRestart,
}: SceneBuilderPreviewPlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const [videoFrameTick, setVideoFrameTick] = useState(0);
  const [exportStatus, setExportStatus] = useState<ExportStatus>('idle');
  const [exportPct, setExportPct] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportSceneBuilderResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  useEffect(() => () => exportAbortRef.current?.abort(), []);

  useEffect(() => () => {
    if (downloadUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(downloadUrl);
    }
  }, [downloadUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    paintSceneBuilderFrame(ctx, project, currentMs, {
      screenVideo: videoRef.current,
      palette: resolveScenePalette(canvas),
    });
  }, [project, currentMs, videoFrameTick]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !project.ingredients.screenVideoUrl) return;
    const rate = clampNum(
      project.demoPlaybackRate ?? DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
      0.5,
      2.5,
    );
    if (video.defaultPlaybackRate !== rate) {
      video.defaultPlaybackRate = rate;
    }
    if (video.playbackRate !== rate) {
      video.playbackRate = rate;
    }
    if (isPlaying) {
      if (video.paused !== false) {
        void video.play?.().catch(() => {});
      }
      return;
    }
    video.pause?.();
    if (Number.isFinite(video.duration) && video.duration > 0) {
      const targetSec = computeAcceleratedVideoTimeSec(currentMs, video.duration, rate);
      if (Math.abs(video.currentTime - targetSec) > 0.05) video.currentTime = targetSec;
    }
  }, [isPlaying, currentMs, project.ingredients.screenVideoUrl, project.demoPlaybackRate]);

  const handleExportMp4 = async () => {
    if (exportStatus === 'exporting') return;
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportError(null);
    setExportPct(5);
    setExportStatus('exporting');
    try {
      const result = await exportSceneBuilderProjectToMp4(project, {
        screenVideo: videoRef.current,
        onProgress: (pct) => {
          if (!controller.signal.aborted) setExportPct(pct);
        },
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const nextUrl =
        typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
          ? URL.createObjectURL(result.blob)
          : '';
      setExportResult(result);
      setDownloadUrl(nextUrl || null);
      setExportStatus('success');
      if (nextUrl) triggerMp4Download(nextUrl, project.id);
    } catch (err) {
      if (controller.signal.aborted) return;
      setExportStatus('error');
      setExportError(err instanceof Error && err.message ? err.message : copy.exportErrorFallback);
    }
  };

  const backendLabel =
    exportResult?.backend === 'webcodecs_gpu' ? copy.exportBackendGpu : copy.exportBackendFallback;

  return (
    <section
      aria-label={copy.previewHeading}
      className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm"
    >
      <div className="flex w-full items-center justify-between gap-2">
        <h2 className="text-sm font-semibold leading-relaxed text-foreground">
          {copy.previewHeading}
        </h2>
        <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
          {(currentMs / 1000).toFixed(1)}s / {(project.durationMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div className="relative aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-2xl border border-border bg-background shadow-md">
        <canvas ref={canvasRef} width={project.width} height={project.height} aria-label={copy.previewHeading} className="h-full w-full object-contain" />
        {project.ingredients.screenVideoUrl ? (
          <video
            ref={videoRef}
            src={project.ingredients.screenVideoUrl}
            muted
            loop
            playsInline
            onLoadedData={() => setVideoFrameTick((t) => t + 1)}
            onSeeked={() => setVideoFrameTick((t) => t + 1)}
            className="sr-only"
          />
        ) : null}
      </div>

      <div className="flex w-full items-center gap-2">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? copy.pauseLabel : copy.playLabel}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-xs font-semibold leading-relaxed text-foreground transition-colors hover:bg-muted/50"
        >
          {isPlaying ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          <span>{isPlaying ? copy.pauseLabel : copy.playLabel}</span>
        </button>
        <button
          type="button"
          onClick={onRestart}
          aria-label={copy.restartLabel}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>0.0s</span>
        </button>
      </div>

      <div className="w-full space-y-2">
        <button
          type="button"
          disabled={exportStatus === 'exporting'}
          onClick={() => void handleExportMp4()}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold leading-relaxed text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {exportStatus === 'exporting' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
          <span>{exportStatus === 'exporting' ? copy.exportRunning(exportPct) : copy.exportIdle}</span>
        </button>

        {exportStatus === 'exporting' ? (
          <div role="progressbar" aria-valuenow={exportPct} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all duration-150" style={{ width: `${exportPct}%` }} />
          </div>
        ) : null}

        {exportStatus === 'success' && exportResult ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground">
            <span className="inline-flex items-center gap-1.5 leading-relaxed">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {copy.exportSuccess(formatByteSize(exportResult.byteSize), backendLabel)}
            </span>
            {downloadUrl ? (
              <button type="button" onClick={() => triggerMp4Download(downloadUrl, project.id)} className="min-h-[44px] px-2 text-xs font-semibold text-primary underline-offset-2 hover:underline">
                {copy.downloadAgain}
              </button>
            ) : null}
          </div>
        ) : null}

        {exportStatus === 'error' && exportError ? (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs leading-relaxed text-destructive">
            {exportError}
          </p>
        ) : null}
      </div>
    </section>
  );
}
