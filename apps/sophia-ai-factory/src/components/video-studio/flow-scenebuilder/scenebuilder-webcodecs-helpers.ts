/**
 * Sophia Flow SceneBuilder — WebCodecs Helpers, Backpressure & Pure-JS Fallback Encoder.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-webcodecs-helpers
 */

import { encodePilotSlidesToMp4, type PilotMp4SlideSpec } from '@/seed/video/pilot-mp4-encoder';
import type { AacAudioSampleEntry } from '@/seed/video/pilot-mp4-muxer';
import { computeAcceleratedVideoTimeSec } from './scenebuilder-canvas-math';
import type { SceneCanvas2DContext } from './scenebuilder-overlay-painter';
import {
  DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
  type ExportSceneBuilderResult,
  type SceneBuilderProject,
} from './scenebuilder-types';

export const WEBCODECS_VIDEO_TIMESCALE = 90_000;
export const WEBCODECS_AUDIO_SAMPLE_RATE = 48_000;
export const WEBCODECS_AUDIO_CHANNELS = 1;
const AAC_FRAME_SAMPLES = 1024;
const MAX_ENCODE_QUEUE_DEPTH = 8;

export function assertExportNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('MP4 export aborted', 'AbortError');
  }
}

/** Extracts raw SPS and PPS NAL units from an ISO 14496-15 `avcC` decoder description. */
export function extractSpsPpsFromAvcC(
  description?: AllowSharedBufferSource,
): { spsNal: Uint8Array; ppsNal: Uint8Array } | null {
  if (!description) return null;
  const bytes = ArrayBuffer.isView(description)
    ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
    : new Uint8Array(description);
  if (bytes.byteLength < 11 || bytes[0] !== 1) return null;

  const numSps = bytes[5]! & 0x1f;
  if (numSps < 1) return null;
  const spsLen = (bytes[6]! << 8) | bytes[7]!;
  const spsStart = 8;
  const spsEnd = spsStart + spsLen;
  if (spsLen <= 0 || spsEnd + 3 > bytes.byteLength) return null;

  const numPps = bytes[spsEnd]!;
  if (numPps < 1) return null;
  const ppsLen = (bytes[spsEnd + 1]! << 8) | bytes[spsEnd + 2]!;
  const ppsStart = spsEnd + 3;
  const ppsEnd = ppsStart + ppsLen;
  if (ppsLen <= 0 || ppsEnd > bytes.byteLength) return null;

  return { spsNal: bytes.slice(spsStart, spsEnd), ppsNal: bytes.slice(ppsStart, ppsEnd) };
}

export function createExportRenderSurface(width: number, height: number): {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: SceneCanvas2DContext;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) return { canvas, ctx };
  }
  throw new Error('Canvas2D context unavailable for WebCodecs export');
}

/** Yields to GPU dequeue or event loop to avoid OOM and keep progress/abort responsive. */
export async function waitForEncoderBackpressure(encoder: VideoEncoder): Promise<void> {
  if (typeof encoder.encodeQueueSize !== 'number' || encoder.encodeQueueSize < MAX_ENCODE_QUEUE_DEPTH) {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 16);
    if (typeof encoder.addEventListener === 'function') {
      encoder.addEventListener(
        'dequeue',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    }
  });
}

/** Seeks a loaded `<video>` element to the accelerated export timestamp and awaits `seeked`. */
export async function seekVideoElementForExport(
  video: HTMLVideoElement | null | undefined,
  timeMs: number,
  demoPlaybackRate: number = DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
): Promise<void> {
  if (!video || video.readyState < 2 || !Number.isFinite(video.duration) || video.duration <= 0) {
    return;
  }
  const targetSec = computeAcceleratedVideoTimeSec(timeMs, video.duration, demoPlaybackRate);
  if (Math.abs(video.currentTime - targetSec) < 0.005) return;

  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 120);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    if (typeof video.addEventListener === 'function') {
      video.addEventListener('seeked', done, { once: true });
    }
    video.currentTime = targetSec;
  });
}

export async function encodeSilentAacTrack(
  durationMs: number,
  signal?: AbortSignal,
): Promise<AacAudioSampleEntry[]> {
  assertExportNotAborted(signal);
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return [];

  const config: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate: WEBCODECS_AUDIO_SAMPLE_RATE,
    numberOfChannels: WEBCODECS_AUDIO_CHANNELS,
    bitrate: 128_000,
  };
  const support = await AudioEncoder.isConfigSupported(config).catch(() => ({ supported: false }));
  if (!support.supported) return [];

  const audioSamples: AacAudioSampleEntry[] = [];
  let audioError: Error | null = null;
  const encoder = new AudioEncoder({
    output: (chunk) => {
      const raw = new Uint8Array(chunk.byteLength);
      chunk.copyTo(raw);
      if (raw.byteLength > 0) {
        audioSamples.push({ rawAacFrame: raw, durationSamples: AAC_FRAME_SAMPLES });
      }
    },
    error: (err) => {
      audioError = err instanceof Error ? err : new Error(String(err));
    },
  });

  try {
    encoder.configure(config);
    const totalSamples = Math.ceil((durationMs / 1000) * WEBCODECS_AUDIO_SAMPLE_RATE);
    const totalFrames = Math.max(1, Math.ceil(totalSamples / AAC_FRAME_SAMPLES));
    const silentPcm = new Float32Array(AAC_FRAME_SAMPLES);

    for (let i = 0; i < totalFrames; i += 1) {
      assertExportNotAborted(signal);
      if (audioError) return [];
      const timestampUs = Math.round(
        ((i * AAC_FRAME_SAMPLES) / WEBCODECS_AUDIO_SAMPLE_RATE) * 1_000_000,
      );
      const audioData = new AudioData({
        format: 'f32',
        sampleRate: WEBCODECS_AUDIO_SAMPLE_RATE,
        numberOfFrames: AAC_FRAME_SAMPLES,
        numberOfChannels: WEBCODECS_AUDIO_CHANNELS,
        timestamp: timestampUs,
        data: silentPcm,
      });
      try {
        encoder.encode(audioData);
      } finally {
        audioData.close();
      }
    }
    await encoder.flush();
    return audioError ? [] : audioSamples;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}

export async function exportViaPureJsFallback(
  project: SceneBuilderProject,
  options: { readonly onProgress?: (pct: number) => void; readonly signal?: AbortSignal },
): Promise<ExportSceneBuilderResult> {
  assertExportNotAborted(options.signal);
  options.onProgress?.(20);

  const slides: PilotMp4SlideSpec[] = project.beats.map((beat, idx) => ({
    label: `${project.topHookBadge} · ${beat.stepTitle}`,
    headline: beat.screenCaption,
    body: beat.scriptLine,
    footerCta: project.couponCode ? `CODE: ${project.couponCode}` : project.ingredients.productName,
    referralShortUrl: project.ingredients.productName,
    durationSec: Math.max(1, Number(((beat.endMs - beat.startMs) / 1000).toFixed(2))),
    accentIndex: idx,
  }));

  options.onProgress?.(65);
  const artifact = await encodePilotSlidesToMp4({ slides, width: 320, height: 576 });

  assertExportNotAborted(options.signal);
  options.onProgress?.(100);
  const blob = new Blob([artifact.bytes.slice().buffer], { type: 'video/mp4' });
  return {
    blob,
    byteSize: artifact.byteSize,
    durationSec: artifact.durationSec,
    backend: 'pure_js_fallback',
    width: artifact.width,
    height: artifact.height,
    fps: Math.max(1, project.fps),
  };
}
