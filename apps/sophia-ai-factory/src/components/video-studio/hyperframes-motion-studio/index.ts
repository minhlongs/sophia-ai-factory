/**
 * Sophia HyperFrames Motion Studio — Public Barrel Exports.
 *
 * @module components/video-studio/hyperframes-motion-studio
 */

export {
  HYPERFRAMES_SEAM_TRANSITIONS,
  HYPERFRAMES_STUDIO_PRESETS,
  createDefaultHyperFramesConfig,
  formatTruncatedFrameTimestamp,
  getHyperFramesPresetById,
  parseCustomFrameCutsJson,
  resolveHyperFramesDimensions,
  type HyperFramesAspectRatio,
  type HyperFramesBlockId,
  type HyperFramesDurationSec,
  type HyperFramesFps,
  type HyperFramesFrameCutMarker,
  type HyperFramesSeamTransition,
  type HyperFramesStudioConfig,
  type HyperFramesStudioLocale,
  type HyperFramesStudioPreset,
} from './hyperframes-studio-presets';

export {
  HYPERFRAMES_MONO_FONT,
  HYPERFRAMES_UI_FONT,
  VIETNAMESE_LINE_HEIGHT_RATIO,
  paintHyperFramesStudioFrame,
  resolveHyperFramesStudioPalette,
  type HyperFramesCanvas2DContext,
  type HyperFramesStudioPalette,
  type PaintHyperFramesOptions,
} from './hyperframes-studio-canvas-painter';

export {
  HYPERFRAMES_VIDEO_TIMESCALE,
  exportHyperFramesMotionToMp4,
  extractSpsPpsFromAvcC,
  isHyperFramesWebCodecsSupported,
  resolveHyperFramesH264Codec,
  type ExportHyperFramesOptions,
  type HyperFramesExportResult,
} from './hyperframes-webcodecs-mp4-exporter';

export {
  HyperFramesMotionStudioCard,
  type HyperFramesMotionStudioCardProps,
} from './hyperframes-motion-studio-card';
