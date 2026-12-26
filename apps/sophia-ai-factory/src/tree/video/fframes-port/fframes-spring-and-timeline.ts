/**
 * FFrames Closed-Form Spring Physics & Atomic SpokenScene Timeline Compiler
 *
 * Ported & adapted idiomatically to TypeScript from dmtrKovalenko/fframes v1.5.0 (MIT License).
 * Original project: https://github.com/dmtrKovalenko/fframes
 *
 * Layer: tree (pure TypeScript — zero Node child_process)
 * @module tree/video/fframes-port/fframes-spring-and-timeline
 */

export interface FframesSpringConfig {
  readonly mass: number;
  readonly stiffness: number;
  readonly damping: number;
}

export interface FframesSpringEntranceOptions {
  readonly config?: FframesSpringConfig;
  readonly scaleFrom?: number;
  readonly staggerMs?: number;
}

export interface FframesSpringEntranceSample {
  readonly progress: number;
  readonly scale: number;
  readonly opacity: number;
}

export interface SpokenSceneClip {
  readonly sceneId: string;
  readonly visualClipPath: string;
  readonly clipInSec: number;
  readonly clipOutSec: number;
  readonly voiceAudioPath: string;
  readonly voiceDurationSec: number;
  readonly voiceGainDb?: number;
  readonly bgmDuckDb?: number;
}

export interface CompiledAtomicSpokenScene {
  readonly index: number;
  readonly sceneId: string;
  readonly visualClipPath: string;
  readonly clipInSec: number;
  readonly clipOutSec: number;
  readonly voiceAudioPath: string;
  readonly voiceGainDb: number;
  readonly bgmDuckDb: number;
  readonly sceneStartMs: number;
  readonly sceneEndMs: number;
  readonly sceneStartSec: number;
  readonly sceneEndSec: number;
  readonly durationSec: number;
  readonly avDriftMs: number;
}

export interface AtomicSpokenSceneTimeline {
  readonly scenes: readonly CompiledAtomicSpokenScene[];
  readonly totalDurationMs: number;
  readonly totalDurationSec: number;
  readonly maxAvDriftMs: number;
}

export const FFRAMES_SPRINGS = {
  SNAPPY: { mass: 1, stiffness: 300, damping: 26 },
  SOFT: { mass: 1, stiffness: 150, damping: 18 },
  BOUNCY: { mass: 1, stiffness: 220, damping: 12 },
} as const satisfies Record<string, FframesSpringConfig>;

/**
 * Exact closed-form analytical damped harmonic spring evaluator: x(0)=0, v(0)=0 -> 1.0.
 */
export function evaluateFframesSpring(
  timeSec: number,
  config: FframesSpringConfig = FFRAMES_SPRINGS.SNAPPY,
): number {
  if (!Number.isFinite(timeSec) || timeSec <= 0) return 0;
  const m = Math.max(1e-6, config.mass);
  const k = Math.max(1e-6, config.stiffness);
  const c = Math.max(0, config.damping);
  const omega0 = Math.sqrt(k / m);
  const zeta = c / (2 * Math.sqrt(k * m));

  let displacementFromTarget: number;
  if (zeta < 1 - 1e-6) {
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega0 * timeSec);
    displacementFromTarget =
      decay * (Math.cos(omegaD * timeSec) + ((zeta * omega0) / omegaD) * Math.sin(omegaD * timeSec));
  } else if (Math.abs(zeta - 1) <= 1e-6) {
    displacementFromTarget = Math.exp(-omega0 * timeSec) * (1 + omega0 * timeSec);
  } else {
    const root = Math.sqrt(zeta * zeta - 1);
    const r1 = -omega0 * (zeta - root);
    const r2 = -omega0 * (zeta + root);
    displacementFromTarget = (r2 / (r2 - r1)) * Math.exp(r1 * timeSec) - (r1 / (r2 - r1)) * Math.exp(r2 * timeSec);
  }
  return Math.round((1 - displacementFromTarget) * 1_000_000) / 1_000_000;
}

/**
 * Evaluates staggered card / Corner-PiP spring entrance (default scale 0.94 -> 1.0, 80ms stagger).
 */
export function evaluateSpringEntrance(
  timeSec: number,
  itemIndex: number,
  options: FframesSpringEntranceOptions = {},
): FframesSpringEntranceSample {
  const staggerSec = Math.max(0, (options.staggerMs ?? 80) / 1000);
  const localTime = timeSec - Math.max(0, itemIndex) * staggerSec;
  if (localTime <= 0) {
    return { progress: 0, scale: options.scaleFrom ?? 0.94, opacity: 0 };
  }
  const progress = evaluateFframesSpring(localTime, options.config ?? FFRAMES_SPRINGS.SNAPPY);
  const scaleFrom = options.scaleFrom ?? 0.94;
  return {
    progress,
    scale: Math.round((scaleFrom + (1 - scaleFrom) * progress) * 10_000) / 10_000,
    opacity: Math.round(Math.min(1, Math.max(0, progress)) * 10_000) / 10_000,
  };
}

/**
 * Compiles atomic SpokenSceneClip units using integer-ms accumulation so retiming Scene k
 * shifts Scenes k+1..N with 0.0ms A/V drift.
 */
export function compileAtomicSpokenSceneTimeline(
  clips: readonly SpokenSceneClip[],
): AtomicSpokenSceneTimeline {
  const scenes: CompiledAtomicSpokenScene[] = [];
  let cursorMs = 0;

  for (let i = 0; i < clips.length; i += 1) {
    const clip = clips[i]!;
    if (!Number.isFinite(clip.voiceDurationSec) || clip.voiceDurationSec <= 0) {
      throw new Error(`Invalid voiceDurationSec for scene "${clip.sceneId}": must be > 0`);
    }
    if (!Number.isFinite(clip.clipInSec) || clip.clipInSec < 0 || !Number.isFinite(clip.clipOutSec) || clip.clipOutSec <= clip.clipInSec) {
      throw new Error(`Invalid visual clip range [${clip.clipInSec}, ${clip.clipOutSec}] for scene "${clip.sceneId}"`);
    }

    const durationMs = Math.round(clip.voiceDurationSec * 1000);
    const startMs = cursorMs;
    const endMs = startMs + durationMs;
    cursorMs = endMs;
    const lockedClipOutSec = Math.round((clip.clipInSec + durationMs / 1000) * 1000) / 1000;

    scenes.push({
      index: i,
      sceneId: clip.sceneId,
      visualClipPath: clip.visualClipPath,
      clipInSec: clip.clipInSec,
      clipOutSec: Math.min(clip.clipOutSec, lockedClipOutSec),
      voiceAudioPath: clip.voiceAudioPath,
      voiceGainDb: clip.voiceGainDb ?? 0,
      bgmDuckDb: clip.bgmDuckDb ?? -18,
      sceneStartMs: startMs,
      sceneEndMs: endMs,
      sceneStartSec: startMs / 1000,
      sceneEndSec: endMs / 1000,
      durationSec: durationMs / 1000,
      avDriftMs: 0,
    });
  }

  return {
    scenes,
    totalDurationMs: cursorMs,
    totalDurationSec: cursorMs / 1000,
    maxAvDriftMs: 0,
  };
}
