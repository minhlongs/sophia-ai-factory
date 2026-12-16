/**
 * Idempotent Campaign Tracking Link Minter
 *
 * Ensures every dispatched niche video campaign owns a first-party
 * `tracking_links` row (`id` = 8-char short ID) and canonical `/api/track/{id}`
 * URL before the CEO approval payload is hashed. Re-running dispatch for the
 * same `(tenantId, campaignId)` reuses the existing active link when its
 * destination matches, or mints a fresh row if destination/affiliate params changed.
 *
 * Layer: tree/affiliate/tracking (reusable domain logic)
 * @module tree/affiliate/tracking/campaign-track-link
 */

const DEFAULT_CANONICAL_ORIGIN = 'https://aff.mekongmind.com';
const SHORT_ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

function generateShortLinkId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    out += SHORT_ID_ALPHABET[bytes[i] % SHORT_ID_ALPHABET.length];
  }
  return out;
}

function assertHttpDestinationUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to throw.
  }
  throw new Error('Tracking destination URL must use http or https protocol');
}

const ALLOWED_EXACT_TRACK_HOSTS = new Set([
  'aff.mekongmind.com',
  'sophia-ai-factory.minhlong-rice.workers.dev',
]);

function isAllowedTrackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (ALLOWED_EXACT_TRACK_HOSTS.has(lower)) {
    return true;
  }
  const envUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) {
    try {
      if (new URL(envUrl).hostname.toLowerCase() === lower) return true;
    } catch {
      // Ignore malformed env URL.
    }
  }
  if (process.env.NODE_ENV !== 'production' && (lower === 'localhost' || lower === '127.0.0.1')) {
    return true;
  }
  return false;
}

export function resolveCanonicalTrackOrigin(explicitOrigin?: string): string {
  const candidates = [explicitOrigin, process.env.NEXT_PUBLIC_APP_URL, DEFAULT_CANONICAL_ORIGIN];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        isAllowedTrackHost(parsed.hostname)
      ) {
        return parsed.origin;
      }
    } catch {
      // Try next candidate.
    }
  }
  return DEFAULT_CANONICAL_ORIGIN;
}

export function buildCanonicalTrackUrl(linkId: string, explicitOrigin?: string): string {
  return `${resolveCanonicalTrackOrigin(explicitOrigin)}/api/track/${encodeURIComponent(linkId)}`;
}

export interface EnsureCampaignTrackingLinkParams {
  tenantId: string;
  campaignId: string;
  affiliateId: string;
  /** Builds the outbound affiliate merchant URL using the minted 8-char linkId as subId. */
  buildDestinationUrl: (linkId: string) => string;
  origin?: string;
}

export interface EnsureCampaignTrackingLinkResult {
  linkId: string;
  trackedUrl: string;
  destinationUrl: string;
  reused: boolean;
}

/**
 * Find or create an active `tracking_links` row bound to `(tenantId, campaignId)`.
 * Reuses the existing active row only when `destination_url` matches the current
 * merchant/affiliate URL; otherwise mints a fresh row so previously published
 * videos preserve their approved redirect target.
 */
export async function ensureCampaignTrackingLink(
  db: D1Database,
  params: EnsureCampaignTrackingLinkParams,
): Promise<EnsureCampaignTrackingLinkResult> {
  const existing = await db
    .prepare(
      `SELECT id, destination_url FROM tracking_links
       WHERE tenant_id = ? AND campaign_id = ? AND active = 1
       ORDER BY created_at DESC, rowid DESC LIMIT 1`,
    )
    .bind(params.tenantId, params.campaignId)
    .first<{ id?: string; destination_url?: string }>();

  if (existing?.id) {
    const desiredDestination = assertHttpDestinationUrl(params.buildDestinationUrl(existing.id));
    if (existing.destination_url === desiredDestination) {
      return {
        linkId: existing.id,
        trackedUrl: buildCanonicalTrackUrl(existing.id, params.origin),
        destinationUrl: existing.destination_url,
        reused: true,
      };
    }
  }

  const linkId = generateShortLinkId();
  const destinationUrl = assertHttpDestinationUrl(params.buildDestinationUrl(linkId));
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO tracking_links
         (id, tenant_id, destination_url, affiliate_id, campaign_id, created_at, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
    )
    .bind(linkId, params.tenantId, destinationUrl, params.affiliateId, params.campaignId, now)
    .run();

  return {
    linkId,
    trackedUrl: buildCanonicalTrackUrl(linkId, params.origin),
    destinationUrl,
    reused: false,
  };
}
