/**
 * Commercial B-Roll Motion & Cinema Beat Submitter.
 *
 * Routes animated B-Roll beats through:
 *  1) Optional Google Flow `Ingredients` (`fal-ai/veo3.1/reference-to-video`, `8s`) ONLY when
 *     explicitly requested via `useIngredientsRef2V: true` for character/product continuity locks
 *  2) Primary non-face macro B-Roll default: `fal-ai/veo3.1/fast/image-to-video` (`4s` per beat,
 *     5 × 4s = 20s matching ~21s voiceover while cutting FAL_KEY burn ~75% vs 8s Ref2V)
 *  3) Failover: Chinese HD Cinema Router (`MiniMax Hailuo-02 Pro` / `Seedance Pro` / `Vidu Q2`, `5s`)
 *     -> Wan 2.2 I2V -> single-card MP4.
 *
 * Layer: forest (Inngest worker helper)
 * @module forest/inngest/functions/execution-render-broll-cinema-submitter
 */

import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import {
  deriveAudioEmotionPerformanceCue,
  formatHailuoBracketPrompt,
  submitCnCinemaJobWithFailover,
} from '@/tree/video/cn-cinema-director';
import {
  assertNoSilentFaceInBrollPrompt,
  buildDiverseDaylightDocumentaryBrollPrompt,
  submitVeo31NativeDialogueClip,
} from '@/tree/video/commercial-spine';
import { submitVeo31IngredientsClip } from '@/tree/video/flow-continuity';
import { submitFalVideoJob } from '@/tree/video/providers/fal-aggregator-client';
import type { SunTzuVisualBeat } from '@/tree/video/render/suntzu-4beat-broll-planner';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import { submitRealUiPanZoomClipJob } from '@/land/video/assembly/ffmpeg/real-ui-showcase-clip';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import {
  submitFalI2vMotionClipJob,
  submitFalSingleCardVideoJob,
} from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';

export const VEO31_FLAGSHIP_I2V_MODEL = 'fal-ai/veo3.1/image-to-video';
export const VEO31_FAST_I2V_MODEL = 'fal-ai/veo3.1/fast/image-to-video';
export const VEO31_MIN_BUDGET_CENTS = 120;

export type MotionProBeatJob =
  | { index: number; imageUrl: string; durationSec: number; kind: 'completed'; videoUrl: string }
  | {
      index: number;
      imageUrl: string;
      durationSec: number;
      kind: 'queued';
      statusUrl: string;
      responseUrl: string;
      isCardFallback: boolean;
    }
  | { index: number; imageUrl: string; durationSec: number; kind: 'failed'; reason: string };

interface QueueLikeJobValue {
  status: string;
  videoUrl?: string;
  statusUrl?: string;
  responseUrl?: string;
}

function toMotionJobFromQueueValue(
  index: number,
  imageUrl: string,
  durationSec: number,
  value: QueueLikeJobValue,
): MotionProBeatJob | null {
  if (value.status === 'COMPLETED' && value.videoUrl) {
    return { index, imageUrl, durationSec, kind: 'completed', videoUrl: value.videoUrl };
  }
  if (value.statusUrl && value.responseUrl) {
    return {
      index,
      imageUrl,
      durationSec,
      kind: 'queued',
      statusUrl: value.statusUrl,
      responseUrl: value.responseUrl,
      isCardFallback: false,
    };
  }
  return null;
}

export async function submitCardFallbackBeat(
  index: number,
  imageUrl: string,
  durationSec: number,
  falApiKey: string,
): Promise<MotionProBeatJob> {
  const outcome = await submitFalSingleCardVideoJob({ imageUrl, durationSec, apiKey: falApiKey });
  if (outcome.kind === 'completed') {
    return { index, imageUrl, durationSec, kind: 'completed', videoUrl: outcome.outputVideoUrl };
  }
  if (outcome.kind === 'queued') {
    return {
      index,
      imageUrl,
      durationSec,
      kind: 'queued',
      statusUrl: outcome.statusUrl,
      responseUrl: outcome.responseUrl,
      isCardFallback: true,
    };
  }
  return { index, imageUrl, durationSec, kind: 'failed', reason: outcome.reason };
}

const SILENT_BROLL_ANTI_FACE_SUFFIX =
  'strictly NO human face, NO portrait, NO talking head, NO person looking at camera, NO garbled screen text.';

function ensureSafeSilentBrollPrompt(beat: SunTzuVisualBeat, productName?: string): string {
  try {
    return assertNoSilentFaceInBrollPrompt(beat.prompt);
  } catch {
    return buildDiverseDaylightDocumentaryBrollPrompt({
      productName: productName?.trim() || 'Partner SaaS',
      actionSummary: beat.captionLine || 'smooth automated studio desk workflow',
      beatIndex: beat.beatIndex,
    });
  }
}

function buildChoreographedPrompt(beat: SunTzuVisualBeat, productName?: string): string {
  const safeBasePrompt = ensureSafeSilentBrollPrompt(beat, productName);
  const isConflict = beat.role === 'pain_agitation';
  const emotionCue = deriveAudioEmotionPerformanceCue(
    isConflict ? 'conflict_hook' : 'trust_payoff',
    isConflict ? 0.78 : 0.72,
  );
  const formatted = formatHailuoBracketPrompt({
    subjectAction: safeBasePrompt.slice(0, 260),
    shotScale: isConflict ? 'CU' : 'MCU',
    primaryCommands: isConflict ? ['Push in'] : ['Tracking shot', 'Push in'],
    lensFocalLength: '35mm',
    lightingMood: 'bright natural morning window light 5400K, zero neon LEDs',
    emotionCue,
    forbidGarbledUiText: true,
  });
  return `${formatted} ${SILENT_BROLL_ANTI_FACE_SUFFIX}`;
}

async function tryIngredientsRef2VSubmit(params: {
  index: number;
  beatImageUrl: string;
  choreographedPrompt: string;
  durationSec: number;
  falApiKey: string;
  userId?: string;
  aspectRatio?: '9:16' | '16:9';
}): Promise<MotionProBeatJob | null> {
  const { index, beatImageUrl, choreographedPrompt, durationSec, falApiKey, userId, aspectRatio } =
    params;
  const ingredientsRes = await submitVeo31IngredientsClip({
    apiKey: falApiKey,
    prompt: choreographedPrompt,
    ingredientsImageUrls: [beatImageUrl],
    aspectRatio: aspectRatio ?? '9:16',
    durationSec: 4,
    resolution: '1080p',
    generateAudio: false,
    userId,
  });
  if (ingredientsRes.ok) {
    return toMotionJobFromQueueValue(index, beatImageUrl, durationSec, ingredientsRes.value);
  }
  logger.warn('executionRenderBroll: Veo 3.1 Ingredients failed, failing over to Veo 3.1 Fast I2V', {
    index,
    code: ingredientsRes.error.code,
  });
  return null;
}

function isNonRetryableFalErrorCode(code: string): boolean {
  return (
    code === 'HTTP_401' ||
    code === 'HTTP_403' ||
    code === 'FAL_HTTP_401' ||
    code === 'FAL_HTTP_403' ||
    code === 'CIRCUIT_BREAKER_OPEN'
  );
}

function resolveCinemaTierOutcome(params: {
  index: number;
  beatImageUrl: string;
  durationSec: number;
  result: { ok: true; value: QueueLikeJobValue } | { ok: false; error: { code: string; message: string } };
  warnMessage: string;
}): MotionProBeatJob | null {
  const { index, beatImageUrl, durationSec, result, warnMessage } = params;
  if (result.ok) {
    return toMotionJobFromQueueValue(index, beatImageUrl, durationSec, result.value);
  }
  if (isNonRetryableFalErrorCode(result.error.code)) {
    return {
      index,
      imageUrl: beatImageUrl,
      durationSec,
      kind: 'failed',
      reason: `${result.error.code}: ${result.error.message}`,
    };
  }
  logger.warn(warnMessage, { index, code: result.error.code });
  return null;
}

async function tryHighTierCinemaSubmit(params: {
  index: number;
  beat: SunTzuVisualBeat;
  beatImageUrl: string;
  choreographedPrompt: string;
  durationSec: number;
  falApiKey: string;
  runId: string;
  userId?: string;
  useIngredientsRef2V?: boolean;
  aspectRatio?: '9:16' | '16:9';
}): Promise<MotionProBeatJob | null> {
  const {
    index,
    beat,
    beatImageUrl,
    choreographedPrompt,
    durationSec,
    falApiKey,
    runId,
    userId,
    useIngredientsRef2V,
    aspectRatio = '9:16',
  } = params;

  if (useIngredientsRef2V === true) {
    const refJob = await tryIngredientsRef2VSubmit({
      index,
      beatImageUrl,
      choreographedPrompt,
      durationSec,
      falApiKey,
      userId,
      aspectRatio,
    });
    if (refJob) return refJob;
  }

  const veoFlagshipRes = await submitFalVideoJob(falApiKey, VEO31_FLAGSHIP_I2V_MODEL, {
    campaignId: runId,
    sceneTask: 'BROLL_TECH_LOOP',
    prompt: choreographedPrompt.slice(0, 360),
    imageUrl: beatImageUrl,
    aspectRatio,
    durationSec: 4,
    generateAudio: false,
    userId: userId ?? 'anonymous',
  });
  const veoFlagshipJob = resolveCinemaTierOutcome({
    index,
    beatImageUrl,
    durationSec,
    result: veoFlagshipRes,
    warnMessage: 'executionRenderBroll: Veo 3.1 Full I2V failed, failing over to CN HD Cinema Router',
  });
  if (veoFlagshipJob) return veoFlagshipJob;

  const cnRes = await submitCnCinemaJobWithFailover({
    apiKey: falApiKey,
    intent: beat.role === 'pain_agitation' ? 'precision_camera_blocking' : 'multi_entity_consistency',
    prompt: choreographedPrompt,
    imageUrl: beatImageUrl,
    referenceImageUrls: [beatImageUrl],
    aspectRatio,
    durationSec: 5,
    userId,
  });
  const cnJob = resolveCinemaTierOutcome({
    index,
    beatImageUrl,
    durationSec,
    result: cnRes,
    warnMessage: 'executionRenderBroll: CN HD Cinema Router failed, failing over to Veo 3.1 Fast I2V',
  });
  if (cnJob) return cnJob;

  const veoFastRes = await submitFalVideoJob(falApiKey, VEO31_FAST_I2V_MODEL, {
    campaignId: runId,
    sceneTask: 'BROLL_TECH_LOOP',
    prompt: choreographedPrompt.slice(0, 360),
    imageUrl: beatImageUrl,
    aspectRatio,
    durationSec: 4,
    generateAudio: false,
    userId: userId ?? 'anonymous',
  });
  return resolveCinemaTierOutcome({
    index,
    beatImageUrl,
    durationSec,
    result: veoFastRes,
    warnMessage: 'executionRenderBroll: Veo 3.1 Fast I2V failed, falling back to Wan 2.2 I2V',
  });
}

async function submitRealUiBeatJob(params: {
  index: number;
  realUiImageUrl: string;
  captionLine: string;
  productName?: string;
  durationSec: number;
  falApiKey: string;
}): Promise<MotionProBeatJob> {
  const { index, realUiImageUrl, captionLine, productName, durationSec, falApiKey } = params;
  const uiOutcome = await submitRealUiPanZoomClipJob({
    screenshotUrl: realUiImageUrl,
    apiKey: falApiKey,
    productName,
    focusHint: captionLine,
    durationSec,
  });
  if (uiOutcome.kind === 'completed') {
    return { index, imageUrl: realUiImageUrl, durationSec, kind: 'completed', videoUrl: uiOutcome.outputVideoUrl };
  }
  if (uiOutcome.kind === 'queued') {
    return {
      index,
      imageUrl: realUiImageUrl,
      durationSec,
      kind: 'queued',
      statusUrl: uiOutcome.statusUrl,
      responseUrl: uiOutcome.responseUrl,
      isCardFallback: false,
    };
  }
  logger.warn('executionRenderBroll: real UI pan-zoom clip degraded, falling back to single-card UI clip', {
    index,
    reason: uiOutcome.reason,
  });
  return submitCardFallbackBeat(index, realUiImageUrl, durationSec, falApiKey);
}

async function tryVeo31NativeDialogueSubmit(params: {
  index: number;
  beat: SunTzuVisualBeat;
  beatImageUrl: string;
  kolIngredientUrl?: string;
  productName?: string;
  locale?: 'en' | 'vi';
  durationSec: number;
  falApiKey: string;
  userId?: string;
  aspectRatio?: '9:16' | '16:9';
}): Promise<MotionProBeatJob | null> {
  const {
    index,
    beat,
    beatImageUrl,
    kolIngredientUrl,
    productName,
    locale,
    durationSec,
    falApiKey,
    userId,
    aspectRatio = '9:16',
  } = params;
  const dialogueRes = await submitVeo31NativeDialogueClip({
    apiKey: falApiKey,
    spokenLine: beat.captionLine,
    productName: productName?.trim() || 'Partner SaaS',
    locale: locale ?? 'en',
    ...(kolIngredientUrl ? { referenceImageUrls: [kolIngredientUrl] } : {}),
    aspectRatio,
    resolution: '1080p',
    durationSec: 8,
    userId,
  });
  if (dialogueRes.ok) {
    return toMotionJobFromQueueValue(index, kolIngredientUrl ?? beatImageUrl, durationSec, dialogueRes.value);
  }
  logger.warn('executionRenderBroll: Veo 3.1 native dialogue failed, falling back to non-face macro B-Roll', {
    index,
    code: dialogueRes.error.code,
  });
  return null;
}

export async function submitContinuityAnimatedBeatJob(params: {
  index: number;
  beat: SunTzuVisualBeat;
  beatImageUrl: string;
  kolIngredientUrl?: string;
  veo31NativeDialogue?: boolean;
  useIngredientsRef2V?: boolean;
  productName?: string;
  locale?: 'en' | 'vi';
  durationSec: number;
  falApiKey: string;
  runId: string;
  userId?: string;
  useVeo31: boolean;
  aspectRatio?: '9:16' | '16:9';
}): Promise<MotionProBeatJob> {
  const {
    index,
    beat,
    beatImageUrl,
    kolIngredientUrl,
    veo31NativeDialogue,
    useIngredientsRef2V,
    productName,
    locale,
    durationSec,
    falApiKey,
    runId,
    userId,
    useVeo31,
    aspectRatio = '9:16',
  } = params;

  if (!veo31NativeDialogue && beat.realUiImageUrl && isSafePublicHttpsUrl(beat.realUiImageUrl)) {
    return submitRealUiBeatJob({
      index,
      realUiImageUrl: beat.realUiImageUrl,
      captionLine: beat.captionLine,
      productName,
      durationSec,
      falApiKey,
    });
  }

  // Optional Veo 3.1 Native Spoken Dialogue UGC (generate_audio: true) is the ONLY path
  // allowed to receive the speaker's portrait (`kolIngredientUrl`), because the mouth speaks!
  if (veo31NativeDialogue && useVeo31 && beat.captionLine.trim().length > 0) {
    const dialogueJob = await tryVeo31NativeDialogueSubmit({
      index,
      beat,
      beatImageUrl,
      kolIngredientUrl,
      productName,
      locale,
      durationSec,
      falApiKey,
      userId,
      aspectRatio,
    });
    if (dialogueJob) return dialogueJob;
  }

  const choreographedPrompt = buildChoreographedPrompt(beat, productName);

  if (useVeo31) {
    const highTier = await tryHighTierCinemaSubmit({
      index,
      beat,
      beatImageUrl,
      choreographedPrompt,
      durationSec,
      falApiKey,
      runId,
      userId,
      useIngredientsRef2V,
      aspectRatio,
    });
    if (highTier) return highTier;
  }

  const wanRes = await submitFalI2vMotionClipJob({
    imageUrl: beatImageUrl,
    prompt: choreographedPrompt,
    apiKey: falApiKey,
    aspectRatio,
  });
  if (wanRes.kind === 'completed') {
    return { index, imageUrl: beatImageUrl, durationSec, kind: 'completed', videoUrl: wanRes.outputVideoUrl };
  }
  if (wanRes.kind === 'queued') {
    return {
      index,
      imageUrl: beatImageUrl,
      durationSec,
      kind: 'queued',
      statusUrl: wanRes.statusUrl,
      responseUrl: wanRes.responseUrl,
      isCardFallback: false,
    };
  }

  logger.warn('executionRenderBroll: Wan 2.2 I2V degraded, falling back to single-card MP4', {
    index,
    reason: wanRes.reason,
  });
  return submitCardFallbackBeat(index, beatImageUrl, durationSec, falApiKey);
}
