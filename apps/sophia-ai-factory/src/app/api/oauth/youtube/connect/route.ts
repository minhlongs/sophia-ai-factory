/**
 * GET /api/oauth/youtube/connect
 * Redirect to Google OAuth2 with single-use D1 nonce state + S256 PKCE.
 */

import { NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { generatePkcePair } from '@/seed/auth/oauth-pkce';
import { storeOauthState } from '@/seed/auth/oauth-state-store';
import { enforceCommercialFeatureForUser } from '@/seed/config/enforce-commercial-feature-server';
import { getD1 } from '@/seed/db/client';
import {
  getAuthorizationUrl,
  resolveYouTubeOAuthCredentialsForUser,
} from '@/land/youtube/youtube-oauth-client';
import { logger } from '@/seed/utils/logger-utility';
import { handleThrownError } from '@/seed/api';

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

    const byokOAuth = await resolveYouTubeOAuthCredentialsForUser(user.id);
    if (!byokOAuth && !process.env.GOOGLE_CLIENT_ID && !process.env.YOUTUBE_CLIENT_ID) {
      const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(
        /\/+$/,
        '',
      );
      return NextResponse.redirect(`${origin}/dashboard/settings?tab=connections&youtube=byok_fallback`);
    }

    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
    }

    const { codeVerifier, codeChallenge } = await generatePkcePair();
    const state = await storeOauthState(
      'youtube',
      user.id,
      { userId: user.id, codeVerifier },
      d1,
    );
    const authUrl = getAuthorizationUrl(state, codeChallenge, byokOAuth);

    logger.info('[oauth/youtube/connect] Redirecting to Google OAuth', { userId: user.id });
    return NextResponse.redirect(authUrl);
  } catch (err) {
    return handleThrownError(err, 'Failed to initiate OAuth', 'OAUTH_CONNECT_FAILED');
  }
}
