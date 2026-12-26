/**
 * Platform-specific OAuth token refresh functions.
 * Each handles the HTTP exchange for a single provider.
 *
 * @module forest/publishing/oauth-platform-refreshers
 */

import { refreshAccessToken as refreshTikTok } from '@/tree/publishing/tiktok/tiktok-token-manager';
import { resolveTikTokOAuthCredentialsForUser } from '@/land/tiktok/oauth/byok-oauth-resolver';
import { resolveInstagramOAuthCredentialsForUser } from '@/land/instagram/oauth/byok-oauth-resolver';
import {
  refreshAccessToken as refreshYouTube,
  resolveYouTubeOAuthCredentialsForUser,
} from '@/land/youtube/youtube-oauth-client';
import { refreshAccessToken as refreshTwitter } from '@/land/video/publishing/providers/twitter-oauth-client';
import { refreshLongLivedToken as refreshThreadsToken } from '@/land/video/publishing/providers/threads';
import { refreshAccessToken as refreshReddit } from '@/land/video/publishing/providers/reddit';
import { refreshAtprotoSession } from '@/land/video/publishing/providers/bluesky';
import type { PublishingChannel } from './publisher-interface';
import {
  refreshInstagramLongLivedToken,
  refreshPinterestToken,
  refreshLinkedInToken,
  refreshZaloToken,
  refreshMastodonToken,
} from './oauth-http-providers';

export {
  refreshInstagramLongLivedToken,
  refreshPinterestToken,
  refreshLinkedInToken,
  refreshZaloToken,
  refreshMastodonToken,
};

// ── Result builders ────────────────────────────────────────────────────────

type RefreshResult = { accessToken: string; expiresIn: number; rotatedRefreshToken: string | null };

export function buildFacebookRefreshResult(decryptedToken: string): RefreshResult {
  return { accessToken: decryptedToken, expiresIn: 365 * 24 * 3600, rotatedRefreshToken: null };
}
export function buildTwitterRefreshResult(apiResult: { access_token: string; expires_in: number; refresh_token?: string }): RefreshResult {
  return { accessToken: apiResult.access_token, expiresIn: apiResult.expires_in, rotatedRefreshToken: apiResult.refresh_token ?? null };
}
export function buildThreadsRefreshResult(apiResult: { access_token: string; expires_in?: number }): RefreshResult {
  return { accessToken: apiResult.access_token, expiresIn: apiResult.expires_in ?? 3600, rotatedRefreshToken: null };
}
export function buildBlueskyRefreshResult(apiResult: { accessJwt: string; refreshJwt: string; originalRefreshToken: string }): RefreshResult {
  const rotated = apiResult.refreshJwt !== apiResult.originalRefreshToken ? apiResult.refreshJwt : null;
  return { accessToken: apiResult.accessJwt, expiresIn: 2 * 3600, rotatedRefreshToken: rotated };
}

// ── Dispatch ───────────────────────────────────────────────────────────────

type ProviderRefresher = (
  channel: PublishingChannel,
  decryptedToken: string,
  refreshToken: string | null,
) => Promise<RefreshResult>;

function requireRefreshToken(refreshToken: string | null, label: string): string {
  if (!refreshToken) throw new Error(`${label} missing`);
  return refreshToken;
}

const PROVIDER_REFRESHERS: Record<string, ProviderRefresher> = {
  tiktok: async (ch, _tok, rt) => {
    const byokOAuth = await resolveTikTokOAuthCredentialsForUser(ch.user_id, ch.tenant_id);
    const r = await refreshTikTok(requireRefreshToken(rt, 'TikTok refresh token'), byokOAuth);
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: null };
  },
  youtube: async (ch, _tok, rt) => {
    const byokOAuth = await resolveYouTubeOAuthCredentialsForUser(ch.user_id, ch.tenant_id);
    const r = await refreshYouTube(requireRefreshToken(rt, 'YouTube refresh token'), byokOAuth);
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: null };
  },
  instagram: async (ch, tok) => {
    const byokOAuth = await resolveInstagramOAuthCredentialsForUser(ch.user_id, ch.tenant_id);
    const r = await refreshInstagramLongLivedToken(tok, byokOAuth);
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: null };
  },
  pinterest: async (_ch, _tok, rt) => {
    const r = await refreshPinterestToken(requireRefreshToken(rt, 'Pinterest refresh token'));
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: null };
  },
  linkedin: async (_ch, _tok, rt) => {
    const r = await refreshLinkedInToken(requireRefreshToken(rt, 'LinkedIn refresh token'));
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: null };
  },
  zalo: async (_ch, _tok, rt) => {
    const r = await refreshZaloToken(requireRefreshToken(rt, 'Zalo refresh token'));
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: null };
  },
  twitter: async (_ch, _tok, rt) => buildTwitterRefreshResult(await refreshTwitter(requireRefreshToken(rt, 'Twitter refresh token'))),
  reddit: async (_ch, _tok, rt) => {
    const r = await refreshReddit(requireRefreshToken(rt, 'Reddit refresh token'));
    return { accessToken: r.access_token, expiresIn: r.expires_in, rotatedRefreshToken: r.refresh_token ?? null };
  },
  bluesky: async (_ch, _tok, rt) => {
    const token = requireRefreshToken(rt, 'Bluesky refresh token (refreshJwt)');
    const r = await refreshAtprotoSession(token);
    return buildBlueskyRefreshResult({ ...r, originalRefreshToken: token });
  },
  facebook: async (_ch, tok) => buildFacebookRefreshResult(tok),
  mastodon: (ch, tok, rt) => refreshMastodonToken(ch, tok, rt),
  threads: async (_ch, tok) => buildThreadsRefreshResult(await refreshThreadsToken(tok)),
};

/**
 * Dispatch token refresh based on provider.
 * Returns the new token, expiry, and optionally a rotated refresh token.
 */
export async function dispatchProviderRefresh(
  channel: PublishingChannel,
  decryptedToken: string,
  refreshToken: string | null,
): Promise<RefreshResult> {
  if (!Object.hasOwn(PROVIDER_REFRESHERS, channel.provider)) {
    throw new Error(`Unknown provider: ${channel.provider}`);
  }
  return PROVIDER_REFRESHERS[channel.provider](channel, decryptedToken, refreshToken);
}
