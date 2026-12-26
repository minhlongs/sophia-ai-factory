/**
 * YouTube Publisher Adapter
 * Wraps YouTube resumable upload for the Publisher interface.
 * Fails closed with `NonRetriableError` when credentials are missing.
 */

import { NonRetriableError } from 'inngest';
import type { Publisher, PublishMeta, PublishStatus, MetricsJson } from './publisher-interface';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import { isProvenanceBlockedError } from '@/tree/publishing/synthetic-media-disclosure';
import { resolveProviderEgress } from '@/tree/publishing/provider-fixture-egress';
import { resolveYouTubeOAuthCredentialsForUser } from '@/land/youtube/oauth/byok-oauth-resolver';
import {
  buildYouTubeMetadata,
  isYouTubeConfigured,
  performResumableYouTubeUpload,
  type YouTubeVideoResource,
} from './youtube-upload-helper';

function assertYouTubeConfigured(): void {
  if (!isYouTubeConfigured()) {
    throw new NonRetriableError(
      'PROVIDER_NOT_CONFIGURED: GOOGLE_CLIENT_ID, YOUTUBE_CLIENT_ID, or personal youtube_oauth BYOK credentials required for YouTube publishing',
    );
  }
}

export class YouTubePublisher implements Publisher {
  private byokVerified = false;

  constructor(
    private readonly accessToken: string,
    private readonly ownerContext?: { readonly userId?: string; readonly tenantId?: string },
  ) {}

  private async ensureConfigured(meta?: PublishMeta): Promise<void> {
    if (isYouTubeConfigured() || this.byokVerified) return;
    const ownedMeta = meta as (PublishMeta & { ownerUserId?: string; ownerOrgId?: string }) | undefined;
    const ownerUserId = ownedMeta?.ownerUserId ?? this.ownerContext?.userId;
    const ownerOrgId = ownedMeta?.ownerOrgId ?? this.ownerContext?.tenantId;
    if (ownerUserId) {
      const byokOAuth = await resolveYouTubeOAuthCredentialsForUser(ownerUserId, ownerOrgId);
      if (byokOAuth) {
        this.byokVerified = true;
        return;
      }
    }
    assertYouTubeConfigured();
  }

  async upload(videoUrl: string, meta: PublishMeta): Promise<string> {
    // Evaluate provenance synchronously before credential checks or the
    // shared platform circuit breaker so blocked claims never bypass the gate
    // or trip the breaker for other tenants.
    const metadata = buildYouTubeMetadata(meta);

    await this.ensureConfigured(meta);

    if (!shouldAllowRequest('youtube')) {
      throw new Error('Circuit breaker open for YouTube — too many failures');
    }

    try {
      const videoId = await performResumableYouTubeUpload(
        this.accessToken,
        videoUrl,
        meta,
        metadata,
      );
      recordSuccess('youtube');
      return videoId;
    } catch (error) {
      if (!isProvenanceBlockedError(error)) {
        recordFailure('youtube', classifyError(error));
      }
      throw error;
    }
  }

  async pollStatus(externalPostId: string): Promise<PublishStatus> {
    await this.ensureConfigured();

    if (!shouldAllowRequest('youtube')) return 'processing';

    try {
      const egress = resolveProviderEgress('youtube');
      const res = await fetch(
        `${egress.videosUrl}?part=status&id=${encodeURIComponent(externalPostId)}`,
        {
          redirect: 'manual',
          headers: { Authorization: `Bearer ${this.accessToken}` },
        },
      );

      if (!res.ok) return 'processing';

      const data = (await res.json()) as { items?: YouTubeVideoResource[] };
      const item = data.items?.[0];
      const uploadStatus = item?.status?.uploadStatus;

      if (uploadStatus === 'processed') {
        recordSuccess('youtube');
        if (item?.status?.privacyStatus === 'private') {
          logger.warn('[youtube-publisher.ts] YouTube video processed with private visibility', {
            externalPostId,
          });
          return 'live_private';
        }
        return 'live';
      }
      if (uploadStatus === 'failed' || uploadStatus === 'rejected') return 'failed';
      return 'processing';
    } catch (error) {
      recordFailure('youtube', classifyError(error));
      return 'processing';
    }
  }

  async getMetrics(externalPostId: string): Promise<MetricsJson> {
    await this.ensureConfigured();

    if (!shouldAllowRequest('youtube')) {
      return { views: 0, likes: 0, comments: 0 };
    }

    try {
      const egress = resolveProviderEgress('youtube');
      const res = await fetch(
        `${egress.videosUrl}?part=statistics&id=${encodeURIComponent(externalPostId)}`,
        {
          redirect: 'manual',
          headers: { Authorization: `Bearer ${this.accessToken}` },
        },
      );

      if (!res.ok) return { views: 0, likes: 0, comments: 0 };

      const data = (await res.json()) as { items?: YouTubeVideoResource[] };
      const stats = data.items?.[0]?.statistics;

      recordSuccess('youtube');
      return {
        views: Number(stats?.viewCount ?? 0),
        likes: Number(stats?.likeCount ?? 0),
        comments: Number(stats?.commentCount ?? 0),
      };
    } catch (error) {
      recordFailure('youtube', classifyError(error));
      return { views: 0, likes: 0, comments: 0 };
    }
  }

  async delete(_postId: string): Promise<void> {
    logger.warn('[youtube-publisher.ts] delete not implemented');
  }
}
