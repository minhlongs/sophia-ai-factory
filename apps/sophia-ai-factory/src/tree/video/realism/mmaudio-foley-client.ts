/**
 * MMAudio v2 Video-to-Audio & Text-to-Audio Foley Client
 *
 * - `fal-ai/mmaudio-v2` (video-to-audio): synthesizes frame-synced subtle foley from silent B-Roll
 *   and returns a muxed `{ video: { url } }` (`videoWithFoleyUrl`) at $0.001/sec ($0.005 / 5s clip).
 * - `fal-ai/mmaudio-v2/text-to-audio`: synthesizes a standalone audio-only foley track returning
 *   `{ audio: { url } }` (`audioUrl`) at $0.001/sec for `-22 dB` FFmpeg mixing under voiceover.
 *
 * Layer: tree (reusable domain logic — imports seed only)
 * @module tree/video/realism/mmaudio-foley-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostCents, estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import {
  assertHttpsMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
  type FalClientError,
} from './fal-queue-ssrf-client';

export const FAL_MMAUDIO_V2_MODEL = 'fal-ai/mmaudio-v2';
export const FAL_MMAUDIO_V2_TEXT_TO_AUDIO_MODEL = 'fal-ai/mmaudio-v2/text-to-audio';
export const DEFAULT_FOLEY_MIX_DB = -22;
const DEFAULT_NEGATIVE_PROMPT = 'speech, talking, human voice, loud music, distortion';

export type MmaudioMode = 'video-to-audio' | 'text-to-audio';

export interface MmaudioFoleyRequest {
  apiKey: string;
  /** Required for `'video-to-audio'` mode (`fal-ai/mmaudio-v2`); omitted for `'text-to-audio'`. */
  videoUrl?: string;
  prompt: string;
  durationSec: number;
  mode?: MmaudioMode;
  negativePrompt?: string;
  userId?: string;
}

export interface MmaudioFoleyResponse {
  jobId: string;
  modelId: string;
  mode: MmaudioMode;
  status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  /** Muxed video with synthesized foley audio returned by `fal-ai/mmaudio-v2` (`video.url`). */
  videoWithFoleyUrl?: string;
  /** Standalone audio-only foley track returned by `fal-ai/mmaudio-v2/text-to-audio` (`audio.url`). */
  audioUrl?: string;
  statusUrl?: string;
  responseUrl?: string;
  recommendedMixDb: number;
  estimatedCostUsd: number;
  estimatedCostCents: number;
}

export async function submitMmaudioFoleyJob(
  params: MmaudioFoleyRequest,
): Promise<Result<MmaudioFoleyResponse, FalClientError>> {
  const mode: MmaudioMode = params.mode ?? (params.videoUrl ? 'video-to-audio' : 'text-to-audio');
  const modelId = mode === 'text-to-audio' ? FAL_MMAUDIO_V2_TEXT_TO_AUDIO_MODEL : FAL_MMAUDIO_V2_MODEL;

  let safeVideoUrl: string | undefined;
  if (mode === 'video-to-audio') {
    if (!params.videoUrl?.trim()) {
      return failure({
        code: 'INVALID_MEDIA_URL',
        message: 'INVALID_MEDIA_URL: videoUrl is required for fal-ai/mmaudio-v2 video-to-audio mode',
      });
    }
    try {
      safeVideoUrl = assertHttpsMediaUrl(params.videoUrl, 'video_url');
    } catch (err) {
      return failure({
        code: 'INVALID_MEDIA_URL',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const durationSec = Math.max(1, Math.min(30, params.durationSec));
  const submitted = await submitFalQueueJob({
    apiKey: params.apiKey,
    modelId,
    payload: {
      ...(safeVideoUrl ? { video_url: safeVideoUrl } : {}),
      prompt: params.prompt.trim(),
      duration: durationSec,
      negative_prompt: params.negativePrompt?.trim() || DEFAULT_NEGATIVE_PROMPT,
    },
    userId: params.userId,
  });

  if (!submitted.ok) return submitted;

  const videoWithFoleyUrl = (submitted.value.raw.video as { url?: string } | undefined)?.url;
  const audioUrl = (submitted.value.raw.audio as { url?: string } | undefined)?.url;
  const hasOutput = Boolean(videoWithFoleyUrl || audioUrl);

  return success({
    jobId: submitted.value.requestId,
    modelId,
    mode,
    status: hasOutput ? 'COMPLETED' : submitted.value.status,
    ...(videoWithFoleyUrl ? { videoWithFoleyUrl } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    recommendedMixDb: DEFAULT_FOLEY_MIX_DB,
    estimatedCostUsd: estimateFalMediaCostUsd(modelId, durationSec) ?? 0.005,
    estimatedCostCents: estimateFalMediaCostCents(modelId, durationSec) ?? 1,
  });
}

export async function pollMmaudioFoleyJob(params: {
  apiKey: string;
  statusUrl: string;
  responseUrl?: string;
  userId?: string;
  maxWaitMs?: number;
  pollIntervalMs?: number;
}): Promise<
  Result<{ videoWithFoleyUrl?: string; audioUrl?: string; raw: Record<string, unknown> }, FalClientError>
> {
  const polled = await pollFalQueueStatus(params);
  if (!polled.ok) return polled;

  const videoWithFoleyUrl = (polled.value.video as { url?: string } | undefined)?.url;
  const audioUrl = (polled.value.audio as { url?: string } | undefined)?.url;
  if (!videoWithFoleyUrl && !audioUrl) {
    return failure({
      code: 'FAL_MISSING_FOLEY_URL',
      message: 'fal.ai MMAudio v2 job completed without video.url or audio.url',
    });
  }

  return success({
    ...(videoWithFoleyUrl ? { videoWithFoleyUrl } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    raw: polled.value,
  });
}
