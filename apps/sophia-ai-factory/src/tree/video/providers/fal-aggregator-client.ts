/**
 * @module tree/video/providers/fal-aggregator-client
 * Unified client for fal.ai 2026-2027 video generation (Veo 3.1 Fast I2V/T2V,
 * Kling AI Avatar v2, OmniHuman v1.5, Kling v2.1 Master, Wan 2.2 A14B) & serverless FFmpeg compose.
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import type { VideoGenerationJobRequest, VideoGenerationJobResponse } from '@/seed/ai/video-model-radar-types';
import {
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  FAL_KLING_AVATAR_V2_STANDARD_MODEL,
  FAL_OMNIHUMAN_V2_MODEL,
  FAL_OMNIHUMAN_V15_MODEL,
} from '@/tree/video/realism';
import {
  compressPromptForFalModality,
  snapKlingDurationRtk,
  snapVeoDurationRtk,
} from '@/tree/video/fal-rtk';

const VEO31_FAST_MODEL = 'fal-ai/veo3.1/fast';
const VEO31_FAST_I2V_MODEL = 'fal-ai/veo3.1/fast/image-to-video';
const WAN22_T2V_MODEL = 'fal-ai/wan/v2.2-a14b/text-to-video';
const WAN22_I2V_MODEL = 'fal-ai/wan/v2.2-a14b/image-to-video';
const TALKING_HEAD_MODELS = new Set([
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  FAL_KLING_AVATAR_V2_STANDARD_MODEL,
  FAL_OMNIHUMAN_V2_MODEL,
  FAL_OMNIHUMAN_V15_MODEL,
]);

export function snapVeoDurationSec(durationSec: number): 4 | 6 | 8 {
  return snapVeoDurationRtk(durationSec);
}

export function snapKlingDurationSec(durationSec: number): 5 | 10 {
  return snapKlingDurationRtk(durationSec);
}

function isWan22Model(modelId: string): boolean {
  return modelId.startsWith('fal-ai/wan/v2.2-a14b/') || modelId.startsWith('fal-ai/wan-v2.2-a14b/');
}

function isKlingT2vModel(modelId: string): boolean {
  return modelId.startsWith('fal-ai/kling-video/v2.');
}

interface BuiltFalJob {
  effectiveModelId: string;
  payload: Record<string, unknown>;
  billedDurationSec: number;
}

function buildVeoPayload(modelId: string, request: VideoGenerationJobRequest, safeImageUrl?: string): BuiltFalJob {
  const snapped = snapVeoDurationSec(request.durationSec);
  const effectiveModelId = modelId === VEO31_FAST_MODEL && safeImageUrl ? VEO31_FAST_I2V_MODEL : modelId;
  const aspectRatio = request.aspectRatio === '1:1' ? '9:16' : request.aspectRatio;
  const prompt = compressPromptForFalModality(request.prompt, 'cinema_video').prompt || request.prompt;

  return {
    effectiveModelId,
    billedDurationSec: snapped,
    payload: {
      prompt,
      aspect_ratio: aspectRatio,
      duration: `${snapped}s`,
      resolution: '1080p',
      generate_audio: request.generateAudio ?? false,
      ...(safeImageUrl ? { image_url: safeImageUrl } : {}),
    },
  };
}

function buildTalkingHeadJob(modelId: string, request: VideoGenerationJobRequest): BuiltFalJob {
  const safeImageUrl = request.imageUrl ? assertHttpsMediaUrl(request.imageUrl, 'image_url') : undefined;
  const safeAudioUrl = request.audioUrl ? assertHttpsMediaUrl(request.audioUrl, 'audio_url') : undefined;
  if (!safeImageUrl || !safeAudioUrl) {
    throw new Error('INVALID_MEDIA_URL: talking-head models require both https:// imageUrl and audioUrl');
  }
  const cleanPrompt = request.prompt.trim()
    ? compressPromptForFalModality(request.prompt, 'talking_head').prompt
    : '';
  return {
    effectiveModelId: modelId,
    billedDurationSec: request.durationSec,
    payload: {
      image_url: safeImageUrl,
      audio_url: safeAudioUrl,
      ...(cleanPrompt ? { prompt: cleanPrompt } : {}),
    },
  };
}

function buildFalJobPayload(modelId: string, request: VideoGenerationJobRequest): BuiltFalJob {
  if (TALKING_HEAD_MODELS.has(modelId)) {
    return buildTalkingHeadJob(modelId, request);
  }

  const safeImageUrl = request.imageUrl ? assertHttpsMediaUrl(request.imageUrl, 'image_url') : undefined;
  const imageField = safeImageUrl ? { image_url: safeImageUrl } : {};

  if (modelId.startsWith('fal-ai/veo3')) {
    return buildVeoPayload(modelId, request, safeImageUrl);
  }

  const prompt = compressPromptForFalModality(request.prompt, 'cinema_video').prompt || request.prompt;

  if (isWan22Model(modelId)) {
    return {
      effectiveModelId: safeImageUrl ? WAN22_I2V_MODEL : WAN22_T2V_MODEL,
      billedDurationSec: request.durationSec,
      payload: { prompt, aspect_ratio: request.aspectRatio, ...imageField },
    };
  }

  if (isKlingT2vModel(modelId)) {
    const snapped = snapKlingDurationSec(request.durationSec);
    return {
      effectiveModelId: modelId,
      billedDurationSec: snapped,
      payload: { prompt, aspect_ratio: request.aspectRatio, duration: String(snapped), ...imageField },
    };
  }

  return {
    effectiveModelId: modelId,
    billedDurationSec: request.durationSec,
    payload: { prompt, aspect_ratio: request.aspectRatio, duration: request.durationSec, ...imageField },
  };
}

export async function submitFalVideoJob(
  apiKey: string,
  modelId: string,
  request: VideoGenerationJobRequest,
): Promise<Result<VideoGenerationJobResponse, { code: string; message: string }>> {
  let built: BuiltFalJob;
  try {
    built = buildFalJobPayload(modelId, request);
  } catch (err) {
    return failure({
      code: 'INVALID_MEDIA_URL',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  const submitted = await submitFalQueueJob({
    apiKey,
    modelId: built.effectiveModelId,
    payload: built.payload,
    userId: request.userId,
  });

  if (!submitted.ok) {
    return failure({ code: submitted.error.code, message: submitted.error.message });
  }

  const videoUrl = (submitted.value.raw.video as { url?: string } | undefined)?.url;
  const estimatedCostUsd =
    estimateFalMediaCostUsd(built.effectiveModelId, built.billedDurationSec, {
      withAudio: request.generateAudio === true,
    }) ?? Math.round(built.billedDurationSec * 0.045 * 1000) / 1000;

  return success({
    jobId: submitted.value.requestId,
    aggregator: 'fal-ai',
    modelId: built.effectiveModelId,
    status: videoUrl ? 'COMPLETED' : submitted.value.status,
    videoUrl,
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    estimatedCostUsd,
  });
}

export async function pollFalVideoJob(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<Result<{ videoUrl: string; raw: Record<string, unknown> }, { code: string; message: string }>> {
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) {
    return failure({ code: polled.error.code, message: polled.error.message });
  }

  const videoUrl = (polled.value.video as { url?: string } | undefined)?.url;
  if (!videoUrl) {
    return failure({ code: 'FAL_MISSING_VIDEO_URL', message: 'fal.ai completed job without video.url' });
  }

  return success({ videoUrl, raw: polled.value });
}
