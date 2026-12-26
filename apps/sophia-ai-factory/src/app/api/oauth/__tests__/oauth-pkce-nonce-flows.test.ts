import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GET as youtubeConnectGet } from '@/app/api/oauth/youtube/connect/route';
import { GET as tiktokConnectGet } from '@/app/api/oauth/tiktok/connect/route';
import { GET as twitterConnectGet } from '@/app/api/oauth/twitter/connect/route';
import {
  getAuthorizationUrl as getYouTubeAuthUrl,
  exchangeCodeForTokens as exchangeYouTubeCode,
} from '@/land/youtube/oauth/token-manager';
import {
  getAuthorizationUrl as getTikTokAuthUrl,
  exchangeCodeForTokens as exchangeTikTokCode,
} from '@/tree/publishing/tiktok/tiktok-token-manager';

const {
  mockGetCurrentUserFromHeaders,
  mockEnforceCommercialFeatureForUser,
  mockGetD1,
  mockStoreOauthState,
} = vi.hoisted(() => ({
  mockGetCurrentUserFromHeaders: vi.fn(),
  mockEnforceCommercialFeatureForUser: vi.fn(),
  mockGetD1: vi.fn(),
  mockStoreOauthState: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mockGetCurrentUserFromHeaders,
}));

vi.mock('@/seed/config/enforce-commercial-feature-server', () => ({
  enforceCommercialFeatureForUser: mockEnforceCommercialFeatureForUser,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

vi.mock('@/seed/auth/oauth-state-store', () => ({
  storeOauthState: mockStoreOauthState,
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn().mockReturnValue(true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('OAuth PKCE & single-use D1 nonce connect flows (F28)', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;
  const fakeD1 = { prepare: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_CLIENT_ID = 'yt-client-id';
    process.env.YOUTUBE_CLIENT_ID = 'yt-client-id';
    process.env.YOUTUBE_CLIENT_SECRET = 'yt-client-secret';
    process.env.YOUTUBE_REDIRECT_URI = 'https://app.example.com/api/oauth/youtube/callback';
    process.env.TIKTOK_CLIENT_KEY = 'tt-client-key';
    process.env.TIKTOK_CLIENT_SECRET = 'tt-client-secret';
    process.env.TIKTOK_REDIRECT_URI = 'https://app.example.com/api/oauth/tiktok/callback';
    delete process.env.OAUTH_STATE_SECRET;
    delete process.env.NEXT_PUBLIC_APP_URL;

    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1' });
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mockGetD1.mockResolvedValue(fakeD1);
    mockStoreOauthState.mockResolvedValue('nonce-uuid-123');
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  describe('YouTube connect', () => {
    it('stores D1 nonce with codeVerifier and redirects with S256 PKCE challenge', async () => {
      const res = await youtubeConnectGet(
        new Request('https://app.example.com/api/oauth/youtube/connect'),
      );

      expect(res.status).toBe(307);
      expect(mockStoreOauthState).toHaveBeenCalledWith(
        'youtube',
        'user-1',
        expect.objectContaining({
          userId: 'user-1',
          codeVerifier: expect.stringMatching(/^[A-Za-z0-9_-]{43,}$/),
        }),
        fakeD1,
      );

      const location = new URL(res.headers.get('location') ?? '');
      expect(location.searchParams.get('state')).toBe('nonce-uuid-123');
      expect(location.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(location.searchParams.get('code_challenge_method')).toBe('S256');
    });

    it('falls back to BYOK redirect when GOOGLE_CLIENT_ID and YOUTUBE_CLIENT_ID are unset', async () => {
      delete process.env.GOOGLE_CLIENT_ID;
      delete process.env.YOUTUBE_CLIENT_ID;
      const res = await youtubeConnectGet(
        new Request('https://app.example.com/api/oauth/youtube/connect'),
      );

      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&youtube=byok_fallback',
      );
      expect(mockStoreOauthState).not.toHaveBeenCalled();
    });

    it('fails closed with 500 when D1 binding is missing', async () => {
      mockGetD1.mockResolvedValue(null);
      const res = await youtubeConnectGet(
        new Request('https://app.example.com/api/oauth/youtube/connect'),
      );

      expect(res.status).toBe(500);
      expect(mockStoreOauthState).not.toHaveBeenCalled();
    });
  });

  describe('TikTok connect', () => {
    it('stores D1 nonce with codeVerifier and redirects with S256 PKCE challenge', async () => {
      const res = await tiktokConnectGet(
        new Request('https://app.example.com/api/oauth/tiktok/connect'),
      );

      expect(res.status).toBe(307);
      expect(mockStoreOauthState).toHaveBeenCalledWith(
        'tiktok',
        'user-1',
        expect.objectContaining({
          userId: 'user-1',
          codeVerifier: expect.stringMatching(/^[A-Za-z0-9_-]{43,}$/),
        }),
        fakeD1,
      );

      const location = new URL(res.headers.get('location') ?? '');
      expect(location.searchParams.get('state')).toBe('nonce-uuid-123');
      expect(location.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(location.searchParams.get('code_challenge_method')).toBe('S256');
    });

    it('fails closed with 500 when D1 binding is missing', async () => {
      mockGetD1.mockResolvedValueOnce(null);
      const res = await tiktokConnectGet(
        new Request('https://app.example.com/api/oauth/tiktok/connect'),
      );

      expect(res.status).toBe(500);
      expect(mockStoreOauthState).not.toHaveBeenCalled();
    });
  });

  describe('Twitter connect (D1-04)', () => {
    beforeEach(() => {
      process.env.TWITTER_CLIENT_ID = 'tw-client-id';
      process.env.NEXT_PUBLIC_APP_URL = 'https://app.example.com';
    });

    it('stores PKCE codeVerifier server-side in oauth_state_store and passes only opaque state nonce in URL', async () => {
      const res = await twitterConnectGet(
        new Request('https://app.example.com/api/oauth/twitter/connect'),
      );

      expect(res.status).toBe(307);
      expect(mockStoreOauthState).toHaveBeenCalledWith(
        'twitter',
        'user-1',
        expect.objectContaining({
          userId: 'user-1',
          codeVerifier: expect.stringMatching(/^[A-Za-z0-9_-]{43,}$/),
        }),
        fakeD1,
      );

      const storedPayload = mockStoreOauthState.mock.calls[0]?.[2] as { codeVerifier: string };
      const locationStr = res.headers.get('location') ?? '';
      const location = new URL(locationStr);
      expect(location.searchParams.get('state')).toBe('nonce-uuid-123');
      expect(location.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(location.searchParams.get('code_challenge_method')).toBe('S256');
      expect(locationStr).not.toContain(storedPayload.codeVerifier);
    });

    it('fails closed with 500 when D1 binding is missing', async () => {
      mockGetD1.mockResolvedValueOnce(null);
      const res = await twitterConnectGet(
        new Request('https://app.example.com/api/oauth/twitter/connect'),
      );

      expect(res.status).toBe(500);
      expect(mockStoreOauthState).not.toHaveBeenCalled();
    });
  });

  describe('Token managers PKCE parameter propagation', () => {
    it('YouTube token manager includes code_challenge on auth URL and code_verifier on exchange', async () => {
      const authUrl = new URL(getYouTubeAuthUrl('st-1', 'challenge-abc'));
      expect(authUrl.searchParams.get('code_challenge')).toBe('challenge-abc');
      expect(authUrl.searchParams.get('code_challenge_method')).toBe('S256');

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: 'yt-at', refresh_token: 'yt-rt', expires_in: 3600 }),
          { status: 200 },
        ),
      );
      globalThis.fetch = fetchMock;

      await exchangeYouTubeCode('yt-code', 'verifier-xyz');
      const sentBody = new URLSearchParams(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(sentBody.get('code_verifier')).toBe('verifier-xyz');
    });

    it('TikTok token manager includes code_challenge on auth URL and code_verifier on exchange', async () => {
      const authUrl = new URL(getTikTokAuthUrl('st-2', 'tt-challenge'));
      expect(authUrl.searchParams.get('code_challenge')).toBe('tt-challenge');
      expect(authUrl.searchParams.get('code_challenge_method')).toBe('S256');

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'tt-at',
            refresh_token: 'tt-rt',
            expires_in: 86400,
            open_id: 'open-1',
          }),
          { status: 200 },
        ),
      );
      globalThis.fetch = fetchMock;

      await exchangeTikTokCode('tt-code', 'tt-verifier');
      const sentBody = new URLSearchParams(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(sentBody.get('code_verifier')).toBe('tt-verifier');
    });
  });
});
