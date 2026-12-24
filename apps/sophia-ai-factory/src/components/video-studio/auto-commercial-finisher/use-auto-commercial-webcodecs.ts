'use client';

/**
 * Client GPU Auto-Mastering Hook for 1-Click 4-Layer Commercial MP4 Finishing.
 *
 * Detects WebCodecs support, auto-runs when `cloudVideoUrl` transitions to ready,
 * revokes Blob URLs on unmount/re-render, and falls back cleanly to `cloudVideoUrl`.
 *
 * @module components/video-studio/auto-commercial-finisher/use-auto-commercial-webcodecs
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { SophiaFlowProjectIR } from '@/seed/video/flow-nle';
import {
  compileCommercialMasterFlowIR,
  type AutoCommercialFinisherInput,
  type AutoCommercialLayout,
} from './auto-commercial-finisher-compiler';
import {
  detectWebCodecsSupport,
  exportFlowProjectToWebCodecsMp4,
  type CommercialMasterExportOptions,
  type CommercialMasterExportResult,
} from './auto-commercial-webcodecs-runner';

export type AutoCommercialFinisherStatus =
  | 'idle'
  | 'mastering'
  | 'completed'
  | 'fallback_cloud_only';

export type CommercialMasterExporterFn = (
  ir: SophiaFlowProjectIR,
  options?: CommercialMasterExportOptions,
) => Promise<CommercialMasterExportResult>;

export interface UseAutoCommercialWebCodecsOptions {
  readonly input: AutoCommercialFinisherInput;
  readonly autoRunOnReady?: boolean;
  readonly exporter?: CommercialMasterExporterFn;
  readonly isWebCodecsSupported?: () => boolean;
}

export interface UseAutoCommercialWebCodecsResult {
  readonly status: AutoCommercialFinisherStatus;
  readonly progressPct: number;
  readonly layout: AutoCommercialLayout;
  readonly webCodecsSupported: boolean;
  readonly masteredBlobUrl: string | null;
  readonly activeVideoUrl: string;
  readonly byteSize: number | null;
  readonly durationSec: number | null;
  readonly fallbackReason: string | null;
  readonly compiledIr: SophiaFlowProjectIR | null;
  readonly setLayout: (next: AutoCommercialLayout) => void;
  readonly triggerReMaster: (overrideLayout?: AutoCommercialLayout) => Promise<void>;
}

export function useAutoCommercialWebCodecs({
  input,
  autoRunOnReady = true,
  exporter = exportFlowProjectToWebCodecsMp4,
  isWebCodecsSupported = detectWebCodecsSupport,
}: UseAutoCommercialWebCodecsOptions): UseAutoCommercialWebCodecsResult {
  const [layout, setLayoutState] = useState<AutoCommercialLayout>(
    input.preferredLayout ?? 'pip_bottom_right',
  );
  const [status, setStatus] = useState<AutoCommercialFinisherStatus>('idle');
  const [progressPct, setProgressPct] = useState(0);
  const [masteredBlobUrl, setMasteredBlobUrl] = useState<string | null>(null);
  const [byteSize, setByteSize] = useState<number | null>(null);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [compiledIr, setCompiledIr] = useState<SophiaFlowProjectIR | null>(null);

  const webCodecsSupported = isWebCodecsSupported();
  const blobUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastAutoRunKeyRef = useRef<string | null>(null);

  const revokeCurrentBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  const runMastering = useCallback(
    async (targetLayout: AutoCommercialLayout) => {
      if (!input.cloudVideoUrl) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (!webCodecsSupported) {
        revokeCurrentBlobUrl();
        setMasteredBlobUrl(null);
        setProgressPct(0);
        setFallbackReason('webcodecs_unavailable');
        setStatus('fallback_cloud_only');
        return;
      }

      setStatus('mastering');
      setProgressPct(2);
      setFallbackReason(null);

      try {
        const ir = compileCommercialMasterFlowIR({ ...input, preferredLayout: targetLayout });
        setCompiledIr(ir);
        const result = await exporter(ir, {
          signal: controller.signal,
          onProgress: (pct) => {
            if (!controller.signal.aborted) setProgressPct(pct);
          },
        });
        if (controller.signal.aborted) return;

        const nextUrl = URL.createObjectURL(result.blob);
        revokeCurrentBlobUrl();
        blobUrlRef.current = nextUrl;

        setMasteredBlobUrl(nextUrl);
        setByteSize(result.byteSize);
        setDurationSec(result.durationSec);
        setProgressPct(100);
        setStatus('completed');
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;
        revokeCurrentBlobUrl();
        setMasteredBlobUrl(null);
        setProgressPct(0);
        setFallbackReason(error instanceof Error ? error.message : 'webcodecs_export_failed');
        setStatus('fallback_cloud_only');
      }
    },
    [exporter, input, revokeCurrentBlobUrl, webCodecsSupported],
  );

  useEffect(() => {
    if (!autoRunOnReady || !input.cloudVideoUrl) return;
    const autoKey = `${input.runId}::${input.cloudVideoUrl}`;
    if (lastAutoRunKeyRef.current === autoKey) return;
    lastAutoRunKeyRef.current = autoKey;
    void runMastering(layout);
  }, [autoRunOnReady, input.cloudVideoUrl, input.runId, layout, runMastering]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      lastAutoRunKeyRef.current = null;
      revokeCurrentBlobUrl();
    };
  }, [revokeCurrentBlobUrl]);

  const setLayout = useCallback((next: AutoCommercialLayout) => setLayoutState(next), []);
  const triggerReMaster = useCallback(
    async (overrideLayout?: AutoCommercialLayout) => {
      const target = overrideLayout ?? layout;
      if (overrideLayout) setLayoutState(overrideLayout);
      await runMastering(target);
    },
    [layout, runMastering],
  );

  return {
    status,
    progressPct,
    layout,
    webCodecsSupported,
    masteredBlobUrl,
    activeVideoUrl: masteredBlobUrl ?? input.cloudVideoUrl,
    byteSize,
    durationSec,
    fallbackReason,
    compiledIr,
    setLayout,
    triggerReMaster,
  };
}
