/**
 * GET /api/oauth/twitter/connect
 * Generates PKCE pair, stores code_verifier server-side in oauth_state_store,
 * and redirects to X authorize URL with an opaque single-use state nonce.
 */

import { NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { storeOauthState } from '@/seed/auth/oauth-state-store';
import { getD1 } from '@/seed/db/client';
import { generatePkce, getAuthorizationUrl } from '@/land/video/publishing/providers/twitter-oauth-client';
import { logger } from '@/seed/utils/logger-utility';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const user = await getCurrentUserFromHeaders(request.headers);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || getDefaultPublicOrigin();
    if (!process.env.TWITTER_CLIENT_ID || !appUrl) {
      return NextResponse.json({ error: 'X OAuth not configured' }, { status: 503 });
    }

    const d1 = await getD1();
    if (!d1) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 500 });
    }

    const { codeVerifier, codeChallenge } = await generatePkce();
    const state = await storeOauthState(
      'twitter',
      user.id,
      { userId: user.id, codeVerifier },
      d1,
    );
    const authUrl = getAuthorizationUrl(state, codeChallenge);

    logger.info('[oauth/twitter/connect] Redirecting to X OAuth', { userId: user.id });
    return NextResponse.redirect(authUrl);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error';
    logger.error('[oauth/twitter/connect] Error', err instanceof Error ? err : new Error(message));
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
