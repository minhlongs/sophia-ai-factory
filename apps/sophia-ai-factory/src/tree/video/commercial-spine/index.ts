/**
 * Commercial Video Spine Barrel Export
 *
 * Exports spoken CTA sanitization, 100% lip-sync 5-beat planning,
 * Veo 3.1 native inline dialogue UGC client, and 3-bus commercial soundscape tracks.
 *
 * Layer: tree (imports seed + sibling tree/video/realism only)
 * @module tree/video/commercial-spine
 */

export {
  MAX_VISUAL_TOAST_CHARS,
  POST_METADATA_DISCLOSURE,
  sanitizeCommercialNarrationAndCta,
  type CommercialLocale,
  type SanitizeCommercialNarrationInput,
  type SanitizedCommercialNarration,
} from './commercial-script-cta-sanitizer';

export {
  ANTI_FACE_GUARDRAIL_CLAUSE,
  DEAI_DOCUMENTARY_SHOT_ARCHETYPES,
  MODERN_TECH_UGC_PORTRAIT_PROMPT,
  RECOMMENDED_DEAI_FLUX_MODEL,
  ULTRA_LOW_BUDGET_FLUX_MODEL,
  ULTRA_LOW_BUDGET_FLUX_THRESHOLD_CENTS,
  assertNoSilentFaceInBrollPrompt,
  buildDiverseDaylightDocumentaryBrollPrompt,
  selectDeAiFluxModel,
  type BuildDiverseDaylightBrollParams,
  type DeAiDocumentaryShotArchetype,
  type DeAiVisualTheme,
} from './daylight-iphone-optics';

export {
  DEFAULT_5BEAT_TOTAL_SEC,
  buildNonFaceMacroBrollPrompt,
  planCommercial5BeatTimeline,
  type Commercial5BeatTimeline,
  type CommercialBeatKind,
  type CommercialBeatRole,
  type CommercialTimelineBeat,
  type LipSyncEngineHint,
  type PlanCommercial5BeatInput,
} from './lipsync-cutback-planner';

export {
  VEO31_FAST_NATIVE_DIALOGUE_MODEL,
  VEO31_MAX_WORDS_PER_8S_CLIP,
  VEO31_REFERENCE_NATIVE_DIALOGUE_MODEL,
  formatVeo31NativeDialoguePrompt,
  pollVeo31NativeDialogueClip,
  submitVeo31NativeDialogueClip,
  type FormattedVeo31DialoguePrompt,
  type Veo31DialogueJob,
  type Veo31NativeDialoguePromptParams,
  type Veo31NativeDialogueRequest,
  type Veo31ShotStyle,
} from './veo31-native-dialogue-client';

export {
  COMMERCIAL_BGM_MAX_DURATION_SEC,
  COMMERCIAL_BGM_MIN_DURATION_SEC,
  COMMERCIAL_BGM_PROMPTS,
  FAL_COMMERCIAL_BGM_MODEL,
  buildFalMultiAudioComposeTracks,
  pollFalCommercialBgmJob,
  submitFalCommercialBgmJob,
  type BuildFalMultiAudioComposeTracksParams,
  type CommercialBgmJob,
  type CommercialBgmJobParams,
  type CommercialBgmMood,
  type ComposeSegmentInput,
  type FalComposeKeyframe,
  type FalComposeTrack,
} from './commercial-soundscape-planner';

export {
  DEFAULT_ROOM_TONE_DBFS,
  ROOM_TONE_ENVIRONMENTS,
  ROOM_TONE_ENVIRONMENT_SPECS,
  ROOM_TONE_MAX_LOOP_DURATION_SEC,
  ROOM_TONE_TARGET_SAMPLE_RATE_HZ,
  buildElevenLabsRoomToneSfxPayload,
  buildFfmpegRoomToneAmixFilter,
  generateAcousticRoomTonePcmFloat32,
  mixAcousticRoomToneIntoVoicePcm,
  type ElevenLabsRoomToneSfxPayload,
  type MixAcousticRoomToneOptions,
  type MixAcousticRoomToneResult,
  type RoomToneEnvironment,
  type RoomToneEnvironmentSpec,
} from './acoustic-room-tone-bed';
