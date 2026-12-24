/**
 * Zero-Telemetry Local/Browser Frame-Cut & Caption-Band Inspector (Clean-Room GEC Lab Engine).
 *
 * Detects hard cuts, single-take jump-cuts / punch-ins (via center-ROI vs outer-border
 * asymmetry), 1-frame flashes, and caption-band switches, outputting exact truncated
 * timestamps and an editable HyperFramesBlockSpec[] blueprint.
 *
 * Layer: seed/video/hyperframes-blocks (pure deterministic TypeScript, zero network/telemetry)
 * @module seed/video/hyperframes-blocks/hyperframes-frame-cut-inspector
 */

import {
  HYPERFRAMES_BLOCK_KINDS,
  type HyperFramesAspectRatio,
  type HyperFramesBlockSpec,
  type HyperFramesFps,
  type HyperFramesLocale,
} from './hyperframes-block-types';
import {
  clamp01,
  frameToTruncatedSeconds,
  type RationalFps,
} from './hyperframes-easing-and-seam-transitions';

export interface FrameRegionSample {
  readonly frameIndex: number;
  readonly meanLuma: number;
  readonly centerRoiLuma: number;
  readonly outerBorderLuma: number;
  readonly captionRoiLuma: number;
  readonly motionDelta?: number;
  readonly centerMotionDelta?: number;
  readonly outerMotionDelta?: number;
  readonly captionRoiDelta?: number;
}

export type DetectedCutKind =
  | 'hard_cut'
  | 'single_take_jump_cut'
  | 'one_frame_flash'
  | 'caption_band_switch';

export interface CutAnalysisOptions {
  readonly fps?: number | RationalFps;
  readonly hardCutThreshold?: number;
  readonly jumpCutAsymmetryThreshold?: number;
  readonly flashThreshold?: number;
  readonly flashReturnTolerance?: number;
  readonly captionSwitchThreshold?: number;
  readonly minSegmentFrames?: number;
  readonly blueprintAspectRatio?: HyperFramesAspectRatio;
  readonly blueprintLocale?: HyperFramesLocale;
}

export interface DetectedCutBoundary {
  readonly frameIndex: number;
  readonly timestampSec: number;
  readonly kind: DetectedCutKind;
  readonly confidence: number;
  readonly globalDelta: number;
  readonly centerVsOuterAsymmetry: number;
  readonly captionDelta: number;
}

export interface FrameCutInspectionReport {
  readonly totalFramesAnalyzed: number;
  readonly fpsResolved: number;
  readonly boundaries: readonly DetectedCutBoundary[];
  readonly hardCutCount: number;
  readonly jumpCutCount: number;
  readonly oneFrameFlashCount: number;
  readonly captionSwitchCount: number;
  readonly blueprintBlocks: readonly HyperFramesBlockSpec[];
}

const DEFAULT_HARD_CUT_THRESHOLD = 0.28;
const DEFAULT_JUMP_CUT_ASYMMETRY_THRESHOLD = 0.14;
const DEFAULT_FLASH_THRESHOLD = 0.32;
const DEFAULT_FLASH_RETURN_TOLERANCE = 0.08;
const DEFAULT_CAPTION_SWITCH_THRESHOLD = 0.18;
const DEFAULT_MIN_SEGMENT_FRAMES = 6;

function resolveNumericFps(fps: number | RationalFps): number {
  if (typeof fps === 'number') {
    if (!Number.isFinite(fps) || fps <= 0) {
      throw new RangeError(`fps must be a positive finite number, got ${String(fps)}`);
    }
    return fps;
  }
  if (!Number.isFinite(fps.num) || !Number.isFinite(fps.den) || fps.num <= 0 || fps.den <= 0) {
    throw new RangeError('rational fps num/den must be positive finite numbers');
  }
  return fps.num / fps.den;
}

function toSpecFps(numericFps: number): HyperFramesFps {
  return numericFps >= 45 ? 60 : 30;
}

function buildBlueprintBlocks(
  sortedSamples: readonly FrameRegionSample[],
  boundaries: readonly DetectedCutBoundary[],
  fpsInput: number | RationalFps,
  aspectRatio: HyperFramesAspectRatio,
  locale: HyperFramesLocale,
): readonly HyperFramesBlockSpec[] {
  if (sortedSamples.length === 0) return [];

  const numericFps = resolveNumericFps(fpsInput);
  const specFps = toSpecFps(numericFps);
  const width = aspectRatio === '9:16' ? 1080 : 1920;
  const height = aspectRatio === '9:16' ? 1920 : 1080;

  const cutFrames = boundaries
    .filter((b) => b.kind === 'hard_cut' || b.kind === 'single_take_jump_cut')
    .map((b) => b.frameIndex);

  const firstFrame = sortedSamples[0].frameIndex;
  const lastFrame = sortedSamples[sortedSamples.length - 1].frameIndex;
  const segmentStarts = [firstFrame, ...cutFrames.filter((f) => f > firstFrame && f <= lastFrame)];
  const uniqueStarts = Array.from(new Set(segmentStarts)).sort((a, b) => a - b);

  return uniqueStarts.map((startFrame, idx) => {
    const endFrame =
      idx + 1 < uniqueStarts.length ? uniqueStarts[idx + 1] : lastFrame + 1;
    const frameSpan = Math.max(1, endFrame - startFrame);
    const durationMs = Math.max(250, Math.min(120_000, Math.round((frameSpan / numericFps) * 1000)));
    const kind = HYPERFRAMES_BLOCK_KINDS[idx % HYPERFRAMES_BLOCK_KINDS.length];
    const headline =
      locale === 'vi'
        ? `Cảnh ${idx + 1} · Khung ${startFrame}–${endFrame}`
        : `Scene ${idx + 1} · Frames ${startFrame}–${endFrame}`;

    return {
      blockId: `hf-scene-${idx + 1}-f${startFrame}`,
      kind,
      aspectRatio,
      width,
      height,
      fps: specFps,
      durationMs,
      locale,
      headline,
      enterTransition: idx === 0 ? 'camera_dolly_zoom' : 'beat_freeze_cut',
      exitTransition: 'none',
    };
  });
}

interface ResolvedCutThresholds {
  readonly hardCutThreshold: number;
  readonly jumpCutAsymmetryThreshold: number;
  readonly flashThreshold: number;
  readonly flashReturnTolerance: number;
  readonly captionSwitchThreshold: number;
  readonly minSegmentFrames: number;
}

interface FrameDeltaMetrics {
  readonly globalDelta: number;
  readonly centerDelta: number;
  readonly outerDelta: number;
  readonly centerVsOuterAsymmetry: number;
  readonly captionDelta: number;
}

function computeFrameDeltaMetrics(
  prev: FrameRegionSample,
  curr: FrameRegionSample,
): FrameDeltaMetrics {
  const lumaDelta = Math.abs(curr.meanLuma - prev.meanLuma);
  const globalDelta = Math.max(lumaDelta, curr.motionDelta ?? 0);
  const centerDelta = Math.max(
    Math.abs(curr.centerRoiLuma - prev.centerRoiLuma),
    curr.centerMotionDelta ?? 0,
  );
  const outerDelta = Math.max(
    Math.abs(curr.outerBorderLuma - prev.outerBorderLuma),
    curr.outerMotionDelta ?? 0,
  );
  const captionDelta = Math.max(
    Math.abs(curr.captionRoiLuma - prev.captionRoiLuma),
    curr.captionRoiDelta ?? 0,
  );
  return {
    globalDelta,
    centerDelta,
    outerDelta,
    centerVsOuterAsymmetry: Math.abs(centerDelta - outerDelta),
    captionDelta,
  };
}

function makeBoundary(
  frameIndex: number,
  timestampSec: number,
  kind: DetectedCutKind,
  confidence: number,
  metrics: FrameDeltaMetrics,
): DetectedCutBoundary {
  return {
    frameIndex,
    timestampSec,
    kind,
    confidence: Number(clamp01(confidence).toFixed(4)),
    globalDelta: Number(metrics.globalDelta.toFixed(4)),
    centerVsOuterAsymmetry: Number(metrics.centerVsOuterAsymmetry.toFixed(4)),
    captionDelta: Number(metrics.captionDelta.toFixed(4)),
  };
}

function isOneFrameFlash(
  prev: FrameRegionSample,
  curr: FrameRegionSample,
  next: FrameRegionSample | undefined,
  globalDelta: number,
  thresholds: ResolvedCutThresholds,
): boolean {
  if (!next || globalDelta < thresholds.flashThreshold) return false;
  if (curr.frameIndex - prev.frameIndex !== 1 || next.frameIndex - curr.frameIndex !== 1) {
    return false;
  }
  const returnLumaDelta = Math.abs(next.meanLuma - prev.meanLuma);
  const returnCenterDelta = Math.abs(next.centerRoiLuma - prev.centerRoiLuma);
  return (
    returnLumaDelta <= thresholds.flashReturnTolerance &&
    returnCenterDelta <= thresholds.flashReturnTolerance
  );
}

function detectStructuralBoundary(
  frameIndex: number,
  timestampSec: number,
  metrics: FrameDeltaMetrics,
  thresholds: ResolvedCutThresholds,
  canEmitStructuralCut: boolean,
): DetectedCutBoundary | null {
  if (!canEmitStructuralCut) return null;

  if (metrics.globalDelta >= thresholds.hardCutThreshold) {
    return makeBoundary(
      frameIndex,
      timestampSec,
      'hard_cut',
      metrics.globalDelta / Math.max(thresholds.hardCutThreshold * 1.4, 0.01),
      metrics,
    );
  }

  if (metrics.centerVsOuterAsymmetry >= thresholds.jumpCutAsymmetryThreshold) {
    return makeBoundary(
      frameIndex,
      timestampSec,
      'single_take_jump_cut',
      metrics.centerVsOuterAsymmetry / Math.max(thresholds.jumpCutAsymmetryThreshold * 1.5, 0.01),
      metrics,
    );
  }

  return null;
}

function normalizeAndDeduplicateSamples(
  samples: readonly FrameRegionSample[],
): FrameRegionSample[] {
  const deduped = new Map<number, FrameRegionSample>();
  for (const sample of samples) {
    if (!Number.isFinite(sample.frameIndex) || sample.frameIndex < 0) {
      throw new RangeError(
        `sample.frameIndex must be a non-negative finite number, got ${String(sample.frameIndex)}`,
      );
    }
    const normalizedFrame = Math.floor(sample.frameIndex);
    deduped.set(normalizedFrame, { ...sample, frameIndex: normalizedFrame });
  }
  return Array.from(deduped.values()).sort((a, b) => a.frameIndex - b.frameIndex);
}

function countBoundaryKinds(boundaries: readonly DetectedCutBoundary[]): {
  hardCutCount: number;
  jumpCutCount: number;
  oneFrameFlashCount: number;
  captionSwitchCount: number;
} {
  let hardCutCount = 0;
  let jumpCutCount = 0;
  let oneFrameFlashCount = 0;
  let captionSwitchCount = 0;
  for (const b of boundaries) {
    if (b.kind === 'hard_cut') hardCutCount++;
    else if (b.kind === 'single_take_jump_cut') jumpCutCount++;
    else if (b.kind === 'one_frame_flash') oneFrameFlashCount++;
    else captionSwitchCount++;
  }
  return { hardCutCount, jumpCutCount, oneFrameFlashCount, captionSwitchCount };
}

/**
 * Analyzes frame-by-frame regional luminance & motion telemetry to identify hard cuts,
 * single-take jump-cuts / punch-ins, 1-frame flashes, and caption-band switches.
 */
export function analyzeFrameLumaAndCutBoundaries(
  samples: readonly FrameRegionSample[],
  options: CutAnalysisOptions = {},
): FrameCutInspectionReport {
  const fpsInput: number | RationalFps = options.fps ?? 30;
  const fpsResolved = resolveNumericFps(fpsInput);
  const thresholds: ResolvedCutThresholds = {
    hardCutThreshold: options.hardCutThreshold ?? DEFAULT_HARD_CUT_THRESHOLD,
    jumpCutAsymmetryThreshold:
      options.jumpCutAsymmetryThreshold ?? DEFAULT_JUMP_CUT_ASYMMETRY_THRESHOLD,
    flashThreshold: options.flashThreshold ?? DEFAULT_FLASH_THRESHOLD,
    flashReturnTolerance: options.flashReturnTolerance ?? DEFAULT_FLASH_RETURN_TOLERANCE,
    captionSwitchThreshold: options.captionSwitchThreshold ?? DEFAULT_CAPTION_SWITCH_THRESHOLD,
    minSegmentFrames: Math.max(1, options.minSegmentFrames ?? DEFAULT_MIN_SEGMENT_FRAMES),
  };
  const aspectRatio: HyperFramesAspectRatio = options.blueprintAspectRatio ?? '9:16';
  const locale: HyperFramesLocale = options.blueprintLocale ?? 'vi';

  if (samples.length === 0) {
    return {
      totalFramesAnalyzed: 0,
      fpsResolved: Number(fpsResolved.toFixed(6)),
      boundaries: [],
      hardCutCount: 0,
      jumpCutCount: 0,
      oneFrameFlashCount: 0,
      captionSwitchCount: 0,
      blueprintBlocks: [],
    };
  }

  const sorted = normalizeAndDeduplicateSamples(samples);
  const boundaries: DetectedCutBoundary[] = [];
  let lastStructuralCutFrame = -Infinity;
  const skipFlashFollowupIndices = new Set<number>();

  for (let i = 1; i < sorted.length; i++) {
    if (skipFlashFollowupIndices.has(i)) continue;

    const prev = sorted[i - 1];
    const curr = sorted[i];
    const next = sorted[i + 1];
    const metrics = computeFrameDeltaMetrics(prev, curr);
    const timestampSec = frameToTruncatedSeconds(curr.frameIndex, fpsInput);

    if (isOneFrameFlash(prev, curr, next, metrics.globalDelta, thresholds)) {
      boundaries.push(
        makeBoundary(
          curr.frameIndex,
          timestampSec,
          'one_frame_flash',
          metrics.globalDelta / Math.max(thresholds.flashThreshold, 0.01),
          metrics,
        ),
      );
      skipFlashFollowupIndices.add(i + 1);
      continue;
    }

    const canEmitStructuralCut = curr.frameIndex - lastStructuralCutFrame >= thresholds.minSegmentFrames;
    const structural = detectStructuralBoundary(
      curr.frameIndex,
      timestampSec,
      metrics,
      thresholds,
      canEmitStructuralCut,
    );
    if (structural) {
      boundaries.push(structural);
      lastStructuralCutFrame = curr.frameIndex;
    }

    if (metrics.captionDelta >= thresholds.captionSwitchThreshold) {
      boundaries.push(
        makeBoundary(
          curr.frameIndex,
          timestampSec,
          'caption_band_switch',
          metrics.captionDelta / Math.max(thresholds.captionSwitchThreshold * 1.5, 0.01),
          metrics,
        ),
      );
    }
  }

  const counts = countBoundaryKinds(boundaries);
  const blueprintBlocks = buildBlueprintBlocks(sorted, boundaries, fpsInput, aspectRatio, locale);

  return {
    totalFramesAnalyzed: sorted.length,
    fpsResolved: Number(fpsResolved.toFixed(6)),
    boundaries,
    ...counts,
    blueprintBlocks,
  };
}
