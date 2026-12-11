/**
 * Preserves onboarding deep-link context across real CTA routes.
 *
 * Only an explicit allowlist is forwarded: no arbitrary query parameters, no
 * open-redirect targets. `returnTo`/`redirect` are kept as opaque values for
 * the destination route to validate (never used here as a URL directly).
 *
 * Layer: tree/affiliate/onboarding
 * @module tree/affiliate/onboarding/entry-params
 */

export const ENTRY_QUERY_KEYS = [
  'offerId',
  'locale',
  'returnTo',
  'tier',
  'selectedTier',
  'coupon',
  'redirect',
  'ref',
  'next',
  'callbackUrl',
] as const;

export const AUTH_FORWARD_QUERY_KEYS = [
  'next',
  'callbackUrl',
  'redirect',
  'returnTo',
  'ref',
  'coupon',
  'tier',
  'offerId',
] as const;

export const CALLBACK_QUERY_KEYS = [
  'next',
  'callbackUrl',
  'redirect',
  'returnTo',
] as const;

export type SearchParams = Record<string, string | string[] | undefined>;

function isSafePathFragment(p: string): boolean {
  return (
    p.startsWith('/') &&
    !p.startsWith('//') &&
    !p.startsWith('/\\') &&
    p !== '/api' &&
    !p.startsWith('/api/')
  );
}

/** Validates that a callback target is a safe internal relative path before and after locale-prefix stripping. */
export function isSafeInternalPath(value: unknown): value is string {
  if (typeof value !== 'string' || /[\r\n\t]/.test(value)) return false;
  if (!isSafePathFragment(value)) return false;
  const stripped = value.replace(/^\/(?:en|vi)(?=\/|$)/, '');
  return stripped === '' || isSafePathFragment(stripped);
}

/** Resolves the first safe internal relative callback path from next/callbackUrl/redirect/returnTo. */
export function resolveSafeCallbackParam(searchParams: SearchParams): string | undefined {
  for (const key of CALLBACK_QUERY_KEYS) {
    const raw = searchParams[key];
    const candidate = Array.isArray(raw) ? raw[0] : raw;
    if (isSafeInternalPath(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

const CALLBACK_KEY_SET = new Set<string>(CALLBACK_QUERY_KEYS);

/** Copies allowlisted auth query params into a URLSearchParams, filtering callback keys with isSafeInternalPath. */
export function buildAuthForwardQuery(
  source: SearchParams | URLSearchParams,
  seed?: URLSearchParams,
): URLSearchParams {
  const result = new URLSearchParams(seed);
  for (const key of AUTH_FORWARD_QUERY_KEYS) {
    if (result.has(key)) continue;
    const raw = source instanceof URLSearchParams ? source.get(key) : source[key];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (!value) continue;
    if (CALLBACK_KEY_SET.has(key) && !isSafeInternalPath(value)) continue;
    result.set(key, value);
  }
  return result;
}

/** Extracts a non-empty trimmed affiliate ref code from query params, if present. */
export function resolveRefParam(searchParams: SearchParams): string | undefined {
  const raw = searchParams.ref;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Builds an href that keeps offerId / locale / returnTo / selected tier. */
export function buildEntryHref(
  base: string,
  searchParams: SearchParams,
  extra: Record<string, string> = {},
): string {
  const query = new URLSearchParams();
  for (const key of ENTRY_QUERY_KEYS) {
    const value = searchParams[key];
    if (typeof value === 'string' && value.length > 0) query.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    if (value.length > 0) query.set(key, value);
  }
  const suffix = query.toString();
  return suffix ? `${base}?${suffix}` : base;
}

/** `/login?tab=signup` entry used by the homepage CTA, with context preserved. */
export function buildSignupEntryHref(searchParams: SearchParams): string {
  return buildEntryHref('/login', searchParams, { tab: 'signup' });
}
