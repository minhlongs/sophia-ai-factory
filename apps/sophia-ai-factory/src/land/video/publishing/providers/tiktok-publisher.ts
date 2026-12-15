/**
 * TikTok Publisher Adapter
 * Wraps tiktok-oauth-client (PULL_FROM_URL) and tiktok-chunked-upload (FILE_UPLOAD for r2://).
 * Fails closed with `NonRetriableError` when TIKTOK_CLIENT_KEY is absent.
 */

import { NonRetriableError } from 'inngest';
import type { Publisher, PublishMeta, PublishStatus, MetricsJson } from './publisher-interface';
import { publishVideo, checkPublishStatus } from '@/land/tiktok/tiktok-oauth-client';
import { isCanonicalPrivateR2Uri } from '../private-media-resolver';
import {
  resolveTikTokPublishMode,
  uploadVideoChunkedToTikTok,
} from '@/tree/publishing/tiktok-chunked-upload';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';

function assertTikTokConfigured(): void {
  if (!process.env.TIKTOK_CLIENT_KEY) {
    throw new NonRetriableError(
      'PROVIDER_NOT_CONFIGURED: TIKTOK_CLIENT_KEY is required for TikTok publishing',
    );
  }
}

function buildTikTokPostInfo(title: string, meta: PublishMeta) {
  return {
    title,
    privacy_level: meta.tiktokPrivacyLevel ?? 'SELF_ONLY',
    ...(typeof meta.brandOrganicToggle === 'boolean'
      ? { brand_organic_toggle: meta.brandOrganicToggle }
      : {}),
    ...(typeof meta.brandContentToggle === 'boolean'
      ? { brand_content_toggle: meta.brandContentToggle }
      : {}),
  };
}

export class TikTokPublisher implements Publisher {
  constructor(private readonly accessToken: string) {}

  private async dispatchUpload(videoUrl: string, title: string, meta: PublishMeta): Promise<string> {
    const publishMode = resolveTikTokPublishMode(meta.publishMode, meta.grantedScopes);
    if (videoUrl.startsWith('r2://') || publishMode === 'inbox_draft') {
      if (videoUrl.startsWith('r2://') && !isCanonicalPrivateR2Uri(videoUrl)) {
        throw new NonRetriableError('INVALID_PRIVATE_MEDIA_URI: non-canonical r2:// URI');
      }
      const ownedMeta = meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string };
      const result = await uploadVideoChunkedToTikTok({
        accessToken: this.accessToken,
        videoUrl,
        ownerUserId: ownedMeta.ownerUserId,
        ownerOrgId: ownedMeta.ownerOrgId,
        publishMode,
        ...(meta.grantedScopes ? { grantedScopes: meta.grantedScopes } : {}),
        ...(publishMode === 'direct' ? { postInfo: buildTikTokPostInfo(title, meta) } : {}),
      });
      return result.publishId;
    }

    return publishVideo({
      accessToken: this.accessToken,
      videoUrl,
      title,
      ...(meta.tiktokPrivacyLevel ? { privacyLevel: meta.tiktokPrivacyLevel } : {}),
      ...(typeof meta.brandOrganicToggle === 'boolean' ? { brandOrganicToggle: meta.brandOrganicToggle } : {}),
      ...(typeof meta.brandContentToggle === 'boolean' ? { brandContentToggle: meta.brandContentToggle } : {}),
    });
  }

  async upload(videoUrl: string, meta: PublishMeta): Promise<string> {
    assertTikTokConfigured();

    if (!shouldAllowRequest('tiktok')) {
      throw new Error('Circuit breaker open for TikTok — too many failures');
    }

    try {
      const rawCaption = meta.caption.startsWith('#ad ') ? meta.caption : `#ad ${meta.caption}`;
      const publishId = await this.dispatchUpload(videoUrl, rawCaption.slice(0, 150), meta);
      recordSuccess('tiktok');
      return publishId;
    } catch (error) {
      const kind = classifyError(error);
      recordFailure('tiktok', kind);
      throw error;
    }
  }

  async pollStatus(externalPostId: string): Promise<PublishStatus> {
    assertTikTokConfigured();

    if (!shouldAllowRequest('tiktok')) return 'processing';

    try {
      const result = await checkPublishStatus(this.accessToken, externalPostId);
      const s = result.status.toUpperCase();

      if (s === 'PUBLISH_COMPLETE' || s === 'SUCCESS' || s === 'SEND_TO_USER_INBOX') {
        recordSuccess('tiktok');
        return 'live';
      }
      if (s === 'FAILED' || s === 'ERROR') return 'failed';
      recordSuccess('tiktok');
      return 'processing';
    } catch (error) {
      const kind = classifyError(error);
      recordFailure('tiktok', kind);
      throw error;
    }
  }

  async getMetrics(_externalPostId: string): Promise<MetricsJson> {
    assertTikTokConfigured();

    if (!shouldAllowRequest('tiktok')) return { views: 0, likes: 0, comments: 0 };

    try {
      recordSuccess('tiktok');
      return { views: 0, likes: 0, comments: 0, shares: 0, _note: 'metrics_pending_scope' };
    } catch (error) {
      const kind = classifyError(error);
      recordFailure('tiktok', kind);
      throw error;
    }
  }

  async delete(_postId: string): Promise<void> {
    logger.warn('[tiktok-publisher.ts] delete not implemented');
  }
}
