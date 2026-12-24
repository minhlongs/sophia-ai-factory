/**
 * Sophia Flow Multi-Track NLE Core — Public Barrel Export.
 *
 * Layer: seed/video/flow-nle
 * @module seed/video/flow-nle
 */

export {
  DEFAULT_SAAS_DEMO_PLAYBACK_RATE,
  FlowCanvasSegmentSchema,
  FlowCaptionWordSchema,
  FlowFocalKeyframeSchema,
  FlowHandheldAuthenticitySchema,
  FlowKolLayoutModeSchema,
  FlowKolLayoutSegmentSchema,
  FlowOverlayCueSchema,
  FlowProductDemoSourceSchema,
  SophiaFlowIngredientsSchema,
  SophiaFlowProjectIRSchema,
  compileDefault21sAffiliateFlowIR,
  parseSophiaFlowProjectIR,
  type CompileDefaultFlowIRInput,
  type FlowCanvasSegment,
  type FlowCaptionWord,
  type FlowFocalKeyframe,
  type FlowHandheldAuthenticity,
  type FlowKolLayoutMode,
  type FlowKolLayoutSegment,
  type FlowOverlayCue,
  type FlowProductDemoSource,
  type SophiaFlowIngredients,
  type SophiaFlowProjectIR,
} from './flow-project-ir';

export {
  criticallyDampedSpring,
  evaluateFlowCameraAndCursor,
  evaluateKolRectAtMs,
  type FlowCameraCursorState,
  type FlowKolRectState,
} from './flow-spring-camera';

export {
  FLOW_SAFE_ZONE,
  layoutSafeKaraokeLines,
  type FlowKaraokeLayoutOptions,
  type FlowKaraokeLayoutResult,
  type FlowKaraokeLine,
  type FlowKaraokePositionedWord,
} from './flow-safe-karaoke-layout';

export {
  drawInteractiveSaasBrowserWindow,
  drawScreenStudioCursor,
} from './flow-canvas-browser';

export {
  FLOW_PALETTE,
  drawSlidingOverlayCue,
  drawTopBadgeAndKaraoke,
  traceRoundedRect,
  type FlowCanvas2DContext,
  type FlowDrawableMedia,
} from './flow-canvas-overlays';

export {
  renderSophiaFlowFrame,
  type FlowFrameMediaSources,
  type FlowRenderedFrameTelemetry,
} from './flow-canvas-renderer';

export {
  dbToLinear,
  mixFlowAudioBuses,
  synthesizeFlowSfxBurst,
  type FlowAudioMixInput,
  type FlowAudioMixResult,
} from './flow-audio-mixer';

export {
  computeJCutVisualOffsets,
  evaluateHandheldMicroSway,
  evaluateJumpCutPunchIn,
  type HandheldMicroSwayState,
} from './flow-handheld-authenticity';

export {
  attenuateWavBytesInPlace,
  synthesizePreDuckedCommercialBedWav,
  type PreDuckedCommercialBedParams,
  type SpeechWindowMs,
} from './flow-cloud-ducked-wav';
