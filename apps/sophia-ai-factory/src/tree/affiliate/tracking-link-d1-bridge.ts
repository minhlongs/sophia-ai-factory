/**
 * D1 Tracking Link & Click Telemetry Bridge (Pure Tree Layer)
 *
 * Bridges MCP marketing campaign execution & telemetry tools with Cloudflare D1
 * `tracking_links`, `tracking_clicks`, and `click_events` tables without upward
 * `land/` imports (`seed -> tree` boundary compliant).
 *
 * Layer: tree (imports seed/types & Web Crypto only)
 * @module tree/affiliate/tracking-link-d1-bridge
 */

import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';

const BASE62_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const BASE62_TRACKING_LINK_ID_RE = /^[A-Za-z0-9]{8}$/;

export const CREATOR_AFFILIATE_PARAM_KEYS = [
  'ref',
  'via',
  'fpr',
  'ps_partner_key',
  'aff_id',
] as const;

const CREATOR_AFFILIATE_PARAM_VALUE_RE = /^[A-Za-z0-9._-]{2,64}$/;
const RESERVED_PLATFORM_AFFILIATE_CODES: ReadonlySet<string> = new Set([
  'sophia',
  'sophia_partner',
]);

export interface EnsureCampaignTrackingLinkInput {
  readonly ownerId: string;
  readonly campaignId: string;
  readonly destinationUrl: string;
}

export interface EnsureCampaignTrackingLinkResult {
  readonly trackingLinkId: string;
  readonly reused: boolean;
}

export interface CampaignD1ClickTelemetry {
  readonly totalD1Clicks: number;
  readonly trackingLinkClicks: number;
  readonly catalogBridgeClicks: number;
  readonly byLinkId: Readonly<Record<string, number>>;
}

function generateBase62TrackingId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    out += BASE62_ALPHABET[bytes[i] % BASE62_ALPHABET.length];
  }
  return out;
}

function normalizeSafeHttpsDestinationUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!isSafePublicHttpsUrl(trimmed)) return null;
  try {
    return new URL(trimmed).toString();
  } catch {
    return null;
  }
}

/**
 * Checks whether a single creator referral param value is valid and NOT a
 * reserved platform code (`sophia`, `sophia_partner`).
 */
export function isValidCreatorAffiliateParamValue(rawValue: string | null | undefined): boolean {
  if (typeof rawValue !== 'string') return false;
  const trimmed = rawValue.trim();
  if (!CREATOR_AFFILIATE_PARAM_VALUE_RE.test(trimmed)) return false;
  if (RESERVED_PLATFORM_AFFILIATE_CODES.has(trimmed.toLowerCase())) return false;
  return true;
}

/**
 * Extracts valid non-platform creator referral query params
 * (`ref`, `via`, `fpr`, `ps_partner_key`, `aff_id`) from a product URL.
 */
export function extractCreatorAffiliateParamsFromUrl(
  rawUrl: string,
): ReadonlyArray<readonly [string, string]> {
  try {
    const parsed = new URL(rawUrl.trim());
    const extracted: Array<readonly [string, string]> = [];
    const seen = new Set<string>();
    for (const key of CREATOR_AFFILIATE_PARAM_KEYS) {
      const value = parsed.searchParams.get(key)?.trim();
      if (value && !seen.has(key) && isValidCreatorAffiliateParamValue(value)) {
        seen.add(key);
        extracted.push([key, value]);
      }
    }
    return extracted;
  } catch {
    return [];
  }
}

/**
 * Ensures an active 8-char Base62 `tracking_links` row exists in D1 for the
 * creator's `(ownerId, campaignId, destinationUrl)` tuple.
 *
 * Gracefully returns `null` when D1 is unavailable or table is absent in unit mocks.
 */
export async function ensureCampaignTrackingLinkInD1(
  db: D1Database | null | undefined,
  input: EnsureCampaignTrackingLinkInput,
): Promise<EnsureCampaignTrackingLinkResult | null> {
  if (!db) return null;
  const ownerId = input.ownerId.trim();
  const campaignId = input.campaignId.trim();
  const safeUrl = normalizeSafeHttpsDestinationUrl(input.destinationUrl);
  if (!ownerId || !campaignId || !safeUrl) return null;

  try {
    const existing = await db
      .prepare(
        `SELECT id FROM tracking_links
         WHERE tenant_id = ? AND campaign_id = ? AND destination_url = ? AND active = 1
         LIMIT 1`,
      )
      .bind(ownerId, campaignId, safeUrl)
      .first<{ id?: unknown }>();

    if (typeof existing?.id === 'string' && BASE62_TRACKING_LINK_ID_RE.test(existing.id)) {
      return { trackingLinkId: existing.id, reused: true };
    }

    const trackingLinkId = generateBase62TrackingId();
    const createdAt = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO tracking_links
         (id, tenant_id, destination_url, affiliate_id, campaign_id, created_at, active)
         VALUES (?, ?, ?, NULL, ?, ?, 1)`,
      )
      .bind(trackingLinkId, ownerId, safeUrl, campaignId, createdAt)
      .run();

    return { trackingLinkId, reused: false };
  } catch {
    return null;
  }
}

interface LinkClickCountRow {
  readonly link_id?: unknown;
  readonly click_count?: unknown;
}

function accumulateClickRows(
  rows: readonly LinkClickCountRow[],
  target: Record<string, number>,
): number {
  let subtotal = 0;
  for (const row of rows) {
    const linkId = typeof row.link_id === 'string' && row.link_id.trim() ? row.link_id.trim() : null;
    const count = Number(row.click_count ?? 0);
    if (!linkId || !Number.isFinite(count) || count <= 0) continue;
    target[linkId] = (target[linkId] ?? 0) + count;
    subtotal += count;
  }
  return subtotal;
}

/**
 * Queries real click counts from D1 `tracking_clicks` (joined with `tracking_links`)
 * plus catalog fallback clicks in `click_events`.
 */
export async function queryCampaignClickTelemetryFromD1(
  db: D1Database | null | undefined,
  input: {
    readonly ownerId: string;
    readonly campaignId: string;
    readonly dealSlug?: string | null;
  },
): Promise<CampaignD1ClickTelemetry> {
  const byLinkId: Record<string, number> = {};
  if (!db) {
    return { totalD1Clicks: 0, trackingLinkClicks: 0, catalogBridgeClicks: 0, byLinkId };
  }

  const ownerId = input.ownerId.trim();
  const campaignId = input.campaignId.trim();
  const dealSlug = (input.dealSlug ?? '').trim().toLowerCase();

  let trackingLinkClicks = 0;
  if (ownerId && campaignId) {
    try {
      const res = await db
        .prepare(
          `SELECT tc.link_id AS link_id, COUNT(*) AS click_count
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND (tl.campaign_id = ? OR tc.source_campaign_id = ?)
           GROUP BY tc.link_id`,
        )
        .bind(ownerId, campaignId, campaignId)
        .all<LinkClickCountRow>();
      trackingLinkClicks = accumulateClickRows(res.results ?? [], byLinkId);
    } catch {
      try {
        const fallbackRes = await db
          .prepare(
            `SELECT tc.link_id AS link_id, COUNT(*) AS click_count
             FROM tracking_clicks tc
             INNER JOIN tracking_links tl ON tl.id = tc.link_id
             WHERE tl.tenant_id = ? AND tl.campaign_id = ?
             GROUP BY tc.link_id`,
          )
          .bind(ownerId, campaignId)
          .all<LinkClickCountRow>();
        trackingLinkClicks = accumulateClickRows(fallbackRes.results ?? [], byLinkId);
      } catch {
        trackingLinkClicks = 0;
      }
    }
  }

  let catalogBridgeClicks = 0;
  if (ownerId && dealSlug) {
    try {
      const catalogRes = await db
        .prepare(
          `SELECT link_id, COUNT(*) AS click_count
           FROM click_events
           WHERE tenant_id = ? AND (offer_id = ? OR link_id = ?)
           GROUP BY link_id`,
        )
        .bind(ownerId, dealSlug, dealSlug)
        .all<LinkClickCountRow>();
      catalogBridgeClicks = accumulateClickRows(catalogRes.results ?? [], byLinkId);
    } catch {
      catalogBridgeClicks = 0;
    }
  }

  return {
    totalD1Clicks: trackingLinkClicks + catalogBridgeClicks,
    trackingLinkClicks,
    catalogBridgeClicks,
    byLinkId,
  };
}
