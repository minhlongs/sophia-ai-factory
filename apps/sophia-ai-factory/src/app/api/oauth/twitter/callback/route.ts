/**
 * GET /api/oauth/twitter/callback
 * Consumes single-use server-side OAuth state nonce, extracts PKCE code_verifier,
 * and exchanges code for access+refresh tokens.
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
import { exchangeCodeForTokens, getUserInfo } from '@/land/video/publishing/providers/twitter-oauth-client';
import { logger } from '@/seed/utils/logger-utility';
import { randomUUID } from 'crypto';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const stateParam = searchParams.get('state');
  const errorParam = searchParams.get('error');

  if (errorParam) {
    logger.warn('[Twitter Callback] OAuth error', { error: errorParam });
    return NextResponse.redirect(buildOauthDashboardRedirect(request, { error: 'oauth_denied' }));
  }
  if (!code || !stateParam) {
    return NextResponse.json({ error: 'Missing code or state' }, { status: 400 });
  }

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
  }

  const statePayload = await consumeOauthState(stateParam, d1, 'twitter');
  if (
    !statePayload ||
    typeof statePayload.userId !== 'string' ||
    statePayload.userId.length === 0 ||
    typeof statePayload.codeVerifier !== 'string' ||
    statePayload.codeVerifier.length === 0
  ) {
    return NextResponse.json({ error: 'Invalid or expired state' }, { status: 400 });
  }

  const stateData = {
    userId: statePayload.userId,
    codeVerifier: statePayload.codeVerifier,
  };

  const user = await getCurrentUserFromHeaders(request.headers);
  if (!user || user.id !== stateData.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = createServerClient();
  const resolved = await resolveOauthTenantId(user.id, db, '[Twitter Callback]');
  if (!resolved.ok) {
    return NextResponse.redirect(
      buildOauthDashboardRedirect(request, { error: resolved.errorCode }),
    );
  }
  const { tenantId } = resolved;

  let tokens;
  try {
    tokens = await exchangeCodeForTokens(code, stateData.codeVerifier);
  } catch (err) {
    logger.error('[Twitter Callback] Token exchange failed', err instanceof Error ? err : undefined);
    return NextResponse.json({ error: 'Token exchange failed' }, { status: 502 });
  }

  let userInfo;
  try {
    userInfo = await getUserInfo(tokens.access_token);
  } catch {
    return NextResponse.json({ error: 'Failed to fetch X user info' }, { status: 502 });
  }

  const encryptedAccess = await encryptToken(tokens.access_token);
  const encryptedRefresh = tokens.refresh_token ? await encryptToken(tokens.refresh_token) : null;
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + (tokens.expires_in ?? 7200);

  const { data: existing } = await db
    .from('publishing_channels')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('provider', 'twitter')
    .eq('external_account_id', userInfo.id)
    .single();

  const displayName = `@${userInfo.username}`;

  if (existing) {
    await db.from('publishing_channels').update({
      access_token: encryptedAccess,
      refresh_token: encryptedRefresh,
      expires_at: expiresAt,
      status: 'active',
      display_name: displayName,
      updated_at: now,
    }).eq('id', (existing as { id: string }).id);
  } else {
    await db.from('publishing_channels').insert({
      id: randomUUID(),
      tenant_id: tenantId,
      user_id: user.id,
      provider: 'twitter',
      external_account_id: userInfo.id,
      display_name: displayName,
      access_token: encryptedAccess,
      refresh_token: encryptedRefresh,
      expires_at: expiresAt,
      status: 'active',
      created_at: now,
      updated_at: now,
    });
  }

  logger.info('[Twitter Callback] Account connected', { userId: user.id, tenantId, xUserId: userInfo.id });
  return NextResponse.redirect(buildOauthDashboardRedirect(request, { connected: 'twitter' }));
}
