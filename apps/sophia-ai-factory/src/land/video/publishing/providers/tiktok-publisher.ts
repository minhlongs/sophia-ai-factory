/**
 * TikTok Publisher Adapter
 * Wraps tiktok-oauth-client (PULL_FROM_URL) and tiktok-chunked-upload (FILE_UPLOAD for r2://).
 * Fails closed with `NonRetriableError` when TIKTOK_CLIENT_KEY is absent.
 */

import { NonRetriableError } from 'inngest';
import type {
  Publisher,
  PublishMeta,
  PublishStatus,
  MetricsJson,
  ProviderUploadMeta,
} from './publisher-interface';
import { publishVideo, checkPublishStatus } from '@/land/tiktok/tiktok-oauth-client';
import { resolveTikTokOAuthCredentialsForUser } from '@/land/tiktok/oauth/byok-oauth-resolver';
import { isCanonicalPrivateR2Uri } from '../private-media-resolver';
import {
  resolveTikTokPublishMode,
  uploadVideoChunkedToTikTok,
  type TikTokChunkedUploadResult,
  type TikTokPublishMode,
} from '@/tree/publishing/tiktok-chunked-upload';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';

export interface TikTokUploadMeta extends ProviderUploadMeta {
  readonly publishId: string;
  readonly publishMode: TikTokPublishMode;
  readonly effectivePrivacyLevel:
    | 'PUBLIC_TO_EVERYONE'
    | 'MUTUAL_FOLLOW_FRIENDS'
    | 'SELF_ONLY'
    | 'INBOX_DRAFT';
  readonly downgradeWarning?: string;
}

const PRIVATE_PRIVACY_WARNING =
  'TikTok post published with SELF_ONLY privacy (visible only to account owner; unaudited app or default privacy fallback).';

function assertTikTokConfigured(): void {
  if (!process.env.TIKTOK_CLIENT_KEY) {
    throw new NonRetriableError(
      'PROVIDER_NOT_CONFIGURED: TIKTOK_CLIENT_KEY is required for TikTok publishing',
    );
  }
}

const STANDALONE_AD_DISCLOSURE_RE = /(?:^|\s)#ad(?:\b|\s|$)/i;
const TIKTOK_MAX_TITLE_LENGTH = 150;

function hasStandaloneAdDisclosure(caption: string): boolean {
  return STANDALONE_AD_DISCLOSURE_RE.test(caption);
}

function buildTikTokAdTitle(caption: string): string {
  const capped = caption.slice(0, TIKTOK_MAX_TITLE_LENGTH);
  if (hasStandaloneAdDisclosure(capped)) {
    return capped;
  }
  if (hasStandaloneAdDisclosure(caption)) {
    return `${caption.slice(0, TIKTOK_MAX_TITLE_LENGTH - 4).trimEnd()} #ad`;
  }
  return `#ad ${caption}`.slice(0, TIKTOK_MAX_TITLE_LENGTH);
}

function buildTikTokPostInfo(title: string, meta: PublishMeta) {
  return {
    title,
    privacy_level: meta.tiktokPrivacyLevel ?? 'SELF_ONLY',
    is_aigc: meta.containsSyntheticMedia ?? true,
    ...(typeof meta.brandOrganicToggle === 'boolean'
      ? { brand_organic_toggle: meta.brandOrganicToggle }
      : {}),
    ...(typeof meta.brandContentToggle === 'boolean'
      ? { brand_content_toggle: meta.brandContentToggle }
      : {}),
  };
}

function isPrivateDowngradeWarning(warning?: string): boolean {
  return Boolean(warning && /self_only|private|downgrad/i.test(warning));
}

export class TikTokPublisher implements Publisher {
  private lastUploadMeta: TikTokUploadMeta | null = null;
  private readonly uploadMetaByPostId = new Map<string, TikTokUploadMeta>();
  private byokVerified = false;

  constructor(
    private readonly accessToken: string,
    private readonly ownerContext?: { readonly userId?: string; readonly tenantId?: string },
  ) {}

  private async ensureConfigured(meta?: PublishMeta): Promise<void> {
    if (process.env.TIKTOK_CLIENT_KEY || this.byokVerified) return;
    const ownedMeta = meta as (PublishMeta & { ownerUserId?: string; ownerOrgId?: string }) | undefined;
    const ownerUserId = ownedMeta?.ownerUserId ?? this.ownerContext?.userId;
    const ownerOrgId = ownedMeta?.ownerOrgId ?? this.ownerContext?.tenantId;
    if (ownerUserId) {
      const byokOAuth = await resolveTikTokOAuthCredentialsForUser(ownerUserId, ownerOrgId);
      if (byokOAuth) {
        this.byokVerified = true;
        return;
      }
    }
    assertTikTokConfigured();
  }

  getLastUploadMeta(): TikTokUploadMeta | null {
    return this.lastUploadMeta;
  }

  private recordUploadMeta(meta: TikTokUploadMeta): TikTokUploadMeta {
    this.lastUploadMeta = meta;
    this.uploadMetaByPostId.set(meta.publishId, meta);
    return meta;
  }

  private async dispatchChunkedUpload(
    videoUrl: string,
    title: string,
    meta: PublishMeta,
    publishMode: 'direct' | 'inbox_draft',
  ): Promise<TikTokUploadMeta> {
    if (videoUrl.startsWith('r2://') && !isCanonicalPrivateR2Uri(videoUrl)) {
      throw new NonRetriableError('INVALID_PRIVATE_MEDIA_URI: non-canonical r2:// URI');
    }
    const ownedMeta = meta as PublishMeta & { ownerUserId?: string; ownerOrgId?: string };
    const postInfo = publishMode === 'direct' ? buildTikTokPostInfo(title, meta) : undefined;
    const result = (await uploadVideoChunkedToTikTok({
      accessToken: this.accessToken,
      videoUrl,
      ownerUserId: ownedMeta.ownerUserId,
      ownerOrgId: ownedMeta.ownerOrgId,
      publishMode,
      ...(meta.grantedScopes ? { grantedScopes: meta.grantedScopes } : {}),
      ...(postInfo ? { postInfo } : {}),
    })) as TikTokChunkedUploadResult & {
      effectivePrivacyLevel?: TikTokUploadMeta['effectivePrivacyLevel'];
      downgradeWarning?: string;
    };

    const resolvedMode = result.publishMode ?? publishMode;
    const fallbackPrivacy = resolvedMode === 'inbox_draft' ? 'INBOX_DRAFT' : (postInfo?.privacy_level ?? 'SELF_ONLY');
    const effectivePrivacyLevel: TikTokUploadMeta['effectivePrivacyLevel'] =
      result.effectivePrivacyLevel ?? fallbackPrivacy;
    const fallbackWarning =
      resolvedMode === 'inbox_draft'
        ? result.userGuidance
        : effectivePrivacyLevel === 'SELF_ONLY'
          ? PRIVATE_PRIVACY_WARNING
          : undefined;
    const downgradeWarning = result.downgradeWarning ?? fallbackWarning;

    return this.recordUploadMeta({
      publishId: result.publishId,
      publishMode: resolvedMode,
      effectivePrivacyLevel,
      ...(downgradeWarning ? { downgradeWarning } : {}),
    });
  }

  private async dispatchUpload(
    videoUrl: string,
    title: string,
    meta: PublishMeta,
  ): Promise<TikTokUploadMeta> {
    const publishMode = resolveTikTokPublishMode(meta.publishMode, meta.grantedScopes);
    if (videoUrl.startsWith('r2://') || publishMode === 'inbox_draft') {
      return this.dispatchChunkedUpload(videoUrl, title, meta, publishMode);
    }

    const effectivePrivacyLevel = meta.tiktokPrivacyLevel ?? 'SELF_ONLY';
    const publishId = await publishVideo({
      accessToken: this.accessToken,
      videoUrl,
      title,
      isAigc: meta.containsSyntheticMedia ?? true,
      ...(meta.tiktokPrivacyLevel ? { privacyLevel: meta.tiktokPrivacyLevel } : {}),
      ...(typeof meta.brandOrganicToggle === 'boolean' ? { brandOrganicToggle: meta.brandOrganicToggle } : {}),
      ...(typeof meta.brandContentToggle === 'boolean' ? { brandContentToggle: meta.brandContentToggle } : {}),
    });

    const downgradeWarning = effectivePrivacyLevel === 'SELF_ONLY' ? PRIVATE_PRIVACY_WARNING : undefined;
    return this.recordUploadMeta({
      publishId,
      publishMode: 'direct',
      effectivePrivacyLevel,
      ...(downgradeWarning ? { downgradeWarning } : {}),
    });
  }

  async uploadWithMeta(videoUrl: string, meta: PublishMeta): Promise<TikTokUploadMeta> {
    await this.ensureConfigured(meta);

    if (!shouldAllowRequest('tiktok')) {
      throw new Error('Circuit breaker open for TikTok — too many failures');
    }

    try {
      const uploadMeta = await this.dispatchUpload(videoUrl, buildTikTokAdTitle(meta.caption), meta);
      recordSuccess('tiktok');
      return uploadMeta;
    } catch (error) {
      const kind = classifyError(error);
      recordFailure('tiktok', kind);
      throw error;
    }
  }

  async upload(videoUrl: string, meta: PublishMeta): Promise<string> {
    const uploadMeta = await this.uploadWithMeta(videoUrl, meta);
    return uploadMeta.publishId;
  }

  /**
   * Generic return preserves covariant assignability with canonical seed Publisher
   * while defaulting callers to the extended PublishStatus union.
   */
  async pollStatus<T extends PublishStatus = PublishStatus>(
    externalPostId: string,
    uploadContext?: Partial<TikTokUploadMeta>,
  ): Promise<T> {
    await this.ensureConfigured();

    if (!shouldAllowRequest('tiktok')) return 'processing' as T;

    try {
      const result = await checkPublishStatus(this.accessToken, externalPostId);
      const s = result.status.toUpperCase();
      const meta =
        uploadContext ?? this.uploadMetaByPostId.get(externalPostId) ?? this.lastUploadMeta;

      if (s === 'FAILED' || s === 'ERROR') {
        return 'failed' as T;
      }

      if (s === 'SEND_TO_USER_INBOX') {
        recordSuccess('tiktok');
        return 'draft_pending_manual' as T;
      }

      if (s === 'PUBLISH_COMPLETE' || s === 'SUCCESS') {
        recordSuccess('tiktok');
        if (meta?.publishMode === 'inbox_draft') {
          return 'draft_pending_manual' as T;
        }
        if (
          meta?.effectivePrivacyLevel === 'SELF_ONLY' ||
          isPrivateDowngradeWarning(meta?.downgradeWarning)
        ) {
          return 'live_private' as T;
        }
        return 'live' as T;
      }

      recordSuccess('tiktok');
      return 'processing' as T;
    } catch (error) {
      const kind = classifyError(error);
      recordFailure('tiktok', kind);
      throw error;
    }
  }

  async getMetrics(_externalPostId: string): Promise<MetricsJson> {
    await this.ensureConfigured();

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
