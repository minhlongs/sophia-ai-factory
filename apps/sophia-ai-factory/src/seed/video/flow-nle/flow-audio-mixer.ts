/**
 * 3-Bus PCM Audio Mixer for Sophia Flow NLE.
 *
 * Bus 1: Voiceover (0 dB reference)
 * Bus 2: Ambient Foley (-24 dB baseline with automatic -6 dB voice-activity ducking)
 * Bus 3: Procedural UI Click & Soft Whoosh SFX at FlowFocalKeyframe timestamps (-14 dB)
 * Output: Smooth tanh soft-clipped strictly inside [-0.95, 0.95].
 *
 * Layer: seed/video/flow-nle (pure deterministic Float32Array DSP)
 * @module seed/video/flow-nle/flow-audio-mixer
 */

import type { FlowFocalKeyframe } from './flow-project-ir';

export interface FlowAudioMixInput {
  readonly voiceoverPcm: Float32Array;
  readonly ambientPcm?: Float32Array;
  readonly focalKeyframes?: readonly FlowFocalKeyframe[];
  readonly sampleRate?: number;
  readonly ambientGainDb?: number;
  readonly sfxGainDb?: number;
  readonly duckingDb?: number;
}

export interface FlowAudioMixResult {
  readonly pcm: Float32Array;
  readonly sampleRate: number;
  readonly peakAbs: number;
  readonly sfxEventsMixed: number;
  readonly duckedFramesRatio: number;
}

const DEFAULT_SAMPLE_RATE = 48_000;
const DEFAULT_AMBIENT_GAIN_DB = -24;
const DEFAULT_SFX_GAIN_DB = -14;
const DEFAULT_DUCKING_DB = -6;
const VOICE_ACTIVITY_RMS_THRESHOLD = 0.015;
const SOFT_CLIP_CEILING = 0.95;

export function dbToLinear(db: number): number {
  return Number.isFinite(db) ? Math.pow(10, db / 20) : 0;
}

function softClipSample(sample: number): number {
  if (!Number.isFinite(sample)) return 0;
  return SOFT_CLIP_CEILING * Math.tanh(sample / SOFT_CLIP_CEILING);
}

/**
 * Procedurally synthesizes crisp `ui_click` or `soft_whoosh` mono PCM bursts.
 */
export function synthesizeFlowSfxBurst(
  kind: 'ui_click' | 'soft_whoosh',
  sampleRate = DEFAULT_SAMPLE_RATE,
): Float32Array {
  const safeRate = Math.max(8_000, Math.round(sampleRate));

  if (kind === 'ui_click') {
    const length = Math.max(1, Math.round(safeRate * 0.028));
    const out = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const t = i / safeRate;
      const env = Math.exp(-t * 170);
      const tone =
        0.65 * Math.sin(2 * Math.PI * 1_850 * t) +
        0.35 * Math.sin(2 * Math.PI * 3_600 * t);
      out[i] = tone * env;
    }
    return out;
  }

  const length = Math.max(1, Math.round(safeRate * 0.18));
  const out = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const progress = i / length;
    const hann = 0.5 * (1 - Math.cos(2 * Math.PI * progress));
    const freq = 220 + 460 * progress;
    phase += (2 * Math.PI * freq) / safeRate;
    out[i] = (0.7 * Math.sin(phase) + 0.3 * Math.sin(phase * 1.97)) * hann * 0.85;
  }
  return out;
}

function computeFrameRms(buf: Float32Array, start: number, end: number): number {
  let sumSq = 0;
  for (let i = start; i < end; i++) {
    const v = buf[i];
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / Math.max(1, end - start));
}

function mixVoiceAndDuckedAmbient(
  out: Float32Array,
  voiceoverPcm: Float32Array,
  ambientPcm: Float32Array | undefined,
  sampleRate: number,
  ambientLinear: number,
  duckLinear: number,
): number {
  const totalSamples = voiceoverPcm.length;
  const frameSize = Math.max(1, Math.round(sampleRate * 0.02));
  const numFrames = Math.ceil(totalSamples / frameSize);
  const ambientLen = ambientPcm?.length ?? 0;
  let duckedFrames = 0;
  let currentDuckGain = 1;

  for (let f = 0; f < numFrames; f++) {
    const start = f * frameSize;
    const end = Math.min(totalSamples, start + frameSize);
    const voiceActive = computeFrameRms(voiceoverPcm, start, end) >= VOICE_ACTIVITY_RMS_THRESHOLD;
    if (voiceActive) duckedFrames++;

    const target = voiceActive ? duckLinear : 1;
    currentDuckGain += (target - currentDuckGain) * (voiceActive ? 0.55 : 0.25);

    const ambGain = ambientLinear * currentDuckGain;
    for (let i = start; i < end; i++) {
      const amb = ambientLen > 0 && ambientPcm ? ambientPcm[i % ambientLen] * ambGain : 0;
      out[i] = voiceoverPcm[i] + amb;
    }
  }
  return Number((duckedFrames / Math.max(1, numFrames)).toFixed(4));
}

function mixFocalSfxBursts(
  out: Float32Array,
  focalKeyframes: readonly FlowFocalKeyframe[],
  sampleRate: number,
  sfxLinear: number,
): number {
  let sfxEventsMixed = 0;
  const sfxCache = new Map<'ui_click' | 'soft_whoosh', Float32Array>();

  for (const kf of focalKeyframes) {
    if (!kf.sfx) continue;
    const offset = Math.round((kf.atMs / 1000) * sampleRate);
    if (offset < 0 || offset >= out.length) continue;

    let burst = sfxCache.get(kf.sfx);
    if (!burst) {
      burst = synthesizeFlowSfxBurst(kf.sfx, sampleRate);
      sfxCache.set(kf.sfx, burst);
    }

    const mixEnd = Math.min(out.length, offset + burst.length);
    for (let i = offset; i < mixEnd; i++) {
      out[i] += burst[i - offset] * sfxLinear;
    }
    sfxEventsMixed++;
  }
  return sfxEventsMixed;
}

function applySoftClipPass(out: Float32Array): number {
  let peakAbs = 0;
  for (let i = 0; i < out.length; i++) {
    const clipped = softClipSample(out[i]);
    out[i] = clipped;
    const abs = Math.abs(clipped);
    if (abs > peakAbs) peakAbs = abs;
  }
  return Number(peakAbs.toFixed(6));
}

/**
 * Mixes Voiceover (0 dB), voice-ducked Ambient Foley (-24 dB / -30 dB), and
 * focal keyframe SFX bursts (-14 dB) into a soft-clipped Float32Array.
 */
export function mixFlowAudioBuses(input: FlowAudioMixInput): FlowAudioMixResult {
  const rawRate = input.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const sampleRate = Math.max(8_000, Math.round(Number.isFinite(rawRate) ? rawRate : DEFAULT_SAMPLE_RATE));
  const out = new Float32Array(input.voiceoverPcm.length);
  if (out.length === 0) {
    return { pcm: out, sampleRate, peakAbs: 0, sfxEventsMixed: 0, duckedFramesRatio: 0 };
  }

  const duckDb = Math.min(0, input.duckingDb ?? DEFAULT_DUCKING_DB);
  const duckedFramesRatio = mixVoiceAndDuckedAmbient(
    out,
    input.voiceoverPcm,
    input.ambientPcm,
    sampleRate,
    dbToLinear(input.ambientGainDb ?? DEFAULT_AMBIENT_GAIN_DB),
    dbToLinear(duckDb),
  );
  const sfxEventsMixed = mixFocalSfxBursts(
    out,
    input.focalKeyframes ?? [],
    sampleRate,
    dbToLinear(input.sfxGainDb ?? DEFAULT_SFX_GAIN_DB),
  );
  const peakAbs = applySoftClipPass(out);

  return { pcm: out, sampleRate, peakAbs, sfxEventsMixed, duckedFramesRatio };
}
