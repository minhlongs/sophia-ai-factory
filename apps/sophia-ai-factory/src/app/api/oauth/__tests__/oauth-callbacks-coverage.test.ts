import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as facebookCallbackGet } from '@/app/api/oauth/facebook/callback/route';
import { GET as mastodonCallbackGet } from '@/app/api/oauth/mastodon/callback/route';
import { GET as redditCallbackGet } from '@/app/api/oauth/reddit/callback/route';
import { GET as threadsCallbackGet } from '@/app/api/oauth/threads/callback/route';
import { GET as twitterCallbackGet } from '@/app/api/oauth/twitter/callback/route';
import { GET as youtubeCallbackGet } from '@/app/api/oauth/youtube/callback/route';

const {
  mockGetCurrentUserFromHeaders,
  mockResolveOauthTenantId,
  mockEncryptToken,
  mockConsumeOauthState,
  mockMastodonExchange,
  mockMastodonAccount,
  mockRedditExchange,
  mockRedditUser,
  mockThreadsExchange,
  mockThreadsUser,
  mockTwitterExchange,
  mockTwitterUser,
  mockYoutubeExchange,
  mockYoutubeChannel,
  mockDbInsert,
  mockDbUpdate,
  mockDbSingle,
  mockCreateServerClient,
  mockGetD1,
} = vi.hoisted(() => {
  const insert = vi.fn().mockResolvedValue({ data: null, error: null });
  const updateEq = vi.fn().mockResolvedValue({ data: null, error: null });
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const single = vi.fn().mockResolvedValue({ data: null, error: null });
  const eqChain = {
    eq: vi.fn(),
    single,
  };
  eqChain.eq.mockReturnValue(eqChain);
  const select = vi.fn().mockReturnValue(eqChain);
  const from = vi.fn().mockReturnValue({ select, insert, update });
  const db = { from };

  return {
    mockGetCurrentUserFromHeaders: vi.fn(),
    mockResolveOauthTenantId: vi.fn(),
    mockEncryptToken: vi.fn().mockResolvedValue('enc:token'),
    mockConsumeOauthState: vi.fn(),
    mockMastodonExchange: vi.fn(),
    mockMastodonAccount: vi.fn(),
    mockRedditExchange: vi.fn(),
    mockRedditUser: vi.fn(),
    mockThreadsExchange: vi.fn(),
    mockThreadsUser: vi.fn(),
    mockTwitterExchange: vi.fn(),
    mockTwitterUser: vi.fn(),
    mockYoutubeExchange: vi.fn(),
    mockYoutubeChannel: vi.fn(),
    mockDbInsert: insert,
    mockDbUpdate: update,
    mockDbSingle: single,
    mockCreateServerClient: vi.fn().mockReturnValue(db),
    mockGetD1: vi.fn().mockResolvedValue({}),
  };
});

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mockGetCurrentUserFromHeaders,
}));

vi.mock('@/seed/auth/oauth-callback-helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/auth/oauth-callback-helpers')>();
  return {
    ...actual,
    resolveOauthTenantId: mockResolveOauthTenantId,
  };
});

vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
  getD1: mockGetD1,
}));

vi.mock('@/tree/crypto/token-crypto', () => ({
  encryptToken: mockEncryptToken,
}));

vi.mock('@/seed/auth/oauth-state-store', () => ({
  consumeOauthState: mockConsumeOauthState,
}));

vi.mock('@/forest/publishing/mastodon-oauth-client', () => ({
  exchangeCodeForTokens: mockMastodonExchange,
  getAccountInfo: mockMastodonAccount,
}));

vi.mock('@/forest/publishing/reddit-oauth-client', () => ({
  exchangeCodeForTokens: mockRedditExchange,
  getUserInfo: mockRedditUser,
}));

vi.mock('@/forest/publishing/threads-oauth-client', () => ({
  exchangeCodeForTokens: mockThreadsExchange,
  getUserInfo: mockThreadsUser,
}));

vi.mock('@/land/video/publishing/providers/twitter-oauth-client', () => ({
  exchangeCodeForTokens: mockTwitterExchange,
  getUserInfo: mockTwitterUser,
}));

vi.mock('@/land/youtube/youtube-oauth-client', () => ({
  exchangeCodeForTokens: mockYoutubeExchange,
  getChannelInfo: mockYoutubeChannel,
  resolveYouTubeOAuthCredentialsForUser: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

async function buildSignedState(
  payloadObj: Record<string, unknown>,
  secret: string,
): Promise<string> {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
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

describe('OAuth callbacks tenant resolution & redirect coverage', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;
  const SECRET = 'test-oauth-state-secret-32-chars!!';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OAUTH_STATE_SECRET = SECRET;
    process.env.FACEBOOK_APP_ID = 'fb-app-id';
    process.env.FACEBOOK_APP_SECRET = 'fb-app-secret';
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;

    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1' });
    mockResolveOauthTenantId.mockResolvedValue({ ok: true, tenantId: 'org-workspace-1' });
    mockDbSingle.mockResolvedValue({ data: null, error: null });
    mockGetD1.mockResolvedValue({});
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  describe('Facebook callback', () => {
    it('redirects with oauth_denied on error param', async () => {
      const req = new NextRequest(
        'https://app.example.com/api/oauth/facebook/callback?error=access_denied',
      );
      const res = await facebookCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );
    });

    it('redirects when resolveOauthTenantId returns forbidden', async () => {
      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/facebook/callback?code=fb-code&state=${encodeURIComponent(state)}`,
      );
      const res = await facebookCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('inserts and updates Facebook page channel under resolved workspace tenantId', async () => {
      const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/oauth/access_token?')) {
          return Promise.resolve(new Response(JSON.stringify({ access_token: 'long-fb-token' })));
        }
        if (url.includes('/oauth/access_token')) {
          return Promise.resolve(new Response(JSON.stringify({ access_token: 'short-fb-token' })));
        }
        if (url.includes('/me/accounts')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                data: [{ id: 'page-1', name: 'My Page', access_token: 'page-token' }],
              }),
            ),
          );
        }
        return Promise.resolve(new Response('Not found', { status: 404 }));
      });
      globalThis.fetch = fetchMock;

      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/facebook/callback?code=fb-code&state=${encodeURIComponent(state)}`,
      );
      const res = await facebookCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=facebook',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          user_id: 'user-1',
          provider: 'facebook',
          external_account_id: 'page-1',
        }),
      );

      // Update branch when existing channel found
      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-fb-1' }, error: null });
      const resUpdate = await facebookCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ display_name: 'My Page', status: 'active' }),
      );
    });

    it('redirects with no_pages when user manages no Facebook pages', async () => {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/me/accounts')) {
          return Promise.resolve(new Response(JSON.stringify({ data: [] })));
        }
        return Promise.resolve(new Response(JSON.stringify({ access_token: 'tok' })));
      });
      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/facebook/callback?code=fb-code&state=${encodeURIComponent(state)}`,
      );
      const res = await facebookCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_pages',
      );
    });
  });

  describe('Mastodon callback', () => {
    it('redirects with oauth_denied on error param', async () => {
      const req = new NextRequest(
        'https://app.example.com/api/oauth/mastodon/callback?error=access_denied',
      );
      const res = await mastodonCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );
    });

    it('redirects when resolveOauthTenantId returns forbidden', async () => {
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        instanceUrl: 'https://mastodon.social',
        clientId: 'cid',
        clientSecret: 'csec',
      });
      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const req = new NextRequest(
        'https://app.example.com/api/oauth/mastodon/callback?code=m-code&state=nonce-1',
      );
      const res = await mastodonCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('connects Mastodon channel with workspace tenantId (insert and update)', async () => {
      mockConsumeOauthState.mockResolvedValue({
        userId: 'user-1',
        instanceUrl: 'https://mastodon.social',
        clientId: 'cid',
        clientSecret: 'csec',
      });
      mockMastodonExchange.mockResolvedValue({ access_token: 'masto-token' });
      mockMastodonAccount.mockResolvedValue({
        id: 'acct-1',
        acct: 'creator',
        display_name: 'Creator',
      });

      const req = new NextRequest(
        'https://app.example.com/api/oauth/mastodon/callback?code=m-code&state=nonce-1',
      );
      const res = await mastodonCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=mastodon',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'mastodon',
          external_account_id: 'https://mastodon.social|acct-1',
        }),
      );

      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-masto-1' }, error: null });
      const resUpdate = await mastodonCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });

  describe('Reddit callback', () => {
    it('redirects with oauth_denied on error param', async () => {
      const req = new NextRequest(
        'https://app.example.com/api/oauth/reddit/callback?error=access_denied',
      );
      const res = await redditCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );
    });

    it('redirects when resolveOauthTenantId returns forbidden', async () => {
      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/reddit/callback?code=r-code&state=${encodeURIComponent(state)}`,
      );
      const res = await redditCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('connects Reddit channel with workspace tenantId (insert and update)', async () => {
      mockRedditExchange.mockResolvedValue({
        access_token: 'reddit-tok',
        refresh_token: 'reddit-ref',
        expires_in: 3600,
      });
      mockRedditUser.mockResolvedValue({ name: 'sophia_creator' });

      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/reddit/callback?code=r-code&state=${encodeURIComponent(state)}`,
      );
      const res = await redditCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=reddit',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'reddit',
          external_account_id: 'sophia_creator',
        }),
      );

      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-reddit-1' }, error: null });
      const resUpdate = await redditCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });

  describe('Threads callback', () => {
    it('redirects with oauth_denied on error param', async () => {
      const req = new NextRequest(
        'https://app.example.com/api/oauth/threads/callback?error=access_denied',
      );
      const res = await threadsCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );
    });

    it('redirects when resolveOauthTenantId returns forbidden', async () => {
      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/threads/callback?code=th-code&state=${encodeURIComponent(state)}`,
      );
      const res = await threadsCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('connects Threads channel with workspace tenantId (insert and update)', async () => {
      mockThreadsExchange.mockResolvedValue({ access_token: 'threads-tok', expires_in: 5184000 });
      mockThreadsUser.mockResolvedValue({ id: 'th-1', username: 'sophia_th' });

      const state = await buildSignedState({ userId: 'user-1', ts: Date.now() }, SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/threads/callback?code=th-code&state=${encodeURIComponent(state)}`,
      );
      const res = await threadsCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=threads',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'threads',
          external_account_id: 'th-1',
        }),
      );

      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-threads-1' }, error: null });
      const resUpdate = await threadsCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });

  describe('Twitter callback', () => {
    it('redirects with oauth_denied on error param', async () => {
      const req = new NextRequest(
        'https://app.example.com/api/oauth/twitter/callback?error=access_denied',
      );
      const res = await twitterCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );
    });

    it('redirects when resolveOauthTenantId returns forbidden', async () => {
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'pkce-verifier-123',
      });
      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const req = new NextRequest(
        'https://app.example.com/api/oauth/twitter/callback?code=tw-code&state=tw-nonce-1',
      );
      const res = await twitterCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('connects Twitter channel with server-side PKCE state, updates existing, and rejects replayed state', async () => {
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'pkce-verifier-123',
      });
      mockTwitterExchange.mockResolvedValue({
        access_token: 'tw-tok',
        refresh_token: 'tw-ref',
        expires_in: 7200,
      });
      mockTwitterUser.mockResolvedValue({ id: 'x-1', username: 'sophia_x' });

      const req = new NextRequest(
        'https://app.example.com/api/oauth/twitter/callback?code=tw-code&state=tw-nonce-once',
      );
      const res = await twitterCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=twitter',
      );
      expect(mockConsumeOauthState).toHaveBeenCalledWith('tw-nonce-once', expect.anything(), 'twitter');
      expect(mockTwitterExchange).toHaveBeenCalledWith('tw-code', 'pkce-verifier-123');
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'twitter',
          external_account_id: 'x-1',
        }),
      );

      // Update path with fresh nonce
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'pkce-verifier-456',
      });
      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-tw-1' }, error: null });
      const resUpdate = await twitterCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();

      // Replayed or expired state returns 400
      mockConsumeOauthState.mockResolvedValueOnce(null);
      const resReplay = await twitterCallbackGet(req);
      expect(resReplay.status).toBe(400);
    });
  });

  describe('YouTube callback', () => {
    it('redirects with oauth_denied on error param', async () => {
      const req = new NextRequest(
        'https://app.example.com/api/oauth/youtube/callback?error=access_denied',
      );
      const res = await youtubeCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );
    });

    it('redirects when resolveOauthTenantId returns forbidden or token exchange fails', async () => {
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'yt-verifier-1',
      });
      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const forbiddenRes = await youtubeCallbackGet(
        new NextRequest(
          'https://app.example.com/api/oauth/youtube/callback?code=yt-code&state=yt-nonce-1',
        ),
      );
      expect(forbiddenRes.status).toBe(307);
      expect(forbiddenRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );

      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'yt-verifier-2',
      });
      mockYoutubeExchange.mockRejectedValueOnce(new Error('oauth failure'));
      const failRes = await youtubeCallbackGet(
        new NextRequest(
          'https://app.example.com/api/oauth/youtube/callback?code=yt-code&state=yt-nonce-2',
        ),
      );
      expect(failRes.status).toBe(307);
      expect(failRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=connection_failed',
      );
    });

    it('connects YouTube channel with workspace tenantId, forwards PKCE verifier, and rejects replayed state', async () => {
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'yt-pkce-verifier',
      });
      mockYoutubeExchange.mockResolvedValue({
        access_token: 'yt-tok',
        refresh_token: 'yt-ref',
        expires_in: 3600,
      });
      mockYoutubeChannel.mockResolvedValue({ channelId: 'UC-123', title: 'Sophia Shorts' });

      const req = new NextRequest(
        'https://app.example.com/api/oauth/youtube/callback?code=yt-code&state=yt-nonce-once',
      );
      const res = await youtubeCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=youtube',
      );
      expect(mockYoutubeExchange).toHaveBeenCalledWith('yt-code', 'yt-pkce-verifier', null);
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'youtube',
          external_account_id: 'UC-123',
        }),
      );

      // Replaying the same nonce returns 400 (consumeOauthState returns null)
      mockConsumeOauthState.mockResolvedValueOnce(null);
      const replayRes = await youtubeCallbackGet(req);
      expect(replayRes.status).toBe(400);
      expect((await replayRes.json()) as { error: string }).toEqual({
        error: 'Invalid or expired state',
      });

      // Update branch with a fresh nonce
      mockConsumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'yt-pkce-verifier-2',
      });
      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-yt-1' }, error: null });
      const resUpdate = await youtubeCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });
});
