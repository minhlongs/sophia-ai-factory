/**
 * Google Flow Ingredients & Continuity Veo 3.1 Client (fal.ai BYOK).
 *
 * Implements live-verified fal.ai OpenAPI contracts:
 * - `fal-ai/veo3.1/reference-to-video` (1-3 `image_urls`, `duration: "8s"`, failover to `fast/image-to-video`)
 * - `fal-ai/veo3.1/first-last-frame-to-video` (`first_frame_url` -> `last_frame_url`, `9:16`, `1080p`)
 * - `fal-ai/veo3.1/extend-video` (`video_url`, `duration: "7s"`, `resolution: "720p"`, `9:16`)
 *
 * Layer: tree (imports seed + sibling tree/video/realism only)
 * @module tree/video/flow-continuity/veo31-ingredients-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import {
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  VEO31_EXTEND_VIDEO_MODEL,
  VEO31_FAST_IMAGE_TO_VIDEO_MODEL,
  VEO31_FIRST_LAST_FRAME_MODEL,
  VEO31_REFERENCE_TO_VIDEO_MODEL,
  assertSafeMediaUrl,
  isFailoverEligible,
  normalizeClipDuration,
  toClipResult,
  validateBaseInputs,
  type Veo31ContinuityClipResult,
  type Veo31ExtendClipParams,
  type Veo31FirstLastFrameClipParams,
  type Veo31IngredientsClipParams,
} from './veo31-ingredients-types';

/**
 * Submit a multi-ingredient character/scene-locked Veo 3.1 clip via `reference-to-video`.
 * Fails over to `veo3.1/fast/image-to-video` anchored on `ingredientsImageUrls[0]` on HTTP 422/5xx.
 */
export async function submitVeo31IngredientsClip(
  params: Veo31IngredientsClipParams,
): Promise<Result<Veo31ContinuityClipResult, FalClientError>> {
  const base = validateBaseInputs(params.apiKey, params.prompt);
  if (!base.ok) return base;
  if (params.ingredientsImageUrls.length < 1 || params.ingredientsImageUrls.length > 3) {
    return failure({
      code: 'INVALID_INGREDIENTS',
      message: 'ingredientsImageUrls must contain between 1 and 3 HTTPS image URLs',
    });
  }

  let safeUrls: string[];
  try {
    safeUrls = params.ingredientsImageUrls.map((url, idx) =>
      assertSafeMediaUrl(url, `ingredientsImageUrls[${idx}]`),
    );
  } catch (err) {
    return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
  }

  const { apiKey, prompt } = base.value;
  const generateAudio = params.generateAudio ?? false;
  const resolution = params.resolution ?? '1080p';
  const primary = await submitFalQueueJob({
    apiKey,
    modelId: VEO31_REFERENCE_TO_VIDEO_MODEL,
    payload: { prompt, image_urls: safeUrls, aspect_ratio: params.aspectRatio, duration: '8s', resolution, generate_audio: generateAudio },
    userId: params.userId,
  });

  if (primary.ok) return toClipResult(primary.value, VEO31_REFERENCE_TO_VIDEO_MODEL, 8, generateAudio, false);
  if (!isFailoverEligible(primary.error)) return primary;

  const fallbackDuration = normalizeClipDuration(params.durationSec);
  const fallback = await submitFalQueueJob({
    apiKey,
    modelId: VEO31_FAST_IMAGE_TO_VIDEO_MODEL,
    payload: { prompt, image_url: safeUrls[0], aspect_ratio: params.aspectRatio, duration: fallbackDuration.label, resolution, generate_audio: generateAudio },
    userId: params.userId,
  });
  return fallback.ok
    ? toClipResult(fallback.value, VEO31_FAST_IMAGE_TO_VIDEO_MODEL, fallbackDuration.seconds, generateAudio, true)
    : fallback;
}

/** Bridge an exact start frame to an exact end frame via `fal-ai/veo3.1/first-last-frame-to-video`. */
export async function submitVeo31FirstLastFrameClip(
  params: Veo31FirstLastFrameClipParams,
): Promise<Result<Veo31ContinuityClipResult, FalClientError>> {
  const base = validateBaseInputs(params.apiKey, params.prompt);
  if (!base.ok) return base;

  let firstFrameUrl: string;
  let lastFrameUrl: string;
  try {
    firstFrameUrl = assertSafeMediaUrl(params.firstFrameUrl, 'first_frame_url');
    lastFrameUrl = assertSafeMediaUrl(params.lastFrameUrl, 'last_frame_url');
  } catch (err) {
    return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
  }

  const duration = normalizeClipDuration(params.durationSec);
  const generateAudio = params.generateAudio ?? false;
  const submitted = await submitFalQueueJob({
    apiKey: base.value.apiKey,
    modelId: VEO31_FIRST_LAST_FRAME_MODEL,
    payload: {
      prompt: base.value.prompt,
      first_frame_url: firstFrameUrl,
      last_frame_url: lastFrameUrl,
      aspect_ratio: params.aspectRatio ?? '9:16',
      duration: duration.label,
      resolution: params.resolution ?? '1080p',
      generate_audio: generateAudio,
      ...(params.negativePrompt?.trim() ? { negative_prompt: params.negativePrompt.trim() } : {}),
    },
    userId: params.userId,
  });
  return submitted.ok
    ? toClipResult(submitted.value, VEO31_FIRST_LAST_FRAME_MODEL, duration.seconds, generateAudio, false)
    : submitted;
}

/** Extend a base Veo clip (`duration: "7s"`, `resolution: "720p"`, `9:16`) for SceneBuilder continuation. */
export async function submitVeo31ExtendClip(
  params: Veo31ExtendClipParams,
): Promise<Result<Veo31ContinuityClipResult, FalClientError>> {
  const base = validateBaseInputs(params.apiKey, params.prompt);
  if (!base.ok) return base;

  let safeVideoUrl: string;
  try {
    safeVideoUrl = assertSafeMediaUrl(params.videoUrl, 'video_url');
  } catch (err) {
    return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
  }

  const generateAudio = params.generateAudio ?? false;
  const submitted = await submitFalQueueJob({
    apiKey: base.value.apiKey,
    modelId: VEO31_EXTEND_VIDEO_MODEL,
    payload: {
      prompt: base.value.prompt,
      video_url: safeVideoUrl,
      aspect_ratio: params.aspectRatio ?? '9:16',
      duration: '7s',
      resolution: '720p',
      generate_audio: generateAudio,
      ...(params.negativePrompt?.trim() ? { negative_prompt: params.negativePrompt.trim() } : {}),
    },
    userId: params.userId,
  });
  return submitted.ok
    ? toClipResult(submitted.value, VEO31_EXTEND_VIDEO_MODEL, 7, generateAudio, false)
    : submitted;
}

export async function pollVeo31ContinuityClip(params: {
  readonly apiKey: string;
  readonly statusUrl: string;
  readonly responseUrl?: string;
  readonly userId?: string;
  readonly maxWaitMs?: number;
  readonly pollIntervalMs?: number;
}): Promise<Result<{ videoUrl: string; raw: Record<string, unknown> }, FalClientError>> {
  if (!params.apiKey.trim()) return failure({ code: 'INVALID_API_KEY', message: 'fal.ai API key must be non-empty' });
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) return polled;

  const rawVideoUrl = (polled.value.video as { url?: string } | undefined)?.url;
  if (!rawVideoUrl) return failure({ code: 'MISSING_VIDEO_URL', message: 'fal.ai Veo 3.1 response missing video.url' });

  try {
    return success({ videoUrl: assertSafeMediaUrl(rawVideoUrl, 'output_video_url'), raw: polled.value });
  } catch (err) {
    return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
  }
}
