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
import { resolveByokKey, dispatchXTweet } from './adapter-url-helpers';

export interface DispatchUploadResult {
  postId: string;
  postUrl: string | undefined;
  status: 'published' | 'scheduled' | 'simulated';
}

/**
 * Dispatch upload to live platform adapter. Fails closed with `NonRetriableError`
 * when credentials or videoUrl are missing (never returns simulated published status).
 */
export async function dispatchPlatformUpload(
  platform: ViralPlatform,
  input: ViralPublishInput,
  caption: string,
): Promise<DispatchUploadResult> {
  const byokRecord = input.byokKeys as Record<string, string | undefined> | undefined;
  const byokKey = resolveByokKey(platform, byokRecord);

  if (!byokKey) {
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

  switch (platform) {
    case 'tiktok': {
      const res = await tiktokAdapter.uploadVideo(byokKey, {
        videoUrl: input.videoUrl,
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
      const res = await youtubeAdapter.uploadVideo(byokKey, {
        videoUrl: input.videoUrl,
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
      const res = await instagramAdapter.uploadVideo(byokKey, {
        videoUrl: input.videoUrl,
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
      const res = await facebookAdapter.uploadVideo(byokKey, {
        videoUrl: input.videoUrl,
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
      return dispatchXTweet(byokKey, caption);
    default:
      throw new NonRetriableError(
        `PROVIDER_NOT_CONFIGURED: Unsupported publishing platform ${String(platform)}`,
      );
  }
}
