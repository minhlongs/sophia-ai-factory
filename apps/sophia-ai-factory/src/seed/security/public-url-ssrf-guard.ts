/**
 * Shared public-HTTPS SSRF guard for outbound URLs (webhooks, callbacks, etc.).
 * Edge-runtime safe — uses WHATWG URL only, zero Node built-ins.
 * @module seed/security/public-url-ssrf-guard
 */

export type PublicUrlValidationResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

const BLOCKED_IPV4_RANGES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 0, 255], // 0.0.0.0/8
  [10, 10, 0, 255], // 10.0.0.0/8
  [100, 100, 64, 127], // 100.64.0.0/10 (CGNAT)
  [127, 127, 0, 255], // 127.0.0.0/8 (loopback)
  [169, 169, 254, 254], // 169.254.0.0/16 (link-local / cloud metadata)
  [172, 172, 16, 31], // 172.16.0.0/12
  [192, 192, 168, 168], // 192.168.0.0/16
  [224, 255, 0, 255], // 224.0.0.0/4 (multicast) + 240.0.0.0/4 (reserved / broadcast)
];

function isBlockedIpv4(host: string): boolean {
  const match = IPV4_REGEX.exec(host);
  if (!match) return false;

  const octets = match.slice(1, 5).map(Number);
  if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
    return true;
  }

  const [a, b] = octets;
  return BLOCKED_IPV4_RANGES.some(
    ([minA, maxA, minB, maxB]) => a >= minA && a <= maxA && b >= minB && b <= maxB,
  );
}

function normalizeIpv6Host(rawIpv6: string): string | null {
  try {
    const parsed = new URL(`https://[${rawIpv6}]/`);
    return parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return null;
  }
}

function isBlockedIpv6(rawIpv6: string): boolean {
  const host = normalizeIpv6Host(rawIpv6);
  if (!host) return true; // fail closed on invalid IPv6 / zone IDs
  if (/^::([0-9a-f]{1,4}(:[0-9a-f]{1,4})?)?$/.test(host)) return true; // ::/96 (::, ::1, IPv4-compatible)
  if (host.startsWith('::ffff:')) return true; // IPv4-mapped IPv6
  if (host.startsWith('64:ff9b:')) return true; // 64:ff9b::/96 & 64:ff9b:1::/48 NAT64
  if (host.startsWith('100::')) return true; // 100::/64 discard-only
  if (host.startsWith('2002:')) return true; // 2002::/16 6to4
  if (/^f[cd][0-9a-f]{2}:/.test(host)) return true; // fc00::/7 ULA
  if (/^fe[89ab][0-9a-f]:/.test(host)) return true; // fe80::/10 link-local
  if (/^fe[c-f][0-9a-f]:/.test(host)) return true; // fec0::/10 deprecated site-local
  if (/^ff[0-9a-f]{2}:/.test(host)) return true; // ff00::/8 multicast
  return false;
}

function normalizeHostname(rawHost: string): string | null {
  try {
    return new URL(`https://${rawHost}/`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Returns true if the hostname is empty, a trailing-dot FQDN, localhost,
 * a local/internal domain, or a private/reserved IPv4 or IPv6 address.
 */
export function isPrivateOrReservedHost(rawHost: string): boolean {
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed) return true;

  // Reject trailing-dot FQDNs (e.g. "localhost.", "example.com.", "metadata.internal.")
  if (trimmed.endsWith('.')) return true;

  const unwrapped = trimmed.replace(/^\[|\]$/g, '');
  if (!unwrapped) return true;

  if (unwrapped.includes(':')) {
    return isBlockedIpv6(unwrapped);
  }

  const normalized = normalizeHostname(unwrapped);
  if (!normalized || normalized.endsWith('.')) return true;

  if (
    normalized === 'localhost' ||
    normalized === 'metadata.google.internal' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal')
  ) {
    return true;
  }

  return isBlockedIpv4(normalized);
}

/**
 * Validates that a URL is a well-formed public HTTPS URL safe from SSRF.
 */
export function validatePublicHttpsUrl(rawUrl: string): PublicUrlValidationResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, reason: 'URL must be a non-empty string' };
  }

  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Malformed URL' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: `Blocked scheme "${parsed.protocol}" — only https: is allowed` };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded URL credentials are not allowed' };
  }

  if (isPrivateOrReservedHost(parsed.hostname)) {
    return { ok: false, reason: `Blocked private or reserved host "${parsed.hostname}"` };
  }

  return { ok: true, url: parsed };
}

/**
 * Boolean predicate for public HTTPS URLs safe from SSRF.
 */
export function isSafePublicHttpsUrl(rawUrl: string): boolean {
  return validatePublicHttpsUrl(rawUrl).ok;
}

/**
 * Asserts that `rawUrl` is a public HTTPS URL safe from SSRF; throws otherwise.
 */
export function assertSafePublicHttpsUrl(rawUrl: string): URL {
  const result = validatePublicHttpsUrl(rawUrl);
  if (!result.ok) {
    throw new Error(`SSRF_BLOCKED: ${result.reason}`);
  }
  return result.url;
}
