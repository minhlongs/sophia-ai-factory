/**
 * Validation, style ranking, and poll-response parsing helpers for HeyGen Video Agent.
 *
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent/heygen-video-agent-helpers
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { failure, success, type Result } from '@/seed/types/result';
import type { HeyGenAgentError } from './heygen-agent-types';

export const MAX_VIDEO_AGENT_ASSET_URLS = 10;
export const MAX_VIDEO_AGENT_PROMPT_LENGTH = 4000;

export interface HeyGenVideoAgentStyleItem {
  readonly id?: string | null;
  readonly style_id?: string | null;
  readonly name?: string | null;
  readonly category?: string | null;
  readonly description?: string | null;
  readonly tags?: readonly string[] | null;
  readonly orientation?: string | null;
}

export type HeyGenVideoAgentPollResult =
  | {
      readonly status: 'completed';
      readonly videoId: string;
      readonly videoUrl: string;
      readonly thumbnailUrl?: string;
      readonly durationSec?: number;
    }
  | { readonly status: 'processing'; readonly videoId: string }
  | { readonly status: 'failed'; readonly videoId: string; readonly errorMessage: string };

function scoreStyleItem(item: HeyGenVideoAgentStyleItem): number {
  const text = [item.name, item.category, item.description, item.orientation, ...(item.tags ?? [])]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .join(' ');
  let score = 0;
  if (/\b(ugc|social|tiktok|reels|shorts)\b/i.test(text)) score += 35;
  if (/\b(portrait|vertical|9:16)\b/i.test(text)) score += 25;
  if (/\b(commercial|promo|product|tech|saas|modern|ad)\b/i.test(text)) score += 20;
  if (/\b(landscape|horizontal|16:9|presentation|webinar)\b/i.test(text)) score -= 30;
  return score;
}

export function extractStylesFromPayload(payload: unknown): HeyGenVideoAgentStyleItem[] {
  if (Array.isArray(payload)) return payload as HeyGenVideoAgentStyleItem[];
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  for (const candidate of [obj.data, obj.styles, obj.items]) {
    if (Array.isArray(candidate)) return candidate as HeyGenVideoAgentStyleItem[];
    if (candidate && typeof candidate === 'object') {
      const nested = candidate as Record<string, unknown>;
      if (Array.isArray(nested.styles)) return nested.styles as HeyGenVideoAgentStyleItem[];
      if (Array.isArray(nested.items)) return nested.items as HeyGenVideoAgentStyleItem[];
    }
  }
  return [];
}

export function pickBestSocialPortraitStyleId(styles: readonly HeyGenVideoAgentStyleItem[]): string | undefined {
  const ranked = styles
    .map((item) => ({ id: (item.style_id ?? item.id ?? '').trim(), score: scoreStyleItem(item) }))
    .filter((entry) => entry.id.length > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return ranked[0]?.id;
}

export function validateVideoAgentAssetUrls(
  assetUrls?: readonly string[],
): Result<readonly { readonly url: string }[], HeyGenAgentError> {
  if (!assetUrls || assetUrls.length === 0) return success([]);
  if (assetUrls.length > MAX_VIDEO_AGENT_ASSET_URLS) {
    return failure({
      code: 'INVALID_ASSET_URL',
      message: `At most ${MAX_VIDEO_AGENT_ASSET_URLS} asset URLs are allowed (received ${assetUrls.length})`,
    });
  }
  const files: { url: string }[] = [];
  for (const rawUrl of assetUrls) {
    try {
      const safe = assertSafePublicHttpsUrl(rawUrl);
      files.push({ url: safe.toString() });
    } catch (err) {
      return failure({
        code: 'INVALID_ASSET_URL',
        message: err instanceof Error ? err.message : 'Invalid asset URL',
      });
    }
  }
  return success(files);
}

const COMPLETED_STATUSES = new Set(['completed', 'done', 'succeeded']);
const FAILED_STATUSES = new Set(['failed', 'error', 'canceled', 'cancelled']);

function extractPollErrorMessage(data: Record<string, unknown>, rawStatus: string): string {
  if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
  if (data.error && typeof data.error === 'object') {
    const msg = (data.error as Record<string, unknown>).message;
    if (typeof msg === 'string' && msg.trim()) return msg.trim();
  }
  if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
  return `HeyGen render failed (${rawStatus})`;
}

function parseCompletedPoll(
  videoId: string,
  data: Record<string, unknown>,
): Result<HeyGenVideoAgentPollResult, HeyGenAgentError> {
  const videoUrl = typeof data.video_url === 'string' ? data.video_url.trim() : '';
  if (!videoUrl) {
    return failure({ code: 'HEYGEN_INVALID_RESPONSE', message: 'HeyGen completed video missing video_url' });
  }
  const thumbnailUrl = typeof data.thumbnail_url === 'string' ? data.thumbnail_url.trim() || undefined : undefined;
  const durationSec = typeof data.duration === 'number' && Number.isFinite(data.duration) ? data.duration : undefined;
  return success({ status: 'completed', videoId, videoUrl, thumbnailUrl, durationSec });
}

export function parseHeyGenPollPayload(
  videoId: string,
  payload: unknown,
): Result<HeyGenVideoAgentPollResult, HeyGenAgentError> {
  if (!payload || typeof payload !== 'object') {
    return failure({ code: 'HEYGEN_INVALID_RESPONSE', message: 'HeyGen poll payload is not an object' });
  }
  const root = payload as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;
  const rawStatus = typeof data.status === 'string' ? data.status.trim().toLowerCase() : 'processing';

  if (COMPLETED_STATUSES.has(rawStatus)) return parseCompletedPoll(videoId, data);
  if (FAILED_STATUSES.has(rawStatus)) {
    return success({ status: 'failed', videoId, errorMessage: extractPollErrorMessage(data, rawStatus) });
  }
  return success({ status: 'processing', videoId });
}
