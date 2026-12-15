/**
 * /api/setup-wizard/social-relay — BYOK Social Relay (Upload-Post / Late API) config.
 *
 * GET    -> returns { configured, provider, maskedKey, profileId } (never echoes raw key)
 * POST   -> encrypts and stores customer's Social Relay BYOK key via user-api-key-store (HKDF BYOK_MASTER_KEY)
 * DELETE -> removes customer's Social Relay BYOK key via user-api-key-store
 *
 * Available to all authenticated tiers including BASIC (No-Tech BYOK Doctrine).
 * @module app/api/setup-wizard/social-relay/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { maskApiKey } from '@/seed/security/encryption-aes-gcm';
import {
  clearUserApiKey,
  lookupUserApiKey,
  setUserApiKey,
} from '@/tree/byok/user-api-key-store';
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

const EMPTY_RESPONSE = {
  configured: false,
  provider: null,
  maskedKey: null,
  profileId: null,
} as const;

function isStorageUnavailableError(err: unknown): boolean {
  return err instanceof Error && err.message === 'BYOK_D1_UNAVAILABLE';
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

  const lookup = await lookupUserApiKey(user.id, SOCIAL_RELAY_PROVIDER_KEY);
  if (lookup.status === 'NOT_CONFIGURED') {
    return NextResponse.json(EMPTY_RESPONSE);
  }
  if (lookup.status === 'STORE_UNAVAILABLE') {
    return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
  }
  if (lookup.status !== 'FOUND') {
    return NextResponse.json({ error: 'Failed to read Social Relay configuration' }, { status: 500 });
  }

  const config = parseSocialRelayConfig(lookup.key);
  if (!config) {
    return NextResponse.json(EMPTY_RESPONSE);
  }

  return NextResponse.json({
    configured: true,
    provider: config.provider,
    maskedKey: maskApiKey(config.apiKey),
    profileId: config.profileId ?? null,
  });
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

  const { provider, apiKey, profileId } = parsed.data;
  const serialized = serializeSocialRelayConfig({
    provider,
    apiKey,
    ...(profileId ? { profileId } : {}),
  });

  try {
    await setUserApiKey(user.id, SOCIAL_RELAY_PROVIDER_KEY, serialized);
    return NextResponse.json({
      ok: true,
      configured: true,
      provider,
      maskedKey: maskApiKey(apiKey),
      profileId: profileId || null,
    });
  } catch (err) {
    if (isStorageUnavailableError(err)) {
      return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
    }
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

  try {
    await clearUserApiKey(user.id, SOCIAL_RELAY_PROVIDER_KEY);
    return NextResponse.json({ ok: true, configured: false });
  } catch (err) {
    if (isStorageUnavailableError(err)) {
      return NextResponse.json({ error: 'Storage unavailable' }, { status: 503 });
    }
    return NextResponse.json({ error: 'Failed to remove Social Relay configuration' }, { status: 500 });
  }
}
