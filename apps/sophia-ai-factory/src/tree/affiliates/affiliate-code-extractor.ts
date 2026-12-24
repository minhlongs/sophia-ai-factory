/**
 * Creator Affiliate Code URL Auto-Extractor
 *
 * Pure deterministic helper that extracts a clean creator-owned `affiliateCode`
 * when an operator pastes a full referral link (query param or partner shortlink)
 * into Video Studio inputs, without misclassifying normal product URLs.
 *
 * Layer: tree (reusable affiliate domain logic)
 * @module tree/affiliates/affiliate-code-extractor
 */

export interface ExtractedAffiliateCode {
  code: string;
  extractedFromUrl: boolean;
  cleanProductUrl?: string;
}

/**
 * Priority-ordered affiliate query parameter keys matching `subid-tracker.ts`
 * plus common partner network variants.
 */
const AFFILIATE_QUERY_KEYS = [
  'ps_partner_key',
  'fpr',
  'via',
  'ref',
  'affiliate_id',
  'aff',
  'aff_id',
  'partner',
  'referral',
  'subId1',
  'tolt_referral',
] as const;

const SHORTLINK_SUBDOMAIN_PREFIXES = [
  'try.',
  'get.',
  'go.',
  'partner.',
  'partners.',
] as const;

const SHORTLINK_DOMAINS = [
  'grsm.io',
  'sjv.io',
  'pxf.io',
  'dub.sh',
  'tolt.io',
] as const;

const GENERIC_SITE_ROUTES = new Set<string>([
  'pricing',
  'features',
  'login',
  'signup',
  'register',
  'affiliates',
  'partners',
  'about',
  'docs',
  'guide',
  'blog',
  'contact',
  'terms',
  'privacy',
  'dashboard',
  'studio',
]);

const PLACEHOLDER_CODES = new Set<string>(['sophia_partner']);
const VALID_SLUG_RE = /^[a-zA-Z0-9_-]{3,64}$/;
const VALID_QUERY_CODE_RE = /^[^\s\u0000-\u001f]{1,128}$/;
const HTTP_URL_RE = /^https?:\/\//i;

/**
 * Validates that an external link uses `http:` or `https:` before rendering in `<a href>`.
 * Rejects `javascript:`, `data:`, and malformed URLs to prevent XSS injection.
 */
export function toSafeExternalHttpUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isUsableCreatorCode(candidate: string): boolean {
  const trimmed = candidate.trim();
  return (
    VALID_QUERY_CODE_RE.test(trimmed) && !PLACEHOLDER_CODES.has(trimmed.toLowerCase())
  );
}

function findAffiliateQueryParam(searchParams: URLSearchParams): string | null {
  const entries = Array.from(searchParams.entries());
  for (const key of AFFILIATE_QUERY_KEYS) {
    const exact = searchParams.get(key)?.trim();
    if (exact && isUsableCreatorCode(exact)) return exact;
    const keyLower = key.toLowerCase();
    for (const [paramKey, paramValue] of entries) {
      if (paramKey.toLowerCase() === keyLower) {
        const trimmed = paramValue.trim();
        if (isUsableCreatorCode(trimmed)) return trimmed;
      }
    }
  }
  return null;
}

function isReferralShortlinkHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (SHORTLINK_SUBDOMAIN_PREFIXES.some((prefix) => host.startsWith(prefix))) {
    return true;
  }
  return SHORTLINK_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function extractCreatorAffiliateCode(rawInput: string): ExtractedAffiliateCode {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { code: '', extractedFromUrl: false };
  }

  if (!HTTP_URL_RE.test(trimmed)) {
    return { code: trimmed, extractedFromUrl: false };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { code: '', extractedFromUrl: false };
  }

  const queryCode = findAffiliateQueryParam(parsed.searchParams);
  if (queryCode) {
    const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname;
    return {
      code: queryCode,
      extractedFromUrl: true,
      cleanProductUrl: `${parsed.origin}${cleanPath}`,
    };
  }

  if (isReferralShortlinkHost(parsed.hostname)) {
    const segments = parsed.pathname
      .split('/')
      .map((seg) => seg.trim())
      .filter(Boolean);
    if (segments.length === 1) {
      const slug = segments[0];
      if (
        VALID_SLUG_RE.test(slug) &&
        !GENERIC_SITE_ROUTES.has(slug.toLowerCase()) &&
        isUsableCreatorCode(slug)
      ) {
        return { code: slug, extractedFromUrl: true };
      }
    }
  }

  return { code: '', extractedFromUrl: false };
}
