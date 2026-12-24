/**
 * HMAC-SHA256 Render Push Webhook Token (bound to provider + tenantId + runId + exp).
 *
 * Edge-runtime safe (pure WebCrypto), constant-time verification, fail-closed on missing secret.
 * Layer: seed/security
 * @module seed/security/render-webhook-token
 */

export type RenderWebhookProvider = 'fal' | 'heygen';

export interface RenderWebhookClaims {
  readonly provider: RenderWebhookProvider;
  readonly tenantId: string;
  readonly runId: string;
  readonly exp: number;
}

const DEFAULT_TTL_SECONDS = 86_400; // 24 hours
const textEncoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Uint8Array | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const binary = atob(normalized + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function hmacSign(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(data));
  return new Uint8Array(sig);
}

export function isRenderWebhookProvider(value: string): value is RenderWebhookProvider {
  return value === 'fal' || value === 'heygen';
}

export async function signRenderWebhookToken(params: {
  provider: RenderWebhookProvider;
  tenantId: string;
  runId: string;
  secret: string;
  expiresAtSec?: number;
}): Promise<string> {
  if (!params.secret.trim()) {
    throw new Error('RENDER_WEBHOOK_SECRET_REQUIRED');
  }
  const exp = params.expiresAtSec ?? Math.floor(Date.now() / 1000) + DEFAULT_TTL_SECONDS;
  const payload: RenderWebhookClaims = {
    provider: params.provider,
    tenantId: params.tenantId.trim(),
    runId: params.runId.trim(),
    exp,
  };
  const payloadB64 = base64UrlEncode(textEncoder.encode(JSON.stringify(payload)));
  const sig = await hmacSign(params.secret, payloadB64);
  return `${payloadB64}.${base64UrlEncode(sig)}`;
}

export async function verifyRenderWebhookToken(params: {
  token: string | null | undefined;
  provider: RenderWebhookProvider;
  secret: string | null | undefined;
  nowSec?: number;
}): Promise<RenderWebhookClaims | null> {
  const secret = params.secret?.trim();
  const token = params.token?.trim();
  if (!secret || !token) return null;

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payloadB64, sigB64] = parts;
  const providedSig = base64UrlDecode(sigB64);
  if (!providedSig) return null;

  const expectedSig = await hmacSign(secret, payloadB64);
  if (!constantTimeEqual(providedSig, expectedSig)) return null;

  const payloadBytes = base64UrlDecode(payloadB64);
  if (!payloadBytes) return null;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<RenderWebhookClaims>;
    if (
      parsed.provider !== params.provider ||
      typeof parsed.tenantId !== 'string' ||
      !parsed.tenantId.trim() ||
      typeof parsed.runId !== 'string' ||
      !parsed.runId.trim() ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }
    const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
    if (parsed.exp < nowSec) return null;

    return {
      provider: parsed.provider,
      tenantId: parsed.tenantId.trim(),
      runId: parsed.runId.trim(),
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
