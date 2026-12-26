/**
 * GET /api/oauth/tiktok/callback
 * TikTok OAuth2 callback — consumes single-use D1 state nonce,
 * exchanges code + PKCE verifier for tokens, and upserts a publishing_channels row.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import {
  buildOauthDashboardRedirect,
  resolveOauthTenantId,
} from '@/seed/auth/oauth-callback-helpers';
import { consumeOauthState } from '@/seed/auth/oauth-state-store';
import { createServerClient, getD1, type D1Database } from '@/seed/db/client';
import { encryptToken } from '@/tree/crypto/token-crypto';
import { exchangeCodeForTokens, getUserInfo } from '@/land/tiktok/tiktok-oauth-client';
import { resolveTikTokOAuthCredentialsForUser } from '@/land/tiktok/oauth/byok-oauth-resolver';
import { parseTikTokScopes } from '@/tree/publishing/tiktok/tiktok-token-manager';
import { logger } from '@/seed/utils/logger-utility';
import { randomUUID } from 'crypto';

async function persistTikTokGrantedScopes(
  d1: D1Database,
  tenantId: string,
  openId: string,
  userId: string,
  scopeStr: string | undefined,
  now: number,
): Promise<void> {
  const grantedScopes = parseTikTokScopes(scopeStr);
  if (grantedScopes.length === 0 || typeof d1.prepare !== 'function') return;
  try {
    const key = `tiktok_granted_scopes:${tenantId}:${openId}`;
    const payload = JSON.stringify({ scope: scopeStr, grantedScopes, updatedAt: now });
    await d1
      .prepare(
        `INSERT INTO platform_configs (key, encrypted_value, updated_by, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           encrypted_value = excluded.encrypted_value,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`,
      )
      .bind(key, payload, userId, now)
      .run();
  } catch (err) {
    logger.warn('[oauth/tiktok/callback] Failed to persist granted scopes metadata (non-fatal)', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const stateParam = searchParams.get('state');
  const errorParam = searchParams.get('error');

  if (errorParam) {
    logger.warn('[oauth/tiktok/callback] OAuth error', { error: errorParam });
    return NextResponse.redirect(buildOauthDashboardRedirect(request, { error: 'oauth_denied' }));
  }

  if (!code || !stateParam) {
    return NextResponse.json({ error: 'Missing code or state' }, { status: 400 });
  }

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
  }

  const statePayload = await consumeOauthState(stateParam, d1, 'tiktok');
  if (
    !statePayload ||
    typeof statePayload.userId !== 'string' ||
    statePayload.userId.length === 0 ||
    typeof statePayload.codeVerifier !== 'string' ||
    statePayload.codeVerifier.length === 0
  ) {
    return NextResponse.json({ error: 'Invalid or expired state' }, { status: 400 });
  }

  const codeVerifier = statePayload.codeVerifier;

  const user = await getCurrentUserFromHeaders(request.headers);
  if (!user || user.id !== statePayload.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = createServerClient();
  const resolved = await resolveOauthTenantId(user.id, db, '[oauth/tiktok/callback]');
  if (!resolved.ok) {
    return NextResponse.redirect(
      buildOauthDashboardRedirect(request, { error: resolved.errorCode }),
    );
  }
  const { tenantId } = resolved;

  const byokOAuth = await resolveTikTokOAuthCredentialsForUser(user.id, tenantId);
  let tokens: Awaited<ReturnType<typeof exchangeCodeForTokens>>;
  let userInfo: Awaited<ReturnType<typeof getUserInfo>>;
  try {
    tokens = byokOAuth
      ? await exchangeCodeForTokens(code, codeVerifier, byokOAuth)
      : await exchangeCodeForTokens(code, codeVerifier);
    userInfo = await getUserInfo(tokens.access_token);
  } catch (err) {
    logger.error(
      '[oauth/tiktok/callback] Token exchange or user info fetch failed',
      err instanceof Error ? err : undefined,
    );
    return NextResponse.redirect(
      buildOauthDashboardRedirect(request, { error: 'connection_failed' }),
    );
  }

  const encryptedAccess = await encryptToken(tokens.access_token);
  const encryptedRefresh = await encryptToken(tokens.refresh_token);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + tokens.expires_in;

  const { data: existing } = await db
    .from('publishing_channels')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('provider', 'tiktok')
    .eq('external_account_id', userInfo.open_id)
    .single();

  if (existing) {
    await db
      .from('publishing_channels')
      .update({
        access_token: encryptedAccess,
        refresh_token: encryptedRefresh,
        expires_at: expiresAt,
        status: 'active',
        display_name: userInfo.display_name,
        updated_at: now,
      })
      .eq('id', (existing as { id: string }).id);
  } else {
    await db.from('publishing_channels').insert({
      id: randomUUID(),
      tenant_id: tenantId,
      user_id: user.id,
      provider: 'tiktok',
      external_account_id: userInfo.open_id,
      display_name: userInfo.display_name,
      access_token: encryptedAccess,
      refresh_token: encryptedRefresh,
      expires_at: expiresAt,
      status: 'active',
      created_at: now,
      updated_at: now,
    });
  }

  await persistTikTokGrantedScopes(d1, tenantId, userInfo.open_id, user.id, tokens.scope, now);

  logger.info('[oauth/tiktok/callback] Channel connected', {
    userId: user.id,
    tenantId,
    openId: userInfo.open_id,
    grantedScopes: parseTikTokScopes(tokens.scope),
  });
  return NextResponse.redirect(buildOauthDashboardRedirect(request, { connected: 'tiktok' }));
}
