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
import { createServerClient, getD1 } from '@/seed/db/client';
import { encryptToken } from '@/tree/crypto/token-crypto';
import { exchangeCodeForTokens, getUserInfo } from '@/land/tiktok/tiktok-oauth-client';
import { logger } from '@/seed/utils/logger-utility';
import { randomUUID } from 'crypto';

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

  let tokens: Awaited<ReturnType<typeof exchangeCodeForTokens>>;
  let userInfo: Awaited<ReturnType<typeof getUserInfo>>;
  try {
    tokens = await exchangeCodeForTokens(code, codeVerifier);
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

  logger.info('[oauth/tiktok/callback] Channel connected', {
    userId: user.id,
    tenantId,
    openId: userInfo.open_id,
  });
  return NextResponse.redirect(buildOauthDashboardRedirect(request, { connected: 'tiktok' }));
}
