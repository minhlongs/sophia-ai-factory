/**
 * Late-2026 Cinema & Avatar BYOK Domain Guards
 *
 * Enforces hard compliance and platform invariants for late-2026 video/avatar models:
 * 1. ByteDance Seedance 2.5 rejects real human faces (`SEEDANCE_25_REAL_FACE_PROHIBITED`).
 * 2. Non-Enterprise Higgsfield Soul 2.0 (ToS Section 4.4) & Sync Labs train on uploaded
 *    assets — real founder/customer portraits are blocked unless `enterpriseDpaConfirmed === true`
 *    (`DATA_TRAINING_TOS_BLOCKED`), steering to HeyGen LipSync Precision or fal.ai LatentSync 1.6.
 * 3. Pre-Shot Real Actor LipSync builds SSRF-validated mouth-only lip-sync plans over real
 *    smartphone footage (90% real skin/window-light/handheld motion).
 *
 * Layer: tree (imports seed + sibling tree/video/realism SSRF client only)
 * @module tree/video/cn-cinema-director/late2026-byok-model-guards
 */

import { failure, success, type Result } from '@/seed/types/result';
import { assertHttpsMediaUrl } from '@/tree/video/realism/fal-queue-ssrf-client';

export const SEEDANCE_25_MODEL_MARKER = 'seedance/v2.5';

export const PRE_SHOT_LIPSYNC_MODELS = {
  fal_latentsync_16: 'fal-ai/latentsync',
  heygen_lipsync_precision: 'heygen-lipsync',
  sync_lipsync_v2_pro: 'fal-ai/sync-lipsync/v2/pro',
} as const;

export type PreShotLipSyncEngine = keyof typeof PRE_SHOT_LIPSYNC_MODELS;

export type ThirdPartyTrainingProvider =
  | 'higgsfield_soul2'
  | 'synclabs_lipsync'
  | 'topview_t1_backup';

export type AvatarSubjectType =
  | 'fictional_synthetic_persona'
  | 'real_founder_or_customer_face';

const REAL_HUMAN_FACE_PROMPT_RE =
  /\b(real\s+(?:human|person|founder|customer|ceo|actor)\s*(?:face|portrait|headshot|selfie)|real\s+face\s+photo|uploaded\s+founder\s+portrait|actual\s+person(?:'s)?\s+face)\b/i;

export interface Seedance25FaceGuardInput {
  readonly modelId: string;
  readonly containsRealHumanFace?: boolean;
  readonly prompt?: string;
}

/**
 * Fails closed with `SEEDANCE_25_REAL_FACE_PROHIBITED` when targeting Seedance 2.5
 * with a real human face or real portrait prompt.
 */
export function assertSeedance25NoRealHumanFace(input: Seedance25FaceGuardInput): void {
  const normalizedModel = input.modelId.trim().toLowerCase();
  if (!normalizedModel.includes(SEEDANCE_25_MODEL_MARKER)) return;

  const promptMatchesRealFace =
    typeof input.prompt === 'string' && REAL_HUMAN_FACE_PROMPT_RE.test(input.prompt);

  if (input.containsRealHumanFace === true || promptMatchesRealFace) {
    throw new Error(
      'SEEDANCE_25_REAL_FACE_PROHIBITED: ByteDance Seedance 2.5 prohibits real human faces; use Kling 4.0 Pro, Alibaba Wan 3.0, or Pre-Shot Real Actor LipSync instead',
    );
  }
}

export interface ThirdPartyDataTrainingGuardInput {
  readonly provider: ThirdPartyTrainingProvider;
  readonly subjectType: AvatarSubjectType;
  readonly enterpriseDpaConfirmed?: boolean;
}

export interface ThirdPartyDataTrainingGuardDecision {
  readonly allowed: boolean;
  readonly code:
    | 'ALLOWED_SYNTHETIC_PERSONA'
    | 'ALLOWED_ENTERPRISE_DPA'
    | 'DATA_TRAINING_TOS_BLOCKED';
  readonly provider: ThirdPartyTrainingProvider;
  readonly subjectType: AvatarSubjectType;
  readonly reason: string;
  readonly recommendedAlternatives: readonly ('heygen_lipsync_precision' | 'fal_latentsync_16')[];
  readonly estimatedUnitCostUsd?: number;
}

/**
 * Evaluates third-party AI training ToS constraints (e.g. Higgsfield Section 4.4,
 * Sync Labs consumer tier) before uploading customer or founder biometric likenesses.
 */
export function evaluateThirdPartyDataTrainingGuard(
  input: ThirdPartyDataTrainingGuardInput,
): ThirdPartyDataTrainingGuardDecision {
  const { provider, subjectType, enterpriseDpaConfirmed = false } = input;

  if (subjectType === 'fictional_synthetic_persona') {
    return {
      allowed: true,
      code: 'ALLOWED_SYNTHETIC_PERSONA',
      provider,
      subjectType,
      reason:
        provider === 'higgsfield_soul2'
          ? 'Fictional synthetic persona keyframe allowed on Higgsfield Soul 2.0 ($0.0032/img cost-arbitrage slot)'
          : `Fictional synthetic persona allowed on ${provider} (no real biometric likeness uploaded)`,
      recommendedAlternatives: [],
      ...(provider === 'higgsfield_soul2' ? { estimatedUnitCostUsd: 0.0032 } : {}),
    };
  }

  if (enterpriseDpaConfirmed) {
    return {
      allowed: true,
      code: 'ALLOWED_ENTERPRISE_DPA',
      provider,
      subjectType,
      reason: `Enterprise zero-training DPA confirmed for ${provider}`,
      recommendedAlternatives: [],
    };
  }

  const tosClause =
    provider === 'higgsfield_soul2'
      ? 'Higgsfield ToS Section 4.4 permits model training on non-Enterprise uploads'
      : provider === 'synclabs_lipsync'
        ? 'Sync Labs non-Enterprise tier permits training on uploaded footage'
        : 'TopView T1 backup requires Enterprise zero-training DPA for real customer faces';

  return {
    allowed: false,
    code: 'DATA_TRAINING_TOS_BLOCKED',
    provider,
    subjectType,
    reason: `DATA_TRAINING_TOS_BLOCKED: ${tosClause}; real founder/customer portraits require enterpriseDpaConfirmed === true`,
    recommendedAlternatives: ['heygen_lipsync_precision', 'fal_latentsync_16'],
  };
}

export interface BuildPreShotRealActorLipSyncPlanInput {
  readonly preShotVideoUrl: string;
  readonly voiceoverAudioUrl: string;
  readonly engine?: PreShotLipSyncEngine;
  readonly subjectType?: AvatarSubjectType;
  readonly enterpriseDpaConfirmed?: boolean;
  readonly syncMode?: 'cut_off' | 'loop' | 'bounce';
}

export interface PreShotRealActorLipSyncPlan {
  readonly engine: PreShotLipSyncEngine;
  readonly modelId: string;
  readonly mouthOnlySync: true;
  readonly preserveOriginalCameraMotion: true;
  readonly payload: Readonly<Record<string, unknown>>;
}

export interface PreShotLipSyncPlanError {
  readonly code: string;
  readonly message: string;
  readonly recommendedAlternatives?: readonly ('heygen_lipsync_precision' | 'fal_latentsync_16')[];
}

/**
 * Builds an SSRF-validated mouth-only lip-sync payload over pre-shot real-human
 * smartphone footage (retaining 90% natural skin texture, window light, and handheld motion).
 */
export function buildPreShotRealActorLipSyncPlan(
  input: BuildPreShotRealActorLipSyncPlanInput,
): Result<PreShotRealActorLipSyncPlan, PreShotLipSyncPlanError> {
  const engine: PreShotLipSyncEngine = input.engine ?? 'fal_latentsync_16';
  const subjectType: AvatarSubjectType = input.subjectType ?? 'real_founder_or_customer_face';

  if (engine === 'sync_lipsync_v2_pro') {
    const guard = evaluateThirdPartyDataTrainingGuard({
      provider: 'synclabs_lipsync',
      subjectType,
      enterpriseDpaConfirmed: input.enterpriseDpaConfirmed,
    });
    if (!guard.allowed) {
      return failure({
        code: guard.code,
        message: guard.reason,
        recommendedAlternatives: guard.recommendedAlternatives,
      });
    }
  }

  let safeVideoUrl: string;
  let safeAudioUrl: string;
  try {
    safeVideoUrl = assertHttpsMediaUrl(input.preShotVideoUrl, 'preShotVideoUrl');
    safeAudioUrl = assertHttpsMediaUrl(input.voiceoverAudioUrl, 'voiceoverAudioUrl');
  } catch (err: unknown) {
    return failure({
      code: 'INVALID_MEDIA_URL',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  const modelId = PRE_SHOT_LIPSYNC_MODELS[engine];
  const syncMode = input.syncMode ?? 'cut_off';

  const payload: Record<string, unknown> =
    engine === 'heygen_lipsync_precision'
      ? {
          video_url: safeVideoUrl,
          audio_url: safeAudioUrl,
          lip_sync_mode: 'mouth_only',
          preserve_background_motion: true,
        }
      : {
          video_url: safeVideoUrl,
          audio_url: safeAudioUrl,
          sync_mode: syncMode,
        };

  return success({
    engine,
    modelId,
    mouthOnlySync: true,
    preserveOriginalCameraMotion: true,
    payload,
  });
}
