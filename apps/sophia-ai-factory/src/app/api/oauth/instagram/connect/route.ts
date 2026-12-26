/**
 * GET /api/oauth/instagram/connect
 * Redirect to Facebook/Instagram OAuth2 with single-use D1 nonce state (CSRF + replay protection).
 */

import { NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { resolveAppOrigin } from '@/seed/auth/oauth-callback-helpers';
import { storeOauthState } from '@/seed/auth/oauth-state-store';
import { enforceCommercialFeatureForUser } from '@/seed/config/enforce-commercial-feature-server';
import { getD1 } from '@/seed/db/client';
import { resolveInstagramOAuthCredentialsForUser } from '@/land/instagram/oauth/byok-oauth-resolver';
import { logger } from '@/seed/utils/logger-utility';

const FACEBOOK_AUTH_URL = 'https://www.facebook.com/v19.0/dialog/oauth';

const INSTAGRAM_SCOPES = [
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_insights',
  'pages_show_list',
  'pages_read_engagement',
];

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

    const byokOAuth = await resolveInstagramOAuthCredentialsForUser(user.id);
    const appId = byokOAuth?.appId || process.env.INSTAGRAM_APP_ID;
    if (!appId) {
      const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(
        /\/+$/,
        '',
      );
      return NextResponse.redirect(`${origin}/dashboard/settings?tab=connections&instagram=byok_fallback`);
    }
    const redirectUri =
      byokOAuth?.redirectUri ||
      process.env.INSTAGRAM_REDIRECT_URI ||
      `${resolveAppOrigin(request)}/api/oauth/instagram/callback`;

    const state = await storeOauthState('instagram', user.id, { userId: user.id }, d1);
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      scope: INSTAGRAM_SCOPES.join(','),
      response_type: 'code',
      state,
    });

    logger.info('[oauth/instagram/connect] Redirecting to Facebook OAuth', { userId: user.id });
    return NextResponse.redirect(`${FACEBOOK_AUTH_URL}?${params.toString()}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error';
    logger.error('[oauth/instagram/connect] Error', err instanceof Error ? err : new Error(message));
    return NextResponse.json({ error: 'Failed to initiate Instagram OAuth' }, { status: 500 });
  }
}
