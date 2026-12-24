/**
 * Clean-Room Spring-Zoom Camera Interpolator
 *
 * Uses a damped harmonic oscillator to smoothly zoom into normalized click
 * coordinates, hold for a configured duration, and spring back to 1.0x framing.
 *
 * Layer: tree (pure domain math — imports seed types only)
 * @module tree/video/render/spring-zoom-camera
 */

import type { CameraTransformFrame, SpringZoomClickEvent } from '@/seed/types/persona-profile';

export interface ComputeSpringZoomFramesParams {
  durationMs: number;
  fps: number;
  clicks: readonly SpringZoomClickEvent[];
  /** Spring stiffness constant (default 180) */
  stiffness?: number;
  /** Spring damping coefficient (default 26) */
  damping?: number;
}

const DEFAULT_STIFFNESS = 180;
const DEFAULT_DAMPING = 26;
const DEFAULT_TARGET_SCALE = 1.65;
const DEFAULT_HOLD_MS = 1200;
const MIN_SCALE = 1.0;
const MAX_SCALE = 2.5;
const MAX_SUBSTEP_SEC = 1 / 120;

interface SpringAxisState {
  value: number;
  velocity: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

function stepOscillator(
  axis: SpringAxisState,
  target: number,
  stiffness: number,
  damping: number,
  dtSec: number,
): void {
  const steps = Math.max(1, Math.ceil(dtSec / MAX_SUBSTEP_SEC));
  const h = dtSec / steps;
  for (let i = 0; i < steps; i += 1) {
    const accel = stiffness * (target - axis.value) - damping * axis.velocity;
    axis.velocity += accel * h;
    axis.value += axis.velocity * h;
  }
}

function resolveTargetAtTime(
  timestampMs: number,
  sortedClicks: readonly SpringZoomClickEvent[],
): { scale: number; focusX: number; focusY: number } {
  let active: SpringZoomClickEvent | null = null;
  for (const click of sortedClicks) {
    const startMs = Math.max(0, click.timestampMs);
    const holdMs = Math.max(0, click.holdMs ?? DEFAULT_HOLD_MS);
    if (timestampMs >= startMs && timestampMs <= startMs + holdMs) {
      active = click;
    }
  }

  if (!active) {
    return { scale: MIN_SCALE, focusX: 0.5, focusY: 0.5 };
  }

  return {
    scale: clamp(active.targetScale ?? DEFAULT_TARGET_SCALE, MIN_SCALE, MAX_SCALE),
    focusX: clamp(active.x, 0, 1),
    focusY: clamp(active.y, 0, 1),
  };
}

/**
 * Generates per-frame camera transforms across [0, durationMs] at the requested FPS.
 * All outputs are strictly clamped: scale in [1, 2.5], focusX/focusY in [0, 1].
 */
export function computeSpringZoomFrames(
  params: ComputeSpringZoomFramesParams,
): CameraTransformFrame[] {
  const {
    durationMs,
    fps,
    clicks,
    stiffness = DEFAULT_STIFFNESS,
    damping = DEFAULT_DAMPING,
  } = params;

  if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(fps) || fps <= 0) {
    return [];
  }

  const safeStiffness = Math.max(1, stiffness);
  const safeDamping = Math.max(0.5, damping);
  const sortedClicks = [...clicks].sort((a, b) => a.timestampMs - b.timestampMs);

  const frameIntervalMs = 1000 / fps;
  const totalFrames = Math.max(1, Math.floor((durationMs / 1000) * fps) + 1);
  const dtSec = frameIntervalMs / 1000;

  const scaleAxis: SpringAxisState = { value: MIN_SCALE, velocity: 0 };
  const xAxis: SpringAxisState = { value: 0.5, velocity: 0 };
  const yAxis: SpringAxisState = { value: 0.5, velocity: 0 };

  const frames: CameraTransformFrame[] = [];

  for (let i = 0; i < totalFrames; i += 1) {
    const timestampMs = Math.min(durationMs, Math.round(i * frameIntervalMs));
    const target = resolveTargetAtTime(timestampMs, sortedClicks);

    if (i > 0) {
      stepOscillator(scaleAxis, target.scale, safeStiffness, safeDamping, dtSec);
      stepOscillator(xAxis, target.focusX, safeStiffness, safeDamping, dtSec);
      stepOscillator(yAxis, target.focusY, safeStiffness, safeDamping, dtSec);

      scaleAxis.value = clamp(scaleAxis.value, MIN_SCALE, MAX_SCALE);
      xAxis.value = clamp(xAxis.value, 0, 1);
      yAxis.value = clamp(yAxis.value, 0, 1);
    }

    frames.push({
      timestampMs,
      scale: Number(clamp(scaleAxis.value, MIN_SCALE, MAX_SCALE).toFixed(4)),
      focusX: Number(clamp(xAxis.value, 0, 1).toFixed(4)),
      focusY: Number(clamp(yAxis.value, 0, 1).toFixed(4)),
    });
  }

  return frames;
}

/**
 * Samples and linearly interpolates a camera transform at an arbitrary timestamp.
 */
export function sampleCameraTransformAt(
  frames: readonly CameraTransformFrame[],
  timestampMs: number,
): CameraTransformFrame {
  if (frames.length === 0) {
    return { timestampMs, scale: MIN_SCALE, focusX: 0.5, focusY: 0.5 };
  }

  const first = frames[0]!;
  if (timestampMs <= first.timestampMs || frames.length === 1) {
    return {
      timestampMs,
      scale: clamp(first.scale, MIN_SCALE, MAX_SCALE),
      focusX: clamp(first.focusX, 0, 1),
      focusY: clamp(first.focusY, 0, 1),
    };
  }

  const last = frames[frames.length - 1]!;
  if (timestampMs >= last.timestampMs) {
    return {
      timestampMs,
      scale: clamp(last.scale, MIN_SCALE, MAX_SCALE),
      focusX: clamp(last.focusX, 0, 1),
      focusY: clamp(last.focusY, 0, 1),
    };
  }

  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (frames[mid]!.timestampMs <= timestampMs) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const left = frames[lo]!;
  const right = frames[hi]!;
  const span = right.timestampMs - left.timestampMs;
  const t = span > 0 ? clamp((timestampMs - left.timestampMs) / span, 0, 1) : 0;

  return {
    timestampMs,
    scale: Number(clamp(left.scale + (right.scale - left.scale) * t, MIN_SCALE, MAX_SCALE).toFixed(4)),
    focusX: Number(clamp(left.focusX + (right.focusX - left.focusX) * t, 0, 1).toFixed(4)),
    focusY: Number(clamp(left.focusY + (right.focusY - left.focusY) * t, 0, 1).toFixed(4)),
  };
}
