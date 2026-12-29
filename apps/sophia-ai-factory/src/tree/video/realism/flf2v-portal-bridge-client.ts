/**
 * Wave 126 — First-Last-Frame (`首尾帧 FLF2V`) Portal Bridge Client
 *
 * Wraps commercial BYOK `fal-ai/veo3.1/fast/first-last-frame-to-video` ($0.10/s silent)
 * to smoothly bridge an outgoing KOL A-roll last frame (`first_frame_url`) directly into
 * Frame 0 of the untouched real Headless Chrome SaaS UI (`last_frame_url`).
 *
 * Enforces strict `assertHttpsMediaUrl` SSRF validation on both frame URLs before any
 * external request is dispatched.
 *
 * Layer: tree (reusable domain logic — imports seed + sibling tree/video/realism only)
 * @module tree/video/realism/flf2v-portal-bridge-client
 */

import { success, failure, type Result } from '@/seed/types/result';
import { estimateFalMediaCostCents, estimateFalMediaCostUsd } from '@/seed/config/fal-pricing';
import {
  assertHttpsMediaUrl,
  submitFalQueueJob,
  type FalClientError,
} from './fal-queue-ssrf-client';

export const FAL_VEO31_FAST_FLF2V_MODEL = 'fal-ai/veo3.1/fast/first-last-frame-to-video' as const;

const DEFAULT_FLF2V_PROMPT =
  'Smooth 3D camera push-through transition gliding seamlessly from studio presenter into the crisp real SaaS interface screen, clean physical optics, zero invented text, zero distortion';

export interface Flf2vPortalBridgeRequest {
  readonly apiKey: string;
  readonly firstFrameUrl: string;
  readonly lastFrameUrl: string;
  readonly prompt?: string;
  readonly durationSec?: 4 | 6 | 8;
  readonly aspectRatio?: '16:9' | '9:16';
  readonly userId?: string;
}

export interface Flf2vPortalBridgeResponse {
  readonly jobId: string;
  readonly modelId: typeof FAL_VEO31_FAST_FLF2V_MODEL;
  readonly status: 'QUEUED' | 'IN_PROGRESS' | 'COMPLETED';
  readonly videoUrl?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
  readonly durationSec: 4 | 6 | 8;
  readonly estimatedCostUsd: number;
  readonly estimatedCostCents: number;
}

export async function submitFlf2vPortalBridgeJob(
  params: Flf2vPortalBridgeRequest,
): Promise<Result<Flf2vPortalBridgeResponse, FalClientError>> {
  let safeFirstFrameUrl: string;
  let safeLastFrameUrl: string;
  try {
    safeFirstFrameUrl = assertHttpsMediaUrl(params.firstFrameUrl, 'first_frame_url');
    safeLastFrameUrl = assertHttpsMediaUrl(params.lastFrameUrl, 'last_frame_url');
  } catch (err) {
    return failure({
      code: 'INVALID_MEDIA_URL',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  const durationSec: 4 | 6 | 8 =
    params.durationSec === 6 || params.durationSec === 8 ? params.durationSec : 4;
  const aspectRatio: '16:9' | '9:16' = params.aspectRatio === '9:16' ? '9:16' : '16:9';

  const submitted = await submitFalQueueJob({
    apiKey: params.apiKey,
    modelId: FAL_VEO31_FAST_FLF2V_MODEL,
    payload: {
      first_frame_url: safeFirstFrameUrl,
      last_frame_url: safeLastFrameUrl,
      prompt: (params.prompt?.trim() || DEFAULT_FLF2V_PROMPT).slice(0, 600),
      duration: `${durationSec}s`,
      aspect_ratio: aspectRatio,
      generate_audio: false,
    },
    userId: params.userId,
    skipRtk: true,
  });

  if (!submitted.ok) return submitted;

  const videoUrl = (submitted.value.raw.video as { url?: string } | undefined)?.url;
  return success({
    jobId: submitted.value.requestId,
    modelId: FAL_VEO31_FAST_FLF2V_MODEL,
    status: videoUrl ? 'COMPLETED' : submitted.value.status,
    ...(videoUrl ? { videoUrl } : {}),
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    durationSec,
    estimatedCostUsd: estimateFalMediaCostUsd(FAL_VEO31_FAST_FLF2V_MODEL, durationSec) ?? 0.4,
    estimatedCostCents: estimateFalMediaCostCents(FAL_VEO31_FAST_FLF2V_MODEL, durationSec) ?? 40,
  });
}
