/**
 * HMAC-SHA256 URL signer and verifier for stateless `/api/render/card` PNG cards.
 *
 * Allows `fal.ai` FFmpeg compose workers to fetch crisp 1080x1920 Proof/ROI and
 * CTA/Coupon PNG cards directly from Sophia's Edge runtime with 0 bytes stored on R2,
 * while rejecting unsigned or tampered requests.
 *
 * Layer: seed/security
 * @module seed/security/render-card-signature
 */

const SIGNATURE_TTL_SEC = 3600;

function getCardSigningSecret(): string {
  return (
    process.env.RENDER_CARD_SIGNING_SECRET?.trim() ||
    process.env.INTERNAL_API_SECRET?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    ''
  );
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const SIGNATURE_DOMAIN_PREFIX = 'render-card-v1:';

function canonicalizeCardParams(params: URLSearchParams): string {
  const entries = Array.from(params.entries())
    .filter(([key]) => key !== 'sig')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return (
    SIGNATURE_DOMAIN_PREFIX +
    entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')
  );
}

async function computeHmacHex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toHex(sig);
}

export function resolvePublicAppOrigin(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    '';
  if (!raw || !raw.startsWith('https://')) return null;
  return raw.replace(/\/+$/, '');
}

const URL_FIELD_KEYS = new Set(['ogImage', 'avatar']);

export async function signRenderCardUrl(
  baseOrigin: string,
  fields: Record<string, string | undefined>,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<string | null> {
  const secret = getCardSigningSecret();
  if (!secret || !baseOrigin.startsWith('https://')) return null;

  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(fields)) {
    const trimmed = val?.trim();
    if (!trimmed) continue;
    if (URL_FIELD_KEYS.has(key)) {
      if (trimmed.length <= 512) params.set(key, trimmed);
      continue;
    }
    params.set(key, trimmed.slice(0, 160));
  }
  params.set('exp', String(nowSec + SIGNATURE_TTL_SEC));

  const canonical = canonicalizeCardParams(params);
  const sig = await computeHmacHex(canonical, secret);
  params.set('sig', sig);
  return `${baseOrigin.replace(/\/+$/, '')}/api/render/card?${params.toString()}`;
}

export async function verifyRenderCardRequest(
  searchParams: URLSearchParams,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<{ valid: boolean; reason?: string }> {
  const secret = getCardSigningSecret();
  if (!secret) return { valid: false, reason: 'SIGNING_SECRET_UNCONFIGURED' };

  const providedSig = searchParams.get('sig')?.trim() ?? '';
  const expRaw = searchParams.get('exp')?.trim() ?? '';
  const exp = Number(expRaw);
  if (!providedSig || !Number.isFinite(exp) || exp < nowSec) {
    return { valid: false, reason: 'EXPIRED_OR_MISSING_SIGNATURE' };
  }

  const canonical = canonicalizeCardParams(searchParams);
  const expectedSig = await computeHmacHex(canonical, secret);
  if (!timingSafeEqualHex(providedSig.toLowerCase(), expectedSig.toLowerCase())) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }
  return { valid: true };
}
