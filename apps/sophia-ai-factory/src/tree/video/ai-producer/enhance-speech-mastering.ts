/**
 * Enhance Speech (-14 LUFS Studio Audio Mastering) — Pure Deterministic DSP
 *
 * Zero-external-subscription speech mastering for Edge/WebAudio PCM buffers
 * and server/cloud FFmpeg pipelines.
 *
 * Signal chain (masterSpeechPcmFloat32):
 * 1. 2nd-order 85Hz Butterworth high-pass filter (DC offset & low rumble removal)
 * 2. Soft-knee noise gate below -45 dBFS with smooth 8ms attack / 60ms release
 * 3. Gentle high-frequency presence shelf/clarity boost
 * 4. Integrated RMS/LUFS normalization targeting -14.0 LUFS
 * 5. -1.0 dBTP soft-clip true-peak ceiling
 *
 * Layer: tree (pure TypeScript DSP, zero external deps)
 * @module tree/video/ai-producer/enhance-speech-mastering
 */

export const SPEECH_ENHANCE_PROFILE_IDS = [
  'studio_podcast_warm',
  'noisy_phone_rescue',
  'crisp_broadcast_clarity',
] as const;

export const ORGANIC_IPHONE_UGC_ROOM_PROFILE_ID = 'organic_iphone_ugc_room' as const;

export const ALL_SPEECH_ENHANCE_PROFILE_IDS = [
  ...SPEECH_ENHANCE_PROFILE_IDS,
  ORGANIC_IPHONE_UGC_ROOM_PROFILE_ID,
] as const;

export type SpeechEnhanceProfileId = (typeof SPEECH_ENHANCE_PROFILE_IDS)[number];
export type ExtendedSpeechEnhanceProfileId = (typeof ALL_SPEECH_ENHANCE_PROFILE_IDS)[number];

export interface SpeechEnhanceProfileSpec {
  readonly id: ExtendedSpeechEnhanceProfileId;
  readonly highpassHz: number;
  readonly gateThresholdDbfs: number;
  readonly gateFloorGain: number;
  readonly gateKneeDb: number;
  readonly attackMs: number;
  readonly releaseMs: number;
  readonly presenceAmount: number;
  readonly targetLufs: number;
  readonly ceilingDbtp: number;
  readonly ffmpegFilterGraph: string;
}

export const SPEECH_ENHANCE_PROFILES: Readonly<
  Record<ExtendedSpeechEnhanceProfileId, SpeechEnhanceProfileSpec>
> = {
  studio_podcast_warm: {
    id: 'studio_podcast_warm',
    highpassHz: 85,
    gateThresholdDbfs: -45,
    gateFloorGain: 0.12,
    gateKneeDb: 6,
    attackMs: 8,
    releaseMs: 60,
    presenceAmount: 0.08,
    targetLufs: -14.0,
    ceilingDbtp: -1.0,
    ffmpegFilterGraph:
      'highpass=f=85,afftdn=nf=-25,acompressor=threshold=-18dB:ratio=2.5:attack=10:release=120,loudnorm=I=-14:TP=-1.0:LRA=9',
  },
  noisy_phone_rescue: {
    id: 'noisy_phone_rescue',
    highpassHz: 95,
    gateThresholdDbfs: -42,
    gateFloorGain: 0.06,
    gateKneeDb: 5,
    attackMs: 8,
    releaseMs: 60,
    presenceAmount: 0.14,
    targetLufs: -14.0,
    ceilingDbtp: -1.0,
    ffmpegFilterGraph:
      'highpass=f=95,afftdn=nf=-30,acompressor=threshold=-20dB:ratio=3.2:attack=8:release=100,loudnorm=I=-14:TP=-1.0:LRA=8',
  },
  crisp_broadcast_clarity: {
    id: 'crisp_broadcast_clarity',
    highpassHz: 85,
    gateThresholdDbfs: -45,
    gateFloorGain: 0.1,
    gateKneeDb: 6,
    attackMs: 8,
    releaseMs: 60,
    presenceAmount: 0.2,
    targetLufs: -14.0,
    ceilingDbtp: -1.0,
    ffmpegFilterGraph:
      'highpass=f=85,afftdn=nf=-22,acompressor=threshold=-16dB:ratio=2.8:attack=8:release=110,loudnorm=I=-14:TP=-1.0:LRA=7',
  },
  organic_iphone_ugc_room: {
    id: 'organic_iphone_ugc_room',
    highpassHz: 110,
    gateThresholdDbfs: -50,
    gateFloorGain: 0.25,
    gateKneeDb: 8,
    attackMs: 10,
    releaseMs: 90,
    presenceAmount: 0.12,
    targetLufs: -14.0,
    ceilingDbtp: -1.0,
    ffmpegFilterGraph:
      'highpass=f=110,lowpass=f=11500,acompressor=threshold=-19dB:ratio=2.2:attack=10:release=130,loudnorm=I=-14:TP=-1.0:LRA=9',
  },
};

export interface SpeechMasteringResult {
  readonly samples: Float32Array;
  readonly inputApproxLufs: number;
  readonly outputApproxLufs: number;
  readonly peakDbfs: number;
  readonly noiseFloorReducedDb: number;
}

const MIN_LINEAR = 1e-10;
const SILENCE_DB = -96;
const MAX_MAKEUP_GAIN_DB = 30;

function linearToDbfs(amp: number): number {
  if (!Number.isFinite(amp) || amp <= MIN_LINEAR) return SILENCE_DB;
  return 20 * Math.log10(amp);
}

function dbfsToLinear(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.pow(10, db / 20);
}

function round2(value: number): number {
  if (!Number.isFinite(value)) return SILENCE_DB;
  return Math.round(value * 100) / 100;
}

function sanitizePcmBuffer(samples: Float32Array): Float32Array {
  const clean = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] ?? 0;
    clean[i] = Number.isFinite(v) ? v : 0;
  }
  return clean;
}

function computeApproxLufs(samples: Float32Array): number {
  if (samples.length === 0) return SILENCE_DB;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    sumSq += s * s;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  if (!Number.isFinite(rms) || rms <= MIN_LINEAR) return SILENCE_DB;
  // ITU-R BS.1770 K-weighted approximation for speech RMS -> LUFS (-0.691 dB offset)
  return 20 * Math.log10(rms) - 0.691;
}

function computeLowFrameNoiseRmsDb(samples: Float32Array, frameSize: number): number {
  if (samples.length === 0) return SILENCE_DB;
  const size = Math.max(16, Math.min(frameSize, samples.length));
  const frameDbs: number[] = [];
  for (let offset = 0; offset + size <= samples.length; offset += size) {
    let sumSq = 0;
    for (let i = 0; i < size; i++) {
      const s = samples[offset + i] ?? 0;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / size);
    frameDbs.push(linearToDbfs(rms));
  }
  if (frameDbs.length === 0) return computeApproxLufs(samples);
  frameDbs.sort((a, b) => a - b);
  const idx = Math.floor(frameDbs.length * 0.15);
  return frameDbs[idx] ?? SILENCE_DB;
}

/**
 * 2nd-order Butterworth high-pass biquad filter to strip DC offset and low-end rumble.
 */
function applyHighPassBiquad(
  input: Float32Array,
  sampleRate: number,
  cutoffHz: number,
): Float32Array {
  const out = new Float32Array(input.length);
  const clampedCutoff = Math.max(20, Math.min(cutoffHz, sampleRate * 0.4));
  const w0 = (2 * Math.PI * clampedCutoff) / sampleRate;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / Math.SQRT2;
  const a0 = 1 + alpha;

  const b0 = ((1 + cosW0) / 2) / a0;
  const b1 = -(1 + cosW0) / a0;
  const b2 = ((1 + cosW0) / 2) / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha) / a0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < input.length; i++) {
    const x0 = input[i] ?? 0;
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

/**
 * Soft-knee noise gate with smooth 8ms attack / 60ms release envelope.
 */
function applySoftKneeNoiseGate(
  input: Float32Array,
  sampleRate: number,
  spec: SpeechEnhanceProfileSpec,
): Float32Array {
  const out = new Float32Array(input.length);
  const attackCoeff = Math.exp(-1 / Math.max(1, (spec.attackMs / 1000) * sampleRate));
  const releaseCoeff = Math.exp(-1 / Math.max(1, (spec.releaseMs / 1000) * sampleRate));
  const halfKnee = spec.gateKneeDb / 2;
  const floorDb = linearToDbfs(spec.gateFloorGain);

  let env = 0;
  let gain = 1;

  for (let i = 0; i < input.length; i++) {
    const x = input[i] ?? 0;
    const absX = Math.abs(x);
    const envCoeff = absX > env ? attackCoeff : releaseCoeff;
    env = envCoeff * env + (1 - envCoeff) * absX;

    const envDb = linearToDbfs(env);
    let targetGainDb = 0;
    if (envDb <= spec.gateThresholdDbfs - halfKnee) {
      targetGainDb = floorDb;
    } else if (envDb < spec.gateThresholdDbfs + halfKnee) {
      const ratio = (envDb - (spec.gateThresholdDbfs - halfKnee)) / spec.gateKneeDb;
      targetGainDb = floorDb * (1 - ratio * ratio);
    }

    const targetGain = dbfsToLinear(targetGainDb);
    const gainCoeff = targetGain > gain ? attackCoeff : releaseCoeff;
    gain = gainCoeff * gain + (1 - gainCoeff) * targetGain;
    out[i] = x * gain;
  }
  return out;
}

/**
 * Gentle first-order pre-emphasis presence clarity boost.
 */
function applyPresenceClarity(input: Float32Array, amount: number): Float32Array {
  if (amount <= 0) return input;
  const out = new Float32Array(input.length);
  let prev = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i] ?? 0;
    out[i] = x + amount * (x - prev);
    prev = x;
  }
  return out;
}

/**
 * Soft-clip limiter enforcing a hard true-peak ceiling (e.g. -1.0 dBTP).
 */
function softClipToCeiling(sample: number, ceilingLinear: number): number {
  const threshold = ceilingLinear * 0.85;
  const absVal = Math.abs(sample);
  if (absVal <= threshold) return sample;
  const headroom = ceilingLinear - threshold;
  const overshoot = (absVal - threshold) / Math.max(MIN_LINEAR, headroom);
  const limited = threshold + headroom * Math.tanh(overshoot);
  return Math.sign(sample) * Math.min(ceilingLinear, limited);
}

/**
 * Pure deterministic Float32Array PCM speech mastering targeting -14.0 LUFS
 * with -1.0 dBTP true-peak ceiling.
 */
export function masterSpeechPcmFloat32(
  samples: Float32Array,
  sampleRate: number,
  profile: ExtendedSpeechEnhanceProfileId = 'studio_podcast_warm',
): SpeechMasteringResult {
  const safeRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 48000;
  const spec = SPEECH_ENHANCE_PROFILES[profile] ?? SPEECH_ENHANCE_PROFILES.studio_podcast_warm;

  if (samples.length === 0) {
    return {
      samples: new Float32Array(0),
      inputApproxLufs: SILENCE_DB,
      outputApproxLufs: SILENCE_DB,
      peakDbfs: SILENCE_DB,
      noiseFloorReducedDb: 0,
    };
  }

  const cleanSamples = sanitizePcmBuffer(samples);
  const inputApproxLufs = computeApproxLufs(cleanSamples);
  const frameSize = Math.max(64, Math.floor(safeRate * 0.02));
  const preGateNoiseDb = computeLowFrameNoiseRmsDb(cleanSamples, frameSize);

  const highPassed = applyHighPassBiquad(cleanSamples, safeRate, spec.highpassHz);
  const gated = applySoftKneeNoiseGate(highPassed, safeRate, spec);
  const postGateNoiseDb = computeLowFrameNoiseRmsDb(gated, frameSize);
  const clarified = applyPresenceClarity(gated, spec.presenceAmount);

  const currentLufs = computeApproxLufs(clarified);
  const rawGainDb =
    currentLufs <= SILENCE_DB + 1
      ? 0
      : Math.max(-MAX_MAKEUP_GAIN_DB, Math.min(MAX_MAKEUP_GAIN_DB, spec.targetLufs - currentLufs));
  const makeupGain = dbfsToLinear(rawGainDb);
  const ceilingLinear = dbfsToLinear(spec.ceilingDbtp);

  const mastered = new Float32Array(clarified.length);
  let maxAbs = 0;
  for (let i = 0; i < clarified.length; i++) {
    const scaled = (clarified[i] ?? 0) * makeupGain;
    const limited = softClipToCeiling(scaled, ceilingLinear);
    mastered[i] = limited;
    const absVal = Math.abs(limited);
    if (absVal > maxAbs) maxAbs = absVal;
  }

  const outputApproxLufs = computeApproxLufs(mastered);
  const noiseFloorReducedDb = Math.max(0, round2(preGateNoiseDb - postGateNoiseDb));

  return {
    samples: mastered,
    inputApproxLufs: round2(inputApproxLufs),
    outputApproxLufs: round2(outputApproxLufs),
    peakDbfs: round2(linearToDbfs(maxAbs)),
    noiseFloorReducedDb,
  };
}

/**
 * Returns the validated FFmpeg audio filter graph for server/cloud pipelines.
 */
export function buildFfmpegEnhanceSpeechFilterGraph(
  profile: ExtendedSpeechEnhanceProfileId = 'studio_podcast_warm',
): string {
  const spec = SPEECH_ENHANCE_PROFILES[profile] ?? SPEECH_ENHANCE_PROFILES.studio_podcast_warm;
  return spec.ffmpegFilterGraph;
}
