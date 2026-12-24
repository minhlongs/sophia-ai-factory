/**
 * Pure-TypeScript RIFF/WAVE Pre-Ducked Commercial Bed, Room-Tone & SFX Generator.
 *
 * Eliminates the 0 dB BGM explosion in `fal-ai/ffmpeg-api/compose` (which has
 * no per-track `volume` field) by synthesizing a physically attenuated 16-bit
 * mono 22050 Hz PCM RIFF/WAVE track containing:
 *   1. -42 dB warm pink/brown studio room-tone air (kills dead digital silence)
 *   2. -20 dB minimal warm Rhodes-style 112 BPM underscore, sidechain-ducked
 *      an extra -6 dB (to -26 dB) during speech windows (80ms attack / 260ms release)
 *   3. -14 dB crisp J-cut `soft_whoosh` and `ui_click` transients
 *
 * Layer: seed/video/flow-nle (zero dependencies, zero DOM/Node globals)
 * @module seed/video/flow-nle/flow-cloud-ducked-wav
 */

import { dbToLinear, synthesizeFlowSfxBurst } from './flow-audio-mixer';
import { attenuateWavBytesInPlace, encodeMono16PcmWav } from './flow-wav-pcm-codec';

export { attenuateWavBytesInPlace };

export interface SpeechWindowMs {
  readonly startMs: number;
  readonly endMs: number;
}

export interface PreDuckedCommercialBedParams {
  readonly durationMs: number;
  readonly speechWindowsMs?: readonly SpeechWindowMs[];
  readonly transitionCutMs?: readonly number[];
  readonly uiClickMs?: readonly number[];
  readonly baseBgmGainDb?: number;
  readonly speechDuckDb?: number;
  readonly roomToneGainDb?: number;
  readonly sfxGainDb?: number;
}

const SAMPLE_RATE = 22_050;
const DEFAULT_BASE_BGM_GAIN_DB = -20;
const DEFAULT_SPEECH_DUCK_DB = -6;
const DEFAULT_ROOM_TONE_GAIN_DB = -42;
const DEFAULT_SFX_GAIN_DB = -14;
const PEAK_CEILING_LINEAR = dbToLinear(-13.5);
const ATTACK_MS = 80;
const RELEASE_MS = 260;
const BEAT_SEC = 60 / 112;

const CHORD_FREQS_HZ: readonly (readonly number[])[] = [
  [130.81, 196.0, 246.94, 329.63],
  [110.0, 164.81, 220.0, 261.63],
  [87.31, 130.81, 174.61, 220.0],
  [98.0, 146.83, 196.0, 246.94],
];

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function buildSpeechMask(totalSamples: number, windows: readonly SpeechWindowMs[]): Uint8Array {
  const mask = new Uint8Array(totalSamples);
  for (const w of windows) {
    if (!Number.isFinite(w.startMs) || !Number.isFinite(w.endMs) || w.endMs <= w.startMs) continue;
    const startIdx = Math.max(0, Math.min(totalSamples, Math.round((w.startMs / 1_000) * SAMPLE_RATE)));
    const endIdx = Math.max(0, Math.min(totalSamples, Math.round((w.endMs / 1_000) * SAMPLE_RATE)));
    if (endIdx <= startIdx) continue;
    mask.fill(1, startIdx, endIdx);
  }
  return mask;
}

function mixTransients(
  mix: Float32Array,
  timestampsMs: readonly number[],
  kind: 'soft_whoosh' | 'ui_click',
  sfxLinear: number,
): void {
  if (timestampsMs.length === 0 || sfxLinear <= 0) return;
  const burst = synthesizeFlowSfxBurst(kind, SAMPLE_RATE);
  for (const ts of timestampsMs) {
    if (!Number.isFinite(ts) || ts < 0) continue;
    const offset = Math.round((ts / 1_000) * SAMPLE_RATE);
    if (offset >= mix.length) continue;
    const end = Math.min(mix.length, offset + burst.length);
    for (let i = offset; i < end; i++) {
      mix[i] += burst[i - offset] * sfxLinear;
    }
  }
}

/**
 * Synthesizes a pre-ducked 16-bit mono 22050 Hz RIFF/WAVE commercial audio bed
 * with warm room-tone air, sidechain-ducked 112 BPM Rhodes pulse, and J-cut SFX.
 */
export function synthesizePreDuckedCommercialBedWav(
  params: PreDuckedCommercialBedParams,
): Uint8Array {
  const safeDurationMs = Number.isFinite(params.durationMs)
    ? Math.max(100, Math.min(180_000, Math.round(params.durationMs)))
    : 20_000;
  const totalSamples = Math.max(1, Math.round((safeDurationMs / 1_000) * SAMPLE_RATE));
  const mix = new Float32Array(totalSamples);

  const finiteOr = (val: number | undefined, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  const bgmLinear = dbToLinear(Math.min(-14, finiteOr(params.baseBgmGainDb, DEFAULT_BASE_BGM_GAIN_DB)));
  const duckLinear = dbToLinear(Math.min(0, finiteOr(params.speechDuckDb, DEFAULT_SPEECH_DUCK_DB)));
  const roomLinear = dbToLinear(Math.min(-24, finiteOr(params.roomToneGainDb, DEFAULT_ROOM_TONE_GAIN_DB)));
  const sfxLinear = dbToLinear(Math.min(-13.8, finiteOr(params.sfxGainDb, DEFAULT_SFX_GAIN_DB)));

  const speechMask = buildSpeechMask(totalSamples, params.speechWindowsMs ?? []);
  const attackCoeff = 1 - Math.exp(-1 / Math.max(1, (ATTACK_MS / 1_000) * SAMPLE_RATE));
  const releaseCoeff = 1 - Math.exp(-1 / Math.max(1, (RELEASE_MS / 1_000) * SAMPLE_RATE));

  const rand = createMulberry32(0x50fa2026);
  let pinkB0 = 0;
  let pinkB1 = 0;
  let brown = 0;
  let duckEnv = 1;

  for (let i = 0; i < totalSamples; i++) {
    const tSec = i / SAMPLE_RATE;

    const white = rand() * 2 - 1;
    pinkB0 = 0.997 * pinkB0 + white * 0.029;
    pinkB1 = 0.985 * pinkB1 + white * 0.064;
    brown = 0.96 * brown + (pinkB0 + pinkB1) * 0.45;
    const roomTone = Math.max(-1, Math.min(1, brown * 4.5)) * roomLinear;

    const targetDuck = speechMask[i] === 1 ? duckLinear : 1;
    duckEnv += (targetDuck - duckEnv) * (targetDuck < duckEnv ? attackCoeff : releaseCoeff);

    const beatIndex = Math.floor(tSec / BEAT_SEC);
    const beatPhaseSec = tSec - beatIndex * BEAT_SEC;
    const chord = CHORD_FREQS_HZ[Math.floor(beatIndex / 4) % CHORD_FREQS_HZ.length];
    const pluckEnv = Math.exp(-beatPhaseSec * 3.8) * Math.min(1, beatPhaseSec / 0.012);
    const subPulse = Math.sin(2 * Math.PI * (chord[0] * 0.5) * tSec) * Math.exp(-beatPhaseSec * 5.2);

    let chordSum = 0;
    for (let n = 0; n < chord.length; n++) {
      chordSum += Math.sin(2 * Math.PI * chord[n] * tSec);
    }
    mix[i] = roomTone + (chordSum * 0.19 + subPulse * 0.24) * pluckEnv * bgmLinear * duckEnv;
  }

  mixTransients(mix, params.transitionCutMs ?? [], 'soft_whoosh', sfxLinear);
  mixTransients(mix, params.uiClickMs ?? [], 'ui_click', sfxLinear);

  return encodeMono16PcmWav(mix, SAMPLE_RATE, PEAK_CEILING_LINEAR);
}
