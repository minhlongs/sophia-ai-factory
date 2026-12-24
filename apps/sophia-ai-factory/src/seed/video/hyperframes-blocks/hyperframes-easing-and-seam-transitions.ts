/**
 * Frame-Accurate Truncated Timing, Critically-Damped Spring Easing & Seam Transitions.
 *
 * Layer: seed/video/hyperframes-blocks (pure deterministic math, zero DOM/Node/external deps)
 * @module seed/video/hyperframes-blocks/hyperframes-easing-and-seam-transitions
 */

import type {
  HyperFramesCanvas2DLike,
  HyperFramesSeamTransitionKind,
} from './hyperframes-block-types';

export interface RationalFps {
  readonly num: number;
  readonly den: number;
}

export interface SeamTransitionTransform {
  readonly scaleX: number;
  readonly scaleY: number;
  readonly translateXNorm: number;
  readonly translateYNorm: number;
  readonly rotationRad: number;
  readonly opacity: number;
  readonly chromaticOffsetPx: number;
  readonly freezeFrameHold: boolean;
}

const DEFAULT_SPRING_OMEGA = 7.2;
const TRUNCATION_SCALE = 1_000_000;

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function resolveFpsValue(fps: number | RationalFps): { num: number; den: number } {
  if (typeof fps === 'number') {
    if (!Number.isFinite(fps) || fps <= 0) {
      throw new RangeError(`fps must be a positive finite number, got ${String(fps)}`);
    }
    return { num: fps, den: 1 };
  }
  if (!Number.isFinite(fps.num) || !Number.isFinite(fps.den) || fps.num <= 0 || fps.den <= 0) {
    throw new RangeError(`rational fps num/den must be positive finite numbers`);
  }
  return { num: fps.num, den: fps.den };
}

/**
 * Converts a 0-based frame index to seconds truncated (never rounded) to 6 decimal places.
 * Example: frame 83 at 30fps -> 2.766666 (never 2.767 which would seek 1 frame late).
 */
export function frameToTruncatedSeconds(
  frameIndex: number,
  fps: number | RationalFps,
): number {
  if (!Number.isFinite(frameIndex) || frameIndex < 0) {
    throw new RangeError(`frameIndex must be a non-negative finite number, got ${String(frameIndex)}`);
  }
  const { num, den } = resolveFpsValue(fps);
  const wholeFrame = Math.floor(frameIndex);
  if (wholeFrame === 0) return 0;
  const exactMicros = (wholeFrame * den * TRUNCATION_SCALE) / num;
  const truncatedMicros = Math.floor(exactMicros + 1e-9);
  return truncatedMicros / TRUNCATION_SCALE;
}

/**
 * Converts a timestamp in milliseconds to an exact 0-based frame index at the given fps.
 */
export function msToExactFrameIndex(atMs: number, fps: number | RationalFps): number {
  const { num, den } = resolveFpsValue(fps);
  if (!Number.isFinite(atMs) || atMs <= 0) return 0;
  const exactFrames = (atMs * num) / (1000 * den);
  return Math.max(0, Math.floor(exactFrames + 1e-9));
}

export function easeOutExpo(progress01: number): number {
  const t = clamp01(progress01);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t);
}

export function easeInOutCubic(progress01: number): number {
  const t = clamp01(progress01);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Normalized critically-damped spring curve on [0, 1] (C1-smooth, zero overshoot).
 */
export function evaluateCriticallyDampedSpring(
  progress01: number,
  omega: number = DEFAULT_SPRING_OMEGA,
): number {
  const t = clamp01(progress01);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const safeOmega = Number.isFinite(omega) && omega > 0 ? omega : DEFAULT_SPRING_OMEGA;
  const raw = 1 - (1 + safeOmega * t) * Math.exp(-safeOmega * t);
  const normEnd = 1 - (1 + safeOmega) * Math.exp(-safeOmega);
  return clamp01(raw / normEnd);
}

const IDENTITY_TRANSFORM: SeamTransitionTransform = {
  scaleX: 1,
  scaleY: 1,
  translateXNorm: 0,
  translateYNorm: 0,
  rotationRad: 0,
  opacity: 1,
  chromaticOffsetPx: 0,
  freezeFrameHold: false,
};

/**
 * Evaluates a seam transition transform at progress in [0, 1], where 0 is the start
 * of the entrance/seam and 1 is settled identity.
 */
export function evaluateSeamTransitionTransform(
  kind: HyperFramesSeamTransitionKind,
  progress01: number,
): SeamTransitionTransform {
  const t = clamp01(progress01);
  if (kind === 'none' || t >= 1) {
    return IDENTITY_TRANSFORM;
  }

  switch (kind) {
    case 'camera_dolly_zoom': {
      const eased = easeOutExpo(t);
      const scale = 1.18 - 0.18 * eased;
      return {
        scaleX: Number(scale.toFixed(5)),
        scaleY: Number(scale.toFixed(5)),
        translateXNorm: 0,
        translateYNorm: Number(((1 - eased) * 0.03).toFixed(5)),
        rotationRad: 0,
        opacity: Number(clamp01(0.2 + 0.8 * eased).toFixed(5)),
        chromaticOffsetPx: 0,
        freezeFrameHold: false,
      };
    }

    case 'beat_freeze_cut': {
      const freezeFrameHold = t < 0.35;
      const snapProgress = freezeFrameHold ? 0 : easeOutExpo((t - 0.35) / 0.65);
      const scale = freezeFrameHold ? 1.06 : 1.06 - 0.06 * snapProgress;
      return {
        scaleX: Number(scale.toFixed(5)),
        scaleY: Number(scale.toFixed(5)),
        translateXNorm: 0,
        translateYNorm: 0,
        rotationRad: 0,
        opacity: 1,
        chromaticOffsetPx: freezeFrameHold ? 4 : Number((4 * (1 - snapProgress)).toFixed(4)),
        freezeFrameHold,
      };
    }

    case 'chromatic_radial_split': {
      const eased = easeInOutCubic(t);
      const envelope = Math.sin(Math.PI * t);
      const scale = 1 + 0.08 * envelope;
      return {
        scaleX: Number(scale.toFixed(5)),
        scaleY: Number(scale.toFixed(5)),
        translateXNorm: 0,
        translateYNorm: 0,
        rotationRad: Number((0.025 * envelope).toFixed(5)),
        opacity: Number(clamp01(0.35 + 0.65 * eased).toFixed(5)),
        chromaticOffsetPx: Number((14 * envelope).toFixed(4)),
        freezeFrameHold: false,
      };
    }

    case 'whip_pan_blur': {
      const eased = easeOutExpo(t);
      const remaining = 1 - eased;
      return {
        scaleX: Number((1 + 0.14 * remaining).toFixed(5)),
        scaleY: Number((1 - 0.04 * remaining).toFixed(5)),
        translateXNorm: Number((0.42 * remaining).toFixed(5)),
        translateYNorm: 0,
        rotationRad: Number((-0.03 * remaining).toFixed(5)),
        opacity: Number(clamp01(0.25 + 0.75 * eased).toFixed(5)),
        chromaticOffsetPx: Number((8 * remaining).toFixed(4)),
        freezeFrameHold: false,
      };
    }

    case 'avatar_match_cut': {
      const spring = evaluateCriticallyDampedSpring(t);
      const remaining = 1 - spring;
      const scale = 0.92 + 0.08 * spring;
      return {
        scaleX: Number(scale.toFixed(5)),
        scaleY: Number(scale.toFixed(5)),
        translateXNorm: 0,
        translateYNorm: Number((0.08 * remaining).toFixed(5)),
        rotationRad: 0,
        opacity: Number(clamp01(0.15 + 0.85 * spring).toFixed(5)),
        chromaticOffsetPx: 0,
        freezeFrameHold: false,
      };
    }
  }
}

/**
 * Applies a SeamTransitionTransform around the canvas center in a deterministic,
 * reversible way (caller should wrap in ctx.save() / ctx.restore()).
 */
export function applySeamTransitionToCanvas(
  ctx: HyperFramesCanvas2DLike,
  transform: SeamTransitionTransform,
  width: number,
  height: number,
): void {
  const cx = width / 2;
  const cy = height / 2;
  ctx.globalAlpha = clamp01(ctx.globalAlpha * transform.opacity);
  ctx.translate(cx + transform.translateXNorm * width, cy + transform.translateYNorm * height);
  if (transform.rotationRad !== 0 && typeof ctx.rotate === 'function') {
    ctx.rotate(transform.rotationRad);
  }
  ctx.scale(transform.scaleX, transform.scaleY);
  ctx.translate(-cx, -cy);
}
