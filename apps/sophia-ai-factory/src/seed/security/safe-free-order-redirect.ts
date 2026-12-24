/**
 * Safe same-origin redirect resolver for completed free orders.
 *
 * Layer: seed/security
 *
 * @module seed/security/safe-free-order-redirect
 */

const CONTROL_OR_BACKSLASH_REGEX = /[\x00-\x1F\x7F\\]/;
const FALLBACK_BASE_ORIGIN = 'https://local.invalid';

/**
 * Validates `magicLink` and returns a normalized same-origin relative path
 * (`pathname + search + hash`), or falls back to the localized payment-success URL.
 *
 * Rejects control characters, backslashes, protocol-relative external URLs,
 * non-HTTP(S) schemes (e.g. `javascript:`), and opaque-origin (`"null"`) bypasses.
 */
export function resolveSafeFreeOrderRedirect(
  magicLink: string | undefined,
  locale: string,
  tier: string,
  orderId: string | undefined,
): string {
  const fallback = `/${locale}/payment-success?tier=${encodeURIComponent(tier)}&order_id=${encodeURIComponent(orderId || '')}`;
  if (!magicLink || typeof magicLink !== 'string') {
    return fallback;
  }
  if (CONTROL_OR_BACKSLASH_REGEX.test(magicLink)) {
    return fallback;
  }
  const trimmed = magicLink.trim();
  if (!trimmed) {
    return fallback;
  }

  const baseOrigin =
    typeof window !== 'undefined' &&
    window.location?.origin &&
    window.location.origin !== 'null'
      ? window.location.origin
      : FALLBACK_BASE_ORIGIN;

  try {
    const parsed = new URL(trimmed, baseOrigin);
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.origin === baseOrigin &&
      parsed.pathname.startsWith('/') &&
      !parsed.pathname.startsWith('//')
    ) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    return fallback;
  }

  return fallback;
}
