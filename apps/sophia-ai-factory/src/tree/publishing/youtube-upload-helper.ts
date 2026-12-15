import { NonRetriableError } from 'inngest';
import { shouldAllowRequest, recordFailure } from '@/seed/security/circuit-breaker';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { classifyError } from '@/seed/types/failure-kind';
import type { PublishParams, PublishResult } from './platform-adapter';
import { logger } from '@/seed/utils/logger-utility';
import {
  assertYouTubeProvenanceAllowed,
  isProvenanceBlockedError,
  resolveSyntheticMediaDisclosure,
} from './synthetic-media-disclosure';
import {
  isCanonicalPrivateR2Uri,
  MAX_PRIVATE_MEDIA_RANGE_BYTES,
  readPrivateMediaRange,
  resolvePrivateMediaMeta,
  type ResolvePrivateMediaArgs,
} from './private-media-resolver';
import {
  assertValidUploadSessionUrl,
  resolveProviderEgress,
} from './provider-fixture-egress';

const YOUTUBE_CHUNK_BYTES = MAX_PRIVATE_MEDIA_RANGE_BYTES;

function createYouTubeUploadHttpError(status: number, message: string): Error {
  if (status >= 400 && status < 500) {
    return Object.assign(new NonRetriableError(message), {
      statusCode: status,
      nonRetriable: true as const,
    });
  }
  return new Error(message);
}

async function uploadR2InChunks(
  accessToken: string,
  uploadUrl: string,
  mediaArgs: ResolvePrivateMediaArgs,
  totalSize: number,
  contentType: string,
): Promise<{ id: string; status?: { uploadStatus?: string } }> {
  const chunkSize = Math.min(totalSize, YOUTUBE_CHUNK_BYTES);
  let lastRes: Response | null = null;

  for (let offset = 0; offset < totalSize; offset += chunkSize) {
    const len = Math.min(chunkSize, totalSize - offset);
    const chunk = await readPrivateMediaRange(mediaArgs, offset, len);
    const end = offset + chunk.byteLength - 1;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': contentType,
      'Content-Length': String(chunk.byteLength),
    };
    if (totalSize > chunkSize) {
      headers['Content-Range'] = `bytes ${offset}-${end}/${totalSize}`;
    }

    const isFinal = offset + chunk.byteLength >= totalSize;
    const res = await fetchRejectRedirects(
      uploadUrl,
      {
        method: 'PUT',
        headers,
        body: chunk as BodyInit,
      },
      isFinal ? undefined : { allowedStatuses: [308] },
    );

    if (res.status === 308 && !isFinal) {
      await res.body?.cancel().catch(() => undefined);
      continue;
    }
    if (!res.ok) {
      const err = await res.text();
      throw createYouTubeUploadHttpError(res.status, `YouTube upload failed: ${res.status} ${err}`);
    }
    lastRes = res;
  }

  if (!lastRes) {
    throw new Error('YouTube resumable upload completed without final response');
  }
  return (await lastRes.json()) as { id: string; status?: { uploadStatus?: string } };
}

async function streamExternalVideoToYouTube(
  accessToken: string,
  uploadUrl: string,
  videoUrl: string,
): Promise<{ id: string; status?: { uploadStatus?: string } }> {
  assertSafePublicHttpsUrl(videoUrl);
  const videoRes = await fetchRejectRedirects(videoUrl);
  if (!videoRes.ok) throw new Error(`Failed to fetch video from ${videoUrl}`);
  if (!videoRes.body) throw new Error(`Empty response body fetching video from ${videoUrl}`);

  const contentType = videoRes.headers.get('content-type') ?? 'video/mp4';
  const contentLength = videoRes.headers.get('content-length');
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': contentType,
    ...(contentLength ? { 'Content-Length': contentLength } : {}),
  };

  const uploadRes = await fetchRejectRedirects(uploadUrl, {
    method: 'PUT',
    headers,
    body: videoRes.body,
    duplex: 'half',
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    throw createYouTubeUploadHttpError(
      uploadRes.status,
      `YouTube upload failed: ${uploadRes.status} ${err}`,
    );
  }
  return (await uploadRes.json()) as { id: string; status?: { uploadStatus?: string } };
}

export async function uploadYoutubeVideo(
  accessToken: string,
  params: PublishParams,
): Promise<PublishResult> {
  const disclosure = resolveSyntheticMediaDisclosure({
    provenance: params.provenance,
    defaultContainsSyntheticMedia: params.containsSyntheticMedia ?? true,
  });
  assertYouTubeProvenanceAllowed(disclosure);

  if (!shouldAllowRequest('youtube')) {
    throw new Error('[youtube-adapter] Circuit breaker open for youtube');
  }
  try {
    const egress = resolveProviderEgress('youtube');
    if (egress.mode === 'fixture' && !isCanonicalPrivateR2Uri(params.videoUrl)) {
      throw new NonRetriableError(
        'PROVIDER_FIXTURE_REQUIRES_CANONICAL_R2_URI: YouTube fixture mode requires a canonical r2://private/distribution/ URI',
      );
    }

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

    const initRes = await fetchRejectRedirects(egress.uploadInitUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    });

    if (!initRes.ok) {
      const err = await initRes.text();
      throw createYouTubeUploadHttpError(
        initRes.status,
        `YouTube upload init failed: ${initRes.status} ${err}`,
      );
    }

    const uploadUrl = initRes.headers.get('Location');
    if (!uploadUrl) throw new Error('YouTube did not return upload URL');
    const validatedUploadUrl = assertValidUploadSessionUrl(uploadUrl, 'youtube', egress);

    let result: { id: string; status?: { uploadStatus?: string } };
    if (params.videoUrl.startsWith('r2://')) {
      if (!isCanonicalPrivateR2Uri(params.videoUrl)) {
        throw new NonRetriableError('INVALID_PRIVATE_MEDIA_URI: non-canonical r2:// URI');
      }
      const ownerParams = params as PublishParams & { ownerUserId?: string; ownerOrgId?: string };
      const mediaArgs: ResolvePrivateMediaArgs = {
        uri: params.videoUrl,
        expectedUserId: ownerParams.ownerUserId ?? '',
        ...(ownerParams.ownerOrgId ? { expectedOrgId: ownerParams.ownerOrgId } : {}),
      };
      const meta = await resolvePrivateMediaMeta(mediaArgs);
      result = await uploadR2InChunks(
        accessToken,
        validatedUploadUrl,
        mediaArgs,
        meta.byteSize,
        meta.contentType,
      );
    } else {
      result = await streamExternalVideoToYouTube(accessToken, validatedUploadUrl, params.videoUrl);
    }

    logger.info('[youtube-adapter] Upload complete', {
      platformVideoId: result.id,
      status: result.status?.uploadStatus,
    });

    return {
      platformVideoId: result.id,
      status: 'processing',
      url: `https://www.youtube.com/watch?v=${result.id}`,
    };
  } catch (err) {
    if (!isProvenanceBlockedError(err)) {
      recordFailure('youtube', classifyError(err));
    }
    throw err;
  }
}
