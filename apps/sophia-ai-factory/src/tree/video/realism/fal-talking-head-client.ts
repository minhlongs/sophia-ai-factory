/**
 * FAL Portrait-to-Video UGC Talking-Head Client
 *
 * Supports:
 * - Kling AI Avatar v2 PRO (`fal-ai/kling-video/ai-avatar/v2/pro`, $0.115/s — 1080p HD flagship default)
 * - ByteDance OmniHuman v2 (`fal-ai/bytedance/omnihuman/v2`, $0.105/s — primary failover)
 * - Kling AI Avatar v2 Standard (`fal-ai/kling-video/ai-avatar/v2/standard`, $0.056/s — cost_optimized / 3rd-tier failover)
 * - ByteDance OmniHuman v1.5 (`fal-ai/bytedance/omnihuman/v1.5`, $0.14/s — 4th-tier legacy failover)
 *
 * Enables full KOL talking-head channels on a single `FAL_KEY` alone
 * and serves as automatic failover when HeyGen is unavailable.
 *
 * Layer: tree (reusable domain logic — imports seed only)
 * @module tree/video/realism/fal-talking-head-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostCents, estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import type { VideoQualityTier } from '@/seed/ai/video-model-radar-types';
import {
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from './fal-queue-ssrf-client';

export const FAL_KLING_AVATAR_V2_PRO_MODEL = 'fal-ai/kling-video/ai-avatar/v2/pro';
export const FAL_KLING_AVATAR_V2_STANDARD_MODEL = 'fal-ai/kling-video/ai-avatar/v2/standard';
export const FAL_KLING_AVATAR_V2_MODEL = FAL_KLING_AVATAR_V2_PRO_MODEL;
export const FAL_OMNIHUMAN_V2_MODEL = 'fal-ai/bytedance/omnihuman/v2';
export const FAL_OMNIHUMAN_V15_MODEL = 'fal-ai/bytedance/omnihuman/v1.5';

export interface FalTalkingHeadRequest {
  apiKey: string;
  imageUrl: string;
  audioUrl: string;
  prompt?: string;
  durationSec?: number;
  qualityTier?: VideoQualityTier;
  userId?: string;
}

export interface FalTalkingHeadResponse {
  jobId: string;
  modelId: string;
  status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  videoUrl?: string;
  statusUrl?: string;
  responseUrl?: string;
  estimatedCostUsd: number;
  estimatedCostCents: number;
}

export function resolveTalkingHeadModel(qualityTier?: VideoQualityTier): string {
  return qualityTier === 'cost_optimized'
    ? FAL_KLING_AVATAR_V2_STANDARD_MODEL
    : FAL_KLING_AVATAR_V2_PRO_MODEL;
}

function getTalkingHeadFailoverChain(qualityTier?: VideoQualityTier): readonly string[] {
  return qualityTier === 'cost_optimized'
    ? [
        FAL_KLING_AVATAR_V2_STANDARD_MODEL,
        FAL_KLING_AVATAR_V2_PRO_MODEL,
        FAL_OMNIHUMAN_V2_MODEL,
        FAL_OMNIHUMAN_V15_MODEL,
      ]
    : [
        FAL_KLING_AVATAR_V2_PRO_MODEL,
        FAL_OMNIHUMAN_V2_MODEL,
        FAL_KLING_AVATAR_V2_STANDARD_MODEL,
        FAL_OMNIHUMAN_V15_MODEL,
      ];
}

function isNonRetryableError(err: FalClientError): boolean {
  return (
    err.outcomeUncertain === true ||
    err.code === 'UNKNOWN_REMOTE_STATE' ||
    err.statusCode === 400 ||
    err.statusCode === 401 ||
    err.statusCode === 403 ||
    err.statusCode === 422 ||
    err.code === 'CIRCUIT_BREAKER_OPEN' ||
    err.code === 'INVALID_MEDIA_URL' ||
    err.code === 'INVALID_MODEL_ID'
  );
}

export async function submitFalTalkingHeadJob(
  params: FalTalkingHeadRequest & { modelIdOverride?: string },
): Promise<Result<FalTalkingHeadResponse, FalClientError>> {
  let safeImageUrl: string;
  let safeAudioUrl: string;
  try {
    safeImageUrl = assertHttpsMediaUrl(params.imageUrl, 'image_url');
    safeAudioUrl = assertHttpsMediaUrl(params.audioUrl, 'audio_url');
  } catch (err) {
    return failure({
      code: 'INVALID_MEDIA_URL',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  const modelId = params.modelIdOverride ?? resolveTalkingHeadModel(params.qualityTier);
  const durationSec = params.durationSec ?? 4.5;
  const payload: Record<string, unknown> = {
    image_url: safeImageUrl,
    audio_url: safeAudioUrl,
    ...(params.prompt?.trim() ? { prompt: params.prompt.trim() } : {}),
  };

  const submitted = await submitFalQueueJob({
    apiKey: params.apiKey,
    modelId,
    payload,
    userId: params.userId,
  });

  if (!submitted.ok) return submitted;

  const videoUrl = (submitted.value.raw.video as { url?: string } | undefined)?.url;
  return success({
    jobId: submitted.value.requestId,
    modelId,
    status: videoUrl ? 'COMPLETED' : submitted.value.status,
    videoUrl,
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    estimatedCostUsd: estimateFalMediaCostUsd(modelId, durationSec) ?? 0,
    estimatedCostCents: estimateFalMediaCostCents(modelId, durationSec) ?? 0,
  });
}

/**
 * Submit a portrait-to-video UGC talking-head job with 3-tier automatic failover:
 * - Standard: Kling AI Avatar v2 ($0.056/s) -> OmniHuman v2 ($0.105/s) -> OmniHuman v1.5 ($0.14/s)
 * - Premium:  OmniHuman v2 ($0.105/s) -> Kling AI Avatar v2 ($0.056/s) -> OmniHuman v1.5 ($0.14/s)
 */
export async function submitFalTalkingHeadWithFailover(
  params: FalTalkingHeadRequest,
): Promise<Result<FalTalkingHeadResponse, FalClientError>> {
  const chain = getTalkingHeadFailoverChain(params.qualityTier);
  let lastResult: Result<FalTalkingHeadResponse, FalClientError> | null = null;

  for (const modelId of chain) {
    const attempt = await submitFalTalkingHeadJob({ ...params, modelIdOverride: modelId });
    if (attempt.ok || isNonRetryableError(attempt.error)) {
      return attempt;
    }
    lastResult = attempt;
  }

  return (
    lastResult ??
    failure({
      code: 'FAL_TALKING_HEAD_FAILED',
      message: 'All fal.ai talking-head failover tiers failed',
    })
  );
}

export async function pollFalTalkingHeadJob(params: {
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
      message: 'fal.ai talking-head job completed without video.url',
    });
  }

  return success({ videoUrl, raw: polled.value });
}
