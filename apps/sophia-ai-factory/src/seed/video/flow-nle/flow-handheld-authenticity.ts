/**
 * Deterministic Handheld Smartphone Camera Physics & Jump-Cut / J-Cut Helpers.
 *
 * Eliminates frozen "AI tripod" stillness with incommensurate dual-sine
 * micro-sway, YouTuber 1.00x <-> 1.08x clause jump-cut punch-ins, and
 * 240ms J-cut visual lead offsets.
 *
 * Layer: seed/video/flow-nle (pure deterministic math, zero DOM/Node globals)
 * @module seed/video/flow-nle/flow-handheld-authenticity
 */

export interface HandheldMicroSwayState {
  readonly dxPx: number;
  readonly dyPx: number;
  readonly rollRad: number;
}

const FREQ_PRIMARY_HZ = 0.53;
const FREQ_SECONDARY_HZ = 1.17;
const MAX_DX_PX = 3.5;
const MAX_DY_PX = 2.8;
const MAX_ROLL_RAD = 0.0035;
const MIN_PUNCH_IN_INTERVAL_MS = 2_400;
const JUMP_CUT_PUNCH_IN_SCALE = 1.08;
const DEFAULT_J_CUT_LEAD_MS = 240;
const MAX_J_CUT_LEAD_MS = 1_000;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const round4 = (value: number): number => Number(value.toFixed(4));
const round6 = (value: number): number => Number(value.toFixed(6));

/**
 * Evaluates subtle organic iPhone handheld micro-sway at `atMs`.
 *
 * Uses incommensurate dual-frequency sines (0.53 Hz + 1.17 Hz) with
 * mutually irrational phase offsets so X, Y, and roll never repeat
 * mechanically within a short-form clip.
 *
 * Bounds at `intensity = 1`:
 *   dxPx in [-3.5, +3.5], dyPx in [-2.8, +2.8], rollRad in [-0.0035, +0.0035].
 */
export function evaluateHandheldMicroSway(
  atMs: number,
  intensity = 1,
): HandheldMicroSwayState {
  const safeIntensity = Number.isFinite(intensity) ? clamp(intensity, 0, 1) : 1;
  if (!Number.isFinite(atMs) || safeIntensity === 0) {
    return { dxPx: 0, dyPx: 0, rollRad: 0 };
  }

  const tSec = Math.max(0, atMs) / 1_000;
  const w1 = 2 * Math.PI * FREQ_PRIMARY_HZ * tSec;
  const w2 = 2 * Math.PI * FREQ_SECONDARY_HZ * tSec;

  const nx = 0.62 * Math.sin(w1) + 0.38 * Math.sin(w2 + 0.73);
  const ny = 0.58 * Math.sin(w1 + 1.618) + 0.42 * Math.sin(w2 + 2.41);
  const nr = 0.65 * Math.sin(w1 + 2.83) + 0.35 * Math.sin(w2 + 4.19);

  return {
    dxPx: round4(clamp(nx, -1, 1) * MAX_DX_PX * safeIntensity),
    dyPx: round4(clamp(ny, -1, 1) * MAX_DY_PX * safeIntensity),
    rollRad: round6(clamp(nr, -1, 1) * MAX_ROLL_RAD * safeIntensity),
  };
}

/**
 * Alternates camera scale cleanly between `1.0` and `1.08` across spoken
 * clause boundaries separated by at least 2400ms.
 */
export function evaluateJumpCutPunchIn(
  atMs: number,
  clauseBoundariesMs: readonly number[],
): number {
  if (!Number.isFinite(atMs) || clauseBoundariesMs.length === 0) {
    return 1;
  }

  const safeMs = Math.max(0, atMs);
  const sorted = clauseBoundariesMs
    .filter((ms) => Number.isFinite(ms) && ms >= 0)
    .sort((a, b) => a - b);

  if (sorted.length === 0) {
    return 1;
  }

  const accepted: number[] = [];
  for (const boundary of sorted) {
    if (
      accepted.length === 0 ||
      boundary - accepted[accepted.length - 1] >= MIN_PUNCH_IN_INTERVAL_MS
    ) {
      accepted.push(boundary);
    }
  }

  let passedCount = 0;
  for (const boundary of accepted) {
    if (safeMs >= boundary) {
      passedCount++;
    } else {
      break;
    }
  }

  return passedCount % 2 === 1 ? JUMP_CUT_PUNCH_IN_SCALE : 1;
}

/**
 * Shifts visual cut timestamps ahead of spoken sentence transitions by
 * `jCutLeadMs` (default 240ms) so audio and video never hard-splice on
 * the exact same millisecond.
 */
export function computeJCutVisualOffsets(
  cutTimestampsMs: readonly number[],
  jCutLeadMs = DEFAULT_J_CUT_LEAD_MS,
): readonly number[] {
  const safeLead = Number.isFinite(jCutLeadMs)
    ? clamp(Math.round(jCutLeadMs), 0, MAX_J_CUT_LEAD_MS)
    : DEFAULT_J_CUT_LEAD_MS;

  const validSorted = cutTimestampsMs
    .filter((ms) => Number.isFinite(ms) && ms >= 0)
    .sort((a, b) => a - b);

  const offsets: number[] = [];
  let prev = 0;
  for (const ts of validSorted) {
    const shifted = Math.max(prev, Math.max(0, Math.round(ts - safeLead)));
    offsets.push(shifted);
    prev = shifted;
  }
  return offsets;
}
