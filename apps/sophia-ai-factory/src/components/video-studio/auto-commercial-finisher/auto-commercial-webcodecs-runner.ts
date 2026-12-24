/**
 * Browser GPU WebCodecs 4-Layer Commercial Master MP4 Exporter.
 *
 * Composites `SophiaFlowProjectIR` via `renderSophiaFlowFrame` + 3-bus ducked
 * AAC audio into a standalone `1080×1920` H.264 + AAC MP4 locally (`$0.00` COGS).
 *
 * @module components/video-studio/auto-commercial-finisher/auto-commercial-webcodecs-runner
 */

import {
  renderSophiaFlowFrame,
  type FlowCanvas2DContext,
  type FlowDrawableMedia,
  type SophiaFlowProjectIR,
} from '@/seed/video/flow-nle';
import { buildBaselinePpsNal, buildBaselineSpsNal } from '@/seed/video/pilot-mp4-encoder';
import { muxAvc1AacMp4, muxAvc1Mp4, type Avc1SampleEntry } from '@/seed/video/pilot-mp4-muxer';
import {
  WEBCODECS_AUDIO_CHANNELS,
  WEBCODECS_AUDIO_SAMPLE_RATE,
  WEBCODECS_VIDEO_TIMESCALE,
  assertExportNotAborted,
  createExportRenderSurface,
  extractSpsPpsFromAvcC,
  seekVideoElementForExport,
  waitForEncoderBackpressure,
} from '../flow-scenebuilder/scenebuilder-webcodecs-helpers';
import {
  encodeMixedFlowAudioTrack,
  loadCorsImageElement,
  loadCorsVideoElement,
  releaseVideoElement,
} from './auto-commercial-audio-encoder';

export interface CommercialMasterExportOptions {
  readonly onProgress?: (pct: number) => void;
  readonly signal?: AbortSignal;
}

export interface CommercialMasterExportResult {
  readonly blob: Blob;
  readonly byteSize: number;
  readonly durationSec: number;
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly sfxEventsMixed: number;
}

const H264_PROFILES = ['avc1.42E028', 'avc1.4D4028', 'avc1.640028'] as const;

export function detectWebCodecsSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    'VideoEncoder' in window &&
    'AudioEncoder' in window &&
    typeof VideoFrame !== 'undefined'
  );
}

async function resolveSupportedH264Profile(width: number, height: number, fps: number): Promise<string | null> {
  for (const codec of H264_PROFILES) {
    const support = await VideoEncoder.isConfigSupported({
      codec, width, height, framerate: fps, bitrate: 6_000_000, latencyMode: 'realtime', avc: { format: 'avc' },
    }).catch(() => ({ supported: false }));
    if (support.supported) return codec;
  }
  return null;
}

interface LoadedExportMedia {
  readonly kolVideo: HTMLVideoElement | null;
  readonly ctaKolVideo: HTMLVideoElement | null;
  readonly ctaStartMs: number | null;
  readonly demoVideo: HTMLVideoElement | null;
  readonly stepScreenshots: readonly (HTMLImageElement | null)[];
}

async function loadExportMediaAssets(
  ir: SophiaFlowProjectIR,
  signal?: AbortSignal,
): Promise<LoadedExportMedia> {
  const kolUrl = ir.kolTrack[0]?.videoUrl;
  const ctaSegment = ir.kolTrack.at(-1);
  const ctaKolUrl = ctaSegment?.videoUrl && ctaSegment.videoUrl !== kolUrl ? ctaSegment.videoUrl : undefined;
  const demoUrl = ir.ingredients.productDemoSource.kind === 'screen_video' ? ir.ingredients.productDemoSource.videoUrl : undefined;
  const screenshotUrls = ir.ingredients.productDemoSource.kind === 'interactive_steps' ? ir.ingredients.productDemoSource.screenshots : [];
  const [kolVideo, ctaKolVideo, demoVideo, stepScreenshots] = await Promise.all([
    loadCorsVideoElement(kolUrl, signal),
    loadCorsVideoElement(ctaKolUrl, signal),
    loadCorsVideoElement(demoUrl, signal),
    Promise.all(screenshotUrls.map((u) => loadCorsImageElement(u, signal))),
  ]);
  if (kolUrl && typeof document !== 'undefined' && !kolVideo) {
    releaseVideoElement(ctaKolVideo);
    releaseVideoElement(demoVideo);
    throw new Error('Primary KOL video failed CORS/media load');
  }
  return { kolVideo, ctaKolVideo, ctaStartMs: ctaSegment?.startMs ?? null, demoVideo, stepScreenshots };
}

function resolveKolSeekTarget(media: LoadedExportMedia, timeMs: number): { video: HTMLVideoElement | null; seekMs: number } {
  if (media.ctaKolVideo && media.ctaStartMs !== null && timeMs >= media.ctaStartMs) {
    return { video: media.ctaKolVideo, seekMs: Math.max(0, timeMs - media.ctaStartMs) };
  }
  return { video: media.kolVideo, seekMs: timeMs };
}

export async function exportFlowProjectToWebCodecsMp4(
  ir: SophiaFlowProjectIR,
  options: CommercialMasterExportOptions = {},
): Promise<CommercialMasterExportResult> {
  assertExportNotAborted(options.signal);
  options.onProgress?.(4);

  const { width, height, fps, durationMs } = ir;
  const chosenCodec = await resolveSupportedH264Profile(width, height, fps);
  if (!chosenCodec) throw new Error('No supported H.264 Level 4.0 WebCodecs profile available');

  const media = await loadExportMediaAssets(ir, options.signal);

  try {
    assertExportNotAborted(options.signal);
    const { canvas, ctx } = createExportRenderSurface(width, height);
    const flowCtx = ctx as unknown as FlowCanvas2DContext;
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
          if (extracted) { spsNal = extracted.spsNal; ppsNal = extracted.ppsNal; }
        }
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        videoSamples.push({ lengthPrefixedNals: data, durationTicks: frameDurationTicks, isKeyframe: chunk.type === 'key' });
      },
      error: (err) => { encoderError = err instanceof Error ? err : new Error(String(err)); },
    });

    try {
      encoder.configure({
        codec: chosenCodec, width, height, framerate: fps, bitrate: 6_000_000, latencyMode: 'realtime', avc: { format: 'avc' },
      });
      for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
        assertExportNotAborted(options.signal);
        if (encoderError) throw encoderError;
        await waitForEncoderBackpressure(encoder);
        const timeMs = (frameIdx * 1000) / fps;
        const activeKol = resolveKolSeekTarget(media, timeMs);
        await Promise.all([seekVideoElementForExport(activeKol.video, activeKol.seekMs), seekVideoElementForExport(media.demoVideo, timeMs)]);
        renderSophiaFlowFrame(flowCtx, ir, timeMs, {
          kolFrame: activeKol.video as unknown as FlowDrawableMedia | null,
          canvasFrame: media.demoVideo as unknown as FlowDrawableMedia | null,
          stepScreenshots: media.stepScreenshots as unknown as readonly (FlowDrawableMedia | null)[],
        });
        const frame = new VideoFrame(canvas, { timestamp: Math.round(timeMs * 1000), duration: Math.round(1_000_000 / fps) });
        try { encoder.encode(frame, { keyFrame: frameIdx % (fps * 2) === 0 }); } finally { frame.close(); }
        if (frameIdx % 10 === 0 || frameIdx === totalFrames - 1) {
          options.onProgress?.(Math.min(88, Math.round(((frameIdx + 1) / totalFrames) * 88)));
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }
      await encoder.flush();
      if (encoderError) throw encoderError;
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }

    const audio = await encodeMixedFlowAudioTrack(ir, options.signal);
    const baseMux = {
      width, height, timescale: WEBCODECS_VIDEO_TIMESCALE,
      spsNal: spsNal ?? buildBaselineSpsNal(width, height),
      ppsNal: ppsNal ?? buildBaselinePpsNal(),
      samples: videoSamples,
    };
    const mp4Bytes = audio.samples.length > 0
      ? muxAvc1AacMp4({ ...baseMux, audioSampleRate: WEBCODECS_AUDIO_SAMPLE_RATE, audioChannelCount: WEBCODECS_AUDIO_CHANNELS, audioSamples: audio.samples })
      : muxAvc1Mp4(baseMux);

    options.onProgress?.(100);
    return {
      blob: new Blob([mp4Bytes.slice().buffer], { type: 'video/mp4' }),
      byteSize: mp4Bytes.byteLength, durationSec: Number((durationMs / 1000).toFixed(2)),
      width, height, fps, sfxEventsMixed: audio.sfxEventsMixed,
    };
  } finally {
    releaseVideoElement(media.kolVideo);
    releaseVideoElement(media.ctaKolVideo);
    releaseVideoElement(media.demoVideo);
  }
}
