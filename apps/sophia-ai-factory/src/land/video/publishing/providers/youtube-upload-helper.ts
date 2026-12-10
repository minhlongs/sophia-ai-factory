/**
 * YouTube Resumable Upload & Metadata Helpers.
 *
 * @module land/video/publishing/providers/youtube-upload-helper
 */

import { NonRetriableError } from 'inngest';
import type { PublishMeta } from './publisher-interface';
import {
  assertYouTubeProvenanceAllowed,
  resolveSyntheticMediaDisclosure,
} from '@/tree/publishing/synthetic-media-disclosure';
import {
  isCanonicalPrivateR2Uri,
  MAX_RESOLVED_PRIVATE_MEDIA_BYTES,
  resolvePrivateMediaFromR2,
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

export function isYouTubeMockMode(): boolean {
  if (resolveProviderEgress('youtube').mode === 'fixture') return false;
  return !process.env.YOUTUBE_CLIENT_ID;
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

export function buildYouTubeMetadata(meta: PublishMeta) {
  const hashtags = meta.hashtags.map((h: string) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
  const adCaption = meta.caption.startsWith('#ad ') ? meta.caption : `#ad ${meta.caption}`;
  const description = `${adCaption}\n\n${hashtags}${meta.productLink ? `\n\n${meta.productLink}` : ''}`;

  // YouTube withholds monetization when `containsSyntheticMedia` is missing,
  // and Sophia generates every video it publishes, so the disclosure defaults
  // to on and unresolved provenance claims stop the publish before upload.
  const disclosure = resolveSyntheticMediaDisclosure({
    provenance: meta.provenance,
    defaultContainsSyntheticMedia: meta.containsSyntheticMedia ?? true,
  });
  assertYouTubeProvenanceAllowed(disclosure);

  return {
    snippet: {
      title: (meta.title ?? meta.caption).slice(0, 100),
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

async function resolveYouTubeUploadBlob(
  videoUrl: string,
  meta: PublishMeta,
): Promise<{ videoBlob: Blob; contentType: string }> {
  if (isCanonicalPrivateR2Uri(videoUrl)) {
    const ownedMeta = meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string };
    const resolved = await resolvePrivateMediaFromR2({
      uri: videoUrl,
      expectedUserId: ownedMeta.ownerUserId ?? '',
      ...(ownedMeta.ownerOrgId ? { expectedOrgId: ownedMeta.ownerOrgId } : {}),
    });
    return {
      videoBlob: new Blob([resolved.bytes as BlobPart], { type: resolved.contentType }),
      contentType: resolved.contentType,
    };
  }

  const videoRes = await fetch(videoUrl, { redirect: 'manual' });
  if (!videoRes.ok) throw new Error(`Failed to fetch video: ${videoRes.status}`);
  const declaredLen = Number(videoRes.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLen) && declaredLen > MAX_RESOLVED_PRIVATE_MEDIA_BYTES) {
    throw new Error(`Video exceeds ${MAX_RESOLVED_PRIVATE_MEDIA_BYTES} byte upload limit`);
  }
  const videoBlob = await videoRes.blob();
  if (videoBlob.size > MAX_RESOLVED_PRIVATE_MEDIA_BYTES) {
    throw new Error(`Video exceeds ${MAX_RESOLVED_PRIVATE_MEDIA_BYTES} byte upload limit`);
  }
  return {
    videoBlob,
    contentType: videoRes.headers.get('content-type') ?? 'video/mp4',
  };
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

  const { videoBlob, contentType } = await resolveYouTubeUploadBlob(videoUrl, meta);

  const initRes = await fetch(egress.uploadInitUrl, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': contentType,
      'X-Upload-Content-Length': String(videoBlob.size),
    },
    body: JSON.stringify(metadata),
  });

  if (!initRes.ok) {
    const text = await initRes.text();
    throw createYouTubeUploadHttpError(
      initRes.status,
      `YouTube upload init failed (${initRes.status}): ${text}`,
      initRes.headers.get('Retry-After'),
    );
  }

  const uploadUri = initRes.headers.get('Location');
  if (!uploadUri) throw new Error('YouTube did not return resumable upload URI');
  const validatedUploadUri = assertValidUploadSessionUrl(uploadUri, 'youtube', egress);

  const uploadRes = await fetch(validatedUploadUri, {
    method: 'PUT',
    redirect: 'manual',
    headers: { 'Content-Type': contentType, 'Content-Length': String(videoBlob.size) },
    body: videoBlob,
  });

  if (!uploadRes.ok) {
    const text = await uploadRes.text();
    throw createYouTubeUploadHttpError(
      uploadRes.status,
      `YouTube video upload failed (${uploadRes.status}): ${text}`,
      uploadRes.headers.get('Retry-After'),
    );
  }

  const result = (await uploadRes.json()) as YouTubeVideoResource;
  return result.id;
}
