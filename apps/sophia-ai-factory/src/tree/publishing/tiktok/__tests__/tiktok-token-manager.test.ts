import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  TIKTOK_DEFAULT_SCOPES,
  TIKTOK_INBOX_UPLOAD_SCOPES,
  exchangeCodeForTokens,
  getAuthorizationUrl,
  hasTikTokScope,
  parseTikTokScopes,
  refreshAccessToken,
} from '@/tree/publishing/tiktok/tiktok-token-manager';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('tiktok-token-manager', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TIKTOK_CLIENT_KEY = 'test-client-key';
    process.env.TIKTOK_CLIENT_SECRET = 'test-client-secret';
    process.env.TIKTOK_REDIRECT_URI =
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  describe('exchangeCodeForTokens', () => {
    it('parses TikTok v2 flat JSON token response', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'act.flat-token',
            refresh_token: 'rft.flat-refresh',
            expires_in: 86400,
            open_id: 'open-id-123',
          }),
          { status: 200 },
        ),
      );

      const res = await exchangeCodeForTokens('auth-code-1');
      expect(res).toEqual({
        access_token: 'act.flat-token',
        refresh_token: 'rft.flat-refresh',
        expires_in: 86400,
        open_id: 'open-id-123',
      });
    });

    it('parses legacy wrapped { data: { ... } } JSON with error.code === "ok"', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              access_token: 'act.wrapped',
              refresh_token: 'rft.wrapped',
              expires_in: 3600,
              open_id: 'open-id-wrapped',
            },
            error: { code: 'ok', message: '' },
          }),
          { status: 200 },
        ),
      );

      const res = await exchangeCodeForTokens('auth-code-2');
      expect(res.access_token).toBe('act.wrapped');
      expect(res.open_id).toBe('open-id-wrapped');
    });

    it('treats string error: "ok" as non-error on flat response', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'act.ok-str',
            refresh_token: 'rft.ok-str',
            expires_in: 7200,
            open_id: 'open-id-ok',
            error: 'ok',
          }),
          { status: 200 },
        ),
      );

      const res = await exchangeCodeForTokens('auth-code-3');
      expect(res.access_token).toBe('act.ok-str');
    });

    it('throws on real error string with error_description', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: 'invalid_grant',
            error_description: 'Authorization code expired',
          }),
          { status: 400 },
        ),
      );

      await expect(exchangeCodeForTokens('expired-code')).rejects.toThrow(
        'Authorization code expired',
      );
    });

    it('throws on non-ok error object even with HTTP 200', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'access_token_invalid', message: 'Invalid client credentials' },
          }),
          { status: 200 },
        ),
      );

      await expect(exchangeCodeForTokens('bad-code')).rejects.toThrow(
        'Invalid client credentials',
      );
    });
  });

  describe('refreshAccessToken', () => {
    it('parses TikTok v2 flat JSON refresh response', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'act.refreshed-flat',
            expires_in: 86400,
          }),
          { status: 200 },
        ),
      );

      const res = await refreshAccessToken('rft.old');
      expect(res).toEqual({
        access_token: 'act.refreshed-flat',
        expires_in: 86400,
      });
    });

    it('parses wrapped refresh response with error.code === "ok"', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { access_token: 'act.refreshed-wrapped', expires_in: 3600 },
            error: { code: 'ok', message: '' },
          }),
          { status: 200 },
        ),
      );

      const res = await refreshAccessToken('rft.old');
      expect(res).toEqual({
        access_token: 'act.refreshed-wrapped',
        expires_in: 3600,
      });
    });

    it('throws on real refresh error', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: 'invalid_grant',
            error_description: 'Refresh token revoked',
          }),
          { status: 400 },
        ),
      );

      await expect(refreshAccessToken('rft.revoked')).rejects.toThrow('Refresh token revoked');
    });

    it('rejects HTTP 3xx redirects during token exchange and refresh', async () => {
      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: 'https://evil.example' } }),
      );
      await expect(exchangeCodeForTokens('code-redirect')).rejects.toThrow(
        /HTTP redirect rejected: 302/,
      );

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(null, { status: 301, headers: { location: 'https://evil.example' } }),
      );
      await expect(refreshAccessToken('rft-redirect')).rejects.toThrow(
        /HTTP redirect rejected: 301/,
      );
    });
  });

  describe('OAuth scope helpers & getAuthorizationUrl', () => {
    it('includes video.upload alongside video.publish by default', () => {
      const url = new URL(getAuthorizationUrl('state-123', 'pkce-challenge'));
      expect(url.searchParams.get('scope')).toBe(TIKTOK_DEFAULT_SCOPES.join(','));
      expect(url.searchParams.get('scope')).toContain('video.upload');
      expect(url.searchParams.get('scope')).toContain('video.publish');
      expect(url.searchParams.get('code_challenge')).toBe('pkce-challenge');
      expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    });

    it('supports inbox-only upload scopes and parses/checks scopes accurately', () => {
      const url = new URL(getAuthorizationUrl('state-inbox', undefined, TIKTOK_INBOX_UPLOAD_SCOPES));
      expect(url.searchParams.get('scope')).toBe('user.info.basic,video.upload');
      expect(parseTikTokScopes('user.info.basic, video.upload')).toEqual([
        'user.info.basic',
        'video.upload',
      ]);
      expect(parseTikTokScopes(undefined)).toEqual([]);
      expect(hasTikTokScope('user.info.basic,video.upload', 'video.upload')).toBe(true);
      expect(hasTikTokScope(['user.info.basic', 'video.upload'], 'video.publish')).toBe(false);
      expect(hasTikTokScope(undefined, 'video.upload')).toBe(false);
    });
  });
});
