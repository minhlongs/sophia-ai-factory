/**
 * Video Storage Service
 *
 * Downloads temporary HeyGen video URLs and uploads them to Cloudflare R2.
 * Falls back to the original HeyGen URL when R2 is unavailable (local dev, test).
 *
 * Bucket binding: VIDEO_BUCKET
 * Key patterns:
 *   campaigns/{campaignId}/{timestamp}.mp4  — campaign flow (default)
 *   videos/{userId}/{videoId}.mp4           — user video cron flow (r2Key override)
 */

import { logger } from '@/seed/utils/logger-utility';
import { getVideoBucket } from './r2-binding';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

export interface VideoStorageResult {
  permanentUrl: string;
  bucket: string;
  path: string;
  sizeBytes: number;
}

export interface StreamUrlToR2Options {
  url: string;
  r2Key: string;
  contentType?: string;
  cacheControl?: string;
  breakerKey?: string;
  timeoutMs?: number;
}

export interface StreamUrlToR2Result {
  uploaded: boolean;
  r2Key: string;
  publicUrl: string | null;
  sizeBytes: number;
}

/**
 * Stream a remote HTTPS media URL directly into Cloudflare R2 without buffering
 * the full MP4 into Worker heap memory (`arrayBuffer()` OOM prevention — F04-gen).
 * Enforces SSRF protection (`assertSafePublicHttpsUrl`) and `redirect: 'manual'` (rejecting 3xx).
 */
export async function streamUrlToR2(
  options: StreamUrlToR2Options,
): Promise<StreamUrlToR2Result> {
  const {
    url,
    r2Key,
    contentType = 'video/mp4',
    cacheControl,
    breakerKey = 'r2',
    timeoutMs = 60_000,
  } = options;

  assertSafePublicHttpsUrl(url);

  const r2 = await getVideoBucket();
  if (!r2) {
    logger.warn('[VideoStorageService] R2 binding unavailable — skipping stream upload', {
      r2Key,
    });
    return { uploaded: false, r2Key, publicUrl: null, sizeBytes: 0 };
  }

  if (!shouldAllowRequest(breakerKey)) {
    throw new Error(`[VideoStorageService] Circuit breaker open for ${breakerKey} — too many failures`);
  }

  try {
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      recordFailure(breakerKey, classifyHttpStatus(response.status));
      throw new Error(`[VideoStorageService] Failed to download media: HTTP ${response.status}`);
    }

    const contentLengthHeader = response.headers.get('content-length');
    const parsedLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : NaN;
    const sizeBytes = Number.isFinite(parsedLength) && parsedLength >= 0 ? parsedLength : 0;

    if (!response.body) {
      throw new Error('[VideoStorageService] Upstream response has no readable body stream');
    }

    const putResult = await r2.bucket.put(r2Key, response.body, {
      httpMetadata: {
        contentType,
        ...(cacheControl ? { cacheControl } : {}),
      },
    });
    recordSuccess(breakerKey);

    const finalSize = putResult?.size ?? sizeBytes;
    const base = r2.publicBaseUrl?.replace(/\/$/, '') ?? null;
    const publicUrl = base ? `${base}/${r2Key}` : null;

    return {
      uploaded: true,
      r2Key,
      publicUrl,
      sizeBytes: finalSize,
    };
  } catch (err) {
    if (!(err instanceof Error && err.message.startsWith('[VideoStorageService] Failed to download media:'))) {
      recordFailure(breakerKey, classifyError(err));
    }
    throw err;
  }
}

/**
 * Download a video from a HeyGen temporary URL and stream-upload it to R2.
 * If the R2 binding is unavailable, falls back to returning the original HeyGen URL
 * so the campaign is never blocked.
 *
 * @param heygenUrl  - Temporary HeyGen CDN URL to download
 * @param campaignId - Campaign ID (used to build key when r2Key not supplied)
 * @param r2Key      - Optional explicit R2 object key (e.g. "videos/{userId}/{videoId}.mp4")
 */
export async function downloadAndStore(
  heygenUrl: string,
  campaignId: string,
  r2Key?: string,
): Promise<VideoStorageResult> {
  const key = r2Key ?? `campaigns/${campaignId}/${Date.now()}.mp4`;

  const result = await streamUrlToR2({
    url: heygenUrl,
    r2Key: key,
    contentType: 'video/mp4',
    breakerKey: 'r2',
  });

  if (!result.uploaded) {
    return { permanentUrl: heygenUrl, bucket: 'none', path: '', sizeBytes: 0 };
  }

  const permanentUrl = result.publicUrl ?? heygenUrl;
  logger.info('[VideoStorageService] Video streamed to R2', {
    campaignId,
    key,
    sizeBytes: result.sizeBytes,
    usingPublicUrl: result.publicUrl !== null,
  });

  return {
    permanentUrl,
    bucket: 'VIDEO_BUCKET',
    path: key,
    sizeBytes: result.sizeBytes,
  };
}
