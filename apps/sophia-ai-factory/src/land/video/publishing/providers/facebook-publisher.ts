/**
 * Facebook Publisher Adapter — Page Reels via Graph API v21.0.
 * Single-call /video_reels with file_url + video_state=PUBLISHED (KISS).
 * Page Access Tokens never expire (NEVER_EXPIRES) when derived from long-lived user token.
 * Fails closed with `NonRetriableError` when FACEBOOK_APP_ID is absent (unless fixture egress is active).
 */

import { NonRetriableError } from 'inngest';
import type { Publisher, PublishMeta, PublishStatus, MetricsJson } from './publisher-interface';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import { resolveProviderEgress } from '@/tree/publishing/provider-fixture-egress';
import {
  buildFacebookReelDescription,
  parseFacebookInsights,
  type FBVideoResponse,
  type FBInsightsResponse,
} from './facebook-publisher-helpers';
import {
  isCanonicalPrivateR2Uri,
  resolvePrivateMediaFromR2,
} from '../private-media-resolver';

function assertFacebookConfigured(): void {
  if (!process.env.FACEBOOK_APP_ID && resolveProviderEgress('facebook').mode !== 'fixture') {
    throw new NonRetriableError(
      'PROVIDER_NOT_CONFIGURED: FACEBOOK_APP_ID is required for Facebook publishing',
    );
  }
}

export class FacebookPublisher implements Publisher {
  constructor(
    private readonly pageAccessToken: string,
    private readonly pageId: string,
  ) {}

  async upload(videoUrl: string, meta: PublishMeta): Promise<string> {
    assertFacebookConfigured();

    if (!shouldAllowRequest('facebook')) {
      throw new Error('Circuit breaker open for Facebook — too many failures');
    }

    try {
      const egress = resolveProviderEgress('facebook');
      if (egress.mode === 'fixture' && !isCanonicalPrivateR2Uri(videoUrl)) {
        throw new NonRetriableError(
          'PROVIDER_FIXTURE_REQUIRES_CANONICAL_R2_URI: Facebook fixture mode requires a canonical r2://private/distribution/ URI',
        );
      }

      const description = buildFacebookReelDescription(meta);

      let res: Response;
      if (isCanonicalPrivateR2Uri(videoUrl)) {
        const ownerUserId = (meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string }).ownerUserId ?? '';
        const ownerOrgId = (meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string }).ownerOrgId;
        const resolved = await resolvePrivateMediaFromR2({
          uri: videoUrl,
          expectedUserId: ownerUserId,
          ...(ownerOrgId ? { expectedOrgId: ownerOrgId } : {}),
        });
        const form = new FormData();
        form.append('source', new Blob([resolved.bytes as BlobPart], { type: resolved.contentType }), 'video.mp4');
        form.append('description', description);
        form.append('video_state', 'PUBLISHED');
        form.append('access_token', this.pageAccessToken);
        res = await fetch(`${egress.graphBaseUrl}/${this.pageId}/video_reels`, {
          method: 'POST',
          redirect: 'manual',
          body: form,
        });
      } else {
        res = await fetch(`${egress.graphBaseUrl}/${this.pageId}/video_reels`, {
          method: 'POST',
          redirect: 'manual',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            video_url: videoUrl,
            description,
            video_state: 'PUBLISHED',
            access_token: this.pageAccessToken,
          }),
        });
      }

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Facebook video_reels publish failed (${res.status}): ${text.slice(0, 300)}`);
      }

      const data = (await res.json()) as FBVideoResponse;
      if (!data.id) {
        throw new Error(`Facebook publish returned no id: ${data.error?.message ?? 'unknown'}`);
      }

      recordSuccess('facebook');
      return data.id;
    } catch (error) {
      recordFailure('facebook', classifyError(error));
      throw error;
    }
  }

  async pollStatus(externalPostId: string): Promise<PublishStatus> {
    assertFacebookConfigured();

    if (!shouldAllowRequest('facebook')) return 'processing';

    try {
      const egress = resolveProviderEgress('facebook');
      const res = await fetch(
        `${egress.graphBaseUrl}/${externalPostId}?fields=status&access_token=${this.pageAccessToken}`,
        { redirect: 'manual' },
      );

      if (!res.ok) return 'failed';

      const data = (await res.json()) as FBVideoResponse;
      const code = data.status?.video_status;

      if (code === 'ready') return 'live';
      if (code === 'error') return 'failed';
      return 'processing';
    } catch (error) {
      recordFailure('facebook', classifyError(error));
      return 'processing';
    }
  }

  async getMetrics(externalPostId: string): Promise<MetricsJson> {
    assertFacebookConfigured();

    if (!shouldAllowRequest('facebook')) return { views: 0, likes: 0, comments: 0 };

    try {
      const egress = resolveProviderEgress('facebook');
      const metrics = 'total_video_impressions,total_video_views,post_video_likes_by_reaction_type';
      const res = await fetch(
        `${egress.graphBaseUrl}/${externalPostId}/video_insights?metric=${metrics}&access_token=${this.pageAccessToken}`,
        { redirect: 'manual' },
      );

      if (!res.ok) return { views: 0, likes: 0, comments: 0 };

      const data = (await res.json()) as FBInsightsResponse;
      return parseFacebookInsights(data);
    } catch (error) {
      recordFailure('facebook', classifyError(error));
      return { views: 0, likes: 0, comments: 0 };
    }
  }

  async delete(_postId: string): Promise<void> {
    // Platform-specific deletion not implemented
    logger.warn('[facebook-publisher.ts] delete not implemented');
  }
}
