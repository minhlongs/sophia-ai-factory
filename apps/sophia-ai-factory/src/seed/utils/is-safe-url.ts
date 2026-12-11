/**
 * SSRF guard for user-supplied URLs.
 *
 * Delegates to the canonical `validatePublicHttpsUrl` guard (blocking
 * non-HTTPS, embedded credentials, IPv4-mapped IPv6, 169.254.0.0/16,
 * IPv6 ULA/link-local, CGNAT, loopback, RFC1918, and trailing-dot FQDNs)
 * while preserving rejection of `internal*` hostnames.
 *
 * Used by: mastodon/connect (prevents SSRF via instanceUrl)
 *          discovery/validate-link (existing consumer)
 */

import { validatePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';

export function isSafeUrl(urlString: string): boolean {
  const result = validatePublicHttpsUrl(urlString);
  if (!result.ok) return false;

  const hostname = result.url.hostname.toLowerCase();
  if (hostname.startsWith('internal')) {
    return false;
  }

  return true;
}
