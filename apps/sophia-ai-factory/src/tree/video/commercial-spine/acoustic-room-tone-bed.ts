/**
 * Acoustic Room-Tone Bed (-36 dBFS) — Anti-Uncanny-Valley Handheld Authenticity
 *
 * Pure studio-denoised AI TTS (`afftdn=nf=-25`) produces a sterile vacuum that drops
 * viewer trust. Layering a subtle -36 dBFS acoustic room-tone bed restores natural
 * iPhone handheld continuity across pauses and breaths.
 *
 * Layer: tree (pure deterministic DSP + prompt builders, zero external deps)
 * @module tree/video/commercial-spine/acoustic-room-tone-bed
 */

export const ROOM_TONE_ENVIRONMENTS = [
  'sunlit_home_office',
  'quiet_hvac_studio',
  'parked_car_cabin',
  'minimal_cafe_corner',
] as const;

export type RoomToneEnvironment = (typeof ROOM_TONE_ENVIRONMENTS)[number];

export const DEFAULT_ROOM_TONE_DBFS = -36;
export const ROOM_TONE_MAX_LOOP_DURATION_SEC = 30;
export const ROOM_TONE_TARGET_SAMPLE_RATE_HZ = 48_000;

export interface RoomToneEnvironmentSpec {
  readonly id: RoomToneEnvironment;
  readonly elevenLabsSfxPrompt: string;
  readonly seed: number;
  readonly warmthCutoffHz: number;
  readonly lowHumHz: number;
  readonly lowHumMix: number;
}

export const ROOM_TONE_ENVIRONMENT_SPECS: Readonly<
  Record<RoomToneEnvironment, RoomToneEnvironmentSpec>
> = {
  sunlit_home_office: {
    id: 'sunlit_home_office',
    elevenLabsSfxPrompt:
      'Subtle quiet sunlit home office room tone ambience, gentle natural air presence, ultra-soft distant neighborhood quietness, seamless 48kHz loop, strictly no voices, no music, no sudden transients',
    seed: 2601,
    warmthCutoffHz: 950,
    lowHumHz: 60,
    lowHumMix: 0.06,
  },
  quiet_hvac_studio: {
    id: 'quiet_hvac_studio',
    elevenLabsSfxPrompt:
      'Very quiet treated creator studio room tone with ultra-faint central HVAC airflow hum, smooth steady acoustic floor, seamless 48kHz loop, strictly no speech, no clicks, no music',
    seed: 2602,
    warmthCutoffHz: 700,
    lowHumHz: 110,
    lowHumMix: 0.14,
  },
  parked_car_cabin: {
    id: 'parked_car_cabin',
    elevenLabsSfxPrompt:
      'Quiet parked car interior cabin room tone, warm acoustically damped interior air, faint muffled exterior stillness, seamless 48kHz loop, strictly no engine revving, no voices, no radio',
    seed: 2603,
    warmthCutoffHz: 520,
    lowHumHz: 82,
    lowHumMix: 0.16,
  },
  minimal_cafe_corner: {
    id: 'minimal_cafe_corner',
    elevenLabsSfxPrompt:
      'Ultra-subtle quiet morning specialty coffee shop corner room tone, soft distant room air and gentle acoustic warmth, seamless 48kHz loop, strictly no intelligible speech, no clattering dishes, no music',
    seed: 2604,
    warmthCutoffHz: 1200,
    lowHumHz: 95,
    lowHumMix: 0.08,
  },
};

export interface ElevenLabsRoomToneSfxPayload {
  readonly text: string;
  readonly duration_seconds: number;
  readonly prompt_influence: number;
  readonly output_format: 'pcm_48000' | 'mp3_44100_128';
}

export function buildElevenLabsRoomToneSfxPayload(params: {
  environment: RoomToneEnvironment;
  durationSec?: number;
  outputFormat?: 'pcm_48000' | 'mp3_44100_128';
}): ElevenLabsRoomToneSfxPayload {
  const spec =
    ROOM_TONE_ENVIRONMENT_SPECS[params.environment] ??
    ROOM_TONE_ENVIRONMENT_SPECS.sunlit_home_office;
  const rawSec =
    typeof params.durationSec === 'number' && Number.isFinite(params.durationSec)
      ? Math.round(params.durationSec)
      : ROOM_TONE_MAX_LOOP_DURATION_SEC;
  const clampedSec = Math.max(1, Math.min(ROOM_TONE_MAX_LOOP_DURATION_SEC, rawSec));
  return {
    text: spec.elevenLabsSfxPrompt,
    duration_seconds: clampedSec,
    prompt_influence: 0.35,
    output_format: params.outputFormat ?? 'pcm_48000',
  };
}

export interface MixAcousticRoomToneOptions {
  readonly environment?: RoomToneEnvironment;
  readonly roomToneDbfs?: number;
  readonly ceilingDbtp?: number;
}

export interface MixAcousticRoomToneResult {
  readonly samples: Float32Array;
  readonly environment: RoomToneEnvironment;
  readonly appliedRoomToneDbfs: number;
  readonly roomToneRmsDbfs: number;
  readonly peakDbfs: number;
}

const MIN_LINEAR = 1e-10;
const SILENCE_DB = -96;

function clampRoomToneDbfs(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return DEFAULT_ROOM_TONE_DBFS;
  return Math.max(-54, Math.min(-24, raw));
}

function dbfsToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

function linearToDbfs(amp: number): number {
  if (!Number.isFinite(amp) || amp <= MIN_LINEAR) return SILENCE_DB;
  return Math.round(20 * Math.log10(amp) * 100) / 100;
}

/**
 * Deterministically synthesizes a warm, filtered Float32 PCM room-tone bed
 * calibrated to the requested RMS level (default `-36 dBFS`).
 */
export function generateAcousticRoomTonePcmFloat32(
  length: number,
  sampleRate: number,
  options: { environment?: RoomToneEnvironment; roomToneDbfs?: number } = {},
): Float32Array {
  const safeLen = Math.max(0, Math.floor(length));
  if (safeLen === 0) return new Float32Array(0);

  const safeRate =
    Number.isFinite(sampleRate) && sampleRate >= 8000
      ? sampleRate
      : ROOM_TONE_TARGET_SAMPLE_RATE_HZ;
  const environment = options.environment ?? 'sunlit_home_office';
  const spec =
    ROOM_TONE_ENVIRONMENT_SPECS[environment] ?? ROOM_TONE_ENVIRONMENT_SPECS.sunlit_home_office;
  const targetRms = dbfsToLinear(clampRoomToneDbfs(options.roomToneDbfs));

  const out = new Float32Array(safeLen);
  let state = spec.seed >>> 0;
  const nextRand = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };

  // 1-pole low-pass warmth shaping for organic room air (no harsh white hiss)
  const rc = 1 / (2 * Math.PI * spec.warmthCutoffHz);
  const dt = 1 / safeRate;
  const alpha = dt / (rc + dt);

  let lp = 0;
  let sumSq = 0;
  for (let i = 0; i < safeLen; i += 1) {
    const white = nextRand();
    lp = lp + alpha * (white - lp);
    const hum = Math.sin((2 * Math.PI * spec.lowHumHz * i) / safeRate) * spec.lowHumMix;
    const sample = lp + hum;
    out[i] = sample;
    sumSq += sample * sample;
  }

  const currentRms = Math.sqrt(sumSq / safeLen);
  const scale = currentRms > MIN_LINEAR ? targetRms / currentRms : 0;
  for (let i = 0; i < safeLen; i += 1) {
    out[i] = (out[i] ?? 0) * scale;
  }
  return out;
}

/**
 * Mixes a deterministic `-36 dBFS` acoustic room-tone bed beneath voice PCM
 * while enforcing a `-1.0 dBTP` ceiling.
 */
export function mixAcousticRoomToneIntoVoicePcm(
  voiceSamples: Float32Array,
  sampleRate: number,
  options: MixAcousticRoomToneOptions = {},
): MixAcousticRoomToneResult {
  const environment = options.environment ?? 'sunlit_home_office';
  const appliedRoomToneDbfs = clampRoomToneDbfs(options.roomToneDbfs);
  const ceilingLinear = dbfsToLinear(options.ceilingDbtp ?? -1.0);

  if (voiceSamples.length === 0) {
    return {
      samples: new Float32Array(0),
      environment,
      appliedRoomToneDbfs,
      roomToneRmsDbfs: SILENCE_DB,
      peakDbfs: SILENCE_DB,
    };
  }

  const bed = generateAcousticRoomTonePcmFloat32(voiceSamples.length, sampleRate, {
    environment,
    roomToneDbfs: appliedRoomToneDbfs,
  });

  let bedSumSq = 0;
  let maxAbs = 0;
  const mixed = new Float32Array(voiceSamples.length);

  for (let i = 0; i < voiceSamples.length; i += 1) {
    const vRaw = voiceSamples[i] ?? 0;
    const v = Number.isFinite(vRaw) ? vRaw : 0;
    const b = bed[i] ?? 0;
    bedSumSq += b * b;
    const sum = v + b;
    const clamped = Math.max(-ceilingLinear, Math.min(ceilingLinear, sum));
    mixed[i] = clamped;
    const absVal = Math.abs(clamped);
    if (absVal > maxAbs) maxAbs = absVal;
  }

  const bedRms = Math.sqrt(bedSumSq / voiceSamples.length);
  return {
    samples: mixed,
    environment,
    appliedRoomToneDbfs,
    roomToneRmsDbfs: linearToDbfs(bedRms),
    peakDbfs: linearToDbfs(maxAbs),
  };
}

const SAFE_FFMPEG_LABEL_RE = /^[A-Za-z0-9_]{1,32}$/;

function sanitizeStreamIndex(idx: number | undefined, fallback: number): number {
  return typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx <= 64 ? idx : fallback;
}

/**
 * Builds an FFmpeg filter_complex snippet that loops and mixes a room-tone bed
 * at `-36 dB` (default) beneath the voiceover bus without normalizing voice loudness.
 */
export function buildFfmpegRoomToneAmixFilter(params: {
  roomToneDbfs?: number;
  voiceInputIndex?: number;
  roomToneInputIndex?: number;
  outputLabel?: string;
} = {}): string {
  const dbfs = clampRoomToneDbfs(params.roomToneDbfs);
  const voiceIdx = sanitizeStreamIndex(params.voiceInputIndex, 0);
  const rtIdx = sanitizeStreamIndex(params.roomToneInputIndex, 1);
  const rawLabel = params.outputLabel?.trim() ?? '';
  const outLabel = SAFE_FFMPEG_LABEL_RE.test(rawLabel) ? rawLabel : 'aout';
  return `[${rtIdx}:a]aloop=loop=-1:size=2e+09,volume=${dbfs}dB[rt_bed];[${voiceIdx}:a][rt_bed]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[${outLabel}]`;
}
