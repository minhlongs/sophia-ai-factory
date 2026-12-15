/**
 * Platform Adapter Dispatcher (Fail-Closed)
 * Layer: Forest
 *
 * @module forest/publishing/distributor/adapter-dispatcher
 */

import { NonRetriableError } from 'inngest';
import type { ViralPlatform, ViralPublishInput } from '@/seed/types/growth';
import { producePublishProvenance } from '@/tree/youtube-strategy/provenance-producer';
import { evaluatePublishingAdmission } from '@/tree/publishing/publishing-admission';
import { tiktokAdapter } from '../tiktok-adapter';
import { youtubeAdapter } from '../youtube-adapter';
import { instagramAdapter } from '../instagram-adapter';
import { facebookAdapter } from '@/tree/publishing/facebook-adapter';
import {
  isSocialRelayProvider,
  publishViaSocialRelay,
  type SocialRelayConfig,
  type SocialRelayPlatform,
} from '@/tree/publishing/social-relay-adapter';
import { resolveByokKey, dispatchXTweet } from './adapter-url-helpers';

export interface DispatchUploadResult {
  postId: string;
  postUrl: string | undefined;
  status: 'published' | 'scheduled' | 'simulated';
}

function mapPlatformToSocialRelay(platform: ViralPlatform): SocialRelayPlatform | null {
  if (platform === 'tiktok') return 'tiktok';
  if (platform === 'youtube_shorts') return 'youtube';
  if (platform === 'instagram_reels') return 'instagram';
  return null;
}

function resolveSocialRelayFromRecord(
  byokRecord?: Record<string, string | undefined>,
): { config: SocialRelayConfig; preferred: boolean } | null {
  const apiKey = byokRecord?.socialRelayApiKey?.trim();
  if (!apiKey) return null;
  const provider = isSocialRelayProvider(byokRecord?.socialRelayProvider)
    ? byokRecord.socialRelayProvider
    : 'upload_post';
  const profileId = byokRecord?.socialRelayProfileId?.trim() || undefined;
  return {
    config: { provider, apiKey, ...(profileId ? { profileId } : {}) },
    preferred: byokRecord?.preferSocialRelay === 'true' || byokRecord?.preferSocialRelay === '1',
  };
}

async function dispatchSocialRelayUpload(
  relayPlatform: SocialRelayPlatform,
  relayConfig: SocialRelayConfig,
  input: ViralPublishInput,
  videoUrl: string,
  caption: string,
): Promise<DispatchUploadResult> {
  const relayRes = await publishViaSocialRelay({
    config: relayConfig,
    platform: relayPlatform,
    videoUrl,
    title: input.videoTitle.slice(0, 150),
    caption,
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt).toISOString() : undefined,
  });
  if (!relayRes.success) {
    throw new Error(`SOCIAL_RELAY_FAILED: ${relayRes.error ?? 'Unknown relay error'}`);
  }
  return {
    postId: relayRes.postId ?? `relay-${relayPlatform}-${Date.now()}`,
    postUrl: relayRes.postUrl,
    status: input.scheduledAt ? 'scheduled' : 'published',
  };
}

async function dispatchNativePlatformUpload(
  platform: ViralPlatform,
  nativeKey: string,
  input: ViralPublishInput,
  videoUrl: string,
  caption: string,
): Promise<DispatchUploadResult> {
  switch (platform) {
    case 'tiktok': {
      const res = await tiktokAdapter.uploadVideo(nativeKey, {
        videoUrl,
        title: caption.slice(0, 150),
        description: caption,
        privacy: 'public',
      });
      const postId = res.platformVideoId;
      return {
        postId,
        status: 'published',
        postUrl: res.url || `https://www.tiktok.com/@creator/video/${postId}`,
      };
    }
    case 'youtube_shorts': {
      const provenance = producePublishProvenance({
        title: input.videoTitle,
        description: caption,
      });
      const res = await youtubeAdapter.uploadVideo(nativeKey, {
        videoUrl,
        title: `${input.videoTitle} #Shorts`.slice(0, 100),
        description: caption,
        privacy: 'public',
        tags: ['Shorts', input.niche],
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt).toISOString() : undefined,
        provenance,
      });
      const postId = res.platformVideoId;
      return {
        postId,
        status: input.scheduledAt ? 'scheduled' : 'published',
        postUrl: res.url || `https://www.youtube.com/shorts/${postId}`,
      };
    }
    case 'instagram_reels': {
      const res = await instagramAdapter.uploadVideo(nativeKey, {
        videoUrl,
        title: input.videoTitle.slice(0, 150),
        description: caption,
        privacy: 'public',
        tags: ['Reels', input.niche],
      });
      const postId = res.platformVideoId;
      return {
        postId,
        status: 'published',
        postUrl: res.url || `https://www.instagram.com/reel/${postId}`,
      };
    }
    case 'facebook_reels': {
      const res = await facebookAdapter.uploadVideo(nativeKey, {
        videoUrl,
        title: input.videoTitle.slice(0, 150),
        description: caption,
        privacy: 'public',
        tags: ['FBReels', input.niche],
      });
      const postId = res.platformVideoId;
      return {
        postId,
        status: 'published',
        postUrl: res.url || `https://www.facebook.com/reel/${postId}`,
      };
    }
    case 'twitter':
    case 'x':
      return dispatchXTweet(nativeKey, caption);
    default:
      throw new NonRetriableError(
        `PROVIDER_NOT_CONFIGURED: Unsupported publishing platform ${String(platform)}`,
      );
  }
}

/**
 * Dispatch upload to live platform adapter or BYOK Social Relay. Fails closed
 * with `NonRetriableError` when credentials or videoUrl are missing.
 */
export async function dispatchPlatformUpload(
  platform: ViralPlatform,
  input: ViralPublishInput,
  caption: string,
): Promise<DispatchUploadResult> {
  const byokRecord = input.byokKeys as Record<string, string | undefined> | undefined;
  const byokKey = resolveByokKey(platform, byokRecord);
  const relayPlatform = mapPlatformToSocialRelay(platform);
  const relay = relayPlatform ? resolveSocialRelayFromRecord(byokRecord) : null;
  const useRelay = Boolean(relay && (!byokKey || relay.preferred));

  if (!byokKey && !useRelay) {
    throw new NonRetriableError(
      `PROVIDER_NOT_CONFIGURED: Missing BYOK access token for platform ${platform}`,
    );
  }
  if (!input.videoUrl) {
    throw new NonRetriableError(
      `PROVIDER_NOT_CONFIGURED: Missing videoUrl for platform ${platform}`,
    );
  }

  const admission = await evaluatePublishingAdmission();
  if (!admission.allowed) {
    throw new Error(`PUBLISHING_QUIESCENCE_BLOCKED:${admission.reason}`);
  }

  if (useRelay && relay && relayPlatform) {
    return dispatchSocialRelayUpload(relayPlatform, relay.config, input, input.videoUrl, caption);
  }

  return dispatchNativePlatformUpload(platform, byokKey as string, input, input.videoUrl, caption);
}
