/**
 * Sophia Edge Sovereign Ed25519 Lease Signer/Verifier & Replay-Proof HMAC Guard
 *
 * Pure Web Crypto API (`crypto.subtle` Ed25519 + HMAC-SHA256 + SHA-256) implementation.
 * 100% Cloudflare Workers & Node 22+ compatible with zero external dependencies.
 *
 * Wire format shared with ZAi CLI (Wave-25B):
 *   `zai_lease_v1.<payloadB64Url>.<sigB64Url>`
 * Signing input: UTF-8 bytes of `zai_lease_v1.<payloadB64Url>`.
 *
 * Layer: tree (zero imports from forest/land; zero Node-only APIs)
 * @module tree/mcp-video-agent/sovereign-moat/sovereign-ed25519-edge
 */

export const SOVEREIGN_LEASE_TOKEN_PREFIX = 'zai_lease_v1' as const;
export const SOVEREIGN_LEASE_SCHEMA = 'zai.sovereign_lease.v1' as const;
export const SOVEREIGN_LEASE_ISSUER = 'sophia-cloud-sovereign-authority' as const;

export const DEFAULT_SOVEREIGN_LEASE_TTL_SEC = 72 * 3600;
export const MAX_SOVEREIGN_LEASE_TTL_SEC = 7 * 24 * 3600;
export const DEFAULT_HMAC_MAX_SKEW_SEC = 300;
const MAX_FUTURE_ISSUED_SKEW_SEC = 60;
const SESSION_HMAC_KEY_BYTES = 32;
const ED25519_SIGNATURE_BYTES = 64;
const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/i;

export const SOVEREIGN_LEASE_CAPABILITIES = [
  'zai_cli_core',
  'zai_mcp_stdio',
  'zai_marketing_kit',
  'sophia_mcp_execute',
  'sophia_sovereign_oracle',
  'claude_director_override',
] as const;

export type SovereignLeaseCapability = (typeof SOVEREIGN_LEASE_CAPABILITIES)[number];
export type SovereignLeaseTier = 'ENTERPRISE' | 'MASTER';

const VALID_CAPABILITY_SET: ReadonlySet<string> = new Set(SOVEREIGN_LEASE_CAPABILITIES);
const VALID_TIER_SET: ReadonlySet<string> = new Set(['ENTERPRISE', 'MASTER']);

export interface SovereignLeasePayload {
  readonly schema: typeof SOVEREIGN_LEASE_SCHEMA;
  readonly leaseId: string;
  readonly issuer: typeof SOVEREIGN_LEASE_ISSUER;
  readonly ownerId: string;
  readonly keyId: string;
  readonly tier: SovereignLeaseTier;
  readonly capabilities: readonly SovereignLeaseCapability[];
  readonly issuedAtUnix: number;
  readonly expiresAtUnix: number;
  readonly buildAttestationSha256?: string;
  readonly sessionHmacKeyB64Url: string;
}

export interface SovereignEd25519KeyPair {
  readonly publicKeySpkiB64Url: string;
  readonly privateKeyPkcs8B64Url: string;
  readonly publicKeySpkiPem: string;
  readonly privateKeyPkcs8Pem: string;
  readonly keyFingerprintSha256: string;
}

export interface VerifyEdgeSovereignLeaseOptions {
  readonly publicKeySpkiPemOrB64Url: string;
  readonly nowUnixSec?: number;
  readonly requiredCapability?: SovereignLeaseCapability;
  readonly expectedOwnerId?: string;
  readonly expectedKeyId?: string;
}

export type SovereignLeaseVerifyErrorCode =
  | 'MALFORMED_TOKEN'
  | 'INVALID_PAYLOAD'
  | 'INVALID_SIGNATURE'
  | 'LEASE_EXPIRED'
  | 'LEASE_NOT_YET_VALID'
  | 'OWNER_MISMATCH'
  | 'KEY_MISMATCH'
  | 'MISSING_CAPABILITY'
  | 'CRYPTO_ERROR';

export type VerifyEdgeSovereignLeaseResult =
  | {
      readonly ok: true;
      readonly payload: SovereignLeasePayload;
      readonly remainingTtlSec: number;
    }
  | {
      readonly ok: false;
      readonly code: SovereignLeaseVerifyErrorCode;
      readonly message: string;
    };

export interface BoundedNonceReplayCache {
  readonly size: () => number;
  readonly hasAndRemember: (nonce: string, expiresAtUnixSec: number, nowUnixSec: number) => boolean;
}

export interface VerifyReplayProofRequestHmacInput {
  readonly sessionHmacKeyB64Url: string;
  readonly timestampHeader: string | null | undefined;
  readonly nonceHeader: string | null | undefined;
  readonly requestHmacHeader: string | null | undefined;
  readonly method: string;
  readonly pathname: string;
  readonly rawBody: string;
  readonly nowUnixSec?: number;
  readonly maxSkewSec?: number;
  readonly seenNonceCache?: BoundedNonceReplayCache;
}

export type ReplayHmacErrorCode =
  | 'MISSING_HEADERS'
  | 'INVALID_TIMESTAMP'
  | 'CLOCK_SKEW_EXCEEDED'
  | 'INVALID_NONCE'
  | 'REPLAY_DETECTED'
  | 'INVALID_HMAC'
  | 'CRYPTO_ERROR';

export type VerifyReplayProofRequestHmacResult =
  | {
      readonly ok: true;
      readonly timestampUnixSec: number;
      readonly nonce: string;
      readonly bodySha256Hex: string;
    }
  | {
      readonly ok: false;
      readonly code: ReplayHmacErrorCode;
      readonly message: string;
    };

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API (globalThis.crypto.subtle) is unavailable in this runtime.');
  }
  return subtle;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const trimmed = input.trim();
  if (!trimmed || /[^A-Za-z0-9\-_=]/.test(trimmed)) {
    throw new Error('Invalid base64url string.');
  }
  const normalized = trimmed.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLength);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function wrapPem(label: 'PUBLIC KEY' | 'PRIVATE KEY', derBytes: Uint8Array): string {
  const b64 = bytesToBase64(derBytes);
  const lines = b64.match(/.{1,64}/g) ?? [b64];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

export function normalizeKeyMaterialToB64Url(pemOrB64Url: string): string {
  return bytesToBase64Url(decodeKeyMaterialBytes(pemOrB64Url));
}

function decodeKeyMaterialBytes(pemOrB64Url: string): Uint8Array {
  const trimmed = pemOrB64Url.trim();
  if (!trimmed) {
    throw new Error('Empty key material.');
  }
  if (trimmed.includes('-----BEGIN')) {
    const body = trimmed
      .replace(/-----BEGIN [A-Z0-9 ]+-----/g, '')
      .replace(/-----END [A-Z0-9 ]+-----/g, '')
      .replace(/\s+/g, '');
    const normalized = body.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    return base64UrlToBytes(normalized);
  }
  const standardCompatible = trimmed.replace(/\+/g, '-').replace(/\//g, '_');
  return base64UrlToBytes(standardCompatible);
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i]!.toString(16).padStart(2, '0');
  }
  return hex;
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (left.length !== right.length || left.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const subtle = getSubtleCrypto();
  const raw = typeof input === 'string' ? textEncoder.encode(input) : input;
  const digest = await subtle.digest('SHA-256', toArrayBuffer(raw));
  return bytesToHex(new Uint8Array(digest));
}

export function generateSessionHmacKeyB64Url(): string {
  const bytes = new Uint8Array(SESSION_HMAC_KEY_BYTES);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function generateSovereignEd25519KeyPairWebCrypto(): Promise<SovereignEd25519KeyPair> {
  const subtle = getSubtleCrypto();
  const pair = (await subtle.generateKey({ name: 'Ed25519' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;

  const spkiBytes = new Uint8Array(await subtle.exportKey('spki', pair.publicKey));
  const pkcs8Bytes = new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey));
  const keyFingerprintSha256 = await sha256Hex(spkiBytes);

  return {
    publicKeySpkiB64Url: bytesToBase64Url(spkiBytes),
    privateKeyPkcs8B64Url: bytesToBase64Url(pkcs8Bytes),
    publicKeySpkiPem: wrapPem('PUBLIC KEY', spkiBytes),
    privateKeyPkcs8Pem: wrapPem('PRIVATE KEY', pkcs8Bytes),
    keyFingerprintSha256,
  };
}

function isNonEmptyString(value: unknown, minLen = 1): value is string {
  return typeof value === 'string' && value.trim().length >= minLen;
}

function hasValidLeaseCapabilities(value: unknown): value is SovereignLeaseCapability[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((cap) => typeof cap === 'string' && VALID_CAPABILITY_SET.has(cap))
  );
}

function hasValidLeaseTiming(issuedAtUnix: unknown, expiresAtUnix: unknown): boolean {
  if (
    typeof issuedAtUnix !== 'number' ||
    !Number.isInteger(issuedAtUnix) ||
    issuedAtUnix <= 0 ||
    typeof expiresAtUnix !== 'number' ||
    !Number.isInteger(expiresAtUnix)
  ) {
    return false;
  }
  const ttlSec = expiresAtUnix - issuedAtUnix;
  return ttlSec > 0 && ttlSec <= MAX_SOVEREIGN_LEASE_TTL_SEC;
}

function hasValidSessionHmacKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    return base64UrlToBytes(value).byteLength === SESSION_HMAC_KEY_BYTES;
  } catch {
    return false;
  }
}

function validateSovereignLeasePayload(candidate: unknown): SovereignLeasePayload | null {
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    return null;
  }
  const obj = candidate as Record<string, unknown>;
  const metadataValid =
    obj.schema === SOVEREIGN_LEASE_SCHEMA &&
    obj.issuer === SOVEREIGN_LEASE_ISSUER &&
    isNonEmptyString(obj.leaseId, 4) &&
    isNonEmptyString(obj.ownerId) &&
    isNonEmptyString(obj.keyId) &&
    typeof obj.tier === 'string' &&
    VALID_TIER_SET.has(obj.tier);

  if (
    !metadataValid ||
    !hasValidLeaseCapabilities(obj.capabilities) ||
    !hasValidLeaseTiming(obj.issuedAtUnix, obj.expiresAtUnix) ||
    !hasValidSessionHmacKey(obj.sessionHmacKeyB64Url)
  ) {
    return null;
  }

  const attestation = obj.buildAttestationSha256;
  if (
    attestation !== undefined &&
    (typeof attestation !== 'string' || !SHA256_HEX_REGEX.test(attestation))
  ) {
    return null;
  }

  return {
    schema: SOVEREIGN_LEASE_SCHEMA,
    leaseId: obj.leaseId as string,
    issuer: SOVEREIGN_LEASE_ISSUER,
    ownerId: obj.ownerId as string,
    keyId: obj.keyId as string,
    tier: obj.tier as SovereignLeaseTier,
    capabilities: [...obj.capabilities],
    issuedAtUnix: obj.issuedAtUnix as number,
    expiresAtUnix: obj.expiresAtUnix as number,
    ...(attestation !== undefined ? { buildAttestationSha256: attestation } : {}),
    sessionHmacKeyB64Url: obj.sessionHmacKeyB64Url,
  };
}

export async function issueEdgeSovereignLeaseToken(
  payload: SovereignLeasePayload,
  privateKeyPkcs8PemOrB64Url: string,
): Promise<string> {
  const validated = validateSovereignLeasePayload(payload);
  if (!validated) {
    throw new Error('Invalid SovereignLeasePayload: failed schema or TTL invariants.');
  }
  const subtle = getSubtleCrypto();
  const pkcs8Bytes = decodeKeyMaterialBytes(privateKeyPkcs8PemOrB64Url);
  const privateKey = await subtle.importKey(
    'pkcs8',
    toArrayBuffer(pkcs8Bytes),
    { name: 'Ed25519' },
    false,
    ['sign'],
  );

  const payloadJson = JSON.stringify(validated);
  const payloadB64Url = bytesToBase64Url(textEncoder.encode(payloadJson));
  const signingInput = `${SOVEREIGN_LEASE_TOKEN_PREFIX}.${payloadB64Url}`;
  const signatureBuffer = await subtle.sign(
    { name: 'Ed25519' },
    privateKey,
    toArrayBuffer(textEncoder.encode(signingInput)),
  );
  const sigB64Url = bytesToBase64Url(new Uint8Array(signatureBuffer));
  return `${signingInput}.${sigB64Url}`;
}

export async function verifyEdgeSovereignLeaseToken(
  token: string,
  options: VerifyEdgeSovereignLeaseOptions,
): Promise<VerifyEdgeSovereignLeaseResult> {
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== SOVEREIGN_LEASE_TOKEN_PREFIX || !parts[1] || !parts[2]) {
    return {
      ok: false,
      code: 'MALFORMED_TOKEN',
      message: 'Token must match zai_lease_v1.<payloadB64Url>.<sigB64Url>.',
    };
  }

  const [, payloadB64Url, sigB64Url] = parts;
  let sigBytes: Uint8Array;
  let payloadBytes: Uint8Array;
  try {
    sigBytes = base64UrlToBytes(sigB64Url);
    payloadBytes = base64UrlToBytes(payloadB64Url);
  } catch {
    return {
      ok: false,
      code: 'MALFORMED_TOKEN',
      message: 'Token payload or signature is not valid base64url.',
    };
  }

  if (sigBytes.byteLength !== ED25519_SIGNATURE_BYTES) {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      message: 'Ed25519 signature must be exactly 64 bytes.',
    };
  }

  let signatureValid = false;
  try {
    const subtle = getSubtleCrypto();
    const spkiBytes = decodeKeyMaterialBytes(options.publicKeySpkiPemOrB64Url);
    const publicKey = await subtle.importKey(
      'spki',
      toArrayBuffer(spkiBytes),
      { name: 'Ed25519' },
      false,
      ['verify'],
    );
    const signingInput = `${SOVEREIGN_LEASE_TOKEN_PREFIX}.${payloadB64Url}`;
    signatureValid = await subtle.verify(
      { name: 'Ed25519' },
      publicKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(textEncoder.encode(signingInput)),
    );
  } catch {
    return {
      ok: false,
      code: 'CRYPTO_ERROR',
      message: 'Failed to import Ed25519 public key or verify signature.',
    };
  }

  if (!signatureValid) {
    return {
      ok: false,
      code: 'INVALID_SIGNATURE',
      message: 'Ed25519 lease signature verification failed.',
    };
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(textDecoder.decode(payloadBytes));
  } catch {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      message: 'Lease payload is not valid JSON.',
    };
  }

  const payload = validateSovereignLeasePayload(parsedPayload);
  if (!payload) {
    return {
      ok: false,
      code: 'INVALID_PAYLOAD',
      message: 'Lease payload failed zai.sovereign_lease.v1 schema validation.',
    };
  }

  const nowUnixSec = options.nowUnixSec ?? Math.floor(Date.now() / 1000);
  if (nowUnixSec >= payload.expiresAtUnix) {
    return {
      ok: false,
      code: 'LEASE_EXPIRED',
      message: `Sovereign lease expired at ${payload.expiresAtUnix}.`,
    };
  }
  if (payload.issuedAtUnix > nowUnixSec + MAX_FUTURE_ISSUED_SKEW_SEC) {
    return {
      ok: false,
      code: 'LEASE_NOT_YET_VALID',
      message: `Sovereign lease issuedAtUnix (${payload.issuedAtUnix}) is in the future.`,
    };
  }
  if (options.expectedOwnerId !== undefined && payload.ownerId !== options.expectedOwnerId) {
    return {
      ok: false,
      code: 'OWNER_MISMATCH',
      message: 'Lease ownerId does not match authenticated API key owner.',
    };
  }
  if (options.expectedKeyId !== undefined && payload.keyId !== options.expectedKeyId) {
    return {
      ok: false,
      code: 'KEY_MISMATCH',
      message: 'Lease keyId does not match authenticated API key.',
    };
  }
  if (
    options.requiredCapability !== undefined &&
    !payload.capabilities.includes(options.requiredCapability)
  ) {
    return {
      ok: false,
      code: 'MISSING_CAPABILITY',
      message: `Lease lacks required capability "${options.requiredCapability}".`,
    };
  }

  return {
    ok: true,
    payload,
    remainingTtlSec: payload.expiresAtUnix - nowUnixSec,
  };
}

export function createBoundedNonceReplayCache(maxEntries = 4096): BoundedNonceReplayCache {
  const limit = Math.max(1, Math.floor(maxEntries));
  const entries = new Map<string, number>();

  return {
    size: () => entries.size,
    hasAndRemember: (nonce: string, expiresAtUnixSec: number, nowUnixSec: number): boolean => {
      for (const [key, exp] of entries) {
        if (exp <= nowUnixSec) {
          entries.delete(key);
        }
      }
      const existingExp = entries.get(nonce);
      if (existingExp !== undefined && existingExp > nowUnixSec) {
        return true;
      }
      if (entries.size >= limit) {
        const oldestKey = entries.keys().next().value;
        if (oldestKey !== undefined) {
          entries.delete(oldestKey);
        }
      }
      entries.set(nonce, expiresAtUnixSec);
      return false;
    },
  };
}

export async function computeReplayProofRequestHmacHex(input: {
  readonly sessionHmacKeyB64Url: string;
  readonly timestampHeader: string;
  readonly nonceHeader: string;
  readonly method: string;
  readonly pathname: string;
  readonly rawBody: string;
}): Promise<{ readonly hmacHex: string; readonly bodySha256Hex: string }> {
  const subtle = getSubtleCrypto();
  const keyBytes = base64UrlToBytes(input.sessionHmacKeyB64Url);
  if (keyBytes.byteLength !== SESSION_HMAC_KEY_BYTES) {
    throw new Error('sessionHmacKeyB64Url must decode to 32 bytes.');
  }
  const bodySha256Hex = await sha256Hex(input.rawBody);
  const canonical = `${input.timestampHeader.trim()}.${input.nonceHeader.trim()}.${input.method.trim().toUpperCase()}.${input.pathname}.${bodySha256Hex}`;
  const hmacKey = await subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const macBuffer = await subtle.sign(
    'HMAC',
    hmacKey,
    toArrayBuffer(textEncoder.encode(canonical)),
  );
  return {
    hmacHex: bytesToHex(new Uint8Array(macBuffer)),
    bodySha256Hex,
  };
}

export async function verifyReplayProofRequestHmac(
  input: VerifyReplayProofRequestHmacInput,
): Promise<VerifyReplayProofRequestHmacResult> {
  const tsRaw = input.timestampHeader?.trim() ?? '';
  const nonceRaw = input.nonceHeader?.trim() ?? '';
  const macRaw = input.requestHmacHeader?.trim() ?? '';

  if (!tsRaw || !nonceRaw || !macRaw) {
    return {
      ok: false,
      code: 'MISSING_HEADERS',
      message: 'Headers x-zai-timestamp, x-zai-nonce, and x-zai-request-hmac are all required.',
    };
  }

  if (!/^\d{9,12}$/.test(tsRaw)) {
    return {
      ok: false,
      code: 'INVALID_TIMESTAMP',
      message: 'Header x-zai-timestamp must be a valid Unix timestamp in seconds.',
    };
  }

  const timestampUnixSec = Number.parseInt(tsRaw, 10);
  const nowUnixSec = input.nowUnixSec ?? Math.floor(Date.now() / 1000);
  const rawMaxSkewSec = input.maxSkewSec ?? DEFAULT_HMAC_MAX_SKEW_SEC;
  if (!Number.isFinite(rawMaxSkewSec) || rawMaxSkewSec < 0 || !Number.isFinite(nowUnixSec)) {
    return {
      ok: false,
      code: 'CLOCK_SKEW_EXCEEDED',
      message: 'Invalid replay clock-skew window configuration.',
    };
  }
  const maxSkewSec = rawMaxSkewSec;

  if (Math.abs(nowUnixSec - timestampUnixSec) > maxSkewSec) {
    return {
      ok: false,
      code: 'CLOCK_SKEW_EXCEEDED',
      message: `Request timestamp skew exceeds ±${maxSkewSec}s replay window.`,
    };
  }

  if (nonceRaw.length < 8 || nonceRaw.length > 128 || !/^[A-Za-z0-9._-]+$/.test(nonceRaw)) {
    return {
      ok: false,
      code: 'INVALID_NONCE',
      message: 'Header x-zai-nonce must be 8–128 URL-safe characters.',
    };
  }

  if (!SHA256_HEX_REGEX.test(macRaw)) {
    return {
      ok: false,
      code: 'INVALID_HMAC',
      message: 'Header x-zai-request-hmac must be a 64-character hex HMAC-SHA256 digest.',
    };
  }

  let expectedHmacHex: string;
  let bodySha256Hex: string;
  try {
    const computed = await computeReplayProofRequestHmacHex({
      sessionHmacKeyB64Url: input.sessionHmacKeyB64Url,
      timestampHeader: tsRaw,
      nonceHeader: nonceRaw,
      method: input.method,
      pathname: input.pathname,
      rawBody: input.rawBody,
    });
    expectedHmacHex = computed.hmacHex;
    bodySha256Hex = computed.bodySha256Hex;
  } catch {
    return {
      ok: false,
      code: 'CRYPTO_ERROR',
      message: 'Failed to compute HMAC-SHA256 for request verification.',
    };
  }

  if (!constantTimeEqualHex(expectedHmacHex, macRaw)) {
    return {
      ok: false,
      code: 'INVALID_HMAC',
      message: 'X-Zai-Request-Hmac digest mismatch.',
    };
  }

  if (input.seenNonceCache) {
    const sessionScope = (await sha256Hex(input.sessionHmacKeyB64Url)).slice(0, 16);
    const scopedNonceKey = `${sessionScope}:${nonceRaw}`;
    const isReplay = input.seenNonceCache.hasAndRemember(
      scopedNonceKey,
      timestampUnixSec + maxSkewSec,
      nowUnixSec,
    );
    if (isReplay) {
      return {
        ok: false,
        code: 'REPLAY_DETECTED',
        message: 'Duplicate x-zai-nonce detected within active replay window.',
      };
    }
  }

  return {
    ok: true,
    timestampUnixSec,
    nonce: nonceRaw,
    bodySha256Hex,
  };
}
