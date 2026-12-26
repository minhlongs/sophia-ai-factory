import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import {
  buildOauthDashboardRedirect,
  resolveAppOrigin,
  resolveOauthTenantId,
} from '@/seed/auth/oauth-callback-helpers';
import { createServerClient, getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { resolveInstagramOAuthCredentialsForUser } from '@/land/instagram/oauth/byok-oauth-resolver';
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

  const d1 = await getD1();
  if (!d1) {
    return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
  }

  const stateData = await verifyState(stateParam, d1);
  if (!stateData) {
    return NextResponse.json({ error: 'Invalid or expired state' }, { status: 400 });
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

  const byokOAuth = await resolveInstagramOAuthCredentialsForUser(user.id, tenantId);
  const redirectUri =
    byokOAuth?.redirectUri ||
    process.env.INSTAGRAM_REDIRECT_URI ||
    `${resolveAppOrigin(request)}/api/oauth/instagram/callback`;

  try {
    const shortLivedToken = await exchangeShortLivedToken(code, redirectUri, byokOAuth);
    const longLivedToken = await exchangeLongLivedToken(shortLivedToken, byokOAuth);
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
