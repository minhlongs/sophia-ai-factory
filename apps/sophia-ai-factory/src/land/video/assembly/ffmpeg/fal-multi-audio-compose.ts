/**
 * 3-Bus Commercial Multi-Audio Video Mixer (`fal-ai/ffmpeg-api/compose`).
 *
 * Mixes a merged primary video clip with 0 dB voiceover narration, optional
 * instrumental BGM bed, and optional transition SFX via SSRF-guarded
 * `buildFalMultiAudioComposeTracks`.
 *
 * Layer: land (imports seed + tree only)
 * @module land/video/assembly/ffmpeg/fal-multi-audio-compose
 */

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import {
  buildFalMultiAudioComposeTracks,
  type ComposeSegmentInput,
} from '@/tree/video/commercial-spine/commercial-soundscape-planner';
import type { FalComposeSubmitOutcome } from './serverless-ffmpeg-composer';

const FAL_COMPOSE_ENDPOINT = 'https://queue.fal.run/fal-ai/ffmpeg-api/compose';
const FAL_COMPOSE_BREAKER_KEY = 'fal-ffmpeg-compose';
const DEFAULT_MIX_DURATION_SEC = 24;

interface FalQueueSubmitResponse {
  status_url?: string;
  response_url?: string;
  video_url?: string;
  video?: { url?: string };
  output?: { video_url?: string; url?: string };
}

export interface SubmitFalMultiAudioVideoMixParams {
  readonly videoUrl: string;
  readonly voiceoverUrl: string;
  readonly totalDurationSec: number;
  readonly apiKey: string;
  readonly userId?: string;
  readonly bgmUrl?: string;
  readonly transitionSfxUrls?: readonly ComposeSegmentInput[];
}

function assertSafeFalQueueUrl(rawUrl: string): string {
  const parsed = assertSafePublicHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (host !== 'queue.fal.run' && !host.endsWith('.fal.run') && !host.endsWith('.fal.ai')) {
    throw new Error(`[MultiAudioCompose] Refusing to send fal.ai credentials to untrusted host: ${host}`);
  }
  return parsed.toString();
}

function extractOutputVideoUrl(payload: FalQueueSubmitResponse): string | null {
  return (
    payload.video_url ??
    payload.video?.url ??
    payload.output?.video_url ??
    payload.output?.url ??
    null
  );
}

/**
 * Submits a multi-track `fal-ai/ffmpeg-api/compose` job combining primary video,
 * voiceover audio, optional instrumental BGM bed, and optional transition SFX.
 * Gracefully returns `{ kind: 'degraded', reason }` instead of throwing.
 */
export async function submitFalMultiAudioVideoMixJob(
  params: SubmitFalMultiAudioVideoMixParams,
): Promise<FalComposeSubmitOutcome> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) return { kind: 'degraded', reason: 'FAL_API_KEY_MISSING' };
  const breakerRef = params.userId?.trim() || undefined;
  if (!shouldAllowRequest(FAL_COMPOSE_BREAKER_KEY, breakerRef)) {
    return { kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' };
  }

  const clampedDurationSec =
    Number.isFinite(params.totalDurationSec) && params.totalDurationSec > 0
      ? Math.min(Math.max(params.totalDurationSec, 2), 180)
      : DEFAULT_MIX_DURATION_SEC;
  const totalDurationMs = Math.round(clampedDurationSec * 1000);

  let payload: ReturnType<typeof buildFalMultiAudioComposeTracks>;
  try {
    payload = buildFalMultiAudioComposeTracks({
      visualSegments: [{ url: params.videoUrl, timestampMs: 0, durationMs: totalDurationMs }],
      voiceoverUrl: params.voiceoverUrl,
      totalDurationMs,
      ...(params.bgmUrl?.trim() ? { bgmUrl: params.bgmUrl.trim() } : {}),
      ...(params.transitionSfxUrls?.length ? { transitionSfxUrls: params.transitionSfxUrls } : {}),
    });
  } catch {
    return { kind: 'degraded', reason: 'MULTI_AUDIO_COMPOSE_TRACKS_INVALID' };
  }

  let res: Response;
  try {
    res = await fetchRejectRedirects(FAL_COMPOSE_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    recordFailure(FAL_COMPOSE_BREAKER_KEY, classifyError(err), breakerRef);
    return { kind: 'degraded', reason: 'FAL_SUBMIT_NETWORK_ERROR' };
  }

  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    recordFailure(FAL_COMPOSE_BREAKER_KEY, classifyHttpStatus(res.status), breakerRef);
    return { kind: 'degraded', reason: `FAL_SUBMIT_HTTP_${res.status}` };
  }

  let submitData: FalQueueSubmitResponse;
  try {
    submitData = (await res.json()) as FalQueueSubmitResponse;
  } catch {
    recordFailure(FAL_COMPOSE_BREAKER_KEY, classifyHttpStatus(502), breakerRef);
    return { kind: 'degraded', reason: 'FAL_RESPONSE_PARSE_ERROR' };
  }

  const immediateUrl = extractOutputVideoUrl(submitData);
  if (immediateUrl) {
    try {
      const safeImmediateUrl = assertSafePublicHttpsUrl(immediateUrl).toString();
      recordSuccess(FAL_COMPOSE_BREAKER_KEY, breakerRef);
      return { kind: 'completed', outputVideoUrl: safeImmediateUrl };
    } catch {
      return { kind: 'degraded', reason: 'FAL_OUTPUT_URL_UNTRUSTED' };
    }
  }
  if (!submitData.status_url || !submitData.response_url) {
    return { kind: 'degraded', reason: 'FAL_QUEUE_URLS_MISSING' };
  }

  try {
    return {
      kind: 'queued',
      statusUrl: assertSafeFalQueueUrl(submitData.status_url),
      responseUrl: assertSafeFalQueueUrl(submitData.response_url),
    };
  } catch {
    return { kind: 'degraded', reason: 'FAL_QUEUE_URL_UNTRUSTED' };
  }
}
