/**
 * Facebook Graph API Reels Upload Helper
 * Layer: tree/publishing
 *
 * @module tree/publishing/facebook-reels-uploader
 */

import { NonRetriableError } from 'inngest';
import type { PublishParams, PublishResult } from './platform-adapter';
import { logger } from '@/seed/utils/logger-utility';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import {
  isCanonicalPrivateR2Uri,
  resolvePrivateMediaStream,
} from './private-media-resolver';
import {
  assertValidUploadSessionUrl,
  resolveProviderEgress,
} from './provider-fixture-egress';

export const FB_GRAPH_API = 'https://graph.facebook.com/v19.0';
export const FB_TOKEN_URL = 'https://graph.facebook.com/v19.0/oauth/access_token';

export function parseFacebookAccessToken(accessToken: string): [string, string] {
  return accessToken.includes(':')
    ? (accessToken.split(':', 2) as [string, string])
    : ['me', accessToken];
}

async function resolveFacebookMediaStream(params: PublishParams): Promise<{
  body: ReadableStream<Uint8Array>;
  byteLength: number | null;
  contentType: string;
}> {
  if (isCanonicalPrivateR2Uri(params.videoUrl)) {
    const ownerParams = params as PublishParams & { ownerUserId?: string; ownerOrgId?: string };
    const resolved = await resolvePrivateMediaStream({
      uri: params.videoUrl,
      expectedUserId: ownerParams.ownerUserId ?? '',
      ...(ownerParams.ownerOrgId ? { expectedOrgId: ownerParams.ownerOrgId } : {}),
    });
    return { body: resolved.body, byteLength: resolved.byteSize, contentType: resolved.contentType };
  }

  assertSafePublicHttpsUrl(params.videoUrl);
  const videoRes = await fetch(params.videoUrl, { redirect: 'error' });
  if (!videoRes.ok) throw new Error(`Failed to fetch video from ${params.videoUrl}`);
  if (!videoRes.body) throw new Error(`Empty response body from ${params.videoUrl}`);

  const declaredLen = Number(videoRes.headers.get('content-length') ?? '0');
  return {
    body: videoRes.body,
    byteLength: Number.isFinite(declaredLen) && declaredLen > 0 ? declaredLen : null,
    contentType: videoRes.headers.get('content-type') ?? 'video/mp4',
  };
}

export async function executeFacebookReelsUpload(
  accessToken: string,
  params: PublishParams,
): Promise<PublishResult> {
  const egress = resolveProviderEgress('facebook');
  if (egress.mode === 'fixture' && !isCanonicalPrivateR2Uri(params.videoUrl)) {
    throw new NonRetriableError(
      'PROVIDER_FIXTURE_REQUIRES_CANONICAL_R2_URI: Facebook fixture mode requires a canonical r2://private/distribution/ URI',
    );
  }

  const [pageId, pageToken] = parseFacebookAccessToken(accessToken);

  const startRes = await fetch(`${egress.reelsGraphBaseUrl}/${pageId}/video_reels`, {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: `Bearer ${pageToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      upload_phase: 'start',
      ...(params.videoUrl.startsWith('r2://') ? {} : { video_file_url: params.videoUrl }),
    }),
  });

  if (!startRes.ok) {
    const err = await startRes.text();
    throw new Error(`Facebook upload start failed: ${startRes.status} ${err}`);
  }

  const startData = (await startRes.json()) as { video_id?: string; upload_url?: string };
  if (!startData.video_id || !startData.upload_url) {
    throw new Error('Facebook did not return video_id or upload_url');
  }

  const validatedUploadUrl = assertValidUploadSessionUrl(startData.upload_url, 'facebook', egress);
  const media = await resolveFacebookMediaStream(params);

  const uploadHeaders: Record<string, string> = {
    Authorization: `Bearer ${pageToken}`,
    'Content-Type': media.contentType,
  };
  if (media.byteLength !== null) {
    uploadHeaders['Content-Length'] = String(media.byteLength);
  }

  const uploadInit: RequestInit & { duplex?: 'half' } = {
    method: 'POST',
    redirect: 'error',
    headers: uploadHeaders,
    body: media.body,
    duplex: 'half',
  };
  const uploadRes = await fetch(validatedUploadUrl, uploadInit);
  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    throw new Error(`Facebook upload failed: ${uploadRes.status} ${err}`);
  }

  const finishRes = await fetch(`${egress.reelsGraphBaseUrl}/${pageId}/video_reels`, {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: `Bearer ${pageToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      upload_phase: 'finish',
      video_id: startData.video_id,
      title: params.title,
      description: params.description,
    }),
  });

  if (!finishRes.ok) {
    const err = await finishRes.text();
    throw new Error(`Facebook finish upload failed: ${finishRes.status} ${err}`);
  }

  const finishData = (await finishRes.json()) as { id?: string; status?: string };
  const platformVideoId = finishData.id ?? startData.video_id;

  logger.info('[facebook-adapter] Upload complete', {
    platformVideoId,
    status: finishData.status,
  });

  return {
    platformVideoId,
    status: 'processing',
    url: `https://www.facebook.com/${pageId}/videos/${platformVideoId}`,
  };
}
