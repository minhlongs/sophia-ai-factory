/**
 * BYOK Social Relay fallback helper for executionPublishWorker.
 * Layer: land/video/publishing (imports seed + tree only).
 * @module land/video/publishing/publish-social-relay-helper
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import {
  parseSocialRelayConfig,
  publishViaSocialRelay,
  SOCIAL_RELAY_PROVIDER_KEY,
  type SocialRelayPlatform,
} from '@/tree/publishing/social-relay-adapter';
import type { PublishingJob } from '@/seed/types';

const RELAY_PLATFORMS = new Set<string>(['youtube', 'tiktok', 'instagram']);

export function isSocialRelayPlatform(provider: string): provider is SocialRelayPlatform {
  return RELAY_PLATFORMS.has(provider);
}

export type SocialRelayFallbackResult =
  | { attempted: false }
  | { attempted: true; ok: true; externalPostId: string; postUrl?: string }
  | { attempted: true; ok: false; error: string };

export async function tryDispatchViaSocialRelay(args: {
  userId: string;
  tenantId?: string;
  jobId: string;
  job: PublishingJob;
  videoUrl: string;
}): Promise<SocialRelayFallbackResult> {
  const provider = args.job.provider ?? '';
  if (!isSocialRelayPlatform(provider)) {
    return { attempted: false };
  }

  const lookup =
    args.tenantId !== undefined
      ? await lookupUserApiKey(args.userId, SOCIAL_RELAY_PROVIDER_KEY, args.tenantId)
      : await lookupUserApiKey(args.userId, SOCIAL_RELAY_PROVIDER_KEY);
  if (lookup.status !== 'FOUND') {
    return { attempted: false };
  }

  const config = parseSocialRelayConfig(lookup.key);
  if (!config) {
    return { attempted: false };
  }

  assertSafePublicHttpsUrl(args.videoUrl);
  const title = args.job.title?.trim() || args.job.caption?.slice(0, 100)?.trim() || 'Sophia Video';
  const caption = args.job.caption ?? '';

  const relayResult = await publishViaSocialRelay({
    config,
    platform: provider,
    videoUrl: args.videoUrl,
    title,
    caption,
  });

  if (!relayResult.success) {
    return {
      attempted: true,
      ok: false,
      error: relayResult.error ?? 'Social relay publish failed',
    };
  }

  const externalPostId = relayResult.postId ?? `relay:${relayResult.provider}:${args.jobId}`;
  return {
    attempted: true,
    ok: true,
    externalPostId,
    ...(relayResult.postUrl ? { postUrl: relayResult.postUrl } : {}),
  };
}
