/**
 * Deterministic Publish Idempotency & Cross-Channel Deduplication Keys
 *
 * Scopes every short-form video publish strictly by:
 *   (tenantId, videoId, platform, accountId)
 * so retries and concurrent dispatches never double-publish the same video to
 * the same platform account, while allowing the same video across different
 * platforms (YouTube Shorts, TikTok v2, Instagram Reels), accounts, or tenants.
 *
 * Layer: tree/social/publisher (Domain Logic — imports seed only)
 * @module tree/social/publisher/publish-idempotency
 */

import type { SocialPlatform } from '@/seed/types/social-publisher-types';

export interface PublishIdempotencyScope {
  readonly tenantId: string;
  readonly videoId: string;
  readonly platform: SocialPlatform;
  readonly accountId: string;
}

function normalizeScopePart(value: string, fieldName: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`INVALID_IDEMPOTENCY_SCOPE: ${fieldName} must be non-empty`);
  }
  return trimmed;
}

/**
 * Normalizes a video URL or identifier so trivial trailing slashes or
 * whitespace do not bypass duplicate detection.
 */
export function canonicalizeVideoIdentifier(rawVideoId: string): string {
  const trimmed = normalizeScopePart(rawVideoId, 'videoId');
  try {
    const parsed = new URL(trimmed);
    const normalizedHost = parsed.host.toLowerCase();
    const normalizedPath = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol.toLowerCase()}//${normalizedHost}${normalizedPath}${parsed.search}`;
  } catch {
    return trimmed;
  }
}

/**
 * Builds a deterministic, human-auditable idempotency key scoped by
 * (tenantId, videoId, platform, accountId).
 */
export function buildPublishIdempotencyKey(scope: PublishIdempotencyScope): string {
  const tenantId = normalizeScopePart(scope.tenantId, 'tenantId');
  const accountId = normalizeScopePart(scope.accountId, 'accountId');
  const videoId = canonicalizeVideoIdentifier(scope.videoId);
  return `pub_idem:v1:${encodeURIComponent(tenantId)}:${scope.platform}:${encodeURIComponent(accountId)}:${encodeURIComponent(videoId)}`;
}

/**
 * Computes a deterministic, fixed-length D1 primary key (`pub_idem_<24-hex>`)
 * using Web Crypto SHA-256 (Cloudflare Workers + Node.js compatible).
 * Enables atomic `INSERT ... ON CONFLICT(id) DO NOTHING` deduplication with
 * zero schema migrations.
 */
export async function computeDeterministicPublishJobId(
  scope: PublishIdempotencyScope,
): Promise<{ jobId: string; idempotencyKey: string }> {
  const idempotencyKey = buildPublishIdempotencyKey(scope);
  const bytes = new TextEncoder().encode(idempotencyKey);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { jobId: `pub_idem_${hex}`, idempotencyKey };
}
