/**
 * TikTok OAuth2 Token Manager
 * Handles auth URL generation and token exchange/refresh operations
 */

import { logger } from '@/seed/utils/logger-utility';

const TIKTOK_AUTH_URL = 'https://www.tiktok.com/v2/auth/authorize/';
const TIKTOK_TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/';

export interface TikTokTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  open_id: string;
}

export interface TikTokRefreshResponse {
  access_token: string;
  expires_in: number;
}

function getClientKey(): string {
  const key = process.env.TIKTOK_CLIENT_KEY;
  if (!key) throw new Error('TIKTOK_CLIENT_KEY is not configured');
  return key;
}

function getClientSecret(): string {
  const secret = process.env.TIKTOK_CLIENT_SECRET;
  if (!secret) throw new Error('TIKTOK_CLIENT_SECRET is not configured');
  return secret;
}

function getRedirectUri(): string {
  const uri = process.env.TIKTOK_REDIRECT_URI;
  if (!uri) throw new Error('TIKTOK_REDIRECT_URI is not configured');
  return uri;
}

/** Build the TikTok OAuth2 authorization URL */
export function getAuthorizationUrl(state: string, codeChallenge?: string): string {
  const params = new URLSearchParams({
    client_key: getClientKey(),
    redirect_uri: getRedirectUri(),
    response_type: 'code',
    scope: 'user.info.basic,video.publish',
    state,
  });
  if (codeChallenge) {
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }
  return `${TIKTOK_AUTH_URL}?${params.toString()}`;
}

interface TikTokErrorObject {
  code?: string;
  message?: string;
}

type TikTokTokenApiResponse = Partial<TikTokTokenResponse> & {
  data?: TikTokTokenResponse;
  error?: string | TikTokErrorObject;
  error_description?: string;
};

type TikTokRefreshApiResponse = Partial<TikTokRefreshResponse> & {
  data?: TikTokRefreshResponse;
  error?: string | TikTokErrorObject;
  error_description?: string;
};

function extractTikTokError(
  error: string | TikTokErrorObject | undefined,
  errorDescription: string | undefined,
  fallback: string,
): { code: string | undefined; message: string } {
  const code = typeof error === 'string' ? error : error?.code;
  const message =
    errorDescription ??
    (typeof error === 'string' ? error : error?.message) ??
    fallback;
  return { code, message };
}

/** Exchange authorization code for access + refresh tokens */
export async function exchangeCodeForTokens(
  code: string,
  codeVerifier?: string,
): Promise<TikTokTokenResponse> {
  const body = new URLSearchParams({
    client_key: getClientKey(),
    client_secret: getClientSecret(),
    code,
    grant_type: 'authorization_code',
    redirect_uri: getRedirectUri(),
  });
  if (codeVerifier) {
    body.set('code_verifier', codeVerifier);
  }

  const response = await fetch(TIKTOK_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = (await response.json()) as TikTokTokenApiResponse;
  const { code: errorCode, message } = extractTikTokError(
    data.error,
    data.error_description,
    'Token exchange failed',
  );

  if (!response.ok || (errorCode && errorCode !== 'ok')) {
    logger.error('TikTok token exchange failed', new Error(message), { status: response.status });
    throw new Error(message);
  }

  const tokenData: TikTokTokenResponse | undefined =
    data.data ??
    (data.access_token
      ? {
          access_token: data.access_token,
          refresh_token: data.refresh_token ?? '',
          expires_in: data.expires_in ?? 0,
          open_id: data.open_id ?? '',
        }
      : undefined);

  if (!tokenData) throw new Error('TikTok token response missing data');
  return tokenData;
}

/** Refresh an expired access token */
export async function refreshAccessToken(refreshToken: string): Promise<TikTokRefreshResponse> {
  const body = new URLSearchParams({
    client_key: getClientKey(),
    client_secret: getClientSecret(),
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const response = await fetch(TIKTOK_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = (await response.json()) as TikTokRefreshApiResponse;
  const { code: errorCode, message } = extractTikTokError(
    data.error,
    data.error_description,
    'Token refresh failed',
  );

  if (!response.ok || (errorCode && errorCode !== 'ok')) {
    logger.error('TikTok token refresh failed', new Error(message));
    throw new Error(message);
  }

  const tokenData: TikTokRefreshResponse | undefined =
    data.data ??
    (data.access_token
      ? {
          access_token: data.access_token,
          expires_in: data.expires_in ?? 0,
        }
      : undefined);

  if (!tokenData) throw new Error('TikTok refresh response missing data');
  return tokenData;
}
