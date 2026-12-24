import {
  shouldAllowRequest,
  recordSuccess,
  recordFailure,
} from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import {
  GOOGLE_AUTH_URL,
  GOOGLE_TOKEN_URL,
  SCOPES,
  type YouTubeTokenResponse,
  type YouTubeRefreshResponse,
} from './types';
import { getCredentials, assertOk } from './credentials';
import type { ByokYouTubeOAuthCredentials } from './byok-oauth-resolver';

function resolveDefaultRedirectUri(): string {
  const explicit = process.env.YOUTUBE_REDIRECT_URI?.trim() || process.env.GOOGLE_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'https://aff.mekongmind.com';
  return `${origin.replace(/\/+$/, '')}/api/oauth/youtube/callback`;
}

function resolveEffectiveCredentials(override?: ByokYouTubeOAuthCredentials | null): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  if (override?.clientId && override?.clientSecret) {
    return {
      clientId: override.clientId,
      clientSecret: override.clientSecret,
      redirectUri: override.redirectUri ?? resolveDefaultRedirectUri(),
    };
  }
  return getCredentials();
}

/** Build the Google OAuth2 authorization URL */
export function getAuthorizationUrl(
  state: string,
  codeChallenge?: string,
  oauthOverride?: ByokYouTubeOAuthCredentials | null,
): string {
  const { clientId, redirectUri } = resolveEffectiveCredentials(oauthOverride);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  if (codeChallenge) {
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

/** Exchange an authorization code for access + refresh tokens */
export async function exchangeCodeForTokens(
  code: string,
  codeVerifier?: string,
  oauthOverride?: ByokYouTubeOAuthCredentials | null,
): Promise<YouTubeTokenResponse> {
  if (!shouldAllowRequest('youtube')) {
    throw new Error('Circuit open for youtube — token exchange blocked');
  }
  const { clientId, clientSecret, redirectUri } = resolveEffectiveCredentials(oauthOverride);
  try {
    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });
    if (codeVerifier) {
      body.set('code_verifier', codeVerifier);
    }
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    await assertOk(res, 'YouTube token exchange');
    recordSuccess('youtube');
    return res.json() as Promise<YouTubeTokenResponse>;
  } catch (error) {
    recordFailure('youtube', classifyError(error));
    throw error;
  }
}

/** Refresh an expired access token using the stored refresh token */
export async function refreshAccessToken(
  refreshToken: string,
  oauthOverride?: ByokYouTubeOAuthCredentials | null,
): Promise<YouTubeRefreshResponse> {
  if (!shouldAllowRequest('youtube')) {
    throw new Error('Circuit open for youtube — token refresh blocked');
  }
  const { clientId, clientSecret } = resolveEffectiveCredentials(oauthOverride);
  try {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
      }).toString(),
    });
    await assertOk(res, 'YouTube token refresh');
    recordSuccess('youtube');
    return res.json() as Promise<YouTubeRefreshResponse>;
  } catch (error) {
    recordFailure('youtube', classifyError(error));
    throw error;
  }
}
