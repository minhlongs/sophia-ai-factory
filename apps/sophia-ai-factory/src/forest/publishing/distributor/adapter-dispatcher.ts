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
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import {
  SOCIAL_RELAY_PROVIDER_KEY,
  isSocialRelayProvider,
  parseSocialRelayConfig,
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

function formatScheduledAtIso(scheduledAt?: number): string | undefined {
  if (typeof scheduledAt !== 'number' || !Number.isFinite(scheduledAt)) return undefined;
  const date = new Date(scheduledAt);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function mapPlatformToSocialRelay(platform: ViralPlatform): SocialRelayPlatform | null {
  if (platform === 'tiktok') return 'tiktok';
  if (platform === 'youtube_shorts') return 'youtube';
  if (platform === 'instagram_reels') return 'instagram';
  return null;
}

function isRelayPreferred(byokKeys?: ViralPublishInput['byokKeys']): boolean {
  const pref = (byokKeys as Record<string, unknown> | undefined)?.preferSocialRelay;
  return pref === true || pref === 'true' || pref === '1';
}

function resolveInlineSocialRelay(
  byokKeys?: ViralPublishInput['byokKeys'],
): SocialRelayConfig | null {
  const apiKey = byokKeys?.socialRelayApiKey?.trim();
  if (!apiKey) return null;
  const provider = isSocialRelayProvider(byokKeys?.socialRelayProvider)
    ? byokKeys.socialRelayProvider
    : 'upload_post';
  const profileId = byokKeys?.socialRelayProfileId?.trim() || undefined;
  return { provider, apiKey, ...(profileId ? { profileId } : {}) };
}

async function resolveSocialRelayConfig(
  input: ViralPublishInput,
  relayPlatform: SocialRelayPlatform | null,
): Promise<{ config: SocialRelayConfig; preferred: boolean } | null> {
  if (!relayPlatform) return null;
  const preferred = isRelayPreferred(input.byokKeys);
  const inlineConfig = resolveInlineSocialRelay(input.byokKeys);
  if (inlineConfig) return { config: inlineConfig, preferred };

  if (!input.userId?.trim()) return null;
  const lookup = await lookupUserApiKey(input.userId, SOCIAL_RELAY_PROVIDER_KEY);
  if (lookup.status !== 'FOUND') return null;

  const storedConfig = parseSocialRelayConfig(lookup.key);
  return storedConfig ? { config: storedConfig, preferred } : null;
}

async function dispatchSocialRelayUpload(
  relayPlatform: SocialRelayPlatform,
  relayConfig: SocialRelayConfig,
  input: ViralPublishInput,
  videoUrl: string,
  caption: string,
): Promise<DispatchUploadResult> {
  const scheduledIso = formatScheduledAtIso(input.scheduledAt);
  const relayRes = await publishViaSocialRelay({
    config: relayConfig,
    platform: relayPlatform,
    videoUrl,
    title: input.videoTitle.slice(0, 150),
    caption,
    scheduledAt: scheduledIso,
  });
  if (!relayRes.success) {
    throw new Error(`SOCIAL_RELAY_FAILED: ${relayRes.error ?? 'Unknown relay error'}`);
  }
  return {
    postId: relayRes.postId ?? `relay-${relayPlatform}-${Date.now()}`,
    postUrl: relayRes.postUrl,
    status: scheduledIso ? 'scheduled' : 'published',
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
      const scheduledIso = formatScheduledAtIso(input.scheduledAt);
      const res = await youtubeAdapter.uploadVideo(nativeKey, {
        videoUrl,
        title: `${input.videoTitle} #Shorts`.slice(0, 100),
        description: caption,
        privacy: 'public',
        tags: ['Shorts', input.niche],
        scheduledAt: scheduledIso,
        provenance,
      });
      const postId = res.platformVideoId;
      return {
        postId,
        status: scheduledIso ? 'scheduled' : 'published',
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
  const relay = await resolveSocialRelayConfig(input, relayPlatform);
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
