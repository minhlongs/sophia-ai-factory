/**
 * Types, model constants & shared validation helpers for Veo 3.1 Continuity Client.
 * @module tree/video/flow-continuity/veo31-ingredients-types
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostCents, estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  assertHttpsMediaUrl,
  type FalClientError,
  type FalQueueSubmitResult,
} from '@/tree/video/realism/fal-queue-ssrf-client';

export const VEO31_REFERENCE_TO_VIDEO_MODEL = 'fal-ai/veo3.1/reference-to-video';
export const VEO31_FIRST_LAST_FRAME_MODEL = 'fal-ai/veo3.1/first-last-frame-to-video';
export const VEO31_EXTEND_VIDEO_MODEL = 'fal-ai/veo3.1/extend-video';
export const VEO31_FAST_IMAGE_TO_VIDEO_MODEL = 'fal-ai/veo3.1/fast/image-to-video';

export type Veo31AspectRatio = '9:16' | '16:9';
export type Veo31Resolution = '720p' | '1080p' | '4k';

export interface Veo31IngredientsClipParams {
  readonly apiKey: string;
  readonly ingredientsImageUrls: readonly string[];
  readonly prompt: string;
  readonly aspectRatio: Veo31AspectRatio;
  readonly durationSec?: number;
  readonly resolution?: Veo31Resolution;
  readonly generateAudio?: boolean;
  readonly userId?: string;
}

export interface Veo31FirstLastFrameClipParams {
  readonly apiKey: string;
  readonly firstFrameUrl: string;
  readonly lastFrameUrl: string;
  readonly prompt: string;
  readonly aspectRatio?: Veo31AspectRatio;
  readonly durationSec?: number;
  readonly resolution?: Veo31Resolution;
  readonly generateAudio?: boolean;
  readonly negativePrompt?: string;
  readonly userId?: string;
}

export interface Veo31ExtendClipParams {
  readonly apiKey: string;
  readonly videoUrl: string;
  readonly prompt: string;
  readonly aspectRatio?: Veo31AspectRatio;
  readonly generateAudio?: boolean;
  readonly negativePrompt?: string;
  readonly userId?: string;
}

export interface Veo31ContinuityClipResult {
  readonly jobId: string;
  readonly modelId: string;
  readonly status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly videoUrl?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
  readonly usedFallback: boolean;
  readonly estimatedCostUsd: number;
  readonly estimatedCostCents: number;
}

export function assertSafeMediaUrl(rawUrl: string, label: string): string {
  return assertSafePublicHttpsUrl(assertHttpsMediaUrl(rawUrl, label)).toString();
}

export function normalizeClipDuration(durationSec?: number): { label: '4s' | '6s' | '8s'; seconds: number } {
  if (durationSec !== undefined && durationSec <= 4) return { label: '4s', seconds: 4 };
  if (durationSec !== undefined && durationSec <= 6) return { label: '6s', seconds: 6 };
  return { label: '8s', seconds: 8 };
}

export function isFailoverEligible(error: FalClientError): boolean {
  return error.statusCode === 422 || (error.statusCode !== undefined && error.statusCode >= 500);
}

export function validateBaseInputs(
  apiKey: string,
  rawPrompt: string,
): Result<{ apiKey: string; prompt: string }, FalClientError> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) return failure({ code: 'INVALID_API_KEY', message: 'fal.ai API key must be non-empty' });
  const prompt = rawPrompt.trim();
  if (!prompt) return failure({ code: 'INVALID_PROMPT', message: 'Veo 3.1 prompt must be non-empty' });
  return success({ apiKey: cleanKey, prompt });
}

export function toClipResult(
  submitted: FalQueueSubmitResult,
  modelId: string,
  durationSec: number,
  generateAudio: boolean,
  usedFallback: boolean,
): Result<Veo31ContinuityClipResult, FalClientError> {
  const rawVideoUrl = (submitted.raw.video as { url?: string } | undefined)?.url;
  let videoUrl: string | undefined;
  if (rawVideoUrl !== undefined) {
    try {
      videoUrl = assertSafeMediaUrl(rawVideoUrl, 'output_video_url');
    } catch (err) {
      return failure({ code: 'INVALID_MEDIA_URL', message: err instanceof Error ? err.message : String(err) });
    }
  }
  const opts = { withAudio: generateAudio };
  return success({
    jobId: submitted.requestId,
    modelId,
    status: videoUrl ? 'COMPLETED' : submitted.status,
    videoUrl,
    statusUrl: submitted.statusUrl,
    responseUrl: submitted.responseUrl,
    usedFallback,
    estimatedCostUsd: estimateFalMediaCostUsd(modelId, durationSec, opts) ?? 0,
    estimatedCostCents: estimateFalMediaCostCents(modelId, durationSec, opts) ?? 0,
  });
}
