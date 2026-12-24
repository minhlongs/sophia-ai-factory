'use client';

/**
 * Sophia Flow SceneBuilder — Live SaaS Tab Recorder & Local File Capture Hook.
 *
 * Wraps `startScreenCaptureWithClickLog` with 10s auto-stop, native track-ended
 * handling, MediaRecorder error/unmount safety, and click-to-1.85x focal mapping.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-capture-hook
 */

import { useEffect, useRef, useState } from 'react';
import {
  startScreenCaptureWithClickLog,
  type ScreenCaptureSession,
} from '@/components/video-studio/hybrid-screen-recorder';
import type { SceneBuilderFocalClick } from './scenebuilder-types';

export type ScreenCaptureStatus = 'idle' | 'recording' | 'success' | 'error';

export interface CapturedScreenMediaPayload {
  readonly sourceKind: 'live_tab_recording' | 'local_video_file';
  readonly objectUrl: string;
  readonly fileName: string;
  readonly capturedClicks?: readonly SceneBuilderFocalClick[];
}

const AUTO_STOP_MS = 10_000;

export function useTabScreenCapture(params: {
  readonly durationMs: number;
  readonly errorFallback: string;
  readonly onCaptured: (payload: CapturedScreenMediaPayload) => void;
}) {
  const { durationMs, errorFallback, onCaptured } = params;
  const [status, setStatus] = useState<ScreenCaptureStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  const sessionRef = useRef<ScreenCaptureSession | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopActiveRecording = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (sessionRef.current) {
      sessionRef.current.stop();
      sessionRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (recorderRef.current) recorderRef.current.onstop = null;
      stopActiveRecording();
    };
  }, []);

  const toggleRecordTab = async () => {
    if (status === 'recording') {
      stopActiveRecording();
      return;
    }
    setErrorMessage(null);
    setStatus('recording');

    try {
      const session = await startScreenCaptureWithClickLog({
        defaultScale: 1.85,
        defaultHoldMs: 1600,
        frameRate: 30,
      });
      if (!isMountedRef.current) {
        session.stop();
        return;
      }
      sessionRef.current = session;
      const chunks: Blob[] = [];

      const finalize = () => {
        if (!isMountedRef.current) return;
        const mappedClicks: SceneBuilderFocalClick[] = session.getClicks().map((click, idx) => ({
          id: `live-click-${idx + 1}`,
          timestampMs: Math.min(durationMs - 1500, 6200 + click.timestampMs),
          x: click.x,
          y: click.y,
          targetScale: 1.85,
          holdMs: click.holdMs ?? 1600,
          label: `Click ${idx + 1}`,
        }));
        const objectUrl =
          chunks.length > 0 &&
          typeof URL !== 'undefined' &&
          typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }))
            : '';
        onCaptured({
          sourceKind: 'live_tab_recording',
          objectUrl,
          fileName: 'live-saas-tab-10s.webm',
          capturedClicks: mappedClicks.length > 0 ? mappedClicks : undefined,
        });
        setStatus('success');
      };

      const tracks =
        typeof session.stream?.getVideoTracks === 'function'
          ? session.stream.getVideoTracks()
          : [];
      tracks[0]?.addEventListener?.('ended', () => stopActiveRecording(), { once: true });

      if (typeof MediaRecorder !== 'undefined') {
        const recorder = new MediaRecorder(session.stream);
        recorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onerror = () => {
          stopActiveRecording();
          if (isMountedRef.current) {
            setStatus('error');
            setErrorMessage(errorFallback);
          }
        };
        recorder.onstop = finalize;
        recorder.start(250);
        timerRef.current = setTimeout(() => stopActiveRecording(), AUTO_STOP_MS);
      } else {
        finalize();
        session.stop();
        sessionRef.current = null;
      }
    } catch (err) {
      stopActiveRecording();
      if (!isMountedRef.current) return;
      setStatus('error');
      setErrorMessage(err instanceof Error && err.message ? err.message : errorFallback);
    }
  };

  const handleLocalFile = (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    const objectUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(file)
        : '';
    onCaptured({ sourceKind: 'local_video_file', objectUrl, fileName: file.name });
    setStatus('success');
  };

  return {
    status,
    errorMessage,
    resetStatus: () => {
      setStatus('idle');
      setErrorMessage(null);
    },
    toggleRecordTab,
    handleLocalFile,
  };
}
