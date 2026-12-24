/**
 * Sophia Flow SceneBuilder — Public Barrel Export.
 *
 * @module components/video-studio/flow-scenebuilder
 */

export { SophiaFlowSceneBuilder, type SophiaFlowSceneBuilderProps } from './sophia-flow-scenebuilder';
export {
  SceneBuilderProDraftBar,
  buildCinemaTimelineFromSceneBuilder,
  type SceneBuilderProDraftBarProps,
} from './scenebuilder-pro-draft-bar';
export {
  SceneBuilderIngredientsDrawer,
  type SceneBuilderIngredientsDrawerProps,
} from './scenebuilder-ingredients-drawer';
export {
  SceneBuilderPreviewPlayer,
  type SceneBuilderPreviewPlayerProps,
} from './scenebuilder-preview-player';
export {
  SceneBuilderTimelineTracks,
  type SceneBuilderTimelineTracksProps,
} from './scenebuilder-timeline-tracks';
export {
  SceneBuilderArchetypeStrip,
  type SceneBuilderArchetypeStripProps,
} from './scenebuilder-archetype-strip';
export {
  FLOW_CONVERSION_ARCHETYPE_PRESETS,
  applyConversionArchetypeToProject,
  getConversionArchetypePreset,
  type FlowConversionArchetypePreset,
} from './scenebuilder-conversion-presets';
export { SCENEBUILDER_COPY, type SceneBuilderCopy } from './scenebuilder-copy';
export {
  createStarterAffiliateFlowProject,
  rebuildProjectCaptions,
} from './scenebuilder-starter-project';
export {
  buildSceneBuilderProjectFromNichePlan,
  type BuildSceneBuilderProjectFromNichePlanParams,
} from './niche-plan-to-scenebuilder';
export {
  KARAOKE_SAFE_LEFT_X,
  KARAOKE_SAFE_MAX_WIDTH,
  TIKTOK_BOTTOM_SAFE_FLOOR,
  computeAcceleratedVideoTimeSec,
  computeSpringCameraState,
  resolveActiveBeat,
  resolveEffectiveKolMode,
  resolveScenePalette,
  wrapKaraokeWordsToSafeWidth,
  type SceneBuilderCanvasPalette,
  type SpringCameraState,
  type WrappedKaraokeLine,
} from './scenebuilder-canvas-math';
export {
  KARAOKE_MAX_WORDS_PER_WINDOW,
  computeKaraokeBlockTopY,
} from './scenebuilder-overlay-painter';
export {
  paintSceneBuilderFrame,
  type PaintSceneFrameOptions,
  type SceneCanvas2DContext,
} from './scenebuilder-frame-painter';
export {
  exportSceneBuilderProjectToMp4,
  extractSpsPpsFromAvcC,
  type ExportSceneBuilderOptions,
} from './scenebuilder-webcodecs-exporter';
export {
  DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
  DEMO_PLAYBACK_RATE_OPTIONS,
  type DemoPlaybackRateOption,
  type ExportSceneBuilderResult,
  type FlowConversionArchetypeId,
  type KolCompositeMode,
  type KolDemoLayoutPreference,
  type SceneBuilderBeat,
  type SceneBuilderBeatPhase,
  type SceneBuilderCaptionWord,
  type SceneBuilderFocalClick,
  type SceneBuilderIngredients,
  type SceneBuilderLocale,
  type SceneBuilderProject,
  type ScreenSourceKind,
} from './scenebuilder-types';
