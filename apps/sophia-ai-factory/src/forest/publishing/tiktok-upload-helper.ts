import type { PublishParams, PublishResult } from './platform-adapter';
import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import { uploadVideoChunkedToTikTok } from '@/tree/publishing/tiktok-chunked-upload';
import {
  fetchTikTokCreatorInfo,
  resolveTikTokPublishPlan,
  isDurationAllowed,
  logPublishDowngrade,
} from '@/tree/social/publisher/tiktok-creator-info';

export const TT_API = 'https://open.tiktokapis.com/v2';

export { TIKTOK_CREATOR_INFO_ENDPOINT } from '@/tree/social/publisher/tiktok-creator-info';

export interface TikTokPublishResult extends PublishResult {
  /** Explicit warning returned when TikTok downgrades visibility to SELF_ONLY (unaudited app, not a shadowban). */
  downgradeWarning?: string;
}

const SELF_ONLY_DOWNGRADE_WARNING =
  'TikTok downgraded this upload to SELF_ONLY (private draft) because the connected TikTok app/account is not audited for public API posting. This is NOT an AI shadowban — review and publish manually from the TikTok app or complete TikTok app audit.';

export async function uploadTikTokVideo(
  accessToken: string,
  params: PublishParams,
): Promise<TikTokPublishResult> {
  if (!shouldAllowRequest('tiktok')) {
    throw new Error('[TikTok] Circuit breaker open for tiktok');
  }
  try {
    // TikTok answers an unaudited publish with HTTP 200 and a SELF_ONLY post,
    // so the creator's own capability report decides the privacy level.
    const capabilities = await fetchTikTokCreatorInfo(accessToken);
    if (
      typeof params.durationSeconds === 'number' &&
      !isDurationAllowed(capabilities, params.durationSeconds)
    ) {
      throw new Error(
        `[tiktok-adapter] Video duration (${params.durationSeconds}s) exceeds creator max_video_post_duration_sec (${capabilities.maxVideoDurationSeconds}s)`,
      );
    }
    const plan = resolveTikTokPublishPlan({
      capabilities,
      requested: params.privacy === 'public' ? 'public' : 'private',
      onUnavailable: 'downgrade',
    });
    let downgradeWarning: string | undefined;
    if (plan.downgraded) {
      logPublishDowngrade({ channelId: params.channelId ?? 'unknown', plan });
      downgradeWarning = SELF_ONLY_DOWNGRADE_WARNING;
    }

    const ownerParams = params as PublishParams & { ownerUserId?: string; ownerOrgId?: string };
    const { publishId } = await uploadVideoChunkedToTikTok({
      accessToken,
      videoUrl: params.videoUrl,
      apiBaseUrl: TT_API,
      ownerUserId: ownerParams.ownerUserId,
      ownerOrgId: ownerParams.ownerOrgId,
      postInfo: {
        title: params.title,
        privacy_level: plan.privacyLevel,
        disable_duet: plan.disableDuet,
        disable_comment: plan.disableComment,
        disable_stitch: plan.disableStitch,
        is_aigc: params.containsSyntheticMedia ?? true,
      },
    });

    recordSuccess('tiktok');
    logger.info('[tiktok-adapter] Upload initiated', { publishId });

    return {
      platformVideoId: publishId,
      status: 'processing',
      ...(downgradeWarning ? { downgradeWarning } : {}),
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('Circuit breaker')) throw error;
    recordFailure('tiktok', classifyError(error));
    throw error;
  }
}
