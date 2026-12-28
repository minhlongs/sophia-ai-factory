/**
 * Web Crypto HMAC-SHA256 Token Signing & Paid-vs-Owned Outbound ToS Guard.
 *
 * Layer: tree/affiliate/b2b-vault (imports sibling tree only)
 * @module tree/affiliate/b2b-vault/b2b-stack-vault-crypto
 */

import { getCuratedSaasProgramBySlug } from '../offers/curated-saas-directory';

export type B2bTrafficChannel = 'paid_web' | 'owned_email' | 'organic_web';

const PAID_AD_CLICK_PARAMS: readonly string[] = [
  'gclid', 'msclkid', 'fbclid', 'gbraid', 'wbraid',
];

const PAID_UTM_MEDIUMS: ReadonlySet<string> = new Set([
  'cpc', 'ppc', 'paid', 'paidsearch', 'display',
]);

export function detectTrafficChannel(
  querySnapshot?: Record<string, string | undefined> | URLSearchParams | null,
): B2bTrafficChannel {
  if (!querySnapshot) return 'organic_web';

  const getParam = (key: string): string | null => {
    if (querySnapshot instanceof URLSearchParams) return querySnapshot.get(key);
    const direct = querySnapshot[key] ?? querySnapshot[key.toLowerCase()];
    return typeof direct === 'string' ? direct : null;
  };

  for (const param of PAID_AD_CLICK_PARAMS) {
    const val = getParam(param);
    if (val && val.trim().length > 0) return 'paid_web';
  }

  const utmMedium = getParam('utm_medium')?.trim().toLowerCase();
  if (utmMedium && PAID_UTM_MEDIUMS.has(utmMedium)) return 'paid_web';

  const src = getParam('src')?.trim().toLowerCase();
  if (src === 'owned_email') return 'owned_email';

  return 'organic_web';
}

function getVaultHmacSecret(override?: string): string {
  const configured =
    override?.trim() ||
    process.env.B2B_VAULT_HMAC_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('B2B_VAULT_HMAC_SECRET or BETTER_AUTH_SECRET is required in production');
  }
  return 'sophia-b2b-vault-dev-hmac-secret';
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return bytesToHex(new Uint8Array(digest));
}

async function computeHmacHex(payload: string, secretOverride?: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getVaultHmacSecret(secretOverride)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

export async function signOwnedEmailChannelToken(
  leadId: string,
  slug: string,
  secretOverride?: string,
): Promise<string> {
  return computeHmacHex(`owned_email:${leadId.trim()}:${slug.trim().toLowerCase()}`, secretOverride);
}

export async function verifyOwnedEmailChannelToken(
  leadId: string,
  slug: string,
  signatureHex: string,
  secretOverride?: string,
): Promise<boolean> {
  if (!leadId.trim() || !slug.trim() || !/^[a-f0-9]{64}$/i.test(signatureHex)) return false;
  const expected = await signOwnedEmailChannelToken(leadId, slug, secretOverride);
  return constantTimeHexEqual(expected, signatureHex.toLowerCase());
}

export async function signUnsubscribeToken(
  leadId: string,
  tenantScopeId: string,
  secretOverride?: string,
): Promise<string> {
  return computeHmacHex(`b2b_unsub:${tenantScopeId.trim()}:${leadId.trim()}`, secretOverride);
}

export async function verifyUnsubscribeToken(
  leadId: string,
  tenantScopeId: string,
  signatureHex: string,
  secretOverride?: string,
): Promise<boolean> {
  if (!leadId.trim() || !tenantScopeId.trim() || !/^[a-f0-9]{64}$/i.test(signatureHex)) {
    return false;
  }
  const expected = await signUnsubscribeToken(leadId, tenantScopeId, secretOverride);
  return constantTimeHexEqual(expected, signatureHex.toLowerCase());
}

export function stripAffiliateQueryParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    for (const key of [
      'ref', 'via', 'aff', 'affiliate', 'fp_ref', 'fpr',
      'utm_source', 'utm_medium', 'utm_campaign', 'gclid', 'msclkid', 'fbclid',
    ]) {
      parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export type OutboundRouteDecision =
  | 'allowed_owned_email_attribution'
  | 'allowed_organic_direct_attribution'
  | 'blocked_paid_tos_clean_fallback'
  | 'blocked_invalid_owned_email_signature';

export interface ResolveB2bVaultOutboundRouteInput {
  readonly slug: string;
  readonly affiliateTargetUrl?: string;
  readonly querySnapshot?: Record<string, string | undefined> | URLSearchParams | null;
  readonly hmacSecret?: string;
}

export interface B2bVaultOutboundRouteResult {
  readonly decision: OutboundRouteDecision;
  readonly trafficChannel: B2bTrafficChannel;
  readonly affiliateAttributionAllowed: boolean;
  readonly targetUrl: string;
  readonly reason: string;
}

function sanitizeHttpsTargetUrl(rawUrl: string | undefined, fallback: string): string {
  if (!rawUrl?.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

export async function resolveB2bVaultOutboundRoute(
  input: ResolveB2bVaultOutboundRouteInput,
): Promise<B2bVaultOutboundRouteResult> {
  const slug = input.slug.trim().toLowerCase();
  const program = getCuratedSaasProgramBySlug(slug);
  const cleanOfficialUrl = stripAffiliateQueryParams(
    program?.officialUrl ?? 'https://aff.mekongmind.com/en/best/ai-video-tools',
  );
  const candidateUrl = sanitizeHttpsTargetUrl(
    input.affiliateTargetUrl ?? program?.officialUrl,
    cleanOfficialUrl,
  );
  const channel = detectTrafficChannel(input.querySnapshot);

  const getParam = (key: string): string | null => {
    if (!input.querySnapshot) return null;
    if (input.querySnapshot instanceof URLSearchParams) return input.querySnapshot.get(key);
    const val = input.querySnapshot[key];
    return typeof val === 'string' ? val : null;
  };

  if (channel === 'owned_email') {
    const valid = await verifyOwnedEmailChannelToken(
      getParam('lid') ?? '',
      slug,
      getParam('sig') ?? '',
      input.hmacSecret,
    );
    if (!valid) {
      return {
        decision: 'blocked_invalid_owned_email_signature',
        trafficChannel: 'owned_email',
        affiliateAttributionAllowed: false,
        targetUrl: cleanOfficialUrl,
        reason: 'Invalid or missing owned_email HMAC-SHA256 signature; stripped to clean official URL.',
      };
    }
    return {
      decision: 'allowed_owned_email_attribution',
      trafficChannel: 'owned_email',
      affiliateAttributionAllowed: true,
      targetUrl: candidateUrl,
      reason: 'Verified owned_email HMAC signature unlocks compliant Direct-Brand attribution.',
    };
  }

  if (channel === 'paid_web' && program && !program.directHighIntentAllowed) {
    return {
      decision: 'blocked_paid_tos_clean_fallback',
      trafficChannel: 'paid_web',
      affiliateAttributionAllowed: false,
      targetUrl: cleanOfficialUrl,
      reason: `Vendor ${program.name} prohibits direct paid-ad affiliate links; routed fail-closed to clean official URL.`,
    };
  }

  return {
    decision: 'allowed_organic_direct_attribution',
    trafficChannel: channel,
    affiliateAttributionAllowed: true,
    targetUrl: candidateUrl,
    reason: 'Compliant organic/direct session.',
  };
}

const OUTBOUND_FORWARD_KEYS: readonly string[] = [
  'track', 'intent', 'src', 'lid', 'sig',
  'gclid', 'msclkid', 'fbclid', 'gbraid', 'wbraid', 'utm_medium',
];

export function resolveVaultGuardedCtaHref(
  slug: string,
  defaultHref: string,
  searchParams?: Record<string, string | string[] | undefined>,
): string {
  if (!searchParams) return defaultHref;
  const flat: Record<string, string | undefined> = {};
  for (const key of OUTBOUND_FORWARD_KEYS) {
    const raw = searchParams[key];
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (typeof val === 'string' && val.trim().length > 0) {
      flat[key] = val.trim();
    }
  }
  const channel = detectTrafficChannel(flat);
  if (channel !== 'owned_email' && channel !== 'paid_web') {
    return defaultHref;
  }
  const qs = new URLSearchParams();
  for (const key of OUTBOUND_FORWARD_KEYS) {
    const val = flat[key];
    if (val) qs.set(key, val);
  }
  const queryStr = qs.toString();
  const basePath = `/api/geo/b2b-vault/out/${encodeURIComponent(slug.trim().toLowerCase())}`;
  return queryStr ? `${basePath}?${queryStr}` : basePath;
}
