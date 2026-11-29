import { NonRetriableError } from 'inngest';
import { shouldAllowRequest, recordFailure } from '@/seed/security/circuit-breaker';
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
  resolvePrivateMediaFromR2,
} from './private-media-resolver';
import {
  assertValidUploadSessionUrl,
  resolveProviderEgress,
} from './provider-fixture-egress';

function createYouTubeUploadHttpError(status: number, message: string): Error {
  if (status >= 400 && status < 500) {
    return Object.assign(new NonRetriableError(message), {
      statusCode: status,
      nonRetriable: true as const,
    });
  }
  return new Error(message);
}

export async function uploadYoutubeVideo(
  accessToken: string,
  params: PublishParams,
): Promise<PublishResult> {
  // YouTube withholds monetization when `containsSyntheticMedia` is missing,
  // and an unresolved provenance claim is a strike risk rather than a
  // warning, so the disclosure is decided here before touching the shared
  // circuit breaker or calling YouTube.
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

    // Step 1: Initiate resumable upload
    const initRes = await fetch(egress.uploadInitUrl, {
      method: 'POST',
      redirect: 'error',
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

    // Step 2: Upload video bytes
    let videoBody: BodyInit;
    let videoByteLength: number;
    let contentType = 'video/mp4';

    if (isCanonicalPrivateR2Uri(params.videoUrl)) {
      const ownerParams = params as PublishParams & { ownerUserId?: string; ownerOrgId?: string };
      const resolved = await resolvePrivateMediaFromR2({
        uri: params.videoUrl,
        expectedUserId: ownerParams.ownerUserId ?? '',
        ...(ownerParams.ownerOrgId ? { expectedOrgId: ownerParams.ownerOrgId } : {}),
      });
      videoBody = resolved.bytes as BodyInit;
      videoByteLength = resolved.byteSize;
      contentType = resolved.contentType;
    } else {
      const videoRes = await fetch(params.videoUrl, { redirect: 'error' });
      if (!videoRes.ok) throw new Error(`Failed to fetch video from ${params.videoUrl}`);
      const videoBuffer = await videoRes.arrayBuffer();
      videoBody = videoBuffer;
      videoByteLength = videoBuffer.byteLength;
    }

    const uploadRes = await fetch(validatedUploadUrl, {
      method: 'PUT',
      redirect: 'error',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': contentType,
        'Content-Length': String(videoByteLength),
      },
      body: videoBody,
    });

    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      throw createYouTubeUploadHttpError(
        uploadRes.status,
        `YouTube upload failed: ${uploadRes.status} ${err}`,
      );
    }

    const result = await uploadRes.json() as { id: string; status?: { uploadStatus?: string } };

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
