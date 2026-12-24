/**
 * 3-Bus Ducked Audio AAC Encoder & CORS-Safe Video Loader for Auto Commercial Finisher.
 *
 * Mixes ambient tech bed + procedural `ui_click` & `soft_whoosh` SFX via
 * `mixFlowAudioBuses` and encodes `mp4a.40.2` frames via browser WebCodecs.
 *
 * @module components/video-studio/auto-commercial-finisher/auto-commercial-audio-encoder
 */

import {
  mixFlowAudioBuses,
  type FlowFocalKeyframe,
  type SophiaFlowProjectIR,
} from '@/seed/video/flow-nle';
import type { AacAudioSampleEntry } from '@/seed/video/pilot-mp4-muxer';
import {
  WEBCODECS_AUDIO_CHANNELS,
  WEBCODECS_AUDIO_SAMPLE_RATE,
  assertExportNotAborted,
} from '../flow-scenebuilder/scenebuilder-webcodecs-helpers';

const AAC_FRAME_SAMPLES = 1024;

export function releaseVideoElement(video: HTMLVideoElement | null): void {
  if (!video) return;
  try {
    video.pause();
    video.removeAttribute('src');
    video.load();
  } catch {
    // Ignore jsdom / detached element cleanup errors
  }
}

export async function loadCorsVideoElement(
  url?: string,
  signal?: AbortSignal,
): Promise<HTMLVideoElement | null> {
  if (!url || typeof document === 'undefined' || signal?.aborted) return null;
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;

  return new Promise<HTMLVideoElement | null>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (ok && video.videoWidth > 0 && video.videoHeight > 0) {
        video.width = video.videoWidth;
        video.height = video.videoHeight;
        resolve(video);
      } else {
        releaseVideoElement(video);
        resolve(null);
      }
    };
    const onAbort = () => finish(false);
    const timer = setTimeout(() => finish(false), 4_000);
    signal?.addEventListener('abort', onAbort, { once: true });
    video.addEventListener('loadeddata', () => finish(true), { once: true });
    video.addEventListener('error', () => finish(false), { once: true });
  });
}

export async function loadCorsImageElement(
  url?: string,
  signal?: AbortSignal,
): Promise<HTMLImageElement | null> {
  if (!url || typeof document === 'undefined' || signal?.aborted) return null;
  const img = document.createElement('img');
  img.crossOrigin = 'anonymous';
  return new Promise<HTMLImageElement | null>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (ok && w > 0 && h > 0) {
        img.width = w;
        img.height = h;
        resolve(img);
      } else {
        img.removeAttribute('src');
        resolve(null);
      }
    };
    const onAbort = () => finish(false);
    const timer = setTimeout(() => finish(false), 4_000);
    signal?.addEventListener('abort', onAbort, { once: true });
    img.addEventListener('load', () => finish(true), { once: true });
    img.addEventListener('error', () => finish(false), { once: true });
    img.src = url;
  });
}

function collectFocalKeyframes(ir: SophiaFlowProjectIR): FlowFocalKeyframe[] {
  const out: FlowFocalKeyframe[] = [];
  for (const seg of ir.canvasTrack) {
    if (seg.focalKeyframes) out.push(...seg.focalKeyframes);
  }
  return out;
}

function synthesizeSoftTechAmbientPcm(durationMs: number, sampleRate: number): Float32Array {
  const length = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    out[i] = 0.25 * Math.sin(2 * Math.PI * 110 * t) + 0.15 * Math.sin(2 * Math.PI * 220 * t);
  }
  return out;
}

export async function encodeMixedFlowAudioTrack(
  ir: SophiaFlowProjectIR,
  signal?: AbortSignal,
): Promise<{ readonly samples: AacAudioSampleEntry[]; readonly sfxEventsMixed: number }> {
  assertExportNotAborted(signal);
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    return { samples: [], sfxEventsMixed: 0 };
  }

  const config: AudioEncoderConfig = {
    codec: 'mp4a.40.2',
    sampleRate: WEBCODECS_AUDIO_SAMPLE_RATE,
    numberOfChannels: WEBCODECS_AUDIO_CHANNELS,
    bitrate: 128_000,
  };
  const support = await AudioEncoder.isConfigSupported(config).catch(() => ({ supported: false }));
  if (!support.supported) return { samples: [], sfxEventsMixed: 0 };

  const totalSamples = Math.max(
    AAC_FRAME_SAMPLES,
    Math.ceil((ir.durationMs / 1000) * WEBCODECS_AUDIO_SAMPLE_RATE),
  );
  const mix = mixFlowAudioBuses({
    voiceoverPcm: new Float32Array(totalSamples),
    ambientPcm: synthesizeSoftTechAmbientPcm(ir.durationMs, WEBCODECS_AUDIO_SAMPLE_RATE),
    focalKeyframes: collectFocalKeyframes(ir),
    sampleRate: WEBCODECS_AUDIO_SAMPLE_RATE,
    ambientGainDb: ir.audio.ambientGainDb,
    sfxGainDb: ir.audio.sfxGainDb,
  });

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
    const totalFrames = Math.ceil(mix.pcm.length / AAC_FRAME_SAMPLES);
    for (let i = 0; i < totalFrames; i += 1) {
      assertExportNotAborted(signal);
      if (audioError) return { samples: [], sfxEventsMixed: mix.sfxEventsMixed };
      const slice = new Float32Array(AAC_FRAME_SAMPLES);
      const start = i * AAC_FRAME_SAMPLES;
      slice.set(mix.pcm.subarray(start, Math.min(mix.pcm.length, start + AAC_FRAME_SAMPLES)));
      const audioData = new AudioData({
        format: 'f32',
        sampleRate: WEBCODECS_AUDIO_SAMPLE_RATE,
        numberOfFrames: AAC_FRAME_SAMPLES,
        numberOfChannels: WEBCODECS_AUDIO_CHANNELS,
        timestamp: Math.round(((i * AAC_FRAME_SAMPLES) / WEBCODECS_AUDIO_SAMPLE_RATE) * 1_000_000),
        data: slice,
      });
      try {
        encoder.encode(audioData);
      } finally {
        audioData.close();
      }
    }
    await encoder.flush();
    return { samples: audioError ? [] : audioSamples, sfxEventsMixed: mix.sfxEventsMixed };
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}
