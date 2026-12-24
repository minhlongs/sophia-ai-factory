/**
 * Live-Verified fal.ai Chinese Cinema OpenAPI Payload Builder & Pricing Table
 *
 * Verified live against `https://fal.ai/api/openapi/queue/openapi.json`:
 * - `fal-ai/bytedance/seedance/v1/pro/{image,text}-to-video`
 * - `fal-ai/minimax/hailuo-02/pro/{image,text}-to-video`
 * - `fal-ai/vidu/q2/reference-to-video`
 * - `fal-ai/kling-video/v2.1/master/{image,text}-to-video`
 *
 * Layer: tree (imports seed + sibling tree/video/realism SSRF client only)
 * @module tree/video/cn-cinema-director/cn-cinema-payload-builder
 */

import { success, failure, type Result } from '@/seed/types/result';
import {
  assertHttpsMediaUrl,
  type FalClientError,
} from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  compressPromptForFalModality,
  RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
  snapKlingDurationRtk,
  snapSeedanceDurationRtk,
} from '@/tree/video/fal-rtk';
import { assertSeedance25NoRealHumanFace } from './late2026-byok-model-guards';

export const CN_CINEMA_MODELS = {
  SEEDANCE_PRO_FAST_I2V: 'fal-ai/bytedance/seedance/v1/pro/fast/image-to-video',
  SEEDANCE_PRO_FAST_T2V: 'fal-ai/bytedance/seedance/v1/pro/fast/text-to-video',
  SEEDANCE_PRO_I2V: 'fal-ai/bytedance/seedance/v1/pro/image-to-video',
  SEEDANCE_PRO_T2V: 'fal-ai/bytedance/seedance/v1/pro/text-to-video',
  SEEDANCE_25_PRO_I2V: 'fal-ai/bytedance/seedance/v2.5/pro/image-to-video',
  ALIBABA_WAN_30_I2V: 'fal-ai/wan/v3/image-to-video',
  HAILUO_02_PRO_I2V: 'fal-ai/minimax/hailuo-02/pro/image-to-video',
  HAILUO_02_PRO_T2V: 'fal-ai/minimax/hailuo-02/pro/text-to-video',
  VIDU_Q2_REF2V: 'fal-ai/vidu/q2/reference-to-video',
  KLING_V4_PRO_I2V: 'fal-ai/kling-video/v4/pro/image-to-video',
  KLING_V4_FLASH_720P_I2V: 'fal-ai/kling-video/v4/flash/image-to-video',
  KLING_V3_PRO_I2V: 'fal-ai/kling-video/v3/pro/image-to-video',
  KLING_V3_PRO_T2V: 'fal-ai/kling-video/v3/pro/text-to-video',
  KLING_V21_MASTER_I2V: 'fal-ai/kling-video/v2.1/master/image-to-video',
  KLING_V21_MASTER_T2V: 'fal-ai/kling-video/v2.1/master/text-to-video',
} as const;

export type CnCinemaModelId = (typeof CN_CINEMA_MODELS)[keyof typeof CN_CINEMA_MODELS];

export type CnCinemaJobIntent =
  | 'multi_shot_story'
  | 'precision_camera_blocking'
  | 'multi_entity_consistency'
  | 'human_physics_realism'
  | 'logo_text_preservation'
  | 'vietnamese_native_hero';

export type CinemaAspectRatio = '9:16' | '16:9' | '1:1';
export type ViduMovementAmplitude = 'auto' | 'small' | 'medium' | 'large';

export interface CnCinemaJobRequest {
  apiKey: string;
  intent: CnCinemaJobIntent;
  prompt: string;
  imageUrl?: string;
  endImageUrl?: string;
  referenceImageUrls?: readonly string[];
  aspectRatio?: CinemaAspectRatio;
  durationSec?: number;
  promptOptimizer?: boolean;
  movementAmplitude?: ViduMovementAmplitude;
  negativePrompt?: string;
  cfgScale?: number;
  cameraFixed?: boolean;
  seed?: number;
  containsRealHumanFace?: boolean;
  userId?: string;
}

/** Prototype-safe USD/sec pricing map kept local to cn-cinema-director. */
const CN_CINEMA_USD_PER_SEC: ReadonlyMap<string, number> = new Map([
  [CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V, 0.08],
  [CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_T2V, 0.08],
  [CN_CINEMA_MODELS.SEEDANCE_PRO_I2V, 0.124],
  [CN_CINEMA_MODELS.SEEDANCE_PRO_T2V, 0.124],
  [CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V, 0.14],
  [CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V, 0.09],
  [CN_CINEMA_MODELS.HAILUO_02_PRO_I2V, 0.08],
  [CN_CINEMA_MODELS.HAILUO_02_PRO_T2V, 0.08],
  [CN_CINEMA_MODELS.VIDU_Q2_REF2V, 0.1],
  [CN_CINEMA_MODELS.KLING_V4_PRO_I2V, 0.24],
  [CN_CINEMA_MODELS.KLING_V4_FLASH_720P_I2V, 0.06],
  [CN_CINEMA_MODELS.KLING_V3_PRO_I2V, 0.224],
  [CN_CINEMA_MODELS.KLING_V3_PRO_T2V, 0.224],
  [CN_CINEMA_MODELS.KLING_V21_MASTER_I2V, 0.28],
  [CN_CINEMA_MODELS.KLING_V21_MASTER_T2V, 0.28],
]);

export function resolveBilledDurationSec(modelId: CnCinemaModelId, rawDurationSec?: number): number {
  const sec = typeof rawDurationSec === 'number' && Number.isFinite(rawDurationSec) ? rawDurationSec : 5;
  if (modelId === CN_CINEMA_MODELS.VIDU_Q2_REF2V) return Math.min(8, Math.max(1, Math.round(sec)));
  if (
    modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V ||
    modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_T2V ||
    modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_I2V ||
    modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_T2V ||
    modelId === CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V
  ) {
    return snapSeedanceDurationRtk(sec);
  }
  if (modelId === CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V) {
    return Math.min(10, Math.max(5, Math.round(sec)));
  }
  if (
    modelId === CN_CINEMA_MODELS.KLING_V4_PRO_I2V ||
    modelId === CN_CINEMA_MODELS.KLING_V4_FLASH_720P_I2V ||
    modelId === CN_CINEMA_MODELS.KLING_V3_PRO_I2V ||
    modelId === CN_CINEMA_MODELS.KLING_V3_PRO_T2V
  ) {
    return Math.min(15, Math.max(3, Math.round(sec)));
  }
  if (modelId === CN_CINEMA_MODELS.KLING_V21_MASTER_I2V || modelId === CN_CINEMA_MODELS.KLING_V21_MASTER_T2V) {
    return snapKlingDurationRtk(sec);
  }
  return 6; // Hailuo 02 Pro 1080p fixed 6s generation
}

export function estimateCnCinemaCostUsd(modelId: string, durationSec: number): number | null {
  const rate = CN_CINEMA_USD_PER_SEC.get(modelId);
  if (rate === undefined || !Number.isFinite(durationSec) || durationSec <= 0) return null;
  return Number((rate * durationSec).toFixed(4));
}

export function estimateCnCinemaCostCents(modelId: string, durationSec: number): number | null {
  const usd = estimateCnCinemaCostUsd(modelId, durationSec);
  return usd === null ? null : Math.ceil(usd * 100 - 1e-9);
}

interface NormalizedPayloadContext {
  prompt: string;
  aspectRatio: CinemaAspectRatio;
  durationSec: number;
  safeImageUrl?: string;
  safeEndImageUrl?: string;
  request: Omit<CnCinemaJobRequest, 'apiKey' | 'intent'>;
}

function buildViduPayload(ctx: NormalizedPayloadContext): Result<Record<string, unknown>, FalClientError> {
  const refs = ctx.request.referenceImageUrls ?? [];
  if (refs.length < 1 || refs.length > 7) {
    return failure({
      code: 'INVALID_REFERENCE_COUNT',
      message: 'Vidu Q2 Reference-to-Video requires between 1 and 7 reference_image_urls',
    });
  }
  const safeRefs = refs.map((url, idx) => assertHttpsMediaUrl(url, `reference_image_urls[${idx}]`));
  return success({
    prompt: ctx.prompt,
    reference_image_urls: safeRefs,
    aspect_ratio: ctx.aspectRatio,
    resolution: '1080p',
    duration: resolveBilledDurationSec(CN_CINEMA_MODELS.VIDU_Q2_REF2V, ctx.durationSec),
    movement_amplitude: ctx.request.movementAmplitude ?? 'auto',
    bgm: false,
    enable_safety_checker: true,
    ...(ctx.request.seed !== undefined ? { seed: ctx.request.seed } : {}),
  });
}

function buildSeedancePayload(
  modelId: CnCinemaModelId,
  ctx: NormalizedPayloadContext,
): Result<Record<string, unknown>, FalClientError> {
  const isI2v =
    modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_I2V ||
    modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V;
  if (isI2v && !ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Seedance I2V requires image_url' });
  }
  return success({
    prompt: ctx.prompt,
    ...(isI2v && ctx.safeImageUrl ? { image_url: ctx.safeImageUrl } : {}),
    ...(isI2v && ctx.safeEndImageUrl ? { end_image_url: ctx.safeEndImageUrl } : {}),
    aspect_ratio: ctx.aspectRatio,
    resolution: '1080p',
    duration: String(resolveBilledDurationSec(modelId, ctx.durationSec)),
    camera_fixed: ctx.request.cameraFixed ?? false,
    enable_safety_checker: true,
    ...(ctx.request.seed !== undefined ? { seed: ctx.request.seed } : {}),
  });
}

function buildHailuoPayload(
  modelId: CnCinemaModelId,
  ctx: NormalizedPayloadContext,
): Result<Record<string, unknown>, FalClientError> {
  const isI2v = modelId === CN_CINEMA_MODELS.HAILUO_02_PRO_I2V;
  if (isI2v && !ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Hailuo 02 Pro I2V requires image_url' });
  }
  const hasBracketSyntax = /\[[^\]]+\]/.test(ctx.prompt);
  const lockDocumentary = !hasBracketSyntax && ctx.request.promptOptimizer !== true;
  const prompt = lockDocumentary ? `[Static shot] ${ctx.prompt}` : ctx.prompt;
  return success({
    prompt,
    ...(isI2v && ctx.safeImageUrl ? { image_url: ctx.safeImageUrl } : {}),
    ...(isI2v && ctx.safeEndImageUrl ? { end_image_url: ctx.safeEndImageUrl } : {}),
    prompt_optimizer: ctx.request.promptOptimizer ?? false,
    enable_safety_checker: true,
  });
}

function buildKlingV3ProPayload(
  modelId: CnCinemaModelId,
  ctx: NormalizedPayloadContext,
): Result<Record<string, unknown>, FalClientError> {
  const isI2v = modelId === CN_CINEMA_MODELS.KLING_V3_PRO_I2V;
  if (isI2v && !ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Kling v3 Pro I2V requires start_image_url' });
  }
  return success({
    prompt: ctx.prompt,
    ...(isI2v && ctx.safeImageUrl
      ? {
          start_image_url: ctx.safeImageUrl,
          ...(ctx.safeEndImageUrl ? { end_image_url: ctx.safeEndImageUrl } : {}),
        }
      : { aspect_ratio: ctx.aspectRatio }),
    duration: String(resolveBilledDurationSec(modelId, ctx.durationSec)),
    generate_audio: false,
    negative_prompt: ctx.request.negativePrompt ?? RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
    cfg_scale: ctx.request.cfgScale ?? 0.5,
  });
}

function buildKlingPayload(
  modelId: CnCinemaModelId,
  ctx: NormalizedPayloadContext,
): Result<Record<string, unknown>, FalClientError> {
  const isI2v = modelId === CN_CINEMA_MODELS.KLING_V21_MASTER_I2V;
  if (isI2v && !ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Kling v2.1 Master I2V requires image_url' });
  }
  return success({
    prompt: ctx.prompt,
    ...(isI2v && ctx.safeImageUrl ? { image_url: ctx.safeImageUrl } : { aspect_ratio: ctx.aspectRatio }),
    duration: String(resolveBilledDurationSec(modelId, ctx.durationSec)),
    negative_prompt: ctx.request.negativePrompt ?? RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
    cfg_scale: ctx.request.cfgScale ?? 0.5,
    enable_safety_checker: true,
  });
}

function buildAlibabaWan30Payload(
  ctx: NormalizedPayloadContext,
): Result<Record<string, unknown>, FalClientError> {
  if (!ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Alibaba Wan 3.0 I2V requires image_url' });
  }
  return success({
    prompt: ctx.prompt,
    image_url: ctx.safeImageUrl,
    aspect_ratio: ctx.aspectRatio,
    resolution: '1080p',
    duration: resolveBilledDurationSec(CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V, ctx.durationSec),
    enable_safety_checker: true,
    ...(ctx.request.seed !== undefined ? { seed: ctx.request.seed } : {}),
  });
}

function buildSeedance25Payload(
  ctx: NormalizedPayloadContext,
  rawPrompt: string,
): Result<Record<string, unknown>, FalClientError> {
  if (!ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Seedance 2.5 Pro I2V requires image_url' });
  }
  try {
    assertSeedance25NoRealHumanFace({
      modelId: CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V,
      containsRealHumanFace: ctx.request.containsRealHumanFace,
      prompt: rawPrompt,
    });
  } catch (err: unknown) {
    return failure({
      code: 'SEEDANCE_25_REAL_FACE_PROHIBITED',
      message: err instanceof Error ? err.message : String(err),
    });
  }
  return success({
    prompt: ctx.prompt,
    image_url: ctx.safeImageUrl,
    ...(ctx.safeEndImageUrl ? { end_image_url: ctx.safeEndImageUrl } : {}),
    aspect_ratio: ctx.aspectRatio,
    resolution: '1080p',
    duration: String(resolveBilledDurationSec(CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V, ctx.durationSec)),
    camera_fixed: ctx.request.cameraFixed ?? false,
    enable_safety_checker: true,
    ...(ctx.request.seed !== undefined ? { seed: ctx.request.seed } : {}),
  });
}

function buildKlingV4Payload(
  modelId: CnCinemaModelId,
  ctx: NormalizedPayloadContext,
): Result<Record<string, unknown>, FalClientError> {
  if (!ctx.safeImageUrl) {
    return failure({ code: 'INVALID_MEDIA_URL', message: 'Kling v4 I2V requires start_image_url' });
  }
  const resolution = modelId === CN_CINEMA_MODELS.KLING_V4_FLASH_720P_I2V ? '720p' : '1080p';
  return success({
    prompt: ctx.prompt,
    start_image_url: ctx.safeImageUrl,
    ...(ctx.safeEndImageUrl ? { end_image_url: ctx.safeEndImageUrl } : {}),
    resolution,
    duration: String(resolveBilledDurationSec(modelId, ctx.durationSec)),
    generate_audio: false,
    negative_prompt: ctx.request.negativePrompt ?? RTK_ANTI_GIBBERISH_NEGATIVE_PROMPT,
    cfg_scale: ctx.request.cfgScale ?? 0.5,
  });
}

export function buildCnCinemaFalPayload(
  modelId: CnCinemaModelId,
  request: Omit<CnCinemaJobRequest, 'apiKey' | 'intent'>,
): Result<Record<string, unknown>, FalClientError> {
  const rawPrompt = request.prompt.trim();
  if (!rawPrompt) {
    return failure({ code: 'INVALID_PROMPT', message: 'Cinema prompt must not be empty' });
  }
  const prompt = compressPromptForFalModality(rawPrompt, 'cinema_video').prompt || rawPrompt;
  try {
    const ctx: NormalizedPayloadContext = {
      prompt,
      aspectRatio: request.aspectRatio ?? '9:16',
      durationSec: typeof request.durationSec === 'number' && Number.isFinite(request.durationSec) ? request.durationSec : 5,
      safeImageUrl: request.imageUrl ? assertHttpsMediaUrl(request.imageUrl, 'image_url') : undefined,
      safeEndImageUrl: request.endImageUrl ? assertHttpsMediaUrl(request.endImageUrl, 'end_image_url') : undefined,
      request,
    };
    if (modelId === CN_CINEMA_MODELS.VIDU_Q2_REF2V) return buildViduPayload(ctx);
    if (modelId === CN_CINEMA_MODELS.ALIBABA_WAN_30_I2V) return buildAlibabaWan30Payload(ctx);
    if (modelId === CN_CINEMA_MODELS.SEEDANCE_25_PRO_I2V) return buildSeedance25Payload(ctx, rawPrompt);
    if (
      modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_I2V ||
      modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_FAST_T2V ||
      modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_I2V ||
      modelId === CN_CINEMA_MODELS.SEEDANCE_PRO_T2V
    ) {
      return buildSeedancePayload(modelId, ctx);
    }
    if (modelId === CN_CINEMA_MODELS.HAILUO_02_PRO_I2V || modelId === CN_CINEMA_MODELS.HAILUO_02_PRO_T2V) {
      return buildHailuoPayload(modelId, ctx);
    }
    if (modelId === CN_CINEMA_MODELS.KLING_V4_PRO_I2V || modelId === CN_CINEMA_MODELS.KLING_V4_FLASH_720P_I2V) {
      return buildKlingV4Payload(modelId, ctx);
    }
    if (modelId === CN_CINEMA_MODELS.KLING_V3_PRO_I2V || modelId === CN_CINEMA_MODELS.KLING_V3_PRO_T2V) {
      return buildKlingV3ProPayload(modelId, ctx);
    }
    return buildKlingPayload(modelId, ctx);
  } catch (err) {
    return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
  }
}
