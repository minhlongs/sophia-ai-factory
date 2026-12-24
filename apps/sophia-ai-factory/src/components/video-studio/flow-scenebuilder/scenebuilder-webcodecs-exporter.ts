/**
 * Sophia Flow SceneBuilder — Browser GPU WebCodecs `1080×1920` `30fps` MP4 Exporter.
 *
 * Zero Sophia server COGS (`$0.00`), zero R2 bytes (`0 bytes` uploaded).
 * Uses `latencyMode: 'realtime'` + Constrained Baseline/Main Level 4.0 to avoid
 * B-frame reordering with the `stts`-only `pilot-mp4-muxer`.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-webcodecs-exporter
 */

import { buildBaselinePpsNal, buildBaselineSpsNal } from '@/seed/video/pilot-mp4-encoder';
import { muxAvc1AacMp4, muxAvc1Mp4, type Avc1SampleEntry } from '@/seed/video/pilot-mp4-muxer';
import { resolveScenePalette } from './scenebuilder-canvas-math';
import { paintSceneBuilderFrame } from './scenebuilder-frame-painter';
import type { ExportSceneBuilderResult, SceneBuilderProject } from './scenebuilder-types';
import {
  WEBCODECS_AUDIO_CHANNELS,
  WEBCODECS_AUDIO_SAMPLE_RATE,
  WEBCODECS_VIDEO_TIMESCALE,
  assertExportNotAborted,
  createExportRenderSurface,
  encodeSilentAacTrack,
  exportViaPureJsFallback,
  extractSpsPpsFromAvcC,
  seekVideoElementForExport,
  waitForEncoderBackpressure,
} from './scenebuilder-webcodecs-helpers';

export { extractSpsPpsFromAvcC } from './scenebuilder-webcodecs-helpers';

export interface ExportSceneBuilderOptions {
  readonly screenVideo?: HTMLVideoElement | null;
  readonly onProgress?: (pct: number) => void;
  readonly signal?: AbortSignal;
}

async function resolveSupportedH264Codec(
  width: number,
  height: number,
  fps: number,
): Promise<string | null> {
  const candidates = ['avc1.42E028', 'avc1.4D4028', 'avc1.640028'] as const;
  for (const codec of candidates) {
    const support = await VideoEncoder.isConfigSupported({
      codec,
      width,
      height,
      framerate: fps,
      bitrate: 6_000_000,
      latencyMode: 'realtime',
      avc: { format: 'avc' },
    }).catch(() => ({ supported: false }));
    if (support.supported) return codec;
  }
  return null;
}

async function exportViaWebCodecsGpu(
  project: SceneBuilderProject,
  options: ExportSceneBuilderOptions,
): Promise<ExportSceneBuilderResult> {
  const { width, height, durationMs } = project;
  const fps = Math.max(1, project.fps);
  const chosenCodec = await resolveSupportedH264Codec(width, height, fps);
  if (!chosenCodec) throw new Error('No supported H.264 Level 4.0 WebCodecs profile available');

  const { canvas, ctx } = createExportRenderSurface(width, height);
  const palette = resolveScenePalette();
  const totalFrames = Math.max(1, Math.round((durationMs / 1000) * fps));
  const frameDurationTicks = Math.round(WEBCODECS_VIDEO_TIMESCALE / fps);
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
      bitrate: 6_000_000,
      latencyMode: 'realtime',
      avc: { format: 'avc' },
    });

    for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
      assertExportNotAborted(options.signal);
      if (encoderError) throw encoderError;

      await waitForEncoderBackpressure(encoder);
      const timeMs = (frameIdx * 1000) / fps;
      await seekVideoElementForExport(options.screenVideo, timeMs, project.demoPlaybackRate);
      paintSceneBuilderFrame(ctx, project, timeMs, { screenVideo: options.screenVideo, palette });

      const frame = new VideoFrame(canvas, {
        timestamp: Math.round(timeMs * 1000),
        duration: Math.round(1_000_000 / fps),
      });
      try {
        encoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 });
      } finally {
        frame.close();
      }

      if (frameIdx % 10 === 0 || frameIdx === totalFrames - 1) {
        options.onProgress?.(Math.min(90, Math.round(((frameIdx + 1) / totalFrames) * 90)));
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }

    await encoder.flush();
    if (encoderError) throw encoderError;
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }

  let resolvedSps: Uint8Array | null = spsNal;
  let resolvedPps: Uint8Array | null = ppsNal;
  if (!resolvedSps || !resolvedPps) {
    if (width % 16 !== 0 || height % 16 !== 0) {
      throw new Error('Missing avcC SPS/PPS for non-16-aligned dimensions');
    }
    resolvedSps = buildBaselineSpsNal(width, height);
    resolvedPps = buildBaselinePpsNal();
  }

  const audioSamples = await encodeSilentAacTrack(durationMs, options.signal);
  const mp4Bytes =
    audioSamples.length > 0
      ? muxAvc1AacMp4({
          width,
          height,
          timescale: WEBCODECS_VIDEO_TIMESCALE,
          spsNal: resolvedSps,
          ppsNal: resolvedPps,
          samples: videoSamples,
          audioSampleRate: WEBCODECS_AUDIO_SAMPLE_RATE,
          audioChannelCount: WEBCODECS_AUDIO_CHANNELS,
          audioSamples,
        })
      : muxAvc1Mp4({
          width,
          height,
          timescale: WEBCODECS_VIDEO_TIMESCALE,
          spsNal: resolvedSps,
          ppsNal: resolvedPps,
          samples: videoSamples,
        });

  options.onProgress?.(100);
  const blob = new Blob([mp4Bytes.slice().buffer], { type: 'video/mp4' });
  return {
    blob,
    byteSize: mp4Bytes.byteLength,
    durationSec: Number((durationMs / 1000).toFixed(2)),
    backend: 'webcodecs_gpu',
    width,
    height,
    fps,
  };
}

export async function exportSceneBuilderProjectToMp4(
  project: SceneBuilderProject,
  options: ExportSceneBuilderOptions = {},
): Promise<ExportSceneBuilderResult> {
  assertExportNotAborted(options.signal);
  options.onProgress?.(5);

  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    try {
      return await exportViaWebCodecsGpu(project, options);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
    }
  }
  return exportViaPureJsFallback(project, options);
}
