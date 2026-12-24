/**
 * Pro Handover Finisher Domain Barrel
 *
 * Exports 1-click NLE XML/CapCut/SRT bundle builders and multi-platform
 * AI Reframe preset calculators.
 *
 * Layer: tree
 * @module tree/video/pro-handover-finisher
 */

export {
  buildHandoverProExportBundle,
  buildSrtDocument,
  formatSrtTimestamp,
  PRO_ASPECT_DIMENSIONS,
  type HandoverProExportBundle,
  type HandoverProExportInput,
  type HandoverWordTiming,
  type ProHandoverAspectRatio,
} from './handover-nle-xml-builder';

export {
  computeMultiPlatformReframePreset,
  PRO_ASPECT_PRESET_LIST,
  type CaptionSafeBand,
  type MultiPlatformReframeInput,
  type MultiPlatformReframePreset,
  type ReframeLayoutMode,
} from './multi-platform-reframe-presets';
