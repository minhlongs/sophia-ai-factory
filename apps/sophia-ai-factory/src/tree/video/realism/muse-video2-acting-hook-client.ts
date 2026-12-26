/**
 * Meta Muse Video 2 Acting Hook Adapter, EN/VI Smart Locale Router & 720p->1080p Seam Planner
 *
 * Provides:
 * 1. `@Image1` character-locked + quoted dialogue + micro-expression acting hook builder
 *    on a single `FAL_KEY` (`meta/muse-video-2/reference-to-video` & `meta/muse-video-2/image-to-video`).
 * 2. Fail-closed biometric likeness consent & double-billing edit endpoint guards
 *    (`continue-video` / `video-to-video` blocked; default 6s hook budget cap).
 * 3. Locale-aware smart router:
 *    - `locale === 'en'` -> Meta Muse Video 2 with automatic retryable failover (`429`/`5xx`/`NETWORK_ERROR`)
 *      to Kling AI Avatar v2 Pro (`submitFalTalkingHeadWithFailover`).
 *    - `locale === 'vi'` or `requireNative1080pFullFrame === true` -> direct Kling AI Avatar v2 Pro
 *      1080p audio-driven phoneme-lock lip-sync for 6-tone Vietnamese fidelity.
 * 4. Deterministic `720p@24fps -> 1080p@30fps` Split-Screen / L-Safe-Zone PiP / Lanczos+Grain
 *    FFmpeg seam planner + Meta `Content Seal` / `ai_info` C2PA disclosure metadata.
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/video/realism/muse-video2-acting-hook-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostCents, estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import type { VideoQualityTier } from '@/seed/ai/video-model-radar-types';
import type { AvatarSubjectType } from '@/tree/video/cn-cinema-director/late2026-byok-model-guards';
import {
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from './fal-queue-ssrf-client';
import { submitFalTalkingHeadWithFailover } from './fal-talking-head-client';

export const FAL_MUSE_VIDEO2_REF2V_MODEL = 'meta/muse-video-2/reference-to-video';
export const FAL_MUSE_VIDEO2_I2V_MODEL = 'meta/muse-video-2/image-to-video';

export const MUSE_VIDEO2_BLOCKED_EDIT_MODELS: ReadonlySet<string> = new Set([
  'meta/muse-video-2/continue-video',
  'meta/muse-video-2/video-to-video',
]);

export const MUSE_VIDEO2_DEFAULT_HOOK_MAX_SEC = 6;
export const MUSE_VIDEO2_MIN_DURATION_SEC = 4;
export const MUSE_VIDEO2_MAX_DURATION_SEC = 30;
export const MUSE_VIDEO2_MAX_REFERENCE_IMAGES = 20;
export const MUSE_VIDEO2_MAX_REFERENCE_AUDIOS = 5;

const MUSE_VIDEO2_FALLBACK_RATE_USD_PER_SEC = 0.08;

const DEFAULT_MICRO_EXPRESSION_DIRECTION =
  'subtle natural micro-expressions, slight suppressed smile, brief authentic eye shift toward laptop screen';
const DEFAULT_KEY_LIGHT_DIRECTION =
  'directional soft 5400K window key light from camera left with natural background shadow falloff';
const DEFAULT_CAMERA_FRAMING = 'handheld iPhone 16 Pro 24mm chest-up medium shot';
const DEFAULT_ROOM_ACOUSTICS_CUE = 'natural home-office room acoustics, zero studio reverb';

export type MuseVideo2HookMode = 'reference-to-video' | 'image-to-video';
export type MuseVideo2AspectRatio = '9:16' | '16:9' | '1:1';
export type ActingHookLocale = 'en' | 'vi';
export type MuseVideo2SpeakerPronoun = 'He' | 'She' | 'The creator';
export type MuseVideo2QuoteStyle = 'colon_unquoted' | 'quoted_fallback';
export type Muse2SeamLayoutMode =
  | 'split_top_kol_bottom_ui'
  | 'pip_corner_kol_over_ui'
  | 'fullframe_upscaled_hook';

export interface Muse2ContinuityLock {
  readonly keyLightDirection: string;
  readonly cameraFraming: string;
  readonly roomAcousticsCue: string;
  readonly consistencySeedTag: string;
}

export type MuseVideo2GuardCode =
  | 'ALLOWED'
  | 'MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED'
  | 'MUSE2_INVALID_DURATION'
  | 'MUSE2_HOOK_BUDGET_CAP_EXCEEDED'
  | 'MUSE2_BIOMETRIC_CONSENT_REQUIRED';

export interface MuseVideo2SafetyAndCostGuardInput {
  readonly modelId: string;
  readonly durationSec: number;
  readonly subjectType: AvatarSubjectType;
  readonly explicitBiometricConsentConfirmed?: boolean;
  readonly allowExtendedDuration?: boolean;
}

export interface MuseVideo2SafetyAndCostGuardDecision {
  readonly allowed: boolean;
  readonly code: MuseVideo2GuardCode;
  readonly reason: string;
  readonly estimatedCostUsd?: number;
  readonly estimatedCostCents?: number;
}

export interface MuseVideo2ActingPromptParams {
  readonly spokenDialogue: string;
  readonly microExpressionDirection?: string;
  readonly characterRefTag?: string;
  readonly voiceRefTag?: string;
  readonly roomAcousticsCue?: string;
  readonly locale?: ActingHookLocale;
  readonly speakerPronoun?: MuseVideo2SpeakerPronoun;
  readonly quoteStyle?: MuseVideo2QuoteStyle;
  readonly continuityLock?: Muse2ContinuityLock;
}

export interface BuildMuseVideo2HookPayloadParams {
  readonly mode?: MuseVideo2HookMode;
  readonly aspectRatio?: MuseVideo2AspectRatio;
  readonly portraitImageUrl: string;
  readonly extraReferenceImageUrls?: readonly string[];
  readonly referenceAudioUrls?: readonly string[];
  readonly prompt: string;
  readonly durationSec: number;
}

export interface BuiltMuseVideo2HookPayload {
  readonly modelId: typeof FAL_MUSE_VIDEO2_REF2V_MODEL | typeof FAL_MUSE_VIDEO2_I2V_MODEL;
  readonly mode: MuseVideo2HookMode;
  readonly payload: Readonly<Record<string, unknown>>;
}

export type SmartLocaleActingHookEngine =
  | 'meta_muse_video_2'
  | 'kling_avatar_v2_1080p_phoneme_lock'
  | 'kling_avatar_v2_failover';

export interface SmartLocaleActingHookRequest {
  readonly apiKey: string;
  readonly locale?: ActingHookLocale;
  readonly aspectRatio?: MuseVideo2AspectRatio;
  readonly portraitImageUrl: string;
  readonly extraReferenceImageUrls?: readonly string[];
  readonly referenceAudioUrls?: readonly string[];
  readonly spokenDialogue: string;
  readonly microExpressionDirection?: string;
  readonly characterRefTag?: string;
  readonly voiceRefTag?: string;
  readonly roomAcousticsCue?: string;
  readonly speakerPronoun?: MuseVideo2SpeakerPronoun;
  readonly quoteStyle?: MuseVideo2QuoteStyle;
  readonly continuityLock?: Muse2ContinuityLock;
  readonly klingFallbackPrompt?: string;
  readonly mode?: MuseVideo2HookMode;
  readonly modelIdOverride?: string;
  readonly durationSec?: number;
  readonly subjectType?: AvatarSubjectType;
  readonly explicitBiometricConsentConfirmed?: boolean;
  readonly allowExtendedDuration?: boolean;
  readonly requireNative1080pFullFrame?: boolean;
  readonly fallbackTtsAudioUrl?: string;
  readonly qualityTier?: VideoQualityTier;
  readonly userId?: string;
}

export interface SmartLocaleActingHookResponse {
  readonly jobId: string;
  readonly modelId: string;
  readonly routedEngine: SmartLocaleActingHookEngine;
  readonly locale: ActingHookLocale;
  readonly status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly videoUrl?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
  readonly estimatedCostUsd: number;
  readonly estimatedCostCents: number;
  readonly prompt: string;
  readonly failoverReason?: string;
}

export interface Muse2SeamPlanParams {
  readonly layoutMode: Muse2SeamLayoutMode;
  readonly targetFps?: 30 | 60;
}

export interface Muse2SeamPlan {
  readonly layoutMode: Muse2SeamLayoutMode;
  readonly sourceResolution: Readonly<{ width: 720; height: 1280; fps: 24 }>;
  readonly targetResolution: Readonly<{ width: 1080; height: 1920; fps: 30 | 60 }>;
  readonly kolBox: Readonly<{ x: number; y: number; width: number; height: number }>;
  readonly safeZoneBounds: Readonly<{ rightLow: 945; captionBottom: 1470 }>;
  readonly pixelDensityRatio: number;
  readonly requiresUpscaleGrainCompensation: boolean;
  readonly filterComplex: string;
  readonly videoFilter: string;
  readonly platformDisclosureInput: Readonly<{
    productionMode: 'hybrid_real_ui_ai_hook';
    hasSyntheticAvatar: true;
  }>;
  readonly metaContentSealMetadata: Readonly<{
    generator: 'meta/muse-video-2';
    contentSealExpected: true;
    c2paJumbfPreservationRequired: true;
    metaAiInfoFlag: true;
  }>;
}

function computeMuseVideo2Cost(
  modelId: string,
  billedSec: number,
): { estimatedCostUsd: number; estimatedCostCents: number } {
  const estimatedCostUsd =
    estimateFalMediaCostUsd(modelId, billedSec) ??
    Math.round(MUSE_VIDEO2_FALLBACK_RATE_USD_PER_SEC * billedSec * 10_000) / 10_000;
  const estimatedCostCents =
    estimateFalMediaCostCents(modelId, billedSec) ??
    Math.ceil(MUSE_VIDEO2_FALLBACK_RATE_USD_PER_SEC * billedSec * 100 - 1e-9);
  return { estimatedCostUsd, estimatedCostCents };
}

function isMuse2FailoverEligibleError(err: FalClientError): boolean {
  return (
    err.statusCode === 404 ||
    err.statusCode === 422 ||
    err.statusCode === 429 ||
    (typeof err.statusCode === 'number' && err.statusCode >= 500) ||
    err.code === 'NETWORK_ERROR'
  );
}

/**
 * Evaluates double-billing edit endpoint blocks, hook duration budget caps,
 * and biometric consent invariants before dispatching a Meta Muse Video 2 job.
 */
export function evaluateMuseVideo2SafetyAndCostGuard(
  input: MuseVideo2SafetyAndCostGuardInput,
): MuseVideo2SafetyAndCostGuardDecision {
  const normalizedModel = input.modelId.trim().toLowerCase();

  if (MUSE_VIDEO2_BLOCKED_EDIT_MODELS.has(normalizedModel)) {
    return {
      allowed: false,
      code: 'MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED',
      reason: `MUSE2_DOUBLE_BILL_ENDPOINT_BLOCKED: ${input.modelId} bills both input and output seconds; use reference-to-video or image-to-video for hook clips`,
    };
  }

  if (
    !Number.isInteger(input.durationSec) ||
    input.durationSec < MUSE_VIDEO2_MIN_DURATION_SEC ||
    input.durationSec > MUSE_VIDEO2_MAX_DURATION_SEC
  ) {
    return {
      allowed: false,
      code: 'MUSE2_INVALID_DURATION',
      reason: `MUSE2_INVALID_DURATION: durationSec must be an integer between ${MUSE_VIDEO2_MIN_DURATION_SEC} and ${MUSE_VIDEO2_MAX_DURATION_SEC} seconds`,
    };
  }

  const { estimatedCostUsd, estimatedCostCents } = computeMuseVideo2Cost(
    normalizedModel,
    input.durationSec,
  );

  if (
    input.durationSec > MUSE_VIDEO2_DEFAULT_HOOK_MAX_SEC &&
    input.allowExtendedDuration !== true
  ) {
    return {
      allowed: false,
      code: 'MUSE2_HOOK_BUDGET_CAP_EXCEEDED',
      reason: `MUSE2_HOOK_BUDGET_CAP_EXCEEDED: ${input.durationSec}s exceeds default ${MUSE_VIDEO2_DEFAULT_HOOK_MAX_SEC}s hook cap ($${estimatedCostUsd.toFixed(2)}); set allowExtendedDuration: true to override`,
      estimatedCostUsd,
      estimatedCostCents,
    };
  }

  if (
    input.subjectType === 'real_founder_or_customer_face' &&
    input.explicitBiometricConsentConfirmed !== true
  ) {
    return {
      allowed: false,
      code: 'MUSE2_BIOMETRIC_CONSENT_REQUIRED',
      reason:
        'MUSE2_BIOMETRIC_CONSENT_REQUIRED: real founder or customer likeness requires explicitBiometricConsentConfirmed === true (synthetic personas allowed without consent)',
      estimatedCostUsd,
      estimatedCostCents,
    };
  }

  return {
    allowed: true,
    code: 'ALLOWED',
    reason:
      input.subjectType === 'fictional_synthetic_persona'
        ? 'Fictional synthetic persona hook allowed within Muse Video 2 budget cap'
        : 'Real subject hook allowed with explicit biometric consent confirmed',
    estimatedCostUsd,
    estimatedCostCents,
  };
}

/**
 * Builds a deterministic 5-stem continuity lock for camera-left 5400K window key light,
 * framing, and home-office room acoustics so cuts across KOL stems never flip lighting.
 */
export function buildDefaultMuse2ContinuityLock(seedKey?: string): Muse2ContinuityLock {
  const normalizedSeed =
    seedKey
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'default';
  return {
    keyLightDirection: DEFAULT_KEY_LIGHT_DIRECTION,
    cameraFraming: DEFAULT_CAMERA_FRAMING,
    roomAcousticsCue: DEFAULT_ROOM_ACOUSTICS_CUE,
    consistencySeedTag: `muse2-continuity-${normalizedSeed}`,
  };
}

/**
 * Normalizes spoken dialogue into a single continuous spoken breath for 4-6s native-audio
 * lip-sync models: strips TTS tags and quotes, expands currency/percent symbols, and converts
 * mid-utterance sentence-stopping punctuation into smooth commas while preserving terminal `?`/`.`.
 */
export function normalizeSpokenDialogueForContinuousLipSync(
  rawDialogue: string,
  locale: ActingHookLocale = 'en',
): string {
  const currencyWord = locale === 'vi' ? 'đô la' : 'dollars';
  const perMonthWord = locale === 'vi' ? ' mỗi tháng' : ' per month';
  const perYearWord = locale === 'vi' ? ' mỗi năm' : ' per year';
  const percentWord = locale === 'vi' ? 'phần trăm' : 'percent';

  const magnitudeWords: Readonly<Record<string, string>> =
    locale === 'vi'
      ? { k: 'nghìn', m: 'triệu', b: 'tỷ' }
      : { k: 'thousand', m: 'million', b: 'billion' };

  const sanitized = rawDialogue
    .replace(/\[[^\]\r\n]*\]/g, ' ')
    .replace(/[\r\n\t\u0000-\u001F]+/g, ' ')
    .replace(/["“”`]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(
      /\$\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)([kKmMbB])?(?![a-zA-Z])/g,
      (_m, amount: string, suffix?: string) => {
        const cleanAmount = amount.replace(/,/g, '');
        const magnitude = suffix ? magnitudeWords[suffix.toLowerCase()] : undefined;
        return magnitude
          ? `${cleanAmount} ${magnitude} ${currencyWord}`
          : `${cleanAmount} ${currencyWord}`;
      },
    )
    .replace(/\s*\/\s*(?:mo|month)\b/gi, perMonthWord)
    .replace(/\s*\/\s*(?:yr|year)\b/gi, perYearWord)
    .replace(/\b((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*%/g, (_m, pct: string) => {
      return `${pct.replace(/,/g, '')} ${percentWord}`;
    })
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!sanitized) return '';

  const terminalPunctuation = /\?[!\s]*$/.test(sanitized) ? '?' : '.';
  const withoutTrailing = sanitized.replace(/[.,!?;:…—–\s]+$/g, '');
  if (!withoutTrailing) return '';

  const continuousBody = withoutTrailing
    .replace(/\.{2,}|…/g, ', ')
    .replace(/\s*(?:—|–|--)\s*/g, ', ')
    .replace(/[;:!?]+/g, ', ')
    .replace(/(?<!\d)\.|(?<=\d)\.(?!\d)/g, ', ')
    .replace(/(?:\s*,\s*)+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,]+|[\s,]+$/g, '');

  if (!continuousBody) return '';
  return `${continuousBody}${terminalPunctuation}`;
}

/**
 * Builds an `@Image1` character-locked UGC acting prompt using unquoted colon syntax by default
 * (avoiding burned-in subtitle hallucinations) with explicit language, continuous lip-sync
 * dialogue normalization, deterministic lighting/acoustics continuity, and `Music: None.`.
 */
export function buildMuseVideo2ActingPrompt(params: MuseVideo2ActingPromptParams): string {
  const locale: ActingHookLocale = params.locale ?? 'en';
  const cleanDialogue = normalizeSpokenDialogueForContinuousLipSync(params.spokenDialogue, locale);

  const characterRefTag = params.characterRefTag?.trim() || '@Image1';
  const voiceRefTag = params.voiceRefTag?.trim();
  const microExpressionDirection =
    params.microExpressionDirection?.trim() || DEFAULT_MICRO_EXPRESSION_DIRECTION;
  const languageLabel = locale === 'vi' ? 'Vietnamese' : 'English';
  const pronoun: MuseVideo2SpeakerPronoun = params.speakerPronoun ?? 'The creator';
  const quoteStyle: MuseVideo2QuoteStyle = params.quoteStyle ?? 'colon_unquoted';

  const lightingAndAcousticsClause = params.continuityLock
    ? `${params.continuityLock.keyLightDirection}, ${params.continuityLock.cameraFraming}, ${params.continuityLock.roomAcousticsCue}`
    : params.roomAcousticsCue?.trim() ||
      `${DEFAULT_KEY_LIGHT_DIRECTION}, ${DEFAULT_CAMERA_FRAMING}, ${DEFAULT_ROOM_ACOUSTICS_CUE}`;

  const voiceClause = voiceRefTag ? ` with voice tone matching ${voiceRefTag}` : '';
  if (!cleanDialogue) {
    return `${characterRefTag}${voiceClause} speaks in ${languageLabel} directly to camera with ${microExpressionDirection}. ${lightingAndAcousticsClause}. Music: None.`;
  }
  const dialogueSegment =
    quoteStyle === 'quoted_fallback' ? `"${cleanDialogue}"` : cleanDialogue;

  return `${characterRefTag}${voiceClause} speaks in ${languageLabel} directly to camera with ${microExpressionDirection}. ${pronoun} says: ${dialogueSegment} ${lightingAndAcousticsClause}. Music: None.`;
}

/**
 * Validates all media URLs via SSRF-locked `assertHttpsMediaUrl` and constructs
 * the FAL queue payload for Muse Video 2 `reference-to-video` or `image-to-video`.
 */
export function buildMuseVideo2HookPayload(
  params: BuildMuseVideo2HookPayloadParams,
): Result<BuiltMuseVideo2HookPayload, FalClientError> {
  const mode: MuseVideo2HookMode = params.mode ?? 'reference-to-video';
  const cleanPrompt = params.prompt.trim();
  if (!cleanPrompt) {
    return failure({
      code: 'MUSE2_EMPTY_PROMPT',
      message: 'Muse Video 2 prompt must be a non-empty string',
    });
  }

  const extraImages = params.extraReferenceImageUrls ?? [];
  if (1 + extraImages.length > MUSE_VIDEO2_MAX_REFERENCE_IMAGES) {
    return failure({
      code: 'MUSE2_TOO_MANY_REFERENCE_IMAGES',
      message: `Muse Video 2 supports at most ${MUSE_VIDEO2_MAX_REFERENCE_IMAGES} reference images (received ${1 + extraImages.length})`,
    });
  }

  const rawAudios = params.referenceAudioUrls ?? [];
  if (rawAudios.length > MUSE_VIDEO2_MAX_REFERENCE_AUDIOS) {
    return failure({
      code: 'MUSE2_TOO_MANY_REFERENCE_AUDIOS',
      message: `Muse Video 2 supports at most ${MUSE_VIDEO2_MAX_REFERENCE_AUDIOS} reference audio clips (received ${rawAudios.length})`,
    });
  }

  let safePortraitUrl: string;
  let safeExtraImages: string[];
  let safeAudioUrls: string[];
  try {
    safePortraitUrl = assertHttpsMediaUrl(params.portraitImageUrl, 'portraitImageUrl');
    safeExtraImages = extraImages.map((url, idx) =>
      assertHttpsMediaUrl(url, `extraReferenceImageUrls[${idx}]`),
    );
    safeAudioUrls = rawAudios.map((url, idx) =>
      assertHttpsMediaUrl(url, `referenceAudioUrls[${idx}]`),
    );
  } catch (err: unknown) {
    return failure({
      code: 'INVALID_MEDIA_URL',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  const aspectRatioField = params.aspectRatio ? { aspect_ratio: params.aspectRatio } : {};

  if (mode === 'image-to-video') {
    return success({
      modelId: FAL_MUSE_VIDEO2_I2V_MODEL,
      mode,
      payload: {
        prompt: cleanPrompt,
        image_url: safePortraitUrl,
        duration: params.durationSec,
        resolution: '720p',
        ...aspectRatioField,
      },
    });
  }

  return success({
    modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
    mode,
    payload: {
      prompt: cleanPrompt,
      reference_image_urls: [safePortraitUrl, ...safeExtraImages],
      ...(safeAudioUrls.length > 0 ? { reference_audio_urls: safeAudioUrls } : {}),
      duration: params.durationSec,
      ...aspectRatioField,
    },
  });
}

const DEFAULT_KLING_FALLBACK_PROMPT =
  'Natural creator speaking to camera, subtle nods, plain shirt, strictly NO subtitles, NO yellow text';

async function submitKlingTalkingHeadRoute(params: {
  request: SmartLocaleActingHookRequest;
  audioUrl: string;
  durationSec: number;
  locale: ActingHookLocale;
  routedEngine: 'kling_avatar_v2_1080p_phoneme_lock' | 'kling_avatar_v2_failover';
  failoverReason?: string;
}): Promise<Result<SmartLocaleActingHookResponse, FalClientError>> {
  const { request, audioUrl, durationSec, locale, routedEngine, failoverReason } = params;
  const klingPrompt = request.klingFallbackPrompt?.trim() || DEFAULT_KLING_FALLBACK_PROMPT;
  const talkingHeadRes = await submitFalTalkingHeadWithFailover({
    apiKey: request.apiKey,
    imageUrl: request.portraitImageUrl,
    audioUrl,
    prompt: klingPrompt,
    durationSec,
    qualityTier: request.qualityTier,
    userId: request.userId,
  });
  if (!talkingHeadRes.ok) return talkingHeadRes;

  return success({
    ...talkingHeadRes.value,
    routedEngine,
    locale,
    prompt: klingPrompt,
    ...(failoverReason ? { failoverReason } : {}),
  });
}

/**
 * Smart locale acting-hook router:
 * - `vi` or `requireNative1080pFullFrame`: routes directly to Kling AI Avatar v2 Pro
 *   1080p audio-driven phoneme-lock lip-sync (requires `fallbackTtsAudioUrl`).
 * - `en` (default): enforces safety/cost guards, submits Meta Muse Video 2, and
 *   automatically fails over to Kling AI Avatar v2 Pro on retryable `429`/`5xx`/`NETWORK_ERROR`
 *   when `fallbackTtsAudioUrl` is provided.
 */
export async function submitSmartLocaleActingHook(
  request: SmartLocaleActingHookRequest,
): Promise<Result<SmartLocaleActingHookResponse, FalClientError>> {
  const locale: ActingHookLocale = request.locale ?? 'en';
  const durationSec = request.durationSec ?? 5;
  const prompt = buildMuseVideo2ActingPrompt({
    spokenDialogue: request.spokenDialogue,
    microExpressionDirection: request.microExpressionDirection,
    characterRefTag: request.characterRefTag,
    voiceRefTag: request.voiceRefTag,
    roomAcousticsCue: request.roomAcousticsCue,
    locale,
    speakerPronoun: request.speakerPronoun,
    quoteStyle: request.quoteStyle,
    continuityLock: request.continuityLock,
  });

  if (locale === 'vi' || request.requireNative1080pFullFrame === true) {
    const audioUrl = request.fallbackTtsAudioUrl?.trim();
    if (!audioUrl) {
      return failure({
        code: 'MUSE2_FALLBACK_TTS_AUDIO_REQUIRED',
        message:
          locale === 'vi'
            ? 'Vietnamese locale requires fallbackTtsAudioUrl for 1080p Kling AI Avatar v2 phoneme-lock lip-sync'
            : 'requireNative1080pFullFrame requires fallbackTtsAudioUrl for 1080p Kling AI Avatar v2 rendering',
      });
    }

    return submitKlingTalkingHeadRoute({
      request,
      audioUrl,
      durationSec,
      locale,
      routedEngine: 'kling_avatar_v2_1080p_phoneme_lock',
    });
  }

  const targetModelId =
    request.modelIdOverride ??
    (request.mode === 'image-to-video' ? FAL_MUSE_VIDEO2_I2V_MODEL : FAL_MUSE_VIDEO2_REF2V_MODEL);

  const guard = evaluateMuseVideo2SafetyAndCostGuard({
    modelId: targetModelId,
    durationSec,
    subjectType: request.subjectType ?? 'fictional_synthetic_persona',
    explicitBiometricConsentConfirmed: request.explicitBiometricConsentConfirmed,
    allowExtendedDuration: request.allowExtendedDuration,
  });
  if (!guard.allowed) {
    return failure({ code: guard.code, message: guard.reason });
  }

  const built = buildMuseVideo2HookPayload({
    mode: request.mode,
    aspectRatio: request.aspectRatio ?? '9:16',
    portraitImageUrl: request.portraitImageUrl,
    extraReferenceImageUrls: request.extraReferenceImageUrls,
    referenceAudioUrls: request.referenceAudioUrls,
    prompt,
    durationSec,
  });
  if (!built.ok) return built;

  const submitted = await submitFalQueueJob({
    apiKey: request.apiKey,
    modelId: built.value.modelId,
    payload: { ...built.value.payload },
    userId: request.userId,
  });

  if (submitted.ok) {
    const videoUrl = (submitted.value.raw.video as { url?: string } | undefined)?.url;
    const { estimatedCostUsd, estimatedCostCents } = computeMuseVideo2Cost(
      built.value.modelId,
      durationSec,
    );
    return success({
      jobId: submitted.value.requestId,
      modelId: built.value.modelId,
      routedEngine: 'meta_muse_video_2',
      locale,
      status: videoUrl ? 'COMPLETED' : submitted.value.status,
      videoUrl,
      statusUrl: submitted.value.statusUrl,
      responseUrl: submitted.value.responseUrl,
      estimatedCostUsd,
      estimatedCostCents,
      prompt,
    });
  }

  const fallbackAudioUrl = request.fallbackTtsAudioUrl?.trim();
  if (isMuse2FailoverEligibleError(submitted.error) && fallbackAudioUrl) {
    return submitKlingTalkingHeadRoute({
      request,
      audioUrl: fallbackAudioUrl,
      durationSec,
      locale,
      routedEngine: 'kling_avatar_v2_failover',
      failoverReason: `${submitted.error.code}: ${submitted.error.message}`,
    });
  }

  return submitted;
}

/**
 * Polls a queued Muse Video 2 acting-hook job on allowlisted `*.fal.run` hosts.
 */
export async function pollMuseVideo2ActingHookJob(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<Result<{ videoUrl: string; raw: Record<string, unknown> }, FalClientError>> {
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) return polled;

  const videoUrl = (polled.value.video as { url?: string } | undefined)?.url;
  if (!videoUrl) {
    return failure({
      code: 'FAL_MISSING_VIDEO_URL',
      message: 'fal.ai Muse Video 2 job completed without video.url',
    });
  }

  return success({ videoUrl, raw: polled.value });
}

/**
 * Builds a deterministic `720p@24fps -> 1080p@30fps` (or 60fps) FFmpeg seam plan
 * for compositing Meta Muse Video 2 hooks with 1080p real SaaS UI footage,
 * aligned with Meta `Content Seal` / `ai_info` C2PA disclosure requirements.
 */
export function buildMuse2To1080p30SeamPlan(params: Muse2SeamPlanParams): Muse2SeamPlan {
  const targetFps: 30 | 60 = params.targetFps ?? 30;
  const sourceResolution = { width: 720, height: 1280, fps: 24 } as const;
  const targetResolution = { width: 1080, height: 1920, fps: targetFps } as const;
  const safeZoneBounds = { rightLow: 945, captionBottom: 1470 } as const;
  const platformDisclosureInput = {
    productionMode: 'hybrid_real_ui_ai_hook',
    hasSyntheticAvatar: true,
  } as const;
  const metaContentSealMetadata = {
    generator: 'meta/muse-video-2',
    contentSealExpected: true,
    c2paJumbfPreservationRequired: true,
    metaAiInfoFlag: true,
  } as const;

  if (params.layoutMode === 'split_top_kol_bottom_ui') {
    const kolBox = { x: 0, y: 0, width: 1080, height: 960 } as const;
    const videoFilter = `fps=${targetFps},scale=1080:960:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:960,setsar=1`;
    const filterComplex = `[0:v]${videoFilter}[kol];[1:v]fps=${targetFps},scale=1080:960:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:960,setsar=1[ui];[kol][ui]vstack=inputs=2,format=yuv420p[vout]`;
    return {
      layoutMode: params.layoutMode,
      sourceResolution,
      targetResolution,
      kolBox,
      safeZoneBounds,
      pixelDensityRatio: Math.round((sourceResolution.height / kolBox.height) * 1000) / 1000,
      requiresUpscaleGrainCompensation: false,
      filterComplex,
      videoFilter,
      platformDisclosureInput,
      metaContentSealMetadata,
    };
  }

  if (params.layoutMode === 'pip_corner_kol_over_ui') {
    const kolBox = { x: 64, y: 880, width: 420, height: 560 } as const;
    const videoFilter = `fps=${targetFps},scale=420:560:force_original_aspect_ratio=increase:flags=lanczos,crop=420:560,setsar=1`;
    const filterComplex = `[0:v]fps=${targetFps},scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1[ui];[1:v]${videoFilter}[kol];[ui][kol]overlay=x=64:y=880:shortest=1,format=yuv420p[vout]`;
    return {
      layoutMode: params.layoutMode,
      sourceResolution,
      targetResolution,
      kolBox,
      safeZoneBounds,
      pixelDensityRatio:
        Math.round(
          Math.min(sourceResolution.width / kolBox.width, sourceResolution.height / kolBox.height) *
            1000,
        ) / 1000,
      requiresUpscaleGrainCompensation: false,
      filterComplex,
      videoFilter,
      platformDisclosureInput,
      metaContentSealMetadata,
    };
  }

  const kolBox = { x: 0, y: 0, width: 1080, height: 1920 } as const;
  const videoFilter = `fps=${targetFps},scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,unsharp=5:5:0.4:5:5:0.0,noise=alls=4:allf=t+u,setsar=1,format=yuv420p`;
  const filterComplex = `[0:v]${videoFilter}[vout]`;
  return {
    layoutMode: params.layoutMode,
    sourceResolution,
    targetResolution,
    kolBox,
    safeZoneBounds,
    pixelDensityRatio: Math.round((sourceResolution.width / kolBox.width) * 1000) / 1000,
    requiresUpscaleGrainCompensation: true,
    filterComplex,
    videoFilter,
    platformDisclosureInput,
    metaContentSealMetadata,
  };
}
