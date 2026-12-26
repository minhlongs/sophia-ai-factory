/**
 * Per-tenant BYOK TikTok OAuth Credentials Resolver.
 *
 * Allows each tenant to bring their own TikTok Developer App OAuth credentials
 * (`{ clientKey, clientSecret, redirectUri? }` stored encrypted under `tiktok_oauth`
 * in `user_api_keys`), avoiding reliance on global platform OAuth credentials.
 *
 * Layer: land/tiktok/oauth (imports seed + tree only)
 * @module land/tiktok/oauth/byok-oauth-resolver
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';

export const TIKTOK_OAUTH_BYOK_PROVIDER = 'tiktok_oauth' as const;

export interface ByokTikTokOAuthCredentials {
  readonly clientKey: string;
  readonly clientSecret: string;
  readonly redirectUri?: string;
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function parseByokTikTokOAuthConfig(raw: string): ByokTikTokOAuthCredentials | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clientKey = readNonEmptyString(
      parsed.clientKey ?? parsed.client_key ?? parsed.clientId ?? parsed.client_id,
    );
    const clientSecret = readNonEmptyString(parsed.clientSecret ?? parsed.client_secret);
    const redirectUriRaw = readNonEmptyString(parsed.redirectUri ?? parsed.redirect_uri);
    if (!clientKey || !clientSecret) return null;
    if (redirectUriRaw) {
      assertSafePublicHttpsUrl(redirectUriRaw);
    }
    return {
      clientKey,
      clientSecret,
      ...(redirectUriRaw ? { redirectUri: redirectUriRaw } : {}),
    };
  } catch {
    return null;
  }
}

export async function resolveTikTokOAuthCredentialsForUser(
  userId: string | null | undefined,
  tenantId?: string | null,
): Promise<ByokTikTokOAuthCredentials | null> {
  const cleanUser = userId?.trim();
  if (!cleanUser) return null;
  const cleanTenant = tenantId?.trim();
  const effectiveTenantId = cleanTenant && cleanTenant !== cleanUser ? cleanTenant : undefined;
  try {
    const lookup =
      effectiveTenantId !== undefined
        ? await lookupUserApiKey(cleanUser, TIKTOK_OAUTH_BYOK_PROVIDER, effectiveTenantId)
        : await lookupUserApiKey(cleanUser, TIKTOK_OAUTH_BYOK_PROVIDER);
    if (lookup.status !== 'FOUND') return null;
    return parseByokTikTokOAuthConfig(lookup.key);
  } catch {
    return null;
  }
}
