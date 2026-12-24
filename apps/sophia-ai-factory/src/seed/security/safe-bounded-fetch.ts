/**
 * SSRF-safe, streaming byte-capped outbound blob fetcher for Cloudflare Workers.
 *
 * Enforces:
 * - Public HTTPS URL validation via `assertSafePublicHttpsUrl()`
 * - `fetchRejectRedirects()` (prevents 302 redirect SSRF bypass on Cloudflare Workers)
 * - `AbortSignal.timeout(timeoutMs)` (default 15s)
 * - Pre-buffer `Content-Length` check + streaming `ReadableStream` byte cap
 *   to prevent `workerd` OOM (>128 MB isolate limit).
 *
 * @module seed/security/safe-bounded-fetch
 */

import { fetchRejectRedirects } from './fetch-reject-redirects';
import { assertSafePublicHttpsUrl } from './public-url-ssrf-guard';

export const DEFAULT_FETCH_TIMEOUT_MS = 15_000;
export const DEFAULT_MAX_FILE_BYTES = 11 * 1024 * 1024; // 11 MB
export const DEFAULT_MAX_AGGREGATE_BYTES = 25 * 1024 * 1024; // 25 MB

export type BoundedFetchErrorCode = 'FILE_TOO_LARGE' | 'AGGREGATE_TOO_LARGE';

export class BoundedFetchSizeError extends Error {
  readonly code: BoundedFetchErrorCode;

  constructor(code: BoundedFetchErrorCode, message: string) {
    super(message);
    this.name = 'BoundedFetchSizeError';
    this.code = code;
  }
}

export interface SafeBoundedFetchOptions {
  maxBytes?: number;
  remainingAggregateBytes?: number;
  timeoutMs?: number;
}

export interface SafeBoundedBlobResult {
  blob: Blob;
  byteLength: number;
}

function parseContentLength(headers: Headers | undefined): number | null {
  if (!headers || typeof headers.get !== 'function') return null;
  const raw = headers.get('content-length');
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function assertWithinLimits(
  size: number,
  url: string,
  maxBytes: number,
  remainingAggregateBytes?: number,
): void {
  if (size > maxBytes) {
    throw new BoundedFetchSizeError(
      'FILE_TOO_LARGE',
      `sample ${url} is ${size} bytes (> ${maxBytes})`,
    );
  }
  if (remainingAggregateBytes !== undefined && size > remainingAggregateBytes) {
    throw new BoundedFetchSizeError(
      'AGGREGATE_TOO_LARGE',
      `sample ${url} exceeds remaining aggregate byte budget (${remainingAggregateBytes} bytes)`,
    );
  }
}

async function readStreamWithCap(
  body: ReadableStream<Uint8Array>,
  url: string,
  maxBytes: number,
  remainingAggregateBytes: number | undefined,
  contentType: string,
): Promise<SafeBoundedBlobResult> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (
        totalBytes > maxBytes ||
        (remainingAggregateBytes !== undefined && totalBytes > remainingAggregateBytes)
      ) {
        await reader.cancel().catch(() => undefined);
        assertWithinLimits(totalBytes, url, maxBytes, remainingAggregateBytes);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return {
    blob: new Blob(chunks as BlobPart[], { type: contentType }),
    byteLength: totalBytes,
  };
}

/**
 * Fetch a remote resource as a `Blob` with SSRF, redirect, timeout, and
 * streaming byte-cap enforcement.
 */
export async function fetchSafeBoundedBlob(
  url: string,
  options: SafeBoundedFetchOptions = {},
): Promise<SafeBoundedBlobResult> {
  assertSafePublicHttpsUrl(url);

  const maxBytes = options.maxBytes ?? DEFAULT_MAX_FILE_BYTES;
  const remainingAggregateBytes = options.remainingAggregateBytes;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;

  const res = await fetchRejectRedirects(url, {
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`audio fetch ${url} returned ${res.status}`);
  }

  const contentLength = parseContentLength(res.headers);
  if (contentLength !== null) {
    if (
      contentLength > maxBytes ||
      (remainingAggregateBytes !== undefined && contentLength > remainingAggregateBytes)
    ) {
      await res.body?.cancel().catch(() => undefined);
      assertWithinLimits(contentLength, url, maxBytes, remainingAggregateBytes);
    }
  }

  const contentType =
    res.headers && typeof res.headers.get === 'function'
      ? res.headers.get('content-type') || 'application/octet-stream'
      : 'application/octet-stream';

  if (res.body && typeof res.body.getReader === 'function') {
    return await readStreamWithCap(
      res.body,
      url,
      maxBytes,
      remainingAggregateBytes,
      contentType,
    );
  }

  // Fallback for synthetic responses without a ReadableStream body (e.g. unit test stubs)
  const blob = await res.blob();
  assertWithinLimits(blob.size, url, maxBytes, remainingAggregateBytes);
  return { blob, byteLength: blob.size };
}
