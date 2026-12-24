/**
 * Per-tenant BYOK YouTube OAuth Credentials Resolver.
 *
 * Allows each tenant to bring their own Google Cloud OAuth 2.0 Web Client
 * (`{ clientId, clientSecret, redirectUri? }` stored encrypted under `youtube_oauth`
 * in `user_api_keys`), eliminating the shared platform 10,000-unit/day quota ceiling.
 *
 * Layer: land/youtube/oauth (imports seed + tree only)
 * @module land/youtube/oauth/byok-oauth-resolver
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';

export const YOUTUBE_OAUTH_BYOK_PROVIDER = 'youtube_oauth' as const;

export interface ByokYouTubeOAuthCredentials {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri?: string;
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function parseByokYouTubeOAuthConfig(raw: string): ByokYouTubeOAuthCredentials | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clientId = readNonEmptyString(parsed.clientId ?? parsed.client_id);
    const clientSecret = readNonEmptyString(parsed.clientSecret ?? parsed.client_secret);
    const redirectUriRaw = readNonEmptyString(parsed.redirectUri ?? parsed.redirect_uri);
    if (!clientId || !clientSecret) return null;
    if (redirectUriRaw) {
      assertSafePublicHttpsUrl(redirectUriRaw);
    }
    return {
      clientId,
      clientSecret,
      ...(redirectUriRaw ? { redirectUri: redirectUriRaw } : {}),
    };
  } catch {
    return null;
  }
}

export async function resolveYouTubeOAuthCredentialsForUser(
  userId: string | null | undefined,
  tenantId?: string | null,
): Promise<ByokYouTubeOAuthCredentials | null> {
  const cleanUser = userId?.trim();
  if (!cleanUser) return null;
  try {
    const lookup =
      tenantId !== undefined
        ? await lookupUserApiKey(cleanUser, YOUTUBE_OAUTH_BYOK_PROVIDER, tenantId)
        : await lookupUserApiKey(cleanUser, YOUTUBE_OAUTH_BYOK_PROVIDER);
    if (lookup.status !== 'FOUND') return null;
    return parseByokYouTubeOAuthConfig(lookup.key);
  } catch {
    return null;
  }
}
