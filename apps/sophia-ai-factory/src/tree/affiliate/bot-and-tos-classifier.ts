/**
 * Inbound Affiliate Click Bot/Preview & Paid-Traffic Brand-Bidding ToS Classifier
 *
 * Pure zero-I/O tree-layer module for edge bridge routes.
 * Clean-room MIT-inspired implementation (attributed to `ccvar/cligc_link` concepts):
 *  - Short-circuits HTTP HEAD and known link-preview / crawler bots before D1 writes.
 *  - Preserves legitimate privacy-relay human browsers (Apple iCloud Private Relay,
 *    Cloudflare WARP) so privacy-conscious buyers are never misclassified as bots.
 *  - Fail-closed Paid-Traffic Brand-Bidding ToS Guard: strips affiliate `ref`/`sub_id`
 *    params and reroutes to a clean organic bridge when paid-click markers (`gclid`,
 *    `fbclid`, `msclkid`, `ttclid`, `gbraid`, `wbraid`, or paid `utm_medium`) hit an
 *    offer whose vendor policy forbids paid traffic or blocks the visitor's country.
 *
 * Layer: tree/affiliate (Domain Logic — zero I/O)
 * @module tree/affiliate/bot-and-tos-classifier
 */

export type AffiliateClickClassification = 'human' | 'preview_or_bot';

export type AffiliateTosDecision =
  | 'allow_affiliate'
  | 'reroute_clean_organic_bridge'
  | 'block_bot_preview';

export interface VendorPaidTrafficPolicy {
  /** When explicitly false, paid-search/paid-social clicks must not carry affiliate params. */
  paidTrafficAllowed?: boolean;
  /** Uppercase ISO-3166 alpha-2 country codes restricted for paid traffic on this offer. */
  blockedCountries?: readonly string[];
}

export interface InboundAffiliateClickInput {
  method?: string | null;
  userAgent?: string | null;
  acceptLanguage?: string | null;
  headers?: Readonly<Record<string, string | null | undefined>>;
  searchParams?: Readonly<Record<string, string | string[] | null | undefined>>;
  countryCode?: string | null;
  vendorPolicy?: VendorPaidTrafficPolicy;
}

export interface InboundAffiliateClickResult {
  classification: AffiliateClickClassification;
  shouldRecordD1Click: boolean;
  tosDecision: AffiliateTosDecision;
  allowAffiliateParams: boolean;
  isPaidTraffic: boolean;
  isPrivacyRelay: boolean;
  matchedRule: string;
}

const PREVIEW_OR_BOT_UA_PATTERNS: readonly RegExp[] = [
  /telegrambot/i,
  /discordbot/i,
  /slackbot/i,
  /twitterbot/i,
  /whatsapp/i,
  /zalopreview|zalopc|zalo-bot/i,
  /facebookexternalhit/i,
  /linkedinbot/i,
  /\bcurl\//i,
  /python-requests/i,
  /headlesschrome/i,
  /googlebot/i,
  /bingbot/i,
  /applebot/i,
  /pinterestbot/i,
  /bytespider/i,
  /duckduckbot/i,
  /\bwget\//i,
  /\bhttpie\//i,
];

const PAID_CLICK_ID_KEYS: readonly string[] = [
  'gclid',
  'fbclid',
  'msclkid',
  'ttclid',
  'gbraid',
  'wbraid',
];

const PAID_UTM_MEDIUMS: ReadonlySet<string> = new Set([
  'cpc',
  'ppc',
  'paid',
  'paid_social',
  'paid_search',
  'paidsearch',
  'adwords',
  'display',
]);

function pushTrimmedParamValues(
  raw: string | string[] | null | undefined,
  out: string[],
): void {
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  for (const item of list) {
    const trimmed = item?.trim();
    if (trimmed) out.push(trimmed);
  }
}

function readAllSearchParamValues(
  searchParams: Readonly<Record<string, string | string[] | null | undefined>> | undefined,
  key: string,
): string[] {
  if (!searchParams) return [];
  const lowerKey = key.toLowerCase();
  const values: string[] = [];
  for (const [k, raw] of Object.entries(searchParams)) {
    if (k.toLowerCase() === lowerKey) {
      pushTrimmedParamValues(raw, values);
    }
  }
  return values;
}

function readHeaderCaseInsensitive(
  headers: Readonly<Record<string, string | null | undefined>> | undefined,
  targetName: string,
): string | null {
  if (!headers) return null;
  const lowerTarget = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lowerTarget && typeof v === 'string' && v.trim().length > 0) {
      return v.trim();
    }
  }
  return null;
}

function detectPrivacyRelay(
  headers: Readonly<Record<string, string | null | undefined>> | undefined,
  userAgent: string,
): boolean {
  const via = readHeaderCaseInsensitive(headers, 'via')?.toLowerCase() ?? '';
  const icloudRelay = readHeaderCaseInsensitive(headers, 'x-icloud-private-relay');
  const cfWarp =
    readHeaderCaseInsensitive(headers, 'cf-warp') ??
    readHeaderCaseInsensitive(headers, 'x-cloudflare-warp');
  const forwarded = readHeaderCaseInsensitive(headers, 'forwarded')?.toLowerCase() ?? '';

  if (icloudRelay || cfWarp) return true;
  if (via.includes('icloud') || via.includes('private-relay') || via.includes('warp')) {
    return true;
  }
  if (forwarded.includes('mask.icloud.com')) return true;
  // Privacy relay browsers still present normal Safari/Chrome UA strings
  if (/safari|chrome/i.test(userAgent) && via.includes('apple')) return true;
  return false;
}

function detectPaidTraffic(
  searchParams: Readonly<Record<string, string | string[] | null | undefined>> | undefined,
): boolean {
  if (!searchParams) return false;
  for (const key of PAID_CLICK_ID_KEYS) {
    if (readAllSearchParamValues(searchParams, key).length > 0) {
      return true;
    }
  }
  return readAllSearchParamValues(searchParams, 'utm_medium').some((v) =>
    PAID_UTM_MEDIUMS.has(v.toLowerCase().replace(/-/g, '_')),
  );
}

export function classifyInboundAffiliateClick(
  input: InboundAffiliateClickInput,
): InboundAffiliateClickResult {
  const method = (input.method ?? 'GET').trim().toUpperCase();
  const userAgent = (input.userAgent ?? '').trim();
  const isPaidTraffic = detectPaidTraffic(input.searchParams);
  const isPrivacyRelay = detectPrivacyRelay(input.headers, userAgent);

  // 1. Short-circuit HTTP HEAD link-preview probes before touching D1
  if (method === 'HEAD') {
    return {
      classification: 'preview_or_bot',
      shouldRecordD1Click: false,
      tosDecision: 'block_bot_preview',
      allowAffiliateParams: false,
      isPaidTraffic,
      isPrivacyRelay,
      matchedRule: 'http_head_method',
    };
  }

  // 2. Short-circuit known link-preview unfurlers and automated scrapers
  if (userAgent.length > 0 && PREVIEW_OR_BOT_UA_PATTERNS.some((re) => re.test(userAgent))) {
    return {
      classification: 'preview_or_bot',
      shouldRecordD1Click: false,
      tosDecision: 'block_bot_preview',
      allowAffiliateParams: false,
      isPaidTraffic,
      isPrivacyRelay,
      matchedRule: 'preview_or_bot_ua',
    };
  }

  // 3. Fail-closed Paid-Traffic Brand-Bidding ToS Guard (blocks unless explicitly permitted)
  const countryCode = (input.countryCode ?? '').trim().toUpperCase();
  const blockedCountries = (input.vendorPolicy?.blockedCountries ?? []).map((c) =>
    c.trim().toUpperCase(),
  );
  const isCountryBlocked = countryCode.length > 0 && blockedCountries.includes(countryCode);
  const isPaidForbidden = input.vendorPolicy?.paidTrafficAllowed !== true;

  if (isPaidTraffic && (isPaidForbidden || isCountryBlocked)) {
    return {
      classification: 'human',
      shouldRecordD1Click: false,
      tosDecision: 'reroute_clean_organic_bridge',
      allowAffiliateParams: false,
      isPaidTraffic: true,
      isPrivacyRelay,
      matchedRule: isPaidForbidden
        ? 'paid_traffic_tos_forbidden'
        : 'paid_traffic_country_blocked',
    };
  }

  // 4. Legitimate human click (including Apple iCloud Private Relay & Cloudflare WARP)
  return {
    classification: 'human',
    shouldRecordD1Click: true,
    tosDecision: 'allow_affiliate',
    allowAffiliateParams: true,
    isPaidTraffic,
    isPrivacyRelay,
    matchedRule: isPrivacyRelay ? 'privacy_relay_human' : 'human_click',
  };
}
