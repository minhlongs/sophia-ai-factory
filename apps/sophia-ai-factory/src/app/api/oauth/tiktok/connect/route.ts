/**
 * GET /api/oauth/tiktok/connect
 * Redirect to TikTok OAuth2 with single-use D1 nonce state + S256 PKCE.
 */

import { NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { generatePkcePair } from '@/seed/auth/oauth-pkce';
import { storeOauthState } from '@/seed/auth/oauth-state-store';
import { enforceCommercialFeatureForUser } from '@/seed/config/enforce-commercial-feature-server';
import { getD1 } from '@/seed/db/client';
import { getAuthorizationUrl } from '@/land/tiktok/tiktok-oauth-client';
import { resolveTikTokOAuthCredentialsForUser } from '@/land/tiktok/oauth/byok-oauth-resolver';
import {
  TIKTOK_DEFAULT_SCOPES,
  TIKTOK_INBOX_UPLOAD_SCOPES,
} from '@/tree/publishing/tiktok/tiktok-token-manager';
import { logger } from '@/seed/utils/logger-utility';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const user = await getCurrentUserFromHeaders(request.headers);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const gate = await enforceCommercialFeatureForUser(user.id, 'managed_social_oauth_relay');
    if (!gate.ok) {
      return NextResponse.json(
        { error: 'FEATURE_LOCKED', message: gate.error.message },
        { status: 403 },
      );
    }

    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
    }

    const byokOAuth = await resolveTikTokOAuthCredentialsForUser(user.id);
    if (!byokOAuth && !process.env.TIKTOK_CLIENT_KEY) {
      const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(
        /\/+$/,
        '',
      );
      return NextResponse.redirect(`${origin}/dashboard/settings?tab=connections&tiktok=byok_fallback`);
    }

    const mode = new URL(request.url).searchParams.get('mode');
    const scopes = mode === 'inbox_draft' ? TIKTOK_INBOX_UPLOAD_SCOPES : TIKTOK_DEFAULT_SCOPES;

    const { codeVerifier, codeChallenge } = await generatePkcePair();
    const state = await storeOauthState(
      'tiktok',
      user.id,
      { userId: user.id, codeVerifier },
      d1,
    );
    const authUrl = byokOAuth
      ? getAuthorizationUrl(state, codeChallenge, scopes, byokOAuth)
      : getAuthorizationUrl(state, codeChallenge, scopes);

    logger.info('[oauth/tiktok/connect] Redirecting to TikTok OAuth', {
      userId: user.id,
      mode: mode === 'inbox_draft' ? 'inbox_draft' : 'direct',
    });
    return NextResponse.redirect(authUrl);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error';
    logger.error('[oauth/tiktok/connect] Error', err instanceof Error ? err : new Error(message));
    return NextResponse.json({ error: 'Failed to initiate TikTok OAuth' }, { status: 500 });
  }
}
