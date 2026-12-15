/**
 * TikTok v2 Chunked FILE_UPLOAD Helper (Streaming / R2 Range Reads).
 *
 * Supports both canonical `r2://private/distribution/...` URIs (via 8 MiB
 * R2 range reads) and SSRF-validated external HTTPS URLs (via ReadableStream),
 * with zero full-file `arrayBuffer()` buffering.
 *
 * Layer: tree/publishing (imports seed & tree only).
 *
 * @module tree/publishing/tiktok-chunked-upload
 */

import type { R2Bucket } from '@cloudflare/workers-types';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  isCanonicalPrivateR2Uri,
  MAX_PRIVATE_MEDIA_RANGE_BYTES,
  readPrivateMediaRange,
  resolvePrivateMediaMeta,
  type ResolvePrivateMediaArgs,
} from './private-media-resolver';

export const TIKTOK_API_BASE = 'https://open.tiktokapis.com/v2';
export const TIKTOK_CHUNK_SIZE_BYTES = MAX_PRIVATE_MEDIA_RANGE_BYTES; // 8 MiB

export interface TikTokPostInfo {
  readonly title: string;
  readonly privacy_level: string;
  readonly disable_duet?: boolean;
  readonly disable_comment?: boolean;
  readonly disable_stitch?: boolean;
  readonly brand_organic_toggle?: boolean;
  readonly brand_content_toggle?: boolean;
  /** TikTok Content Publishing API AI-generated content disclosure (defaults to true). */
  readonly is_aigc?: boolean;
}

export interface TikTokChunkedUploadInput {
  readonly accessToken: string;
  readonly videoUrl: string;
  readonly postInfo: TikTokPostInfo;
  readonly ownerUserId?: string;
  readonly ownerOrgId?: string;
  readonly r2?: R2Bucket | null;
  readonly apiBaseUrl?: string;
}

export interface TikTokChunkedUploadResult {
  readonly publishId: string;
  readonly totalBytes: number;
  readonly totalChunks: number;
}

interface TikTokInitResponse {
  readonly data?: {
    readonly publish_id?: string;
    readonly upload_url?: string;
  };
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

async function initTikTokFileUpload(
  apiBaseUrl: string,
  accessToken: string,
  postInfo: TikTokPostInfo,
  videoSize: number,
  chunkSize: number,
  totalChunkCount: number,
): Promise<{ publishId: string; uploadUrl: string }> {
  const normalizedPostInfo: TikTokPostInfo = {
    ...postInfo,
    is_aigc: postInfo.is_aigc ?? true,
  };
  const initRes = await fetchRejectRedirects(`${apiBaseUrl}/post/publish/video/init/`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      post_info: normalizedPostInfo,
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: videoSize,
        chunk_size: chunkSize,
        total_chunk_count: totalChunkCount,
      },
    }),
  });

  if (!initRes.ok) {
    const err = await initRes.text();
    throw new Error(`TikTok upload init failed: ${initRes.status} ${err}`);
  }

  const initData = (await initRes.json()) as TikTokInitResponse;
  if (initData.error?.code && initData.error.code !== 'ok') {
    throw new Error(
      `TikTok upload init error: ${initData.error.code} ${initData.error.message ?? ''}`.trim(),
    );
  }
  const publishId = initData.data?.publish_id;
  const uploadUrl = initData.data?.upload_url;
  if (!publishId || !uploadUrl) {
    throw new Error('TikTok upload init did not return publish_id or upload_url');
  }
  assertSafePublicHttpsUrl(uploadUrl);
  return { publishId, uploadUrl };
}

async function putTikTokChunk(
  uploadUrl: string,
  chunk: Uint8Array,
  start: number,
  totalSize: number,
  contentType: string,
): Promise<void> {
  const end = start + chunk.byteLength - 1;
  const uploadRes = await fetchRejectRedirects(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'Content-Length': String(chunk.byteLength),
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
    },
    body: chunk as BodyInit,
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    throw new Error(`TikTok upload failed: ${uploadRes.status} ${err}`);
  }
}

function concatUint8Arrays(parts: readonly Uint8Array[], totalLength: number): Uint8Array {
  if (parts.length === 1 && parts[0].byteLength === totalLength) return parts[0];
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.byteLength;
  }
  return merged;
}

async function readSingleBoundedStream(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array> {
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error(
          `TikTok upload requires Content-Length for videos larger than ${maxBytes} bytes`,
        );
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) {
    throw new Error('TikTok upload source video is empty (0 bytes)');
  }
  return concatUint8Arrays(parts, total);
}

async function streamExternalChunksToTikTok(
  stream: ReadableStream<Uint8Array>,
  uploadUrl: string,
  totalSize: number,
  chunkSize: number,
  contentType: string,
): Promise<number> {
  const reader = stream.getReader();
  let pending: Uint8Array[] = [];
  let pendingLen = 0;
  let uploadedOffset = 0;
  let chunksUploaded = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (!done && value && value.byteLength > 0) {
        pending.push(value);
        pendingLen += value.byteLength;
      }

      while (pendingLen >= chunkSize || (done && pendingLen > 0)) {
        const take = Math.min(chunkSize, pendingLen);
        const merged = concatUint8Arrays(pending, pendingLen);
        const chunk = merged.subarray(0, take);
        const rest = merged.subarray(take);
        pending = rest.byteLength > 0 ? [rest] : [];
        pendingLen = rest.byteLength;

        await putTikTokChunk(uploadUrl, chunk, uploadedOffset, totalSize, contentType);
        uploadedOffset += chunk.byteLength;
        chunksUploaded += 1;
      }

      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }

  if (uploadedOffset !== totalSize) {
    throw new Error(`TikTok upload truncated: uploaded ${uploadedOffset} of ${totalSize} bytes`);
  }

  return chunksUploaded;
}

export async function uploadVideoChunkedToTikTok(
  input: TikTokChunkedUploadInput,
): Promise<TikTokChunkedUploadResult> {
  const apiBase = input.apiBaseUrl ?? TIKTOK_API_BASE;

  if (isCanonicalPrivateR2Uri(input.videoUrl)) {
    const mediaArgs: ResolvePrivateMediaArgs = {
      uri: input.videoUrl,
      expectedUserId: input.ownerUserId ?? '',
      ...(input.ownerOrgId ? { expectedOrgId: input.ownerOrgId } : {}),
      ...(input.r2 !== undefined ? { r2: input.r2 } : {}),
    };
    const meta = await resolvePrivateMediaMeta(mediaArgs);
    const chunkSize = Math.min(meta.byteSize, TIKTOK_CHUNK_SIZE_BYTES);
    const totalChunks = Math.ceil(meta.byteSize / chunkSize);

    const { publishId, uploadUrl } = await initTikTokFileUpload(
      apiBase,
      input.accessToken,
      input.postInfo,
      meta.byteSize,
      chunkSize,
      totalChunks,
    );

    for (let offset = 0; offset < meta.byteSize; offset += chunkSize) {
      const len = Math.min(chunkSize, meta.byteSize - offset);
      const chunk = await readPrivateMediaRange(mediaArgs, offset, len);
      await putTikTokChunk(uploadUrl, chunk, offset, meta.byteSize, meta.contentType);
    }

    return { publishId, totalBytes: meta.byteSize, totalChunks };
  }

  assertSafePublicHttpsUrl(input.videoUrl);
  const videoRes = await fetchRejectRedirects(input.videoUrl);
  if (!videoRes.ok) {
    throw new Error(`Failed to fetch video from ${input.videoUrl}`);
  }
  if (!videoRes.body) {
    throw new Error(`Empty response body fetching video from ${input.videoUrl}`);
  }

  const contentType = videoRes.headers.get('content-type') ?? 'video/mp4';
  const declaredLen = Number(videoRes.headers.get('content-length') ?? '0');

  if (Number.isFinite(declaredLen) && declaredLen > 0) {
    const chunkSize = Math.min(declaredLen, TIKTOK_CHUNK_SIZE_BYTES);
    const totalChunks = Math.ceil(declaredLen / chunkSize);
    const { publishId, uploadUrl } = await initTikTokFileUpload(
      apiBase,
      input.accessToken,
      input.postInfo,
      declaredLen,
      chunkSize,
      totalChunks,
    );
    const uploadedChunks = await streamExternalChunksToTikTok(
      videoRes.body,
      uploadUrl,
      declaredLen,
      chunkSize,
      contentType,
    );
    return { publishId, totalBytes: declaredLen, totalChunks: uploadedChunks };
  }

  const singleChunk = await readSingleBoundedStream(videoRes.body, TIKTOK_CHUNK_SIZE_BYTES);
  const { publishId, uploadUrl } = await initTikTokFileUpload(
    apiBase,
    input.accessToken,
    input.postInfo,
    singleChunk.byteLength,
    singleChunk.byteLength,
    1,
  );
  await putTikTokChunk(uploadUrl, singleChunk, 0, singleChunk.byteLength, contentType);
  return { publishId, totalBytes: singleChunk.byteLength, totalChunks: 1 };
}
