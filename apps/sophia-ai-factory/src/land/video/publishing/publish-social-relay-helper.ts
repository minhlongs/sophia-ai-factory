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

const MIN_FUTURE_SCHEDULE_LEAD_SEC = 60;

function resolveFutureScheduledAtIso(scheduledAt?: number | null): string | undefined {
  if (
    typeof scheduledAt !== 'number' ||
    !Number.isFinite(scheduledAt) ||
    scheduledAt <= Math.floor(Date.now() / 1000) + MIN_FUTURE_SCHEDULE_LEAD_SEC
  ) {
    return undefined;
  }
  const date = new Date(scheduledAt * 1000);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

function parseJobHashtags(raw?: string | null): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return undefined;
    const tags = parsed
      .filter((t): t is string => typeof t === 'string')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    return tags.length > 0 ? tags : undefined;
  } catch {
    return undefined;
  }
}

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
  const scheduledAt = resolveFutureScheduledAtIso(args.job.scheduled_at);
  const hashtags = parseJobHashtags(args.job.hashtags_json);

  const relayResult = await publishViaSocialRelay({
    config,
    platform: provider,
    videoUrl: args.videoUrl,
    title,
    caption,
    ...(scheduledAt ? { scheduledAt } : {}),
    isAigc: true,
    ...(provider === 'instagram' ? { shareToFeed: true } : {}),
    ...(hashtags ? { hashtags } : {}),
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
