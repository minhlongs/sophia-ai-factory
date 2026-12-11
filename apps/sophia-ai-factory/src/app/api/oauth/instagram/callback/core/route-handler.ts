import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import {
  buildOauthDashboardRedirect,
  resolveAppOrigin,
  resolveOauthTenantId,
} from '@/seed/auth/oauth-callback-helpers';
import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { bindInstagramAccount } from './account-binder';
import { verifyState } from './state-verifier';
import {
  exchangeLongLivedToken,
  exchangeShortLivedToken,
  fetchInstagramProfile,
} from './token-client';

export async function handleInstagramOAuthCallback(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const stateParam = searchParams.get('state');
  const errorParam = searchParams.get('error');

  if (errorParam) {
    logger.warn('[Instagram Callback] OAuth error', { error: errorParam });
    return NextResponse.redirect(buildOauthDashboardRedirect(request, { error: 'oauth_denied' }));
  }

  if (!code || !stateParam) {
    return NextResponse.json({ error: 'Missing code or state' }, { status: 400 });
  }

  let stateData: { userId: string };
  try {
    stateData = await verifyState(stateParam);
  } catch {
    return NextResponse.json({ error: 'Invalid state' }, { status: 400 });
  }

  const user = await getCurrentUserFromHeaders(request.headers);
  if (!user || user.id !== stateData.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = createServerClient();
  const resolved = await resolveOauthTenantId(user.id, db, '[Instagram Callback]');
  if (!resolved.ok) {
    return NextResponse.redirect(
      buildOauthDashboardRedirect(request, { error: resolved.errorCode }),
    );
  }
  const { tenantId } = resolved;

  const redirectUri =
    process.env.INSTAGRAM_REDIRECT_URI ||
    `${resolveAppOrigin(request)}/api/oauth/instagram/callback`;

  try {
    const shortLivedToken = await exchangeShortLivedToken(code, redirectUri);
    const longLivedToken = await exchangeLongLivedToken(shortLivedToken);
    const meData = await fetchInstagramProfile(longLivedToken.accessToken);

    await bindInstagramAccount(user.id, tenantId, meData, longLivedToken, db);

    logger.info('[Instagram Callback] Channel connected', {
      userId: user.id,
      tenantId,
      igAccountId: meData.id,
    });
    return NextResponse.redirect(
      buildOauthDashboardRedirect(request, { connected: 'instagram' }),
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Circuit breaker open')) {
      throw error;
    }
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
