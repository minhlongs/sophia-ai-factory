/**
 * Chinese HD AI Cinema & Short-Drama Director Engine
 *
 * Barrel exports for Seedance Pro, MiniMax Hailuo-02 Pro, Shengshu Vidu Q2
 * Reference-to-Video, Kuaishou Kling v2.1 Master, 4-Role MovieAgent micro-drama
 * compiler, and JianYing/FCPXML 1.10 multi-track draft exporters.
 *
 * Layer: tree
 * @module tree/video/cn-cinema-director
 */

export {
  formatHailuoBracketPrompt,
  deriveAudioEmotionPerformanceCue,
  type CinemaShotScale,
  type HailuoCameraCommand,
  type CinemaLensFocalLength,
  type NarrativeBeatRole,
  type AudioEmotionPerformanceCue,
  type HailuoBracketPromptParams,
} from './hailuo-camera-choreographer';

export {
  CN_CINEMA_MODELS,
  estimateCnCinemaCostUsd,
  estimateCnCinemaCostCents,
  resolveCnCinemaRoute,
  buildCnCinemaFalPayload,
  submitCnCinemaJobWithFailover,
  pollCnCinemaJobStatus,
  type CnCinemaModelId,
  type CnCinemaJobIntent,
  type CinemaAspectRatio,
  type ViduMovementAmplitude,
  type CnCinemaJobRequest,
  type CnCinemaJobResponse,
} from './cn-cinema-model-router';

export {
  compileMicroDramaBlueprint,
  type MicroDramaCrewInput,
  type MicroDramaUiOverlay,
  type MicroDramaActBlueprint,
  type MicroDramaCrewStages,
  type MicroDramaBlueprint,
} from './movie-agent-crew-planner';

export {
  exportJianYingDraftJson,
  exportFcpxml110,
  type TimelineVideoClip,
  type TimelineAudioClip,
  type TimelineSubtitleCue,
  type CinemaTimelineInput,
  type JianYingTimeRangeUs,
  type JianYingSegment,
  type JianYingDraftContent,
} from './jianying-fcpxml-draft-exporter';

export {
  PRE_SHOT_LIPSYNC_MODELS,
  SEEDANCE_25_MODEL_MARKER,
  assertSeedance25NoRealHumanFace,
  buildPreShotRealActorLipSyncPlan,
  evaluateThirdPartyDataTrainingGuard,
  type AvatarSubjectType,
  type BuildPreShotRealActorLipSyncPlanInput,
  type PreShotLipSyncEngine,
  type PreShotLipSyncPlanError,
  type PreShotRealActorLipSyncPlan,
  type Seedance25FaceGuardInput,
  type ThirdPartyDataTrainingGuardDecision,
  type ThirdPartyDataTrainingGuardInput,
  type ThirdPartyTrainingProvider,
} from './late2026-byok-model-guards';
