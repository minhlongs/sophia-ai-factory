/**
 * /api/setup-wizard/social-relay — BYOK Social Relay (Upload-Post / Late API) config.
 *
 * GET    -> returns { configured, provider, maskedKey, profileId } (never echoes raw key)
 * POST   -> encrypts and stores customer's Social Relay BYOK key in D1 `user_api_keys`
 * DELETE -> removes customer's Social Relay BYOK key
 *
 * Available to all authenticated tiers including BASIC (No-Tech BYOK Doctrine).
 * @module app/api/setup-wizard/social-relay/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { decrypt, encrypt, maskApiKey } from '@/seed/security/encryption-aes-gcm';
import {
  globalRateLimiter,
  createRateLimitResponse,
} from '@/forest/middleware/rate-limiter';
import {
  SOCIAL_RELAY_PROVIDER_KEY,
  parseSocialRelayConfig,
  serializeSocialRelayConfig,
} from '@/tree/publishing/social-relay-adapter';

export const dynamic = 'force-dynamic';

const SaveSocialRelaySchema = z.object({
  provider: z.enum(['upload_post', 'late']),
  apiKey: z.string().trim().min(8, 'API key must be at least 8 characters').max(512),
  profileId: z.string().trim().max(128).optional(),
});

function decodeStoredBlob(raw: unknown): string | null {
  if (typeof raw === 'string') return raw;
  if (ArrayBuffer.isView(raw)) {
    return new TextDecoder().decode(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
  }
  if (raw instanceof ArrayBuffer) return new TextDecoder().decode(new Uint8Array(raw));
  return null;
}

export async function GET(): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = globalRateLimiter.checkLimit(`setup:social-relay:read:${user.id}`, {
    intervalMs: 60_000,
    maxRequests: 60,
  });
  if (!rl.allowed) return createRateLimitResponse(rl);

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
  }

  try {
    const row = await d1
      .prepare('SELECT encrypted_key FROM user_api_keys WHERE user_id = ? AND provider = ? LIMIT 1')
      .bind(user.id, SOCIAL_RELAY_PROVIDER_KEY)
      .first<{ encrypted_key: unknown }>();

    const encoded = decodeStoredBlob(row?.encrypted_key);
    if (!encoded) {
      return NextResponse.json({ configured: false, provider: null, maskedKey: null, profileId: null });
    }

    const decrypted = await decrypt(encoded);
    const config = parseSocialRelayConfig(decrypted);
    if (!config) {
      return NextResponse.json({ configured: false, provider: null, maskedKey: null, profileId: null });
    }

    return NextResponse.json({
      configured: true,
      provider: config.provider,
      maskedKey: maskApiKey(config.apiKey),
      profileId: config.profileId ?? null,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to read Social Relay configuration' }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = globalRateLimiter.checkLimit(`setup:social-relay:write:${user.id}`, {
    intervalMs: 60_000,
    maxRequests: 20,
  });
  if (!rl.allowed) return createRateLimitResponse(rl);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = SaveSocialRelaySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid Social Relay configuration' },
      { status: 400 },
    );
  }

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
  }

  const { provider, apiKey, profileId } = parsed.data;
  const serialized = serializeSocialRelayConfig({
    provider,
    apiKey,
    ...(profileId ? { profileId } : {}),
  });

  try {
    const encrypted = await encrypt(serialized);
    await d1
      .prepare(
        `INSERT INTO user_api_keys (user_id, provider, encrypted_key, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(user_id, provider) DO UPDATE SET
           encrypted_key = excluded.encrypted_key,
           updated_at = datetime('now')`,
      )
      .bind(user.id, SOCIAL_RELAY_PROVIDER_KEY, encrypted)
      .run();

    return NextResponse.json({
      ok: true,
      configured: true,
      provider,
      maskedKey: maskApiKey(apiKey),
      profileId: profileId || null,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to store Social Relay configuration' }, { status: 500 });
  }
}

export async function DELETE(): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = globalRateLimiter.checkLimit(`setup:social-relay:delete:${user.id}`, {
    intervalMs: 60_000,
    maxRequests: 10,
  });
  if (!rl.allowed) return createRateLimitResponse(rl);

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
  }

  try {
    await d1
      .prepare('DELETE FROM user_api_keys WHERE user_id = ? AND provider = ?')
      .bind(user.id, SOCIAL_RELAY_PROVIDER_KEY)
      .run();
    return NextResponse.json({ ok: true, configured: false });
  } catch {
    return NextResponse.json({ error: 'Failed to remove Social Relay configuration' }, { status: 500 });
  }
}
