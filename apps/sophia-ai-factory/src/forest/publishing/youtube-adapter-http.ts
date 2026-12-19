/**
 * YouTube Data API v3 HTTP helpers (resumable upload, status polling, token refresh).
 * Streams private R2 objects via 8 MiB range reads or external HTTPS URLs via
 * SSRF-guarded ReadableStream (zero `arrayBuffer()` / `.blob()` buffering).
 * @module forest/publishing/youtube-adapter-http
 */

import { NonRetriableError } from 'inngest';
import type { PublishParams, PublishResult, PublishStatus } from './platform-adapter';
import { logger } from '@/seed/utils/logger-utility';
import { recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyHttpStatus } from '@/seed/types/failure-kind';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  isCanonicalPrivateR2Uri,
  MAX_PRIVATE_MEDIA_RANGE_BYTES,
  readPrivateMediaRange,
  resolvePrivateMediaMeta,
  type ResolvePrivateMediaArgs,
} from '@/tree/publishing/private-media-resolver';
import {
  assertYouTubeProvenanceAllowed,
  resolveSyntheticMediaDisclosure,
  type SyntheticMediaDisclosure,
} from './synthetic-media-disclosure';

export const YT_UPLOAD_URL = 'https://www.googleapis.com/upload/youtube/v3/videos';
export const YT_VIDEOS_URL = 'https://www.googleapis.com/youtube/v3/videos';
export const YT_TOKEN_URL = 'https://oauth2.googleapis.com/token';

function createYouTubeUploadHttpError(status: number, message: string, retryAfterHeader?: string | null): Error {
  if (status === 429 || status === 408) {
    const parsedRetryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : NaN;
    return Object.assign(new Error(message), {
      statusCode: status,
      retriable: true as const,
      ...(Number.isFinite(parsedRetryAfter) && parsedRetryAfter > 0 ? { retryAfterSec: parsedRetryAfter } : {}),
    });
  }
  if (status >= 400 && status < 500) {
    return Object.assign(new NonRetriableError(message), {
      statusCode: status,
      nonRetriable: true as const,
    });
  }
  return Object.assign(new Error(message), { statusCode: status, retriable: true as const });
}

async function uploadR2ChunksToYouTube(
  uploadUrl: string,
  accessToken: string,
  mediaArgs: ResolvePrivateMediaArgs,
  totalSize: number,
  contentType: string,
): Promise<Response> {
  const chunkSize = MAX_PRIVATE_MEDIA_RANGE_BYTES;
  let lastRes: Response | null = null;

  for (let offset = 0; offset < totalSize; offset += chunkSize) {
    const len = Math.min(chunkSize, totalSize - offset);
    const chunk = await readPrivateMediaRange(mediaArgs, offset, len);
    const end = offset + chunk.byteLength - 1;
    const isFinal = offset + chunk.byteLength >= totalSize;

    const uploadRes = await fetchRejectRedirects(
      uploadUrl,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': contentType,
          'Content-Length': String(chunk.byteLength),
          'Content-Range': `bytes ${offset}-${end}/${totalSize}`,
        },
        body: chunk as BodyInit,
      },
      isFinal ? undefined : { allowedStatuses: [308] },
    );

    if (!isFinal && uploadRes.status === 308) {
      await uploadRes.body?.cancel().catch(() => undefined);
      continue;
    }
    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      recordFailure('youtube', classifyHttpStatus(uploadRes.status));
      throw createYouTubeUploadHttpError(
        uploadRes.status,
        `YouTube upload failed: ${uploadRes.status} ${err}`,
        uploadRes.headers.get('Retry-After'),
      );
    }
    lastRes = uploadRes;
  }

  if (!lastRes) throw new Error('YouTube upload completed without final response');
  return lastRes;
}

async function uploadExternalStreamToYouTube(
  uploadUrl: string,
  accessToken: string,
  videoUrl: string,
): Promise<Response> {
  const videoRes = await fetchRejectRedirects(videoUrl);
  if (!videoRes.ok) throw new Error(`Failed to fetch video from ${videoUrl}`);
  if (!videoRes.body) throw new Error(`Empty response body from ${videoUrl}`);

  const contentType = videoRes.headers.get('content-type') ?? 'video/mp4';
  const declaredLen = Number(videoRes.headers.get('content-length') ?? '0');
  const putHeaders: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': contentType,
  };
  if (Number.isFinite(declaredLen) && declaredLen > 0) {
    putHeaders['Content-Length'] = String(declaredLen);
  }

  const uploadRes = await fetchRejectRedirects(uploadUrl, {
    method: 'PUT',
    headers: putHeaders,
    body: videoRes.body,
    duplex: 'half',
  });
  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    recordFailure('youtube', classifyHttpStatus(uploadRes.status));
    throw createYouTubeUploadHttpError(
      uploadRes.status,
      `YouTube upload failed: ${uploadRes.status} ${err}`,
      uploadRes.headers.get('Retry-After'),
    );
  }
  return uploadRes;
}

export async function performYouTubeUpload(
  accessToken: string,
  params: PublishParams,
  resolvedDisclosure?: SyntheticMediaDisclosure,
): Promise<PublishResult> {
  const disclosure =
    resolvedDisclosure ??
    resolveSyntheticMediaDisclosure({
      provenance: params.provenance,
      defaultContainsSyntheticMedia: params.containsSyntheticMedia ?? true,
    });
  assertYouTubeProvenanceAllowed(disclosure);

  const metadata = {
    snippet: {
      title: params.title,
      description: params.description,
      tags: params.tags ?? [],
      categoryId: params.categoryId ?? '22',
    },
    status: {
      privacyStatus: params.privacy ?? 'private',
      publishAt: params.scheduledAt ?? undefined,
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: disclosure.containsSyntheticMedia,
    },
  };

  let mediaArgs: ResolvePrivateMediaArgs | null = null;
  let r2Meta: { byteSize: number; contentType: string } | null = null;
  if (isCanonicalPrivateR2Uri(params.videoUrl)) {
    const ownerParams = params as PublishParams & { ownerUserId?: string; ownerOrgId?: string };
    mediaArgs = {
      uri: params.videoUrl,
      expectedUserId: ownerParams.ownerUserId ?? '',
      ...(ownerParams.ownerOrgId ? { expectedOrgId: ownerParams.ownerOrgId } : {}),
    };
    const meta = await resolvePrivateMediaMeta(mediaArgs);
    r2Meta = { byteSize: meta.byteSize, contentType: meta.contentType };
  } else {
    assertSafePublicHttpsUrl(params.videoUrl);
  }

  const initHeaders: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    ...(r2Meta
      ? { 'X-Upload-Content-Type': r2Meta.contentType, 'X-Upload-Content-Length': String(r2Meta.byteSize) }
      : {}),
  };

  const initRes = await fetchRejectRedirects(`${YT_UPLOAD_URL}?uploadType=resumable&part=snippet,status`, {
    method: 'POST',
    headers: initHeaders,
    body: JSON.stringify(metadata),
  });

  if (!initRes.ok) {
    const err = await initRes.text();
    recordFailure('youtube', classifyHttpStatus(initRes.status));
    throw createYouTubeUploadHttpError(
      initRes.status,
      `YouTube upload init failed: ${initRes.status} ${err}`,
      initRes.headers.get('Retry-After'),
    );
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) throw new Error('YouTube did not return upload URL');
  assertSafePublicHttpsUrl(uploadUrl);

  const uploadRes =
    mediaArgs && r2Meta
      ? await uploadR2ChunksToYouTube(uploadUrl, accessToken, mediaArgs, r2Meta.byteSize, r2Meta.contentType)
      : await uploadExternalStreamToYouTube(uploadUrl, accessToken, params.videoUrl);

  recordSuccess('youtube');
  const result = (await uploadRes.json()) as { id: string; status?: { uploadStatus?: string } };

  logger.info('[youtube-adapter] Upload complete', {
    platformVideoId: result.id,
    status: result.status?.uploadStatus,
  });

  return {
    platformVideoId: result.id,
    status: 'processing',
    url: `https://www.youtube.com/watch?v=${result.id}`,
  };
}

export function evaluateYouTubeVideoStatus(data: {
  items?: Array<{
    status?: { uploadStatus?: string; privacyStatus?: string; publishAt?: string };
    processingDetails?: { processingStatus?: string };
  }>;
}): { status: PublishStatus; error?: string } {
  const item = data.items?.[0];
  if (!item) return { status: 'failed', error: 'Video not found on YouTube' };

  const uploadStatus = item.status?.uploadStatus;
  const processingStatus = item.processingDetails?.processingStatus;

  if (uploadStatus === 'rejected' || uploadStatus === 'failed') {
    return { status: 'failed', error: `Upload ${uploadStatus}` };
  }

  if (processingStatus === 'succeeded' || uploadStatus === 'processed') {
    return { status: 'published' };
  }

  return { status: 'processing' };
}
