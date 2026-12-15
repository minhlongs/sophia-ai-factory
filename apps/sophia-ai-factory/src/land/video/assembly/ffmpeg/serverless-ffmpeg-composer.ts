/**
 * @module land/video/assembly/ffmpeg/serverless-ffmpeg-composer
 * Serverless FFmpeg composition via fal.ai using tenant BYOK key.
 * Resolves public HTTPS URLs, polls async fal.ai queue until COMPLETED,
 * and streams the resulting physical MP4 directly into R2 (F10).
 */

import { getVideoBucket, tenantScopedKey } from '@/land/video/storage/r2-binding';
import { streamUrlToR2 } from '@/land/video/storage/video-storage-service';
import { recordCost } from '@/land/video/templates/cost-ledger';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import type { ComposeInput, ComposeResult } from './types';

const FAL_COMPOSE_ENDPOINT = 'https://queue.fal.run/fal-ai/ffmpeg-api/compose';
const MIN_MP4_SIZE_BYTES = 100_000;
const FAL_POLL_MAX_ATTEMPTS = 25;
const FAL_POLL_INTERVAL_MS = 2_000;

function assertSafeFalQueueUrl(rawUrl: string): string {
  const parsed = assertSafePublicHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  const isFalHost = host === 'queue.fal.run' || host.endsWith('.fal.run') || host.endsWith('.fal.ai');
  if (!isFalHost) {
    throw new Error(`[ServerlessComposer] Refusing to send fal.ai credentials to untrusted host: ${host}`);
  }
  return parsed.toString();
}

interface FalQueueSubmitResponse {
  request_id?: string;
  status?: string;
  status_url?: string;
  response_url?: string;
  video_url?: string;
  video?: { url?: string };
  output?: { video_url?: string; url?: string };
}

interface FalQueueStatusResponse {
  status?: string;
  error?: string;
  response_url?: string;
}

function resolvePublicMediaUrl(keyOrUrl: string, publicBaseUrl: string | null): string {
  const trimmed = keyOrUrl.trim();
  if (trimmed.startsWith('https://')) {
    return assertSafePublicHttpsUrl(trimmed).toString();
  }
  const envBase =
    publicBaseUrl ??
    process.env.R2_PUBLIC_BASE_URL ??
    (process.env.R2_PUBLIC_HOSTNAME ? `https://${process.env.R2_PUBLIC_HOSTNAME}` : null);
  const normalizedBase = envBase?.trim().replace(/\/$/, '') ?? null;
  if (!normalizedBase) {
    throw new Error(
      `[ServerlessComposer] Cannot resolve public HTTPS URL for R2 key "${trimmed}": R2_PUBLIC_BASE_URL / R2_PUBLIC_HOSTNAME not configured`,
    );
  }
  const normalizedKey = trimmed.replace(/^\/+/, '');
  return assertSafePublicHttpsUrl(`${normalizedBase}/${normalizedKey}`).toString();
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

async function fetchCompletedFalVideoUrl(responseUrl: string, falApiKey: string): Promise<string> {
  const safeResponseUrl = assertSafeFalQueueUrl(responseUrl);
  const finalRes = await fetchRejectRedirects(safeResponseUrl, {
    headers: { Authorization: `Key ${falApiKey}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!finalRes.ok) {
    await finalRes.body?.cancel().catch(() => undefined);
    throw new Error(`[ServerlessComposer] fal.ai result fetch failed: ${finalRes.status}`);
  }
  const resultBody = (await finalRes.json()) as FalQueueSubmitResponse;
  const videoUrl = extractOutputVideoUrl(resultBody);
  if (!videoUrl) {
    throw new Error('[ServerlessComposer] fal.ai completed response missing video_url');
  }
  return videoUrl;
}

async function pollFalQueueForVideoUrl(
  submitData: FalQueueSubmitResponse,
  falApiKey: string,
): Promise<string> {
  const immediateUrl = extractOutputVideoUrl(submitData);
  if (immediateUrl) return immediateUrl;

  if (!submitData.status_url || !submitData.response_url) {
    throw new Error('[ServerlessComposer] fal.ai queue response missing status_url/response_url');
  }

  const statusUrl = assertSafeFalQueueUrl(submitData.status_url);
  let responseUrl = assertSafeFalQueueUrl(submitData.response_url);

  for (let attempt = 0; attempt < FAL_POLL_MAX_ATTEMPTS; attempt++) {
    const statusRes = await fetchRejectRedirects(statusUrl, {
      headers: { Authorization: `Key ${falApiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!statusRes.ok) {
      await statusRes.body?.cancel().catch(() => undefined);
      throw new Error(`[ServerlessComposer] fal.ai status poll failed: ${statusRes.status}`);
    }
    const statusBody = (await statusRes.json()) as FalQueueStatusResponse;
    if (statusBody.response_url) {
      responseUrl = assertSafeFalQueueUrl(statusBody.response_url);
    }
    if (statusBody.status === 'COMPLETED') {
      return fetchCompletedFalVideoUrl(responseUrl, falApiKey);
    }
    if (statusBody.status === 'FAILED' || statusBody.status === 'CANCELED') {
      throw new Error(
        `[ServerlessComposer] fal.ai compose job failed: ${statusBody.error ?? statusBody.status}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, FAL_POLL_INTERVAL_MS));
  }

  throw new Error(`[ServerlessComposer] fal.ai compose job timed out after ${FAL_POLL_MAX_ATTEMPTS} polls`);
}

export async function composeServerlessVideo(
  input: ComposeInput,
  falApiKey?: string | null,
): Promise<ComposeResult> {
  const { jobId, tenantId } = input;
  const finalR2Key = tenantScopedKey(tenantId, jobId, 'final.mp4');

  if (!falApiKey) {
    logger.warn('[ServerlessComposer] falApiKey missing -- skipping external compose', { jobId });
    return { finalR2Key, costUsd: 0, degraded: true };
  }

  const breakerKey = 'fal-ffmpeg-compose';
  if (!shouldAllowRequest(breakerKey)) {
    throw new Error('[ServerlessComposer] Circuit breaker open for fal-ffmpeg-compose');
  }

  let failureRecorded = false;
  try {
    const ref = await getVideoBucket();
    const publicBaseUrl = ref?.publicBaseUrl ?? null;
    const visualUrl = resolvePublicMediaUrl(input.visualR2Key, publicBaseUrl);
    const audioUrl = input.audioR2Key
      ? resolvePublicMediaUrl(input.audioR2Key, publicBaseUrl)
      : undefined;

    const res = await fetchRejectRedirects(FAL_COMPOSE_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        visual_url: visualUrl,
        audio_url: audioUrl,
        watermark: input.watermark?.text,
      }),
      signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      recordFailure(breakerKey, classifyHttpStatus(res.status));
      failureRecorded = true;
      throw new Error(`[ServerlessComposer] fal.ai compose failed: ${res.status}`);
    }

    const submitData = (await res.json()) as FalQueueSubmitResponse;
    const outputVideoUrl = await pollFalQueueForVideoUrl(submitData, falApiKey);
    recordSuccess(breakerKey);
    failureRecorded = true; // Downstream R2 stream uses its own 'r2' breaker.

    const streamed = await streamUrlToR2({
      url: outputVideoUrl,
      r2Key: finalR2Key,
      contentType: 'video/mp4',
      cacheControl: 'public, max-age=31536000, immutable',
      breakerKey: 'r2',
    });

    if (streamed.uploaded && streamed.sizeBytes > 0 && streamed.sizeBytes < MIN_MP4_SIZE_BYTES) {
      logger.warn('[ServerlessComposer] Warning: received payload below expected MP4 threshold', {
        byteLength: streamed.sizeBytes,
      });
    }

    if (streamed.uploaded) {
      logger.info('[ServerlessComposer] Physical MP4 streamed to R2', {
        jobId,
        finalR2Key,
        sizeBytes: streamed.sizeBytes,
      });
    }

    await recordCost({ jobId, stage: 'compose', provider: 'fal-serverless-ffmpeg', units: 1, costUsd: 0.01 });
    return { finalR2Key, costUsd: 0.01, degraded: false };
  } catch (err) {
    if (!failureRecorded) {
      recordFailure(breakerKey, classifyError(err));
    }
    throw err;
  }
}
