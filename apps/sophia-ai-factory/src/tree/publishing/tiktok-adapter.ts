import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import type { PlatformAdapter, PublishParams, PublishResult } from './platform-adapter';
import { logger } from '@/seed/utils/logger-utility';
import {
  TT_API,
  checkTikTokPublishStatus,
  refreshTikTokAccessToken,
} from './tiktok-status-and-auth';
import {
  resolveTikTokPublishMode,
  uploadVideoChunkedToTikTok,
  type TikTokPublishMode,
} from './tiktok-chunked-upload';
import {
  fetchTikTokCreatorInfo,
  resolveTikTokPublishPlan,
  isDurationAllowed,
  logPublishDowngrade,
} from '@/tree/social/publisher/tiktok-creator-info';

type TikTokAdapterParams = PublishParams & {
  ownerUserId?: string;
  ownerOrgId?: string;
  publishMode?: TikTokPublishMode;
  grantedScopes?: readonly string[];
};

export interface TikTokAdapterPublishResult extends PublishResult {
  publishMode?: TikTokPublishMode;
  userGuidance?: string;
}

export const tiktokAdapter: PlatformAdapter = {
  platform: 'tiktok',

  async uploadVideo(accessToken: string, params: PublishParams): Promise<TikTokAdapterPublishResult> {
    if (!shouldAllowRequest('tiktok')) {
      throw new Error('[tiktok-adapter] Circuit breaker open for tiktok');
    }
    try {
      const extendedParams = params as TikTokAdapterParams;
      const publishMode = resolveTikTokPublishMode(
        extendedParams.publishMode,
        extendedParams.grantedScopes,
      );

      if (publishMode === 'inbox_draft') {
        const { publishId, userGuidance } = await uploadVideoChunkedToTikTok({
          accessToken,
          videoUrl: params.videoUrl,
          apiBaseUrl: TT_API,
          publishMode: 'inbox_draft',
          ownerUserId: extendedParams.ownerUserId,
          ownerOrgId: extendedParams.ownerOrgId,
        });

        recordSuccess('tiktok');
        logger.info('[tiktok-adapter] Inbox draft upload initiated', { publishId });

        return {
          platformVideoId: publishId,
          status: 'processing',
          publishMode: 'inbox_draft',
          ...(userGuidance ? { userGuidance } : {}),
        };
      }

      // TikTok answers an unaudited publish with HTTP 200 and a SELF_ONLY post,
      // so mapping intent straight onto a privacy level reports a public
      // publish that never happened. The creator's own capability report
      // decides the level and the switches instead.
      const capabilities = await fetchTikTokCreatorInfo(accessToken);
      const effectiveDurationSec = params.durationSeconds ?? params.durationSec;
      if (
        typeof effectiveDurationSec === 'number' &&
        !isDurationAllowed(capabilities, effectiveDurationSec)
      ) {
        throw new Error(
          `[tiktok-adapter] Video duration (${effectiveDurationSec}s) exceeds creator max_video_post_duration_sec (${capabilities.maxVideoDurationSeconds}s)`,
        );
      }
      const plan = resolveTikTokPublishPlan({
        capabilities,
        requested: params.privacy === 'public' ? 'public' : 'private',
        onUnavailable: 'downgrade',
      });
      if (plan.downgraded) {
        logPublishDowngrade({ channelId: 'tiktok-adapter', plan });
      }

      const { publishId } = await uploadVideoChunkedToTikTok({
        accessToken,
        videoUrl: params.videoUrl,
        apiBaseUrl: TT_API,
        publishMode: 'direct',
        ownerUserId: extendedParams.ownerUserId,
        ownerOrgId: extendedParams.ownerOrgId,
        postInfo: {
          title: params.title,
          privacy_level: plan.privacyLevel,
          disable_duet: plan.disableDuet,
          disable_comment: plan.disableComment,
          disable_stitch: plan.disableStitch,
        },
      });

      recordSuccess('tiktok');
      logger.info('[tiktok-adapter] Upload initiated', { publishId });

      return {
        platformVideoId: publishId,
        status: 'processing',
      };
    } catch (err) {
      const kind = classifyError(err);
      recordFailure('tiktok', kind);
      throw err;
    }
  },

  checkStatus: checkTikTokPublishStatus,
  refreshToken: refreshTikTokAccessToken,
};
