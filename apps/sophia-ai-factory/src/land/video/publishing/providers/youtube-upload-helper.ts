/**
 * YouTube Resumable Upload & Metadata Helpers.
 * Uses streaming / 8 MiB R2 range reads (zero `.blob()` / `.arrayBuffer()` buffering)
 * and SSRF-guarded outbound fetches.
 *
 * @module land/video/publishing/providers/youtube-upload-helper
 */

import { NonRetriableError } from 'inngest';
import type { PublishMeta } from './publisher-interface';
import { logger } from '@/seed/utils/logger-utility';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  assertYouTubeProvenanceAllowed,
  resolveSyntheticMediaDisclosure,
} from '@/tree/publishing/synthetic-media-disclosure';
import {
  isCanonicalPrivateR2Uri,
  MAX_PRIVATE_MEDIA_RANGE_BYTES,
  readPrivateMediaRange,
  resolvePrivateMediaMeta,
  type ResolvePrivateMediaArgs,
} from '../private-media-resolver';
import {
  assertValidUploadSessionUrl,
  resolveProviderEgress,
} from '@/tree/publishing/provider-fixture-egress';

export const YOUTUBE_VIDEOS_URL = 'https://www.googleapis.com/youtube/v3/videos';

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

export function isYouTubeConfigured(): boolean {
  if (resolveProviderEgress('youtube').mode === 'fixture') return true;
  return Boolean(process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID);
}

export function isYouTubeMockMode(): boolean {
  return !isYouTubeConfigured();
}

export interface YouTubeVideoResource {
  id: string;
  status?: { uploadStatus?: string; privacyStatus?: string };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
}

const STANDALONE_AD_DISCLOSURE_RE = /(?:^|\s)#ad(?:\b|\s|$)/i;

export function hasStandaloneAdDisclosure(caption: string): boolean {
  return STANDALONE_AD_DISCLOSURE_RE.test(caption);
}

function normalizeYouTubeTitle(rawTitle: string): string {
  let seenShorts = false;
  const deduped = rawTitle.replace(/(?:^|\s)#shorts(?=\b|\s|$)/gi, (match) => {
    if (seenShorts) return '';
    seenShorts = true;
    return match;
  });
  return deduped.replace(/\s{2,}/g, ' ').trim();
}

export function buildYouTubeMetadata(meta: PublishMeta) {
  const hashtags = meta.hashtags.map((h: string) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  const adCaption = hasStandaloneAdDisclosure(meta.caption) ? meta.caption : `#ad ${meta.caption}`;
  const description = `${adCaption}\n\n${hashtags}${meta.productLink ? `\n\n${meta.productLink}` : ''}`;

  const disclosure = resolveSyntheticMediaDisclosure({
    provenance: meta.provenance,
    defaultContainsSyntheticMedia: meta.containsSyntheticMedia ?? true,
  });
  assertYouTubeProvenanceAllowed(disclosure);

  const rawTitle = (meta.title ?? '').trim() || meta.caption;

  return {
    snippet: {
      title: normalizeYouTubeTitle(rawTitle).slice(0, 100),
      description: description.slice(0, 5000),
      tags: meta.hashtags.slice(0, 500),
      categoryId: '22',
    },
    status: {
      privacyStatus: meta.privacyStatus ?? 'public',
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: disclosure.containsSyntheticMedia,
    },
  };
}

export type YouTubeUploadMetadata = ReturnType<typeof buildYouTubeMetadata>;

type PreparedYouTubeSource =
  | { kind: 'r2'; mediaArgs: ResolvePrivateMediaArgs; byteSize: number; contentType: string }
  | { kind: 'external'; body: ReadableStream<Uint8Array>; byteSize: number | null; contentType: string };

async function prepareYouTubeMediaSource(
  videoUrl: string,
  meta: PublishMeta,
): Promise<PreparedYouTubeSource> {
  if (isCanonicalPrivateR2Uri(videoUrl)) {
    const ownedMeta = meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string };
    const mediaArgs: ResolvePrivateMediaArgs = {
      uri: videoUrl,
      expectedUserId: ownedMeta.ownerUserId ?? '',
      ...(ownedMeta.ownerOrgId ? { expectedOrgId: ownedMeta.ownerOrgId } : {}),
    };
    const resolvedMeta = await resolvePrivateMediaMeta(mediaArgs);
    return { kind: 'r2', mediaArgs, byteSize: resolvedMeta.byteSize, contentType: resolvedMeta.contentType };
  }

  assertSafePublicHttpsUrl(videoUrl);
  const videoRes = await fetchRejectRedirects(videoUrl);
  if (!videoRes.ok) throw new Error(`Failed to fetch video: ${videoRes.status}`);
  if (!videoRes.body) throw new Error('Failed to fetch video: empty response body');

  const declaredLen = Number(videoRes.headers.get('content-length') ?? '0');
  return {
    kind: 'external',
    body: videoRes.body,
    byteSize: Number.isFinite(declaredLen) && declaredLen > 0 ? declaredLen : null,
    contentType: videoRes.headers.get('content-type') ?? 'video/mp4',
  };
}

async function uploadR2ResumableChunks(
  uploadUri: string,
  mediaArgs: ResolvePrivateMediaArgs,
  totalSize: number,
  contentType: string,
): Promise<YouTubeVideoResource> {
  const chunkSize = MAX_PRIVATE_MEDIA_RANGE_BYTES;
  let lastRes: Response | null = null;

  for (let offset = 0; offset < totalSize; offset += chunkSize) {
    const len = Math.min(chunkSize, totalSize - offset);
    const chunk = await readPrivateMediaRange(mediaArgs, offset, len);
    const end = offset + chunk.byteLength - 1;
    const isFinal = offset + chunk.byteLength >= totalSize;

    const uploadRes = await fetchRejectRedirects(
      uploadUri,
      {
        method: 'PUT',
        headers: {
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
      const text = await uploadRes.text();
      throw createYouTubeUploadHttpError(
        uploadRes.status,
        `YouTube video upload failed (${uploadRes.status}): ${text}`,
        uploadRes.headers.get('Retry-After'),
      );
    }
    lastRes = uploadRes;
  }

  if (!lastRes) throw new Error('YouTube video upload completed without final response');
  return (await lastRes.json()) as YouTubeVideoResource;
}

async function uploadExternalStream(
  uploadUri: string,
  source: Extract<PreparedYouTubeSource, { kind: 'external' }>,
): Promise<YouTubeVideoResource> {
  const putHeaders: Record<string, string> = { 'Content-Type': source.contentType };
  if (source.byteSize !== null) {
    putHeaders['Content-Length'] = String(source.byteSize);
  }
  const uploadRes = await fetchRejectRedirects(uploadUri, {
    method: 'PUT',
    headers: putHeaders,
    body: source.body,
    duplex: 'half',
  });
  if (!uploadRes.ok) {
    const text = await uploadRes.text();
    throw createYouTubeUploadHttpError(
      uploadRes.status,
      `YouTube video upload failed (${uploadRes.status}): ${text}`,
      uploadRes.headers.get('Retry-After'),
    );
  }
  return (await uploadRes.json()) as YouTubeVideoResource;
}

export async function performResumableYouTubeUpload(
  accessToken: string,
  videoUrl: string,
  meta: PublishMeta,
  resolvedMetadata?: YouTubeUploadMetadata,
): Promise<string> {
  const metadata = resolvedMetadata ?? buildYouTubeMetadata(meta);
  const egress = resolveProviderEgress('youtube');

  if (egress.mode === 'fixture' && !isCanonicalPrivateR2Uri(videoUrl)) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_REQUIRES_CANONICAL_R2_URI: YouTube fixture mode requires a canonical r2://private/distribution/ URI',
    );
  }

  const source = await prepareYouTubeMediaSource(videoUrl, meta);
  const initHeaders: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': source.contentType,
    ...(source.byteSize !== null ? { 'X-Upload-Content-Length': String(source.byteSize) } : {}),
  };

  const initRes = await fetchRejectRedirects(egress.uploadInitUrl, {
    method: 'POST',
    headers: initHeaders,
    body: JSON.stringify(metadata),
  });

  if (!initRes.ok) {
    if (source.kind === 'external') await source.body.cancel().catch(() => undefined);
    const text = await initRes.text();
    throw createYouTubeUploadHttpError(
      initRes.status,
      `YouTube upload init failed (${initRes.status}): ${text}`,
      initRes.headers.get('Retry-After'),
    );
  }

  const uploadUri = initRes.headers.get('Location');
  if (!uploadUri) {
    if (source.kind === 'external') await source.body.cancel().catch(() => undefined);
    throw new Error('YouTube did not return resumable upload URI');
  }
  const validatedUploadUri = assertValidUploadSessionUrl(uploadUri, 'youtube', egress);

  const result =
    source.kind === 'r2'
      ? await uploadR2ResumableChunks(validatedUploadUri, source.mediaArgs, source.byteSize, source.contentType)
      : await uploadExternalStream(validatedUploadUri, source);

  const requestedPrivacy = metadata.status.privacyStatus;
  const returnedPrivacy = result.status?.privacyStatus;
  if (returnedPrivacy && requestedPrivacy && returnedPrivacy !== requestedPrivacy) {
    logger.warn('YouTube upload privacyStatus downgraded by YouTube API (check GCP OAuth audit status)', {
      videoId: result.id,
      requestedPrivacy,
      returnedPrivacy,
    });
  }
  return result.id;
}
