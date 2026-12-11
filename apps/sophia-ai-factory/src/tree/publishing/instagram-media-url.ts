/**
 * Instagram Reels Private R2 Media URL Resolver.
 * Converts canonical `r2://private/distribution/...` URIs into short-lived
 * HMAC-signed `/api/publishing/media?token=...` HTTPS URLs for Meta Graph API.
 * Fails closed on non-canonical `r2://` URIs, missing `ownerUserId`, cross-tenant
 * access, or missing signing secret.
 *
 * Layer: tree/publishing
 * @module tree/publishing/instagram-media-url
 */

import { NonRetriableError } from 'inngest';
import { createSignedDownloadToken } from '@/seed/security/signed-url';
import { parseCanonicalPrivateR2Uri } from './private-media-resolver';

const INSTAGRAM_SIGNED_MEDIA_TTL_SECONDS = 900; // 15 minutes
const DEFAULT_APP_ORIGIN = 'https://sophia-ai-factory.minhlong-rice.workers.dev';

export interface InstagramMediaOwner {
  readonly ownerUserId?: string;
  readonly ownerOrgId?: string;
}

export async function resolveInstagramVideoUrl(
  videoUrl: string,
  owner?: InstagramMediaOwner,
): Promise<string> {
  if (!videoUrl.startsWith('r2://')) {
    return videoUrl;
  }

  const parsed = parseCanonicalPrivateR2Uri(videoUrl);
  if (!parsed) {
    throw new NonRetriableError('INVALID_PRIVATE_MEDIA_URI: non-canonical r2:// URI');
  }
  if (!owner?.ownerUserId || parsed.userId !== owner.ownerUserId) {
    throw new NonRetriableError('CROSS_USER_PRIVATE_MEDIA_DENIED');
  }
  if (owner.ownerOrgId && parsed.orgId !== owner.ownerOrgId) {
    throw new NonRetriableError('CROSS_WORKSPACE_PRIVATE_MEDIA_DENIED');
  }

  const secret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    throw new NonRetriableError('MEDIA_SIGNING_NOT_CONFIGURED');
  }

  const token = await createSignedDownloadToken({
    videoId: videoUrl,
    userId: parsed.userId,
    tenantId: parsed.orgId,
    ttlSeconds: INSTAGRAM_SIGNED_MEDIA_TTL_SECONDS,
    secret,
  });

  const appOrigin = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.APP_URL ||
    DEFAULT_APP_ORIGIN
  ).replace(/\/+$/, '');

  return `${appOrigin}/api/publishing/media?token=${encodeURIComponent(token)}`;
}
