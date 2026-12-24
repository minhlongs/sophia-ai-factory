/**
 * Sophia HyperFrames Clean-Room Apache-2.0 SaaS Motion Blocks — Public Barrel Export.
 *
 * Layer: seed/video/hyperframes-blocks
 * @module seed/video/hyperframes-blocks
 */

export {
  HYPERFRAMES_BLOCK_KINDS,
  HYPERFRAMES_FONT_FAMILIES,
  HYPERFRAMES_MIN_VIETNAMESE_LINE_HEIGHT_RATIO,
  HYPERFRAMES_PALETTE,
  HYPERFRAMES_SEAM_TRANSITION_KINDS,
  HyperFramesAspectRatioSchema,
  HyperFramesBlockKindSchema,
  HyperFramesBlockSpecSchema,
  HyperFramesFpsSchema,
  HyperFramesLocaleSchema,
  HyperFramesSeamTransitionKindSchema,
  parseHyperFramesBlockSpec,
  type HyperFramesAspectRatio,
  type HyperFramesBlockKind,
  type HyperFramesBlockSpec,
  type HyperFramesCanvas2DLike,
  type HyperFramesFps,
  type HyperFramesLocale,
  type HyperFramesPaintedTelemetry,
  type HyperFramesSafeZone,
  type HyperFramesSeamTransitionKind,
} from './hyperframes-block-types';

export {
  applySeamTransitionToCanvas,
  clamp01,
  easeInOutCubic,
  easeOutExpo,
  evaluateCriticallyDampedSpring,
  evaluateSeamTransitionTransform,
  frameToTruncatedSeconds,
  msToExactFrameIndex,
  type RationalFps,
  type SeamTransitionTransform,
} from './hyperframes-easing-and-seam-transitions';

export {
  computeHyperFramesSafeZone,
  computeSafeVietnameseLineHeightPx,
  paintHyperFramesMotionBlock,
} from './hyperframes-saas-blocks-painter';

export {
  analyzeFrameLumaAndCutBoundaries,
  type CutAnalysisOptions,
  type DetectedCutBoundary,
  type DetectedCutKind,
  type FrameCutInspectionReport,
  type FrameRegionSample,
} from './hyperframes-frame-cut-inspector';
