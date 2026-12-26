import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => {
  const insert = vi.fn().mockResolvedValue({ data: null, error: null });
  const updateEq = vi.fn().mockResolvedValue({ data: null, error: null });
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const single = vi.fn().mockResolvedValue({ data: null, error: null });
  const eqChain = { eq: vi.fn(), single };
  eqChain.eq.mockReturnValue(eqChain);
  const select = vi.fn().mockReturnValue(eqChain);
  const from = vi.fn().mockReturnValue({ select, insert, update });
  const db = { from };

  return {
    getCurrentUserFromHeaders: vi.fn(),
    enforceCommercialFeatureForUser: vi.fn(),
    getD1: vi.fn(),
    createServerClient: vi.fn().mockReturnValue(db),
    storeOauthState: vi.fn(),
    consumeOauthState: vi.fn(),
    resolveOauthTenantId: vi.fn(),
    encryptToken: vi.fn().mockResolvedValue('enc:token'),
    resolveTikTokByok: vi.fn(),
    resolveInstagramByok: vi.fn(),
  };
});

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
}));

vi.mock('@/seed/config/enforce-commercial-feature-server', () => ({
  enforceCommercialFeatureForUser: mocks.enforceCommercialFeatureForUser,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
  createServerClient: mocks.createServerClient,
}));

vi.mock('@/seed/auth/oauth-state-store', () => ({
  storeOauthState: mocks.storeOauthState,
  consumeOauthState: mocks.consumeOauthState,
}));

vi.mock('@/seed/auth/oauth-callback-helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/auth/oauth-callback-helpers')>();
  return {
    ...actual,
    resolveOauthTenantId: mocks.resolveOauthTenantId,
  };
});

vi.mock('@/tree/crypto/token-crypto', () => ({
  encryptToken: mocks.encryptToken,
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: vi.fn().mockReturnValue(true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/land/tiktok/oauth/byok-oauth-resolver', () => ({
  resolveTikTokOAuthCredentialsForUser: mocks.resolveTikTokByok,
}));

vi.mock('@/land/instagram/oauth/byok-oauth-resolver', () => ({
  resolveInstagramOAuthCredentialsForUser: mocks.resolveInstagramByok,
}));

import { GET as tiktokConnectGet } from '@/app/api/oauth/tiktok/connect/route';
import { GET as tiktokCallbackGet } from '@/app/api/oauth/tiktok/callback/route';
import { GET as instagramConnectGet } from '@/app/api/oauth/instagram/connect/route';
import { handleInstagramOAuthCallback } from '@/app/api/oauth/instagram/callback/core/route-handler';
import { dispatchProviderRefresh } from '@/forest/publishing/oauth-platform-refreshers';
import type { PublishingChannel } from '@/forest/publishing/publisher-interface';

function makeChannel(provider: PublishingChannel['provider']): PublishingChannel {
  const now = Math.floor(Date.now() / 1000);
  return {
    id: 'ch-1',
    tenant_id: 'tenant-1',
    user_id: 'user-1',
    provider,
    external_account_id: 'ext-1',
    display_name: 'Creator',
    access_token: 'access-tok',
    refresh_token: 'refresh-tok',
    expires_at: now + 60,
    status: 'active',
    refreshing_at: null,
    created_at: now,
    updated_at: now,
  };
}

describe('TikTok & Instagram per-tenant BYOK OAuth & zero-500 fallbacks', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TIKTOK_CLIENT_KEY;
    delete process.env.TIKTOK_CLIENT_SECRET;
    delete process.env.TIKTOK_REDIRECT_URI;
    delete process.env.INSTAGRAM_APP_ID;
    delete process.env.INSTAGRAM_APP_SECRET;
    delete process.env.INSTAGRAM_REDIRECT_URI;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;

    mocks.getCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1' });
    mocks.enforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mocks.getD1.mockResolvedValue({});
    mocks.storeOauthState.mockResolvedValue('nonce-byok-1');
    mocks.resolveOauthTenantId.mockResolvedValue({ ok: true, tenantId: 'tenant-1' });
    mocks.resolveTikTokByok.mockResolvedValue(null);
    mocks.resolveInstagramByok.mockResolvedValue(null);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  describe('TikTok BYOK OAuth & fallback', () => {
    it('redirects gracefully (307) to settings byok_fallback instead of 500 when neither BYOK nor env is configured', async () => {
      const res = await tiktokConnectGet(
        new Request('https://aff.mekongmind.com/api/oauth/tiktok/connect'),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://aff.mekongmind.com/dashboard/settings?tab=connections&tiktok=byok_fallback',
      );
      expect(mocks.storeOauthState).not.toHaveBeenCalled();
    });

    it('uses per-user BYOK TikTok credentials in connect when global env vars are unset', async () => {
      mocks.resolveTikTokByok.mockResolvedValueOnce({
        clientKey: 'byok_tt_key',
        clientSecret: 'byok_tt_secret',
        redirectUri: 'https://tenant.example.com/api/oauth/tiktok/callback',
      });

      const res = await tiktokConnectGet(
        new Request('https://aff.mekongmind.com/api/oauth/tiktok/connect'),
      );
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get('location') ?? '');
      expect(location.searchParams.get('client_key')).toBe('byok_tt_key');
      expect(location.searchParams.get('redirect_uri')).toBe(
        'https://tenant.example.com/api/oauth/tiktok/callback',
      );
    });

    it('uses per-user BYOK TikTok credentials in callback token exchange', async () => {
      mocks.consumeOauthState.mockResolvedValueOnce({
        userId: 'user-1',
        codeVerifier: 'pkce-verifier-1',
      });
      mocks.resolveTikTokByok.mockResolvedValueOnce({
        clientKey: 'byok_tt_key',
        clientSecret: 'byok_tt_secret',
        redirectUri: 'https://tenant.example.com/api/oauth/tiktok/callback',
      });

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: 'act.byok',
              refresh_token: 'rft.byok',
              expires_in: 86400,
              open_id: 'tt-byok-1',
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: { user: { open_id: 'tt-byok-1', display_name: 'BYOK Creator' } },
              error: { code: 'ok', message: '' },
            }),
            { status: 200 },
          ),
        );
      globalThis.fetch = fetchMock;

      const res = await tiktokCallbackGet(
        new NextRequest('https://aff.mekongmind.com/api/oauth/tiktok/callback?code=c1&state=s1'),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://aff.mekongmind.com/dashboard/settings?tab=connections&connected=tiktok',
      );

      const tokenBody = new URLSearchParams(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(tokenBody.get('client_key')).toBe('byok_tt_key');
      expect(tokenBody.get('client_secret')).toBe('byok_tt_secret');
      expect(tokenBody.get('redirect_uri')).toBe('https://tenant.example.com/api/oauth/tiktok/callback');
    });

    it('resolves per-user BYOK TikTok credentials in oauth-platform-refreshers', async () => {
      mocks.resolveTikTokByok.mockResolvedValueOnce({
        clientKey: 'byok_tt_refresh_key',
        clientSecret: 'byok_tt_refresh_secret',
      });

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'act.refreshed', expires_in: 3600 }), {
          status: 200,
        }),
      );
      globalThis.fetch = fetchMock;

      const result = await dispatchProviderRefresh(makeChannel('tiktok'), 'old-tok', 'rft-1');
      expect(result.accessToken).toBe('act.refreshed');
      expect(mocks.resolveTikTokByok).toHaveBeenCalledWith('user-1', 'tenant-1');
      const body = new URLSearchParams(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(body.get('client_key')).toBe('byok_tt_refresh_key');
      expect(body.get('client_secret')).toBe('byok_tt_refresh_secret');
    });
  });

  describe('Instagram BYOK OAuth & fallback', () => {
    it('redirects gracefully (307) to settings byok_fallback instead of 500 when neither BYOK nor env is configured', async () => {
      const res = await instagramConnectGet(
        new Request('https://aff.mekongmind.com/api/oauth/instagram/connect'),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://aff.mekongmind.com/dashboard/settings?tab=connections&instagram=byok_fallback',
      );
      expect(mocks.storeOauthState).not.toHaveBeenCalled();
    });

    it('uses per-user BYOK Instagram credentials in connect when global env vars are unset', async () => {
      mocks.resolveInstagramByok.mockResolvedValueOnce({
        appId: 'byok_ig_app_id',
        appSecret: 'byok_ig_secret',
        redirectUri: 'https://tenant.example.com/api/oauth/instagram/callback',
      });

      const res = await instagramConnectGet(
        new Request('https://aff.mekongmind.com/api/oauth/instagram/connect'),
      );
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get('location') ?? '');
      expect(location.searchParams.get('client_id')).toBe('byok_ig_app_id');
      expect(location.searchParams.get('redirect_uri')).toBe(
        'https://tenant.example.com/api/oauth/instagram/callback',
      );
    });

    it('uses per-user BYOK Instagram credentials in callback short-lived and long-lived token exchanges', async () => {
      mocks.consumeOauthState.mockResolvedValueOnce({ userId: 'user-1' });
      mocks.resolveInstagramByok.mockResolvedValueOnce({
        appId: 'byok_ig_app_id',
        appSecret: 'byok_ig_secret',
        redirectUri: 'https://tenant.example.com/api/oauth/instagram/callback',
      });

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ access_token: 'ig-short-tok' }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ access_token: 'ig-long-tok', expires_in: 5184000 }), {
            status: 200,
          }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: 'page-1',
                  name: 'Brand',
                  instagram_business_account: { id: 'ig-biz-1', username: 'byok_ig' },
                },
              ],
            }),
            { status: 200 },
          ),
        );
      globalThis.fetch = fetchMock;

      const res = await handleInstagramOAuthCallback(
        new NextRequest('https://aff.mekongmind.com/api/oauth/instagram/callback?code=igc&state=igs'),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://aff.mekongmind.com/dashboard/settings?tab=connections&connected=instagram',
      );

      const shortBody = new URLSearchParams(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body));
      expect(shortBody.get('client_id')).toBe('byok_ig_app_id');
      expect(shortBody.get('client_secret')).toBe('byok_ig_secret');
      expect(shortBody.get('redirect_uri')).toBe(
        'https://tenant.example.com/api/oauth/instagram/callback',
      );

      const longUrl = new URL(String(fetchMock.mock.calls[1]?.[0]));
      expect(longUrl.searchParams.get('client_id')).toBe('byok_ig_app_id');
      expect(longUrl.searchParams.get('client_secret')).toBe('byok_ig_secret');
    });

    it('resolves per-user BYOK Instagram credentials in oauth-platform-refreshers and URL-encodes special chars', async () => {
      mocks.resolveInstagramByok.mockResolvedValueOnce({
        appId: 'byok_ig&injected=1',
        appSecret: 'sec#ret=a&b',
      });

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'ig-refreshed', expires_in: 5184000 }), {
          status: 200,
        }),
      );
      globalThis.fetch = fetchMock;

      const result = await dispatchProviderRefresh(makeChannel('instagram'), 'ig-current-tok', null);
      expect(result.accessToken).toBe('ig-refreshed');
      expect(mocks.resolveInstagramByok).toHaveBeenCalledWith('user-1', 'tenant-1');
      const refreshUrl = new URL(String(fetchMock.mock.calls[0]?.[0]));
      expect(refreshUrl.searchParams.get('client_id')).toBe('byok_ig&injected=1');
      expect(refreshUrl.searchParams.get('client_secret')).toBe('sec#ret=a&b');
      expect(refreshUrl.searchParams.get('injected')).toBeNull();
    });

    it('supports BYOK-only pollStatus/getMetrics on TikTokPublisher & InstagramPublisher via buildPublisher ownerContext', async () => {
      const { buildPublisher } = await import('@/land/video/publishing/upload/publisher-factory');
      mocks.resolveTikTokByok.mockResolvedValue({
        clientKey: 'byok_tt_key',
        clientSecret: 'byok_tt_secret',
      });
      mocks.resolveInstagramByok.mockResolvedValue({
        appId: 'byok_ig_app',
        appSecret: 'byok_ig_secret',
      });

      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ data: { status: 'PUBLISH_COMPLETE' }, error: { code: 'ok' } }), {
            status: 200,
          }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ status_code: 'FINISHED' }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ data: [{ name: 'impressions', values: [{ value: 42 }] }] }), {
            status: 200,
          }),
        );
      globalThis.fetch = fetchMock;

      const ttPub = buildPublisher(
        {
          provider: 'tiktok',
          external_account_id: 'tt_ext_1',
          user_id: 'user-1',
          tenant_id: 'tenant-1',
        },
        'tt-access-tok',
      );
      expect(await ttPub.pollStatus('pub_1')).toBe('live');
      expect(mocks.resolveTikTokByok).toHaveBeenCalledWith('user-1', 'tenant-1');

      const igPub = buildPublisher(
        {
          provider: 'instagram',
          external_account_id: 'ig_ext_1',
          user_id: 'user-1',
          tenant_id: 'tenant-1',
        },
        'ig-access-tok',
      );
      expect(await igPub.pollStatus('ig_post_1')).toBe('live');
      expect(await igPub.getMetrics('ig_post_1')).toMatchObject({ views: 42 });
      expect(mocks.resolveInstagramByok).toHaveBeenCalledWith('user-1', 'tenant-1');
    });
  });
});
