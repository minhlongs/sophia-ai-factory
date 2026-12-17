/**
 * Composite Sub-ID Codec & Short Click ID Generator
 *
 * Encodes `(linkId, clickId)` into a single URL-safe `sub_id` token
 * (`${linkId}.${clickId}`) so S2S postbacks can resolve both the tracking link
 * (for tenant + HMAC lookup) and the originating click (for cross-tool
 * `source_campaign_id` revenue attribution).
 *
 * Backward-compatible with legacy single-token `linkId` values (no dot).
 *
 * Layer: seed/affiliate (Foundational primitive — zero upward imports)
 * @module seed/affiliate/composite-sub-id
 */

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CLICK_ID_PREFIX = 'clk_';
const CLICK_ID_RANDOM_LEN = 12;
const SUB_ID_TOKEN_RE = /^[a-zA-Z0-9_-]{1,64}$/;

export interface ParsedCompositeSubId {
  linkId: string;
  clickId: string | null;
}

/**
 * Encode a tracking link ID and click ID into a composite `sub_id`.
 */
export function encodeCompositeSubId(linkId: string, clickId: string): string {
  return `${linkId}.${clickId}`;
}

/**
 * Parse a raw `sub_id` / `link_id` value into `{ linkId, clickId }`.
 *
 * - `"Ab12Cd34.clk_a1B2c3D4e5F6"` -> `{ linkId: "Ab12Cd34", clickId: "clk_a1B2c3D4e5F6" }`
 * - `"Ab12Cd34"` (legacy single token) -> `{ linkId: "Ab12Cd34", clickId: null }`
 * - Empty / nullish -> `{ linkId: "", clickId: null }`
 */
export function parseCompositeSubId(raw: string | null | undefined): ParsedCompositeSubId {
  if (!raw) {
    return { linkId: '', clickId: null };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { linkId: '', clickId: null };
  }

  const parts = trimmed.split('.');
  if (parts.length === 2 && SUB_ID_TOKEN_RE.test(parts[0]) && SUB_ID_TOKEN_RE.test(parts[1])) {
    return { linkId: parts[0], clickId: parts[1] };
  }

  return { linkId: trimmed, clickId: null };
}

/**
 * Generate a URL-safe short click ID (`clk_<12 base62 chars>`).
 * Uses Web Crypto (available in Cloudflare Workers and Node 20+).
 */
export function generateShortClickId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CLICK_ID_RANDOM_LEN));
  let suffix = '';
  for (const byte of bytes) {
    suffix += BASE62[byte % BASE62.length];
  }
  return `${CLICK_ID_PREFIX}${suffix}`;
}
