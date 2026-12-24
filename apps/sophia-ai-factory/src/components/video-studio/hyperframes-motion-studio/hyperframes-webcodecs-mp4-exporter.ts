/**
 * Sophia HyperFrames Motion Studio — Zero-COGS Browser GPU WebCodecs H.264 MP4 Exporter.
 *
 * Exports deterministic 60fps/30fps `1080×1920` (9:16) or `1920×1080` (16:9) MP4 clips
 * directly in the browser (`$0.00` server COGS, `0` bytes R2) via WebCodecs `VideoEncoder`
 * and Sophia's ISO BMFF `muxAvc1Mp4`.
 *
 * @module components/video-studio/hyperframes-motion-studio/hyperframes-webcodecs-mp4-exporter
 */

import { buildBaselinePpsNal, buildBaselineSpsNal } from '@/seed/video/pilot-mp4-encoder';
import { muxAvc1Mp4, type Avc1SampleEntry } from '@/seed/video/pilot-mp4-muxer';
import {
  paintHyperFramesStudioFrame,
  resolveHyperFramesStudioPalette,
  type HyperFramesCanvas2DContext,
  type HyperFramesStudioPalette,
} from './hyperframes-studio-canvas-painter';
import {
  resolveHyperFramesDimensions,
  type HyperFramesBlockId,
  type HyperFramesFps,
  type HyperFramesStudioConfig,
} from './hyperframes-studio-presets';

export const HYPERFRAMES_VIDEO_TIMESCALE = 90_000;
const H264_LEVEL_42_CANDIDATES = [
  'avc1.42E02A',
  'avc1.4D402A',
  'avc1.64002A',
  'avc1.42E028',
  'avc1.4D4028',
  'avc1.640028',
] as const;
const H264_LEVEL_40_CANDIDATES = ['avc1.42E028', 'avc1.4D4028', 'avc1.640028'] as const;
const MAX_ENCODE_QUEUE_DEPTH = 8;

export interface HyperFramesExportResult {
  readonly blob: Blob;
  readonly byteSize: number;
  readonly durationSec: number;
  readonly width: number;
  readonly height: number;
  readonly fps: HyperFramesFps;
  readonly totalFrames: number;
  readonly codec: string;
  readonly presetId: HyperFramesBlockId;
  readonly fileName: string;
}

export interface ExportHyperFramesOptions {
  readonly onProgress?: (pct: number) => void;
  readonly signal?: AbortSignal;
  readonly palette?: HyperFramesStudioPalette;
}

export function isHyperFramesWebCodecsSupported(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('HyperFrames MP4 export aborted', 'AbortError');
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

  let offset = 6;
  let firstSps: Uint8Array | null = null;
  for (let i = 0; i < numSps; i += 1) {
    if (offset + 2 > bytes.byteLength) return null;
    const spsLen = (bytes[offset]! << 8) | bytes[offset + 1]!;
    offset += 2;
    if (spsLen <= 0 || offset + spsLen > bytes.byteLength) return null;
    if (i === 0) firstSps = bytes.slice(offset, offset + spsLen);
    offset += spsLen;
  }
  if (!firstSps || offset + 3 > bytes.byteLength) return null;

  const numPps = bytes[offset]!;
  if (numPps < 1) return null;
  const ppsLen = (bytes[offset + 1]! << 8) | bytes[offset + 2]!;
  const ppsStart = offset + 3;
  const ppsEnd = ppsStart + ppsLen;
  if (ppsLen <= 0 || ppsEnd > bytes.byteLength) return null;

  return { spsNal: firstSps, ppsNal: bytes.slice(ppsStart, ppsEnd) };
}

function createOffscreenRenderSurface(width: number, height: number): {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: HyperFramesCanvas2DContext;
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
  throw new Error('Canvas2D context unavailable for HyperFrames WebCodecs export');
}

async function waitForEncoderBackpressure(encoder: VideoEncoder): Promise<void> {
  if (
    typeof encoder.encodeQueueSize !== 'number' ||
    encoder.encodeQueueSize < MAX_ENCODE_QUEUE_DEPTH
  ) {
    return;
  }
  await new Promise<void>((resolve) => {
    const onDequeue = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      if (typeof encoder.removeEventListener === 'function') {
        encoder.removeEventListener('dequeue', onDequeue);
      }
      resolve();
    }, 16);
    if (typeof encoder.addEventListener === 'function') {
      encoder.addEventListener('dequeue', onDequeue, { once: true });
    }
  });
}

export async function resolveHyperFramesH264Codec(
  width: number,
  height: number,
  fps: HyperFramesFps,
): Promise<string | null> {
  if (!isHyperFramesWebCodecsSupported()) return null;
  const bitrate = fps >= 60 ? 8_000_000 : 6_000_000;
  const candidates = fps >= 60 ? H264_LEVEL_42_CANDIDATES : H264_LEVEL_40_CANDIDATES;
  for (const codec of candidates) {
    const support = await VideoEncoder.isConfigSupported({
      codec,
      width,
      height,
      framerate: fps,
      bitrate,
      latencyMode: 'realtime',
      avc: { format: 'avc' },
    }).catch(() => ({ supported: false }));
    if (support.supported) return codec;
  }
  return null;
}

function resolveSpsPpsOrFallback(
  spsNal: Uint8Array | null,
  ppsNal: Uint8Array | null,
  chosenCodec: string,
  width: number,
  height: number,
): { readonly spsNal: Uint8Array; readonly ppsNal: Uint8Array } {
  if (spsNal && ppsNal) return { spsNal, ppsNal };
  if (!chosenCodec.startsWith('avc1.42')) {
    throw new Error(`Missing avcC SPS/PPS decoder description for profile ${chosenCodec}`);
  }
  const alignedW = Math.ceil(width / 16) * 16;
  const alignedH = Math.ceil(height / 16) * 16;
  return {
    spsNal: buildBaselineSpsNal(alignedW, alignedH),
    ppsNal: buildBaselinePpsNal(),
  };
}

export async function exportHyperFramesMotionToMp4(
  config: HyperFramesStudioConfig,
  options: ExportHyperFramesOptions = {},
): Promise<HyperFramesExportResult> {
  assertNotAborted(options.signal);
  if (!isHyperFramesWebCodecsSupported()) {
    throw new Error('Browser GPU WebCodecs (VideoEncoder/VideoFrame) is not available');
  }

  const { width, height } = resolveHyperFramesDimensions(config.aspectRatio);
  const fps = config.fps;
  const durationSec = config.durationSec;
  const chosenCodec = await resolveHyperFramesH264Codec(width, height, fps);
  if (!chosenCodec) {
    throw new Error('No supported H.264 Level 4.0/4.2 WebCodecs profile available');
  }

  options.onProgress?.(2);
  const { canvas, ctx } = createOffscreenRenderSurface(width, height);
  const palette = options.palette ?? resolveHyperFramesStudioPalette();
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const frameDurationTicks = Math.round(HYPERFRAMES_VIDEO_TIMESCALE / fps);
  const videoSamples: Avc1SampleEntry[] = [];
  let spsNal: Uint8Array | null = null;
  let ppsNal: Uint8Array | null = null;
  let encoderError: Error | null = null;

  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      if (!spsNal && metadata?.decoderConfig?.description) {
        const extracted = extractSpsPpsFromAvcC(metadata.decoderConfig.description);
        if (extracted) {
          spsNal = extracted.spsNal;
          ppsNal = extracted.ppsNal;
        }
      }
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      videoSamples.push({
        lengthPrefixedNals: data,
        durationTicks: frameDurationTicks,
        isKeyframe: chunk.type === 'key',
      });
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });

  try {
    encoder.configure({
      codec: chosenCodec,
      width,
      height,
      framerate: fps,
      bitrate: fps >= 60 ? 8_000_000 : 6_000_000,
      latencyMode: 'realtime',
      avc: { format: 'avc' },
    });

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
      assertNotAborted(options.signal);
      if (encoderError) throw encoderError;

      await waitForEncoderBackpressure(encoder);
      assertNotAborted(options.signal);
      if (encoderError) throw encoderError;

      const timeMs = (frameIdx * 1000) / fps;
      paintHyperFramesStudioFrame(ctx, config, timeMs, { palette, width, height });

      const frame = new VideoFrame(canvas, {
        timestamp: Math.round(timeMs * 1000),
        duration: Math.round(1_000_000 / fps),
      });
      try {
        encoder.encode(frame, { keyFrame: frameIdx % fps === 0 });
      } finally {
        frame.close();
      }

      if (frameIdx % 12 === 0 || frameIdx === totalFrames - 1) {
        options.onProgress?.(Math.min(92, Math.round(((frameIdx + 1) / totalFrames) * 92)));
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }

    assertNotAborted(options.signal);
    if (encoderError) throw encoderError;
    await encoder.flush();
    if (encoderError) throw encoderError;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }

  assertNotAborted(options.signal);
  const { spsNal: resolvedSps, ppsNal: resolvedPps } = resolveSpsPpsOrFallback(
    spsNal,
    ppsNal,
    chosenCodec,
    width,
    height,
  );

  const mp4Bytes = muxAvc1Mp4({
    width,
    height,
    timescale: HYPERFRAMES_VIDEO_TIMESCALE,
    spsNal: resolvedSps,
    ppsNal: resolvedPps,
    samples: videoSamples,
  });

  options.onProgress?.(100);
  const blob = new Blob([mp4Bytes.slice().buffer], { type: 'video/mp4' });
  const ratioSlug = config.aspectRatio.replace(':', 'x');
  return {
    blob,
    byteSize: mp4Bytes.byteLength,
    durationSec,
    width,
    height,
    fps,
    totalFrames,
    codec: chosenCodec,
    presetId: config.presetId,
    fileName: `sophia-hyperframes-${config.presetId}-${ratioSlug}-${fps}fps.mp4`,
  };
}
