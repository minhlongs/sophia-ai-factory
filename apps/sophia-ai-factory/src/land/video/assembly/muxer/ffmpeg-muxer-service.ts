/**
 * Core service for FFmpeg video/audio muxing with R2 caching.
 * @module land/video/assembly/muxer/ffmpeg-muxer-service
 */

import { getVideoBucket } from '@/land/video/storage/r2-binding';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError } from '@/seed/types/failure-kind';
import { submitCloudconvertJob, pollCloudconvertJob } from './cloudconvert-client';
import type { MuxVideoAudioParams, MuxVideoAudioResult } from './types';

function buildPublicUrl(ref: { publicBaseUrl: string | null }, key: string): string {
  return ref.publicBaseUrl ? `${ref.publicBaseUrl}/${key}` : key;
}

/** Check R2 idempotency: return existing URL when object exists with size > 0. */
async function checkExistingObject(outputKey: string): Promise<string | null> {
  const ref = await getVideoBucket();
  if (!ref) return null;
  try {
    const head = await ref.bucket.head(outputKey);
    if (head && head.size > 0) {
      logger.info('[FFmpegMuxer] Idempotent hit — returning existing R2 object', {
        outputKey,
        size: head.size,
      });
      return buildPublicUrl(ref, outputKey);
    }
  } catch {
    // head() throws when object does not exist — treat as absent
  }
  return null;
}

/** Stream a validated HTTPS URL directly to R2. Returns the public URL. */
async function downloadAndUploadToR2(
  downloadUrl: string,
  outputKey: string,
): Promise<{ url: string; durationMs: number }> {
  assertSafePublicHttpsUrl(downloadUrl);

  const ref = await getVideoBucket();
  if (!ref) {
    logger.warn('[FFmpegMuxer] VIDEO_BUCKET unavailable — returning Cloudconvert temp URL', { outputKey });
    return { url: downloadUrl, durationMs: 0 };
  }

  if (!shouldAllowRequest('ffmpeg')) {
    throw new Error('[FFmpegMuxer] Circuit breaker open for ffmpeg — too many failures');
  }

  try {
    const fetchRes = await fetchRejectRedirects(downloadUrl, {
      signal: AbortSignal.timeout(60_000),
    });
    if (!fetchRes.ok) {
      await fetchRes.body?.cancel().catch(() => undefined);
      throw new Error(`[FFmpegMuxer] Failed to download muxed mp4: ${fetchRes.status}`);
    }
    if (!fetchRes.body) {
      throw new Error('[FFmpegMuxer] Empty response stream when downloading muxed mp4');
    }

    await ref.bucket.put(outputKey, fetchRes.body, {
      httpMetadata: {
        contentType: 'video/mp4',
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    recordSuccess('ffmpeg');
    logger.info('[FFmpegMuxer] Muxed mp4 streamed to R2', { outputKey });
    return { url: buildPublicUrl(ref, outputKey), durationMs: 0 };
  } catch (err) {
    const kind = classifyError(err);
    recordFailure('ffmpeg', kind);
    throw err;
  }
}

/**
 * Mux a video track + audio track into a single MP4 via Cloudconvert using
 * customer BYOK key (F14: no operator CLOUDCONVERT_API_KEY env fallback).
 */
export async function muxVideoAudio(
  params: MuxVideoAudioParams,
): Promise<MuxVideoAudioResult> {
  const { videoUrl, audioUrl, outputKey } = params;

  // Idempotency check — skip re-muxing if already done
  const existingUrl = await checkExistingObject(outputKey);
  if (existingUrl) {
    return { url: existingUrl, durationMs: 0 };
  }

  const apiKey = params.apiKey?.trim();

  if (!apiKey) {
    logger.error(
      '[FFmpegMuxer] BYOK_REQUIRED: CloudConvert BYOK key not provided — cannot mux audio/video',
      { outputKey },
    );
    throw new Error('[FFmpegMuxer] BYOK_REQUIRED: CloudConvert BYOK API key is required for audio/video muxing.');
  }

  logger.info('[FFmpegMuxer] Submitting Cloudconvert mux job', { outputKey });

  const jobId = await submitCloudconvertJob(apiKey, videoUrl, audioUrl);
  logger.info('[FFmpegMuxer] Cloudconvert job created', { jobId, outputKey });

  const exportTask = await pollCloudconvertJob(apiKey, jobId);
  const muxedUrl = exportTask.result?.files?.[0]?.url;

  if (!muxedUrl) {
    throw new Error(`[FFmpegMuxer] No output URL in Cloudconvert export task for job ${jobId}`);
  }

  logger.info('[FFmpegMuxer] Cloudconvert mux complete — downloading to R2', { jobId, muxedUrl });
  return downloadAndUploadToR2(muxedUrl, outputKey);
}
