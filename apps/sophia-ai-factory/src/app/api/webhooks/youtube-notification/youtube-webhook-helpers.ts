/**
 * Signature verification and performance event ingestion for YouTube webhook.
 * @module app/api/webhooks/youtube-notification/youtube-webhook-helpers
 */

import { logger } from '@/seed/utils/logger-utility';
import { isValidTenantId } from '@/seed/auth/tenant-validation';
import {
  timingSafeStringEqual,
  validateWebhookTimestamp,
  type WebhookTimestampCheckResult,
} from '@/seed/security/webhook-replay-guard';

export interface YouTubeWebhookPayload {
  videoId?: string;
  timestamp?: string | number;
  updated?: string;
  published?: string;
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
}

export type HubVerifyResult =
  | { ok: true }
  | { ok: false; status: 403 | 503; error: string };

/**
 * Verify YouTube PubSubHubbub `hub.verify_token` using constant-time comparison.
 * Fails closed with 503 when neither `YOUTUBE_WEBHOOK_VERIFY_TOKEN` nor
 * `YOUTUBE_WEBHOOK_SECRET` is configured.
 */
export function verifyYouTubeHubToken(request: Request): HubVerifyResult {
  const expected =
    process.env.YOUTUBE_WEBHOOK_VERIFY_TOKEN?.trim() ||
    process.env.YOUTUBE_WEBHOOK_SECRET?.trim() ||
    '';
  if (!expected) {
    logger.error('[youtube-notification] Missing YOUTUBE_WEBHOOK_VERIFY_TOKEN / YOUTUBE_WEBHOOK_SECRET');
    return { ok: false, status: 503, error: 'Webhook verification token not configured' };
  }

  const provided = new URL(request.url).searchParams.get('hub.verify_token') ?? '';
  if (!timingSafeStringEqual(provided, expected)) {
    logger.warn('[youtube-notification] Invalid hub.verify_token');
    return { ok: false, status: 403, error: 'Invalid verify token' };
  }

  return { ok: true };
}

/**
 * Validate optional HMAC-authenticated YouTube payload timestamp against a ±5m window.
 * Intentionally ignores unsigned request headers so an attacker cannot forge a fresh
 * header around a replayed signed body.
 */
export function checkYouTubeWebhookTimestamp(
  payload: YouTubeWebhookPayload,
): WebhookTimestampCheckResult {
  const rawTimestamp = payload.timestamp ?? payload.updated ?? payload.published;
  return validateWebhookTimestamp(rawTimestamp);
}

export async function verifyHmac(request: Request, body: string): Promise<boolean> {
  const secret = process.env.YOUTUBE_WEBHOOK_SECRET;
  // H6: fail-closed in production — accept unsigned only in dev/test
  if (!secret) {
    if (process.env.NODE_ENV === 'production') return false;
    logger.warn(
      '[youtube-notification] YOUTUBE_WEBHOOK_SECRET not set — skipping signature check (dev only)',
    );
    return true;
  }

  const signature = request.headers.get('x-hub-signature-256') ?? '';
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const expectedHex = `sha256=${Array.from(new Uint8Array(signatureBytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;

  // Timing-safe comparison
  if (signature.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < signature.length; i++) {
    diff |= signature.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

export async function ingestYouTubePerformanceEvent(
  videoId: string,
  tenantId: string,
  merged: { views: number; likes: number; comments: number },
): Promise<void> {
  if (!isValidTenantId(tenantId)) {
    logger.warn('[youtube-notification] Skipping performance event: missing or invalid tenantId', {
      videoId,
      tenantId,
    });
    return;
  }

  try {
    const { recordPerformanceEventIdempotent } = await import('@/tree/performance/events');
    const today = new Date().toISOString().slice(0, 10);
    await recordPerformanceEventIdempotent({
      id: `pevt_yt_${videoId}_${today}`,
      workspaceId: tenantId.trim(),
      assetId: videoId,
      projectId: videoId,
      entityType: 'video',
      entityId: videoId,
      channel: 'youtube',
      eventType: 'engagement',
      count: Number(merged.views),
      valueCents: 0,
      recordedAt: Date.now(),
      rawData: {
        views: merged.views,
        likes: merged.likes,
        comments: merged.comments,
        source: 'youtube-webhook',
      },
    });
  } catch (evtErr) {
    logger.warn('[youtube-notification] Failed to record performance event (non-fatal)', {
      videoId,
      error: String(evtErr),
    });
  }
}
