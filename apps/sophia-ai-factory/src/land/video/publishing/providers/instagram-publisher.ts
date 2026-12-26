/**
 * Instagram Publisher Adapter
 * Uses Instagram Graph API (Business accounts only).
 * Fails closed with `NonRetriableError` when INSTAGRAM_APP_ID is absent.
 */

import type { Publisher, PublishMeta, PublishStatus, MetricsJson } from './publisher-interface';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import { assertInstagramConfigured } from './instagram-helpers';
import { resolveInstagramOAuthCredentialsForUser } from '@/land/instagram/oauth/byok-oauth-resolver';
import {
  buildCaption,
  createMediaContainer,
  fetchMediaInsights,
  fetchMediaStatusCode,
  publishContainer,
} from './instagram-graph-api';

const EMPTY_METRICS: MetricsJson = { views: 0, likes: 0, comments: 0 };

export class InstagramPublisher implements Publisher {
  private byokVerified = false;

  constructor(
    private readonly accessToken: string,
    private readonly igUserId: string,
    private readonly ownerContext?: { readonly userId?: string; readonly tenantId?: string },
  ) {}

  private async ensureConfigured(meta?: PublishMeta): Promise<void> {
    if (process.env.INSTAGRAM_APP_ID || this.byokVerified) return;
    const ownedMeta = meta as (PublishMeta & { ownerUserId?: string; ownerOrgId?: string }) | undefined;
    const ownerUserId = ownedMeta?.ownerUserId ?? this.ownerContext?.userId;
    const ownerOrgId = ownedMeta?.ownerOrgId ?? this.ownerContext?.tenantId;
    if (ownerUserId) {
      const byokOAuth = await resolveInstagramOAuthCredentialsForUser(ownerUserId, ownerOrgId);
      if (byokOAuth) {
        this.byokVerified = true;
        return;
      }
    }
    assertInstagramConfigured();
  }

  async upload(videoUrl: string, meta: PublishMeta): Promise<string> {
    await this.ensureConfigured(meta);

    if (!shouldAllowRequest('instagram')) {
      throw new Error('Circuit breaker open for instagram');
    }

    try {
      const ownedMeta = meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string };
      const containerId = await createMediaContainer(
        this.igUserId,
        this.accessToken,
        videoUrl,
        buildCaption(meta),
        {
          ...(ownedMeta.ownerUserId ? { ownerUserId: ownedMeta.ownerUserId } : {}),
          ...(ownedMeta.ownerOrgId ? { ownerOrgId: ownedMeta.ownerOrgId } : {}),
        },
      );
      const publishedId = await publishContainer(this.igUserId, this.accessToken, containerId);
      recordSuccess('instagram');
      return publishedId;
    } catch (error) {
      recordFailure('instagram', classifyError(error));
      throw error;
    }
  }

  async pollStatus(externalPostId: string): Promise<PublishStatus> {
    await this.ensureConfigured();

    if (!shouldAllowRequest('instagram')) return 'processing';

    try {
      const code = await fetchMediaStatusCode(externalPostId, this.accessToken, this.byokVerified);
      if (code === null) return 'processing';
      recordSuccess('instagram');

      if (code === 'FINISHED' || code === 'PUBLISHED') return 'live';
      if (code === 'ERROR') return 'failed';
      return 'processing';
    } catch (error) {
      recordFailure('instagram', classifyError(error));
      return 'processing';
    }
  }

  async getMetrics(externalPostId: string): Promise<MetricsJson> {
    await this.ensureConfigured();

    if (!shouldAllowRequest('instagram')) return { ...EMPTY_METRICS };

    try {
      const data = await fetchMediaInsights(externalPostId, this.accessToken, this.byokVerified);
      if (!data) return { ...EMPTY_METRICS };
      recordSuccess('instagram');

      const find = (name: string) =>
        data.data?.find((m) => m.name === name)?.values?.[0]?.value ?? 0;

      return {
        views: find('impressions'),
        reach: find('reach'),
        likes: find('likes'),
        comments: find('comments'),
        shares: find('shares'),
      };
    } catch (error) {
      recordFailure('instagram', classifyError(error));
      return { ...EMPTY_METRICS };
    }
  }

  async delete(_postId: string): Promise<void> {
    logger.warn('[instagram-publisher.ts] delete not implemented');
  }
}
