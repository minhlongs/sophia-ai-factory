/**
 * Revocable VN Geo-Bypass Pass — HMAC-SHA256 Signing & Timing-Safe Verification.
 * Layer: seed/security
 *
 * Uses Web Crypto (`crypto.subtle`) so it works identically on Cloudflare Workers
 * Edge Middleware and Node.js test runtimes. Fails closed when no secret is set.
 */

export const GEO_BYPASS_COOKIE_NAME = 'sophia_geo_pass';

const TOKEN_DOMAIN_PREFIX = 'sophia-geo-bypass-v1:';
const DEFAULT_MAX_AGE_SECONDS = 7_776_000; // 90 days
const MIN_MAX_AGE_SECONDS = 60;
const HEX_SIG_PATTERN = /^[0-9a-f]{64}$/i;

export interface GeoBlockPassEntry {
  id: string;
  label: string;
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

const SECRET_ENV_KEYS = [
  'BETTER_AUTH_SECRET',
  'SUBID_HMAC_SECRET',
  'API_ENCRYPTION_KEY',
] as const;

function readSecretFromRecord(record: Record<string, unknown> | undefined): string | null {
  if (!record) return null;
  for (const key of SECRET_ENV_KEYS) {
    const val = record[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

export async function resolveGeoBypassSecret(): Promise<string | null> {
  const fromProcess = readSecretFromRecord(process.env as Record<string, unknown>);
  if (fromProcess) return fromProcess;

  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const ctx = await getCloudflareContext({ async: true });
    return readSecretFromRecord(ctx.env as Record<string, unknown> | undefined);
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string, usages: KeyUsage[]): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usages,
  );
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function signGeoBypassToken(passId: string): Promise<string> {
  const trimmedId = passId.trim();
  if (!trimmedId || trimmedId.includes('.')) {
    throw new Error('INVALID_GEO_PASS_ID');
  }
  const secret = await resolveGeoBypassSecret();
  if (!secret) {
    throw new Error('GEO_BYPASS_SECRET_MISSING');
  }
  const key = await importHmacKey(secret, ['sign']);
  const payload = new TextEncoder().encode(`${TOKEN_DOMAIN_PREFIX}${trimmedId}`);
  const signature = await crypto.subtle.sign('HMAC', key, payload);
  return `${trimmedId}.${bytesToHex(new Uint8Array(signature))}`;
}

function parseTokenParts(token: string): { passId: string; sigHex: string } | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  const parts = trimmed.split('.');
  if (parts.length !== 2) return null;
  const [passId, sigHex] = parts;
  if (!passId || !HEX_SIG_PATTERN.test(sigHex)) return null;
  return { passId, sigHex };
}

export function isGeoBypassTokenSyntaxValid(token: string): boolean {
  return parseTokenParts(token) !== null;
}

function isPassActive(pass: GeoBlockPassEntry, nowMs: number): boolean {
  if (pass.revokedAt !== null) return false;
  if (pass.expiresAt === null) return true;
  const expiryMs = Date.parse(pass.expiresAt);
  return Number.isFinite(expiryMs) && expiryMs > nowMs;
}

export async function verifyGeoBypassToken(
  token: string,
  passes: GeoBlockPassEntry[],
  nowMs = Date.now(),
): Promise<GeoBlockPassEntry | null> {
  const parsed = parseTokenParts(token);
  if (!parsed) return null;

  const entry = passes.find((p) => p.id === parsed.passId);
  if (!entry || !isPassActive(entry, nowMs)) return null;

  const secret = await resolveGeoBypassSecret();
  if (!secret) return null;

  try {
    const key = await importHmacKey(secret, ['verify']);
    const payload = new TextEncoder().encode(`${TOKEN_DOMAIN_PREFIX}${parsed.passId}`);
    const sigBytes = hexToBytes(parsed.sigHex);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, payload);
    return valid ? entry : null;
  } catch {
    return null;
  }
}

export function extractCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader || !name) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key !== name) continue;
    const rawValue = pair.slice(eqIndex + 1).trim();
    if (!rawValue) return null;
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return null;
}

export function computePassMaxAgeSeconds(
  expiresAt: string | null,
  nowMs = Date.now(),
): number {
  if (expiresAt === null) return DEFAULT_MAX_AGE_SECONDS;
  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs)) return MIN_MAX_AGE_SECONDS;
  const remaining = Math.floor((expiryMs - nowMs) / 1000);
  return Math.max(MIN_MAX_AGE_SECONDS, remaining);
}
