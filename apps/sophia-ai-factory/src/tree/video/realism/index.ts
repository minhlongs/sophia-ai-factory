/**
 * KOL Human-Realism & BYOK Video/Audio Stack — Barrel Exports
 * @module tree/video/realism
 */

export {
  FAL_QUEUE_BASE,
  isAllowedFalQueueApiUrl,
  isAllowedFalMediaUrl,
  isAllowedFalUrl,
  assertAllowedFalQueueApiUrl,
  assertAllowedFalUrl,
  assertHttpsMediaUrl,
  submitFalQueueJob,
  pollFalQueueStatus,
  type FalClientError,
  type FalQueueSubmitResult,
} from './fal-queue-ssrf-client';

export {
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  FAL_KLING_AVATAR_V2_STANDARD_MODEL,
  FAL_KLING_AVATAR_V2_MODEL,
  FAL_OMNIHUMAN_V2_MODEL,
  FAL_OMNIHUMAN_V15_MODEL,
  resolveTalkingHeadModel,
  submitFalTalkingHeadJob,
  submitFalTalkingHeadWithFailover,
  pollFalTalkingHeadJob,
  type FalTalkingHeadRequest,
  type FalTalkingHeadResponse,
} from './fal-talking-head-client';

export {
  FAL_MMAUDIO_V2_MODEL,
  FAL_MMAUDIO_V2_TEXT_TO_AUDIO_MODEL,
  DEFAULT_FOLEY_MIX_DB,
  submitMmaudioFoleyJob,
  pollMmaudioFoleyJob,
  type MmaudioMode,
  type MmaudioFoleyRequest,
  type MmaudioFoleyResponse,
} from './mmaudio-foley-client';

export {
  AVATAR_IV_GESTURE_PRESETS,
  buildAvatarIvGestureConfig,
  type HeyGenExpressiveness,
  type AvatarIvPresetKey,
  type AvatarIvGestureConfig,
} from './avatar-iv-gesture-presets';

export {
  FAL_MUSE_VIDEO2_REF2V_MODEL,
  FAL_MUSE_VIDEO2_I2V_MODEL,
  MUSE_VIDEO2_BLOCKED_EDIT_MODELS,
  MUSE_VIDEO2_DEFAULT_HOOK_MAX_SEC,
  MUSE_VIDEO2_MIN_DURATION_SEC,
  MUSE_VIDEO2_MAX_DURATION_SEC,
  MUSE_VIDEO2_MAX_REFERENCE_IMAGES,
  MUSE_VIDEO2_MAX_REFERENCE_AUDIOS,
  evaluateMuseVideo2SafetyAndCostGuard,
  buildDefaultMuse2ContinuityLock,
  normalizeSpokenDialogueForContinuousLipSync,
  buildMuseVideo2ActingPrompt,
  buildMuseVideo2HookPayload,
  submitSmartLocaleActingHook,
  pollMuseVideo2ActingHookJob,
  buildMuse2To1080p30SeamPlan,
  type MuseVideo2HookMode,
  type ActingHookLocale,
  type MuseVideo2SpeakerPronoun,
  type MuseVideo2QuoteStyle,
  type Muse2ContinuityLock,
  type Muse2SeamLayoutMode,
  type MuseVideo2GuardCode,
  type MuseVideo2SafetyAndCostGuardInput,
  type MuseVideo2SafetyAndCostGuardDecision,
  type MuseVideo2ActingPromptParams,
  type BuildMuseVideo2HookPayloadParams,
  type BuiltMuseVideo2HookPayload,
  type SmartLocaleActingHookEngine,
  type SmartLocaleActingHookRequest,
  type SmartLocaleActingHookResponse,
  type Muse2SeamPlanParams,
  type Muse2SeamPlan,
} from './muse-video2-acting-hook-client';
