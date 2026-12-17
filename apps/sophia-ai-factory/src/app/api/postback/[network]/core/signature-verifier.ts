import type { NextRequest } from 'next/server';
import { verifyHmacSha256Hex, verifyHmacSha256Base64 } from '@/land/postback/hmac-verifier';
import { resolveNetworkSecret } from '@/land/postback/network-secret-resolver';
import { logger } from '@/seed/utils/logger-utility';

function readFirstHeader(request: NextRequest, names: readonly string[]): string {
  for (const name of names) {
    const value = request.headers.get(name);
    if (value) return value;
  }
  return '';
}

async function verifyHmacSha256Flexible(
  secret: string,
  rawBody: string,
  rawSignature: string,
): Promise<boolean> {
  const normalized = rawSignature.trim().replace(/^sha256=/i, '');
  if (!normalized) return false;
  return (
    (await verifyHmacSha256Hex(secret, rawBody, normalized)) ||
    (await verifyHmacSha256Base64(secret, rawBody, normalized))
  );
}

async function verifyBase64OrHex(
  secret: string,
  rawBody: string,
  sig: string,
): Promise<boolean> {
  if (!sig) return false;
  return (
    (await verifyHmacSha256Base64(secret, rawBody, sig)) ||
    (await verifyHmacSha256Hex(secret, rawBody, sig))
  );
}

/** Log an invalid-signature event to error_log */
export async function logInvalidSignature(
  db: D1Database,
  network: string,
  route: string,
): Promise<void> {
  try {
    const msg = `[postback] Invalid signature from ${network}`;
    // Plain SHA-256 (no HMAC key): WebCrypto rejects zero-length HMAC keys,
    // which previously threw here and silently skipped the audit row.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${msg}:Error`));
    const fingerprint = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    await db
      .prepare(
        `INSERT INTO error_log (ts, level, msg, msg_class, fingerprint, ctx_json, route, status)
         VALUES (?, 'error', ?, 'SignatureError', ?, '{}', ?, 401)`,
      )
      .bind(new Date().toISOString(), msg.slice(0, 500), fingerprint.slice(0, 64), route)
      .run();
  } catch {
    // best-effort; never block the 401 response
  }
}

/**
 * Verify the HMAC signature for a network-specific postback.
 * Returns true if verification passes or is disabled.
 * Returns false if signature is present but invalid or network is unhandled (fail-closed).
 */
export async function verifyPostbackSignature(
  db: D1Database,
  network: string,
  linkId: string,
  rawBody: string,
  request: NextRequest,
  parsedBody: Record<string, unknown>,
): Promise<boolean> {
  const sigVerifyEnabled =
    process.env.NODE_ENV === 'production' ||
    (process.env.POSTBACK_SIGNATURE_VERIFICATION_ENABLED ?? '1') !== '0';

  if (!sigVerifyEnabled) {
    logger.warn('[postback] Signature verification DISABLED — non-production dev mode', {
      network,
    });
    return true;
  }

  const secret = await resolveNetworkSecret(db, network, linkId);
  if (!secret) {
    logger.warn('[postback] No network secret found — rejecting', { network, linkId });
    return false;
  }

  switch (network) {
    case 'binance-link':
    case 'binance':
    case 'bybit':
    case 'bitget':
    case 'okx':
      return verifyHmacSha256Hex(secret, rawBody, readFirstHeader(request, ['x-signature']));

    case 'partnerstack':
      return verifyBase64OrHex(secret, rawBody, readFirstHeader(request, ['pstack-signature']));

    case 'rewardful':
      return verifyBase64OrHex(
        secret,
        rawBody,
        readFirstHeader(request, ['x-rewardful-signature', 'x-signature']),
      );

    case 'dub':
    case 'dub-partners':
      return verifyHmacSha256Flexible(
        secret,
        rawBody,
        readFirstHeader(request, ['dub-signature', 'x-dub-signature', 'x-signature']),
      );

    case 'firstpromoter':
      return verifyHmacSha256Flexible(
        secret,
        rawBody,
        readFirstHeader(request, ['x-firstpromoter-signature', 'x-signature']),
      );

    case 'tolt':
      return verifyHmacSha256Flexible(
        secret,
        rawBody,
        readFirstHeader(request, ['x-tolt-signature', 'x-signature']),
      );

    case 'awin': {
      const sig = new URL(request.url).searchParams.get('signature') ?? '';
      return verifyHmacSha256Hex(secret, rawBody, sig);
    }

    case 'clickbank': {
      const cbreceipt = (parsedBody.cbreceipt as string | undefined) ?? '';
      return verifyHmacSha256Hex(secret, rawBody, cbreceipt);
    }

    case 'tiktok_shop':
      return verifyHmacSha256Hex(secret, rawBody, readFirstHeader(request, ['x-tiktok-signature']));

    default:
      logger.warn('[postback] Unknown network rejected by fail-closed signature policy', { network });
      return false;
  }
}
