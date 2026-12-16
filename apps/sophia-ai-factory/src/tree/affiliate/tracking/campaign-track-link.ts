/**
 * Idempotent Campaign Tracking Link Minter
 *
 * Ensures every dispatched niche video campaign owns a first-party
 * `tracking_links` row (`id` = 8-char short ID) and canonical `/api/track/{id}`
 * URL before the CEO approval payload is hashed. Re-running dispatch for the
 * same `(tenantId, campaignId)` reuses the existing active link.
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

export function resolveCanonicalTrackOrigin(explicitOrigin?: string): string {
  const candidate = explicitOrigin ?? process.env.NEXT_PUBLIC_APP_URL ?? DEFAULT_CANONICAL_ORIGIN;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical production origin.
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
 * Uses `buildDestinationUrl(linkId)` so the outbound merchant URL carries
 * `sub_id = linkId`, allowing `/api/postback/[network]` and `legacy-tenant-resolver`
 * to attribute conversions directly back to `tenantId + campaignId`.
 */
export async function ensureCampaignTrackingLink(
  db: D1Database,
  params: EnsureCampaignTrackingLinkParams,
): Promise<EnsureCampaignTrackingLinkResult> {
  const existing = await db
    .prepare(
      `SELECT id, destination_url FROM tracking_links
       WHERE tenant_id = ? AND campaign_id = ? AND active = 1
       ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(params.tenantId, params.campaignId)
    .first<{ id?: string; destination_url?: string }>();

  if (existing?.id) {
    return {
      linkId: existing.id,
      trackedUrl: buildCanonicalTrackUrl(existing.id, params.origin),
      destinationUrl: existing.destination_url ?? params.buildDestinationUrl(existing.id),
      reused: true,
    };
  }

  const linkId = generateShortLinkId();
  const destinationUrl = params.buildDestinationUrl(linkId);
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
