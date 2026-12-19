/**
 * R2 storage upload and circuit-breaker protected download helpers for video generation.
 * @module forest/inngest/functions/video-generate-storage
 */

import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';

export interface VideoBucketRef {
  bucket?: {
    put(
      key: string,
      data: ArrayBuffer | ReadableStream<Uint8Array>,
      options?: { httpMetadata?: { contentType?: string } },
    ): Promise<unknown>;
  } | null;
}

export async function uploadBufferWithBucketGetter(
  getBucket: () => Promise<VideoBucketRef | null | undefined>,
  key: string,
  data: ArrayBuffer,
  contentType: string,
): Promise<void> {
  const ref = await getBucket();
  if (!ref?.bucket) {
    logger.warn('[videoGenerate] R2 bucket not available — skipping upload', { key });
    return;
  }
  await ref.bucket.put(key, data, { httpMetadata: { contentType } });
}

/**
 * Stream a validated public HTTPS media URL directly into R2 without buffering
 * the full MP4 into Worker heap memory (`arrayBuffer()` OOM prevention — F04-gen).
 */
export async function streamToR2WithBucketGetter(
  getBucket: () => Promise<VideoBucketRef | null | undefined>,
  url: string,
  key: string,
  contentType: string,
): Promise<void> {
  assertSafePublicHttpsUrl(url);

  const ref = await getBucket();
  if (!ref?.bucket) {
    logger.warn('[videoGenerate] R2 bucket not available — skipping stream upload', { key });
    return;
  }

  if (!shouldAllowRequest('video-download')) {
    throw new Error('[videoGenerate] Circuit breaker open for video-download — too many failures');
  }

  try {
    const res = await fetchRejectRedirects(url, {
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      const kind = classifyHttpStatus(res.status);
      recordFailure('video-download', kind);
      throw new Error(`[videoGenerate] Failed to download from ${url}: ${res.status}`);
    }
    if (!res.body) {
      throw new Error(`[videoGenerate] Empty response stream from ${url}`);
    }
    await ref.bucket.put(key, res.body, { httpMetadata: { contentType } });
    recordSuccess('video-download');
  } catch (error) {
    if (error instanceof Error && error.message.includes('[videoGenerate] Failed to download from')) {
      throw error;
    }
    const kind = classifyError(error);
    recordFailure('video-download', kind);
    throw error;
  }
}

export async function downloadToBuffer(url: string): Promise<ArrayBuffer> {
  assertSafePublicHttpsUrl(url);

  if (!shouldAllowRequest('video-download')) {
    throw new Error('[videoGenerate] Circuit breaker open for video-download — too many failures');
  }

  try {
    const res = await fetchRejectRedirects(url, {
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      const kind = classifyHttpStatus(res.status);
      recordFailure('video-download', kind);
      throw new Error(`[videoGenerate] Failed to download from ${url}: ${res.status}`);
    }
    recordSuccess('video-download');
    return res.arrayBuffer();
  } catch (error) {
    if (error instanceof Error && error.message.includes('[videoGenerate] Failed to download from')) {
      throw error;
    }
    const kind = classifyError(error);
    recordFailure('video-download', kind);
    throw error;
  }
}
