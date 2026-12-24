/**
 * Frame-Pure Screen-Studio Cursor Trajectory, Damped-Spring Zoom & KOL Morphing.
 *
 * Layer: seed/video/flow-nle (pure deterministic math, zero DOM/server deps)
 * @module seed/video/flow-nle/flow-spring-camera
 */

import type {
  FlowFocalKeyframe,
  FlowKolLayoutMode,
  FlowKolLayoutSegment,
} from './flow-project-ir';

export interface FlowCameraCursorState {
  readonly zoom: number;
  readonly panNormX: number;
  readonly panNormY: number;
  readonly cursorNormX: number;
  readonly cursorNormY: number;
  readonly isClicking: boolean;
  readonly clickRippleProgress: number;
}

export interface FlowKolRectState {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly borderRadius: number;
  readonly opacity: number;
  readonly shadowBlur: number;
  readonly mode: FlowKolLayoutMode;
}

const APPROACH_MS = 420;
const RELEASE_MS = 420;
const DEFAULT_HOLD_MS = 1_200;
const CLICK_RIPPLE_MS = 380;
const CLICK_PRESS_MS = 140;
const KOL_TRANSITION_MS = 320;
const SPRING_OMEGA = 7.2;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const round4 = (v: number) => Number(v.toFixed(4));

const makeCameraState = (
  zoom: number,
  panNormX: number,
  panNormY: number,
  cursorNormX: number,
  cursorNormY: number,
  isClicking = false,
  clickRippleProgress = 0,
): FlowCameraCursorState => ({
  zoom: round4(Math.max(1, zoom)),
  panNormX: round4(clamp(panNormX, 0, 1)),
  panNormY: round4(clamp(panNormY, 0, 1)),
  cursorNormX: round4(clamp(cursorNormX, 0, 1)),
  cursorNormY: round4(clamp(cursorNormY, 0, 1)),
  isClicking,
  clickRippleProgress: round4(clamp(clickRippleProgress, 0, 1)),
});

/**
 * Normalized critically-damped spring curve on [0, 1] (C1-smooth, zero overshoot).
 */
export function criticallyDampedSpring(progress: number): number {
  const t = clamp(progress, 0, 1);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const raw = 1 - (1 + SPRING_OMEGA * t) * Math.exp(-SPRING_OMEGA * t);
  const normEnd = 1 - (1 + SPRING_OMEGA) * Math.exp(-SPRING_OMEGA);
  return clamp(raw / normEnd, 0, 1);
}

interface PoseOrigin {
  readonly zoom: number;
  readonly panX: number;
  readonly panY: number;
  readonly curX: number;
  readonly curY: number;
}

function evaluatePoseAtTime(kf: FlowFocalKeyframe, atMs: number): PoseOrigin {
  const holdEnd = kf.atMs + (kf.holdMs ?? DEFAULT_HOLD_MS);
  const releaseEnd = holdEnd + RELEASE_MS;
  if (atMs <= holdEnd) {
    return { zoom: kf.zoom, panX: kf.normX, panY: kf.normY, curX: kf.normX, curY: kf.normY };
  }
  if (atMs < releaseEnd) {
    const e = criticallyDampedSpring((atMs - holdEnd) / RELEASE_MS);
    return {
      zoom: lerp(kf.zoom, 1, e),
      panX: lerp(kf.normX, 0.5, e),
      panY: lerp(kf.normY, 0.5, e),
      curX: kf.normX,
      curY: kf.normY,
    };
  }
  return { zoom: 1, panX: 0.5, panY: 0.5, curX: kf.normX, curY: kf.normY };
}

function evaluateSingleKeyframe(
  safeMs: number,
  kf: FlowFocalKeyframe,
  prev: FlowFocalKeyframe | null,
  next: FlowFocalKeyframe | undefined,
): FlowCameraCursorState | null {
  const approachStart = kf.atMs - APPROACH_MS;
  if (next && safeMs >= next.atMs - APPROACH_MS) return null;

  if (safeMs < approachStart) {
    const cx = prev ? prev.normX : lerp(0.5, kf.normX, 0.2);
    const cy = prev ? prev.normY : lerp(0.5, kf.normY, 0.2);
    return makeCameraState(1, 0.5, 0.5, cx, cy);
  }

  if (safeMs < kf.atMs) {
    const origin: PoseOrigin = prev
      ? evaluatePoseAtTime(prev, approachStart)
      : { zoom: 1, panX: 0.5, panY: 0.5, curX: 0.5, curY: 0.5 };
    const e = criticallyDampedSpring((safeMs - approachStart) / APPROACH_MS);
    return makeCameraState(
      lerp(origin.zoom, kf.zoom, e),
      lerp(origin.panX, kf.normX, e),
      lerp(origin.panY, kf.normY, e),
      lerp(origin.curX, kf.normX, e),
      lerp(origin.curY, kf.normY, e),
    );
  }

  const holdEnd = kf.atMs + (kf.holdMs ?? DEFAULT_HOLD_MS);
  if (safeMs <= holdEnd) {
    const dt = safeMs - kf.atMs;
    const ripple = dt <= CLICK_RIPPLE_MS ? dt / CLICK_RIPPLE_MS : 0;
    return makeCameraState(kf.zoom, kf.normX, kf.normY, kf.normX, kf.normY, dt <= CLICK_PRESS_MS, ripple);
  }

  const pose = evaluatePoseAtTime(kf, safeMs);
  return makeCameraState(pose.zoom, pose.panX, pose.panY, pose.curX, pose.curY);
}

/**
 * Evaluates deterministic camera zoom/pan and Screen-Studio cursor state at `atMs`.
 */
export function evaluateFlowCameraAndCursor(
  atMs: number,
  keyframes: readonly FlowFocalKeyframe[],
): FlowCameraCursorState {
  const safeMs = Number.isFinite(atMs) ? Math.max(0, atMs) : 0;
  if (keyframes.length === 0) return makeCameraState(1, 0.5, 0.5, 0.5, 0.5);

  const sorted = [...keyframes].sort((a, b) => a.atMs - b.atMs);
  for (let i = 0; i < sorted.length; i++) {
    const prev = i > 0 ? sorted[i - 1] : null;
    const state = evaluateSingleKeyframe(safeMs, sorted[i], prev, sorted[i + 1]);
    if (state) return state;
  }

  const last = sorted[sorted.length - 1];
  return makeCameraState(1, 0.5, 0.5, last.normX, last.normY);
}

function getCanonicalKolRect(mode: FlowKolLayoutMode, width: number, height: number): FlowKolRectState {
  const sx = width / 1080;
  const sy = height / 1920;
  if (mode === 'pip_bottom_right') {
    return { x: Math.round(708 * sx), y: Math.round(1060 * sy), w: Math.round(320 * sx), h: Math.round(420 * sy), borderRadius: Math.round(36 * Math.min(sx, sy)), opacity: 1, shadowBlur: 28, mode };
  }
  if (mode === 'split_bottom_40') {
    return { x: 0, y: Math.round(1152 * sy), w: width, h: Math.round(768 * sy), borderRadius: 0, opacity: 1, shadowBlur: 18, mode };
  }
  return { x: 0, y: 0, w: width, h: height, borderRadius: 0, opacity: 1, shadowBlur: 0, mode };
}

/**
 * Evaluates spring-interpolated KOL layer rectangle at `atMs` across layout transitions.
 */
export function evaluateKolRectAtMs(
  atMs: number,
  kolTrack: readonly FlowKolLayoutSegment[],
  width = 1080,
  height = 1920,
): FlowKolRectState {
  if (kolTrack.length === 0) return getCanonicalKolRect('fullscreen', width, height);
  const safeMs = Number.isFinite(atMs) ? Math.max(0, atMs) : 0;
  const sorted = [...kolTrack].sort((a, b) => a.startMs - b.startMs);

  let idx = sorted.findIndex((seg) => safeMs >= seg.startMs && safeMs < seg.endMs);
  if (idx === -1) idx = safeMs < sorted[0].startMs ? 0 : sorted.length - 1;

  const curr = sorted[idx];
  const currRect = getCanonicalKolRect(curr.mode, width, height);

  if (idx > 0) {
    const prev = sorted[idx - 1];
    const elapsed = safeMs - curr.startMs;
    if (prev.mode !== curr.mode && elapsed >= 0 && elapsed < KOL_TRANSITION_MS) {
      const prevRect = getCanonicalKolRect(prev.mode, width, height);
      const e = criticallyDampedSpring(elapsed / KOL_TRANSITION_MS);
      return {
        x: Number(lerp(prevRect.x, currRect.x, e).toFixed(2)),
        y: Number(lerp(prevRect.y, currRect.y, e).toFixed(2)),
        w: Number(lerp(prevRect.w, currRect.w, e).toFixed(2)),
        h: Number(lerp(prevRect.h, currRect.h, e).toFixed(2)),
        borderRadius: Number(lerp(prevRect.borderRadius, currRect.borderRadius, e).toFixed(2)),
        opacity: Number(lerp(prevRect.opacity, currRect.opacity, e).toFixed(3)),
        shadowBlur: Number(lerp(prevRect.shadowBlur, currRect.shadowBlur, e).toFixed(2)),
        mode: curr.mode,
      };
    }
  }

  return currRect;
}
