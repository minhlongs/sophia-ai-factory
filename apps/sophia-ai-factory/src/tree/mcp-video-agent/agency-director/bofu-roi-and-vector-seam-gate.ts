/**
 * Wave 113 — BOFU ROI Math, 1-Honest-Flaw Anti-Shill Gate, HyperFrames Vector Seam Law,
 * and Playwright-Recast Timing / 9:16 Safe-Zone Engine
 *
 * Clean-room ports & attributions:
 * - `heygen-com/hyperframes` (`Apache-2.0`): Vector Law seam continuity (`exitAxis === entryAxis`,
 *   `exitSign === entrySign`, no mirrored Z-scale ping-pong), opaque `#0B1020` stage-ground
 *   white-flash guard, and `1.5x` Oversized Protagonist Cursor.
 * - `ThePatriczek/playwright-recast` (`MIT`) + `mifi/editly` (`MIT`): Adaptive speed-ramp math
 *   (`4x` idle hydration / `2x` wait / `1x` action & reading hold with `0.20s` margin),
 *   numeric/currency word-timing interpolation (`$180/mo`, `80.5%`, `3.2x`), and `9:16` social
 *   UI safe-zone enforcement (top `14%`, bottom `24%`, right `17%`).
 *
 * Pure zero-I/O `tree`-layer module.
 * @module tree/mcp-video-agent/agency-director/bofu-roi-and-vector-seam-gate
 */

export const HYPERFRAMES_STAGE_GROUND_HEX = '#0B1020' as const;
export const VERTICAL_916_SAFE_INSETS = {
  topRatio: 0.14,
  bottomRatio: 0.24,
  rightRatio: 0.17,
} as const;

export interface HonestFlawAnchor {
  limitationSummary: string;
  whoShouldNotBuy: string;
  vocEvidenceSource: string;
  /** Optional normalized placement ratio in [0, 1] (recommended 0.65..0.80). */
  placementRatio?: number;
}

export interface BofuRoiAndHonestFlawInput {
  incumbentMonthlyUsd: number;
  targetMonthlyUsd: number;
  claimedMonthlySavingsUsd: number;
  claimedAnnualSavingsUsd?: number;
  honestFlawAnchor?: HonestFlawAnchor | null;
}

export interface BofuRoiAndHonestFlawResult {
  ok: boolean;
  status: 'BOFU_GATE_PASS' | 'ROI_MATH_MISMATCH' | 'MISSING_HONEST_FLAW_TRUST_ANCHOR';
  expectedMonthlySavingsUsd: number;
  expectedAnnualSavingsUsd: number;
  placementInRecommendedWindow: boolean;
  warnings: string[];
  reason?: string;
}

export function validateBofuRoiMathAndHonestFlawGate(
  input: BofuRoiAndHonestFlawInput,
): BofuRoiAndHonestFlawResult {
  const {
    incumbentMonthlyUsd,
    targetMonthlyUsd,
    claimedMonthlySavingsUsd,
    claimedAnnualSavingsUsd,
    honestFlawAnchor,
  } = input;

  if (
    !Number.isFinite(incumbentMonthlyUsd) ||
    !Number.isFinite(targetMonthlyUsd) ||
    !Number.isFinite(claimedMonthlySavingsUsd) ||
    incumbentMonthlyUsd < 0 ||
    targetMonthlyUsd < 0
  ) {
    return {
      ok: false,
      status: 'ROI_MATH_MISMATCH',
      expectedMonthlySavingsUsd: 0,
      expectedAnnualSavingsUsd: 0,
      placementInRecommendedWindow: false,
      warnings: [],
      reason: 'Incumbent, target, and claimed monthly USD values must be finite non-negative numbers.',
    };
  }

  const expectedMonthlySavingsUsd = Number((incumbentMonthlyUsd - targetMonthlyUsd).toFixed(4));
  const expectedAnnualSavingsUsd = Number((claimedMonthlySavingsUsd * 12).toFixed(4));
  const monthlyDelta = Math.abs(expectedMonthlySavingsUsd - claimedMonthlySavingsUsd);

  if (monthlyDelta > 0.01) {
    return {
      ok: false,
      status: 'ROI_MATH_MISMATCH',
      expectedMonthlySavingsUsd,
      expectedAnnualSavingsUsd: Number((expectedMonthlySavingsUsd * 12).toFixed(4)),
      placementInRecommendedWindow: false,
      warnings: [],
      reason: `Claimed monthly savings ($${claimedMonthlySavingsUsd}) differs from $${incumbentMonthlyUsd} - $${targetMonthlyUsd} ($${expectedMonthlySavingsUsd}).`,
    };
  }

  if (claimedAnnualSavingsUsd !== undefined) {
    if (
      !Number.isFinite(claimedAnnualSavingsUsd) ||
      Math.abs(expectedAnnualSavingsUsd - claimedAnnualSavingsUsd) > 0.15
    ) {
      return {
        ok: false,
        status: 'ROI_MATH_MISMATCH',
        expectedMonthlySavingsUsd,
        expectedAnnualSavingsUsd,
        placementInRecommendedWindow: false,
        warnings: [],
        reason: `Claimed annual savings ($${claimedAnnualSavingsUsd}) differs from 12 * $${claimedMonthlySavingsUsd} ($${expectedAnnualSavingsUsd}).`,
      };
    }
  }

  const limitation = honestFlawAnchor?.limitationSummary?.trim() ?? '';
  const whoNot = honestFlawAnchor?.whoShouldNotBuy?.trim() ?? '';
  const vocSrc = honestFlawAnchor?.vocEvidenceSource?.trim() ?? '';

  if (!honestFlawAnchor || limitation.length < 12 || whoNot.length < 8 || vocSrc.length < 4) {
    return {
      ok: false,
      status: 'MISSING_HONEST_FLAW_TRUST_ANCHOR',
      expectedMonthlySavingsUsd,
      expectedAnnualSavingsUsd,
      placementInRecommendedWindow: false,
      warnings: [],
      reason:
        'BOFU anti-shill gate requires 1 honestFlawAnchor (limitationSummary >= 12 chars, whoShouldNotBuy >= 8 chars, vocEvidenceSource >= 4 chars).',
    };
  }

  const ratio = honestFlawAnchor.placementRatio ?? 0.72;
  const placementInRecommendedWindow = Number.isFinite(ratio) && ratio >= 0.65 && ratio <= 0.8;
  const warnings: string[] = [];
  if (!placementInRecommendedWindow) {
    warnings.push(
      `Honest flaw anchor placement (${ratio.toFixed(2)}) sits outside recommended 0.65-0.80 runtime window.`,
    );
  }

  return {
    ok: true,
    status: 'BOFU_GATE_PASS',
    expectedMonthlySavingsUsd,
    expectedAnnualSavingsUsd,
    placementInRecommendedWindow,
    warnings,
  };
}

export type VectorAxis = 'x' | 'y' | 'z';
export type VectorSign = -1 | 1;

export interface HyperFramesVectorSeam {
  fromBeatId: string;
  toBeatId: string;
  exitAxis: VectorAxis;
  exitSign: VectorSign;
  entryAxis: VectorAxis;
  entrySign: VectorSign;
  hasCausalClickOrChapterBreak?: boolean;
}

export interface VectorSeamViolation {
  code: 'AXIS_SWAP_ACROSS_CUT' | 'MIRRORED_VECTOR_PING_PONG' | 'UNCAUSED_DIRECTION_REVERSAL';
  seamIndex: number;
  fromBeatId: string;
  toBeatId: string;
  message: string;
}

export interface VectorSeamLedgerResult {
  ok: boolean;
  status: 'VECTOR_SEAM_PASS' | 'VECTOR_SEAM_REJECTED';
  seamCount: number;
  violations: VectorSeamViolation[];
}

/**
 * Validates motion seam continuity per HyperFrames Vector Law (Apache-2.0):
 * - Same axis across cut (`exitAxis === entryAxis`).
 * - Same direction sign across cut (`exitSign === entrySign`; prevents Z-scale ping-pong).
 * - Consecutive seams cannot reverse direction without `hasCausalClickOrChapterBreak`.
 */
export function validateHyperFramesVectorSeamLedger(
  seams: readonly HyperFramesVectorSeam[],
): VectorSeamLedgerResult {
  const violations: VectorSeamViolation[] = [];

  for (let i = 0; i < seams.length; i += 1) {
    const seam = seams[i];
    if (seam.exitAxis !== seam.entryAxis) {
      violations.push({
        code: 'AXIS_SWAP_ACROSS_CUT',
        seamIndex: i,
        fromBeatId: seam.fromBeatId,
        toBeatId: seam.toBeatId,
        message: `Seam ${seam.fromBeatId}->${seam.toBeatId} swaps axis (${seam.exitAxis} -> ${seam.entryAxis}).`,
      });
    }
    if (seam.exitSign !== seam.entrySign) {
      violations.push({
        code: 'MIRRORED_VECTOR_PING_PONG',
        seamIndex: i,
        fromBeatId: seam.fromBeatId,
        toBeatId: seam.toBeatId,
        message: `Seam ${seam.fromBeatId}->${seam.toBeatId} mirrors direction sign (${seam.exitSign} -> ${seam.entrySign}).`,
      });
    }
    if (i > 0) {
      const prev = seams[i - 1];
      if (
        prev.entryAxis === seam.exitAxis &&
        prev.entrySign !== seam.exitSign &&
        seam.hasCausalClickOrChapterBreak !== true
      ) {
        violations.push({
          code: 'UNCAUSED_DIRECTION_REVERSAL',
          seamIndex: i,
          fromBeatId: seam.fromBeatId,
          toBeatId: seam.toBeatId,
          message: `Seam ${seam.fromBeatId}->${seam.toBeatId} reverses direction without causal click or chapter break.`,
        });
      }
    }
  }

  return {
    ok: violations.length === 0,
    status: violations.length === 0 ? 'VECTOR_SEAM_PASS' : 'VECTOR_SEAM_REJECTED',
    seamCount: seams.length,
    violations,
  };
}

export interface RawWordTimingToken {
  word: string;
  startSec?: number | null;
  endSec?: number | null;
}

export interface RepairedWordTimingToken {
  word: string;
  startSec: number;
  endSec: number;
  interpolated: boolean;
}

export interface WordTimingInterpolationResult {
  words: RepairedWordTimingToken[];
  repairedCount: number;
  repairedNumericTokens: string[];
}

const NUMERIC_OR_CURRENCY_TOKEN_RE = /[$€£¥₫%]|\d+(?:[.,]\d+)?(?:x|k|m|\/mo|\/yr)?/i;

function isValidTiming(token: RawWordTimingToken): boolean {
  return (
    typeof token.startSec === 'number' &&
    typeof token.endSec === 'number' &&
    Number.isFinite(token.startSec) &&
    Number.isFinite(token.endSec) &&
    token.startSec >= 0 &&
    token.endSec > token.startSec
  );
}

function interpolateMissingRun(
  out: RepairedWordTimingToken[],
  runStart: number,
  runEnd: number,
  safeTotal: number,
  repairedNumericTokens: string[],
): number {
  const prevAnchorEnd = runStart > 0 ? out[runStart - 1].endSec : 0;
  const nextAnchorStart = runEnd + 1 < out.length ? out[runEnd + 1].startSec : safeTotal;
  const spanStart = Math.max(0, Math.min(prevAnchorEnd, safeTotal));
  const minSpan = (runEnd - runStart + 1) * 0.08;
  const spanEnd = Math.max(spanStart + minSpan, Math.min(nextAnchorStart, safeTotal));
  const totalSpan = Math.max(minSpan, spanEnd - spanStart);

  let weightSum = 0;
  for (let k = runStart; k <= runEnd; k += 1) {
    weightSum += Math.max(2, out[k].word.length);
  }

  let cursor = spanStart;
  for (let k = runStart; k <= runEnd; k += 1) {
    const share = (Math.max(2, out[k].word.length) / weightSum) * totalSpan;
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number(Math.max(startSec + 0.04, cursor + share).toFixed(3));
    out[k].startSec = startSec;
    out[k].endSec = endSec;
    cursor = endSec;
    if (NUMERIC_OR_CURRENCY_TOKEN_RE.test(out[k].word)) {
      repairedNumericTokens.push(out[k].word);
    }
  }
  return runEnd - runStart + 1;
}

/**
 * Repairs missing, NaN, or zero-length word timestamps (common on currency/numeric
 * tokens like `$180/mo`, `$49`, `10,000`, `80.5%`, `3.2x`) by interpolating smoothly
 * between neighboring anchored words within `[0, totalDurationSec]` with monotonic order.
 */
export function interpolateCurrencyAndNumericWordTimings(
  wordTimings: readonly RawWordTimingToken[],
  totalDurationSec: number,
): WordTimingInterpolationResult {
  if (wordTimings.length === 0) {
    return { words: [], repairedCount: 0, repairedNumericTokens: [] };
  }

  const safeTotal =
    Number.isFinite(totalDurationSec) && totalDurationSec > 0
      ? totalDurationSec
      : Math.max(1, wordTimings.length * 0.35);

  const out: RepairedWordTimingToken[] = wordTimings.map((w) => ({
    word: String(w.word ?? '').trim(),
    startSec: isValidTiming(w) ? Number(w.startSec) : Number.NaN,
    endSec: isValidTiming(w) ? Number(w.endSec) : Number.NaN,
    interpolated: !isValidTiming(w),
  }));

  let repairedCount = 0;
  const repairedNumericTokens: string[] = [];

  for (let i = 0; i < out.length; ) {
    if (!out[i].interpolated) {
      i += 1;
      continue;
    }
    const runStart = i;
    while (i < out.length && out[i].interpolated) {
      i += 1;
    }
    repairedCount += interpolateMissingRun(out, runStart, i - 1, safeTotal, repairedNumericTokens);
  }

  // Enforce strict monotonic non-inversion across all tokens
  for (let idx = 1; idx < out.length; idx += 1) {
    if (out[idx].startSec < out[idx - 1].endSec) {
      out[idx].startSec = out[idx - 1].endSec;
    }
    if (out[idx].endSec <= out[idx].startSec) {
      out[idx].endSec = Number((out[idx].startSec + 0.06).toFixed(3));
    }
  }

  return { words: out, repairedCount, repairedNumericTokens };
}

export type RecastEventKind = 'idle' | 'wait' | 'scroll' | 'action' | 'click' | 'read_hold';

export interface RecastTimelineEvent {
  kind: RecastEventKind;
  startSec: number;
  endSec: number;
}

export interface AdaptiveRecastSpeedSegment {
  kind: RecastEventKind;
  sourceStartSec: number;
  sourceEndSec: number;
  speedMultiplier: 1 | 2 | 4;
  outputStartSec: number;
  outputEndSec: number;
}

export interface AdaptiveRecastSpeedPlan {
  segments: AdaptiveRecastSpeedSegment[];
  sourceDurationSec: number;
  compressedDurationSec: number;
  timeSavedSec: number;
}

function isRecastActionKind(kind: RecastEventKind): boolean {
  return kind === 'action' || kind === 'click' || kind === 'read_hold';
}

function resolveRecastSpeedMultiplier(kind: RecastEventKind, dur: number): 1 | 2 | 4 {
  if (isRecastActionKind(kind)) return 1;
  return kind === 'idle' && dur > 1.2 ? 4 : 2;
}

/**
 * Computes adaptive speed-ramp segments (MIT concepts from `playwright-recast`):
 * - `4x` on idle hydration dead-air `> 1.2s`
 * - `2x` on scroll/network wait
 * - `1x` on click/action/reading hold (with `0.20s` plosive/action safety margin)
 */
export function computeAdaptiveRecastSpeedSegments(
  events: readonly RecastTimelineEvent[],
  totalDurationSec: number,
): AdaptiveRecastSpeedPlan {
  const safeTotal = Number.isFinite(totalDurationSec) && totalDurationSec > 0 ? totalDurationSec : 0;
  const sorted = [...events]
    .filter((e) => Number.isFinite(e.startSec) && Number.isFinite(e.endSec) && e.endSec > e.startSec)
    .sort((a, b) => a.startSec - b.startSec);

  const segments: AdaptiveRecastSpeedSegment[] = [];
  let outputCursor = 0;
  let prevSourceEndSec = 0;

  for (const ev of sorted) {
    const margin = isRecastActionKind(ev.kind) ? 0.2 : 0;
    const sourceStartSec = Number(Math.max(prevSourceEndSec, Math.max(0, ev.startSec - margin)).toFixed(3));
    const maxEnd = safeTotal > 0 ? safeTotal : ev.endSec + margin;
    const sourceEndSec = Number(Math.min(maxEnd, ev.endSec + margin).toFixed(3));
    if (sourceEndSec <= sourceStartSec) continue;
    prevSourceEndSec = sourceEndSec;

    const dur = sourceEndSec - sourceStartSec;
    const speedMultiplier = resolveRecastSpeedMultiplier(ev.kind, dur);
    const outputStartSec = Number(outputCursor.toFixed(3));
    const outputEndSec = Number((outputCursor + dur / speedMultiplier).toFixed(3));
    outputCursor = outputEndSec;

    segments.push({
      kind: ev.kind,
      sourceStartSec,
      sourceEndSec,
      speedMultiplier,
      outputStartSec,
      outputEndSec,
    });
  }

  const compressedDurationSec = Number(outputCursor.toFixed(3));
  const effectiveSource = safeTotal > 0 ? safeTotal : compressedDurationSec;
  return {
    segments,
    sourceDurationSec: effectiveSource,
    compressedDurationSec,
    timeSavedSec: Number(Math.max(0, effectiveSource - compressedDurationSec).toFixed(3)),
  };
}

export interface SafeZoneBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Vertical916SafeZoneBounds {
  topClearPx: number;
  bottomClearPx: number;
  rightClearPx: number;
  minY: number;
  maxBottomY: number;
  maxRightX: number;
}

export interface Vertical916SafeZoneValidationResult {
  ok: boolean;
  bounds: Vertical916SafeZoneBounds;
  violations: string[];
}

/**
 * Enforces 9:16 social UI safe zone (TikTok / Reels / Shorts):
 * - Top 14% clear (`269px` at `1920`)
 * - Bottom 24% clear (`460px` at `1920`, so `y + height <= 1460`)
 * - Right 17% clear (`184px` at `1080`, so `x + width <= 896`)
 */
export function validateVertical916SafeZoneBox(
  box: SafeZoneBox,
  frameWidth = 1080,
  frameHeight = 1920,
): Vertical916SafeZoneValidationResult {
  const topClearPx = Math.round(frameHeight * VERTICAL_916_SAFE_INSETS.topRatio);
  const bottomClearPx = Math.floor(frameHeight * VERTICAL_916_SAFE_INSETS.bottomRatio);
  const rightClearPx = Math.round(frameWidth * VERTICAL_916_SAFE_INSETS.rightRatio);
  const bounds: Vertical916SafeZoneBounds = {
    topClearPx,
    bottomClearPx,
    rightClearPx,
    minY: topClearPx,
    maxBottomY: frameHeight - bottomClearPx,
    maxRightX: frameWidth - rightClearPx,
  };

  const violations: string[] = [];
  if (
    !Number.isFinite(box.x) ||
    !Number.isFinite(box.y) ||
    !Number.isFinite(box.width) ||
    !Number.isFinite(box.height) ||
    box.width <= 0 ||
    box.height <= 0
  ) {
    violations.push('Box coordinates must be finite with strictly positive width and height.');
    return { ok: false, bounds, violations };
  }
  if (box.x < 0) {
    violations.push(`Box x (${box.x}) is outside left frame edge.`);
  }
  if (box.y < bounds.minY) {
    violations.push(`Box top (${box.y}px) intrudes into top 14% safe zone (< ${bounds.minY}px).`);
  }
  if (box.y + box.height > bounds.maxBottomY) {
    violations.push(
      `Box bottom (${box.y + box.height}px) intrudes into bottom 24% social dock (> ${bounds.maxBottomY}px, ${bounds.bottomClearPx}px clear required).`,
    );
  }
  if (box.x + box.width > bounds.maxRightX) {
    violations.push(
      `Box right (${box.x + box.width}px) intrudes into right 17% action rail (> ${bounds.maxRightX}px, ${bounds.rightClearPx}px clear required).`,
    );
  }

  return {
    ok: violations.length === 0,
    bounds,
    violations,
  };
}
