/**
 * GET /api/oauth/threads/connect
 * Redirect to Threads OAuth dialog with HMAC-signed state (10min TTL).
 * Uses separate Meta app: THREADS_APP_ID (NOT shared with Facebook).
 */

import { NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { getAuthorizationUrl } from '@/forest/publishing/threads-oauth-client';
import { logger } from '@/seed/utils/logger-utility';

async function buildSignedState(userId: string): Promise<string> {
  const secret = process.env.OAUTH_STATE_SECRET;
  if (!secret) throw new Error('OAUTH_STATE_SECRET is required');
  const payload = Buffer.from(JSON.stringify({ userId, ts: Date.now() })).toString('base64url');
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${Buffer.from(sig).toString('base64url')}`;
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const user = await getCurrentUserFromHeaders(request.headers);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || getDefaultPublicOrigin();
    if (!process.env.THREADS_APP_ID || !appUrl) {
      return NextResponse.json({ error: 'Threads OAuth not configured' }, { status: 503 });
    }

    const state = await buildSignedState(user.id);
    const authUrl = getAuthorizationUrl(state);

    logger.info('[oauth/threads/connect] Redirecting to Threads OAuth', { userId: user.id });
    return NextResponse.redirect(authUrl);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error';
    logger.error('[oauth/threads/connect] Error', err instanceof Error ? err : new Error(message));
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
