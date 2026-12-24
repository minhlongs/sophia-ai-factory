/**
 * Guarded provider media download & SSRF/magic-byte verification helpers.
 *
 * Security rules:
 * - Only allowlisted provider hosts over HTTPS.
 * - Redirects rejected (`fetchRejectRedirects`), size cap enforced, media magic bytes verified.
 *
 * Layer: land/video (provider integration)
 * @module land/video/render/render-media-download
 */

import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';

/** Hosts the HeyGen API is known to serve finished renders from. */
const HEYGEN_MEDIA_HOST_SUFFIXES = ['heygen.com', 'heygen.ai'];

/** Separate host allowlist for fal.ai composed MP4 outputs (never merged with HeyGen). */
export const FAL_MEDIA_HOST_SUFFIXES = ['fal.media'] as const;

/** Largest render we will buffer into memory (256 MiB). */
export const MAX_RENDER_BYTES = 256 * 1024 * 1024;

const DOWNLOAD_TIMEOUT_MS = 120_000;

export function assertProviderMediaUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('RENDER_MEDIA_URL_INVALID: not a URL');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('RENDER_MEDIA_URL_INVALID: https required');
  }
  const host = parsed.hostname.toLowerCase();
  const allowed = HEYGEN_MEDIA_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
  if (!allowed) {
    throw new Error(`RENDER_MEDIA_HOST_NOT_ALLOWLISTED: ${host}`);
  }
  return parsed;
}

/**
 * Dedicated SSRF allowlist guard for fal.ai composed video outputs (`*.fal.media`).
 * Intentionally separate from `assertProviderMediaUrl` (HeyGen) so neither allowlist
 * widens the other's attack surface.
 */
export function assertFalMediaUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('FAL_MEDIA_URL_INVALID: not a URL');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('FAL_MEDIA_URL_INVALID: https required');
  }
  const host = parsed.hostname.toLowerCase();
  const allowed = FAL_MEDIA_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
  if (!allowed) {
    throw new Error(`FAL_MEDIA_HOST_NOT_ALLOWLISTED: ${host}`);
  }
  return parsed;
}

/** True for MP4/MOV (ftyp), WebM/Matroska (EBML), or fragmented MP4. */
export function hasMediaMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // EBML header (WebM/MKV): 0x1A 0x45 0xDF 0xA3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  // ISO BMFF (MP4/MOV): 'ftyp' at offset 4
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return true;
  }
  return false;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function guardedDownloadWithValidator(
  mediaUrl: string,
  validateUrl: (rawUrl: string) => URL,
): Promise<Uint8Array> {
  const parsed = validateUrl(mediaUrl);
  const res = await fetchRejectRedirects(parsed.toString(), {
    // Never follow redirects: a redirect target is an unvetted host.
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`RENDER_DOWNLOAD_FAILED: HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.startsWith('video/') && !contentType.startsWith('application/octet-stream')) {
    throw new Error(`RENDER_DOWNLOAD_UNEXPECTED_CONTENT_TYPE: ${contentType.slice(0, 64)}`);
  }
  const contentLength = Number(res.headers.get('content-length') ?? '0');
  if (contentLength > MAX_RENDER_BYTES) {
    throw new Error(`RENDER_DOWNLOAD_OVERSIZE: ${contentLength} bytes`);
  }
  const buffer = await res.arrayBuffer();
  if (buffer.byteLength === 0) {
    throw new Error('RENDER_DOWNLOAD_EMPTY');
  }
  if (buffer.byteLength > MAX_RENDER_BYTES) {
    throw new Error(`RENDER_DOWNLOAD_OVERSIZE: ${buffer.byteLength} bytes`);
  }
  const bytes = new Uint8Array(buffer);
  if (!hasMediaMagicBytes(bytes)) {
    throw new Error('RENDER_DOWNLOAD_NOT_MEDIA: magic bytes mismatch');
  }
  return bytes;
}

/**
 * Guarded download for composed MP4 outputs from `fal.media`.
 * Enforces `assertFalMediaUrl`, `fetchRejectRedirects`, `MAX_RENDER_BYTES`,
 * content-type check, and `hasMediaMagicBytes`.
 */
export async function downloadVerifiedFalBytes(mediaUrl: string): Promise<Uint8Array> {
  return guardedDownloadWithValidator(mediaUrl, assertFalMediaUrl);
}
