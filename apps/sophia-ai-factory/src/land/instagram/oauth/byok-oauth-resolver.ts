/**
 * Per-tenant BYOK Instagram OAuth Credentials Resolver.
 *
 * Allows each tenant to bring their own Meta / Instagram Graph API OAuth credentials
 * (`{ appId, appSecret, redirectUri? }` stored encrypted under `instagram_oauth`
 * in `user_api_keys`), avoiding reliance on global platform OAuth credentials.
 *
 * Layer: land/instagram/oauth (imports seed + tree only)
 * @module land/instagram/oauth/byok-oauth-resolver
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';

export const INSTAGRAM_OAUTH_BYOK_PROVIDER = 'instagram_oauth' as const;

export interface ByokInstagramOAuthCredentials {
  readonly appId: string;
  readonly appSecret: string;
  readonly redirectUri?: string;
}

function readNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

export function parseByokInstagramOAuthConfig(raw: string): ByokInstagramOAuthCredentials | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const appId = readNonEmptyString(
      parsed.appId ?? parsed.app_id ?? parsed.clientId ?? parsed.client_id,
    );
    const appSecret = readNonEmptyString(
      parsed.appSecret ?? parsed.app_secret ?? parsed.clientSecret ?? parsed.client_secret,
    );
    const redirectUriRaw = readNonEmptyString(parsed.redirectUri ?? parsed.redirect_uri);
    if (!appId || !appSecret) return null;
    if (redirectUriRaw) {
      assertSafePublicHttpsUrl(redirectUriRaw);
    }
    return {
      appId,
      appSecret,
      ...(redirectUriRaw ? { redirectUri: redirectUriRaw } : {}),
    };
  } catch {
    return null;
  }
}

export async function resolveInstagramOAuthCredentialsForUser(
  userId: string | null | undefined,
  tenantId?: string | null,
): Promise<ByokInstagramOAuthCredentials | null> {
  const cleanUser = userId?.trim();
  if (!cleanUser) return null;
  const cleanTenant = tenantId?.trim();
  const effectiveTenantId = cleanTenant && cleanTenant !== cleanUser ? cleanTenant : undefined;
  try {
    const lookup =
      effectiveTenantId !== undefined
        ? await lookupUserApiKey(cleanUser, INSTAGRAM_OAUTH_BYOK_PROVIDER, effectiveTenantId)
        : await lookupUserApiKey(cleanUser, INSTAGRAM_OAUTH_BYOK_PROVIDER);
    if (lookup.status !== 'FOUND') return null;
    return parseByokInstagramOAuthConfig(lookup.key);
  } catch {
    return null;
  }
}
