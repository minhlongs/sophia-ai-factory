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

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';

export const dynamic = 'force-dynamic';

function validateHttpsUrlField(
  url: string,
  field: 'webhookUrl' | 'endpointBaseUrl',
  ctx: z.RefinementCtx,
): void {
  try {
    assertSafePublicHttpsUrl(url);
  } catch (err) {
    ctx.addIssue({
      code: 'custom',
      path: [field],
      message: err instanceof Error ? err.message : `Invalid ${field}`,
    });
  }
}

const SaveSocialRelaySchema = z
  .object({
    provider: z.enum(['upload_post', 'late', 'postiz', 'custom_webhook']),
    apiKey: z.string().trim().max(512).optional().default(''),
    profileId: z.string().trim().max(128).optional(),
    endpointBaseUrl: z.string().trim().max(512).optional(),
    webhookUrl: z.string().trim().max(512).optional(),
    signingSecret: z.string().trim().max(256).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.provider === 'custom_webhook') {
      if (!data.webhookUrl) {
        ctx.addIssue({ code: 'custom', path: ['webhookUrl'], message: 'webhookUrl is required for custom_webhook' });
        return;
      }
      validateHttpsUrlField(data.webhookUrl, 'webhookUrl', ctx);
      return;
    }
    if (data.apiKey.length < 8) {
      ctx.addIssue({ code: 'custom', path: ['apiKey'], message: 'API key must be at least 8 characters' });
    }
    if (data.provider === 'postiz' && data.endpointBaseUrl) {
      validateHttpsUrlField(data.endpointBaseUrl, 'endpointBaseUrl', ctx);
    }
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

  const { provider, apiKey, profileId, endpointBaseUrl, webhookUrl, signingSecret } = parsed.data;
  const serialized = serializeSocialRelayConfig({
    provider,
    apiKey,
    ...(profileId ? { profileId } : {}),
    ...(endpointBaseUrl ? { endpointBaseUrl } : {}),
    ...(webhookUrl ? { webhookUrl } : {}),
    ...(signingSecret ? { signingSecret } : {}),
  });

  try {
    await setUserApiKey(user.id, SOCIAL_RELAY_PROVIDER_KEY, serialized);
    return NextResponse.json({
      ok: true,
      configured: true,
      provider,
      maskedKey: apiKey ? maskApiKey(apiKey) : signingSecret ? maskApiKey(signingSecret) : null,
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
