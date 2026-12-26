import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as instagramConnectGet } from '@/app/api/oauth/instagram/connect/route';
import { handleLinkedInCallback } from '@/app/api/oauth/linkedin/callback/core/route-handler';
import { GET as pinterestCallbackGet } from '@/app/api/oauth/pinterest/callback/route';
import { handleZaloCallback } from '@/app/api/oauth/zalo/callback/core/route-handler';

const {
  mockGetCurrentUserFromHeaders,
  mockEnforceCommercialFeatureForUser,
  mockResolveOauthTenantId,
  mockEncryptToken,
  mockStoreOauthState,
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
    mockEnforceCommercialFeatureForUser: vi.fn(),
    mockResolveOauthTenantId: vi.fn(),
    mockEncryptToken: vi.fn().mockResolvedValue('enc:token'),
    mockStoreOauthState: vi.fn().mockResolvedValue('ig-nonce-123'),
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

vi.mock('@/seed/config/enforce-commercial-feature-server', () => ({
  enforceCommercialFeatureForUser: mockEnforceCommercialFeatureForUser,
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

vi.mock('@/seed/auth/oauth-state-store', () => ({
  storeOauthState: mockStoreOauthState,
}));

vi.mock('@/tree/crypto/token-crypto', () => ({
  encryptToken: mockEncryptToken,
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

async function buildSignedState(userId: string, secret: string): Promise<string> {
  const payload = Buffer.from(JSON.stringify({ userId, ts: Date.now() })).toString('base64url');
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

describe('OAuth connect & callback binders coverage', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;
  const SECRET = 'test-oauth-state-secret-32-chars!!';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OAUTH_STATE_SECRET = SECRET;
    process.env.INSTAGRAM_APP_ID = 'ig-app-id';
    process.env.LINKEDIN_CLIENT_ID = 'li-client-id';
    process.env.LINKEDIN_CLIENT_SECRET = 'li-client-secret';
    process.env.PINTEREST_CLIENT_ID = 'pin-client-id';
    process.env.PINTEREST_CLIENT_SECRET = 'pin-client-secret';
    process.env.ZALO_APP_ID = 'zalo-app-id';
    process.env.ZALO_APP_SECRET = 'zalo-app-secret';
    delete process.env.INSTAGRAM_REDIRECT_URI;
    delete process.env.LINKEDIN_REDIRECT_URI;
    delete process.env.PINTEREST_REDIRECT_URI;
    delete process.env.ZALO_REDIRECT_URI;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;

    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1' });
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mockResolveOauthTenantId.mockResolvedValue({ ok: true, tenantId: 'org-workspace-1' });
    mockDbSingle.mockResolvedValue({ data: null, error: null });
    mockGetD1.mockResolvedValue({});
    mockStoreOauthState.mockResolvedValue('ig-nonce-123');
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  describe('Instagram connect route', () => {
    it('returns 401 when unauthenticated and 403 when feature locked', async () => {
      mockGetCurrentUserFromHeaders.mockResolvedValueOnce(null);
      const unauthRes = await instagramConnectGet(
        new Request('https://app.example.com/api/oauth/instagram/connect'),
      );
      expect(unauthRes.status).toBe(401);

      mockEnforceCommercialFeatureForUser.mockResolvedValueOnce({
        ok: false,
        error: { message: 'Upgrade required' },
      });
      const lockedRes = await instagramConnectGet(
        new Request('https://app.example.com/api/oauth/instagram/connect'),
      );
      expect(lockedRes.status).toBe(403);
    });

    it('uses explicit INSTAGRAM_REDIRECT_URI when configured', async () => {
      process.env.INSTAGRAM_REDIRECT_URI = 'https://custom.example.com/ig/cb';
      const res = await instagramConnectGet(
        new Request('https://app.example.com/api/oauth/instagram/connect'),
      );
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get('location') ?? '');
      expect(location.searchParams.get('redirect_uri')).toBe('https://custom.example.com/ig/cb');
    });

    it('falls back to resolveAppOrigin when INSTAGRAM_REDIRECT_URI is unset and stores D1 nonce without PKCE params', async () => {
      const res = await instagramConnectGet(
        new Request('https://app.example.com/api/oauth/instagram/connect'),
      );
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get('location') ?? '');
      expect(location.searchParams.get('redirect_uri')).toBe(
        'https://app.example.com/api/oauth/instagram/callback',
      );
      expect(location.searchParams.get('state')).toBe('ig-nonce-123');
      expect(location.searchParams.get('code_challenge')).toBeNull();
      expect(mockStoreOauthState).toHaveBeenCalledWith(
        'instagram',
        'user-1',
        { userId: 'user-1' },
        expect.any(Object),
      );
    });

    it('fails closed with 500 when D1 binding is missing on Instagram connect', async () => {
      mockGetD1.mockResolvedValueOnce(null);
      const res = await instagramConnectGet(
        new Request('https://app.example.com/api/oauth/instagram/connect'),
      );
      expect(res.status).toBe(500);
      expect(mockStoreOauthState).not.toHaveBeenCalled();
    });
  });

  describe('LinkedIn callback & binder', () => {
    it('redirects on OAuth error and on resolveOauthTenantId forbidden', async () => {
      const errRes = await handleLinkedInCallback(
        new NextRequest('https://app.example.com/api/oauth/linkedin/callback?error=user_cancelled'),
      );
      expect(errRes.status).toBe(307);
      expect(errRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );

      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const state = await buildSignedState('user-1', SECRET);
      const forbiddenRes = await handleLinkedInCallback(
        new NextRequest(
          `https://app.example.com/api/oauth/linkedin/callback?code=li-code&state=${encodeURIComponent(state)}`,
        ),
      );
      expect(forbiddenRes.status).toBe(307);
      expect(forbiddenRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('binds LinkedIn channel on insert and update with explicit and fallback redirect URI', async () => {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('linkedin.com/oauth/v2/accessToken')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                access_token: 'li-access',
                refresh_token: 'li-refresh',
                expires_in: 3600,
              }),
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              id: 'li-profile-1',
              localizedFirstName: 'Sophia',
              localizedLastName: 'Creator',
            }),
          ),
        );
      });

      const state = await buildSignedState('user-1', SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/linkedin/callback?code=li-code&state=${encodeURIComponent(state)}`,
      );
      const res = await handleLinkedInCallback(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=linkedin',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'linkedin',
          external_account_id: 'li-profile-1',
        }),
      );

      process.env.LINKEDIN_REDIRECT_URI = 'https://override.example.com/li/cb';
      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-li-1' }, error: null });
      const resUpdate = await handleLinkedInCallback(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });

  describe('Pinterest callback & channel storage', () => {
    it('redirects on OAuth error and on resolveOauthTenantId forbidden', async () => {
      const errRes = await pinterestCallbackGet(
        new NextRequest('https://app.example.com/api/oauth/pinterest/callback?error=access_denied'),
      );
      expect(errRes.status).toBe(307);
      expect(errRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );

      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const state = await buildSignedState('user-1', SECRET);
      const forbiddenRes = await pinterestCallbackGet(
        new NextRequest(
          `https://app.example.com/api/oauth/pinterest/callback?code=pin-code&state=${encodeURIComponent(state)}`,
        ),
      );
      expect(forbiddenRes.status).toBe(307);
      expect(forbiddenRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('redirects with pinterest_no_boards when user has no boards', async () => {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/oauth/token')) {
          return Promise.resolve(new Response(JSON.stringify({ access_token: 'pin-tok' })));
        }
        if (url.includes('/user_account')) {
          return Promise.resolve(new Response(JSON.stringify({ id: 'pin-u-1', username: 'sophia' })));
        }
        return Promise.resolve(new Response(JSON.stringify({ items: [] })));
      });
      const state = await buildSignedState('user-1', SECRET);
      const res = await pinterestCallbackGet(
        new NextRequest(
          `https://app.example.com/api/oauth/pinterest/callback?code=pin-code&state=${encodeURIComponent(state)}`,
        ),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=pinterest_no_boards',
      );
    });

    it('persists Pinterest channel on insert and update with explicit and fallback redirect URI', async () => {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/oauth/token')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                access_token: 'pin-tok',
                refresh_token: 'pin-ref',
                expires_in: 3600,
              }),
            ),
          );
        }
        if (url.includes('/user_account')) {
          return Promise.resolve(
            new Response(JSON.stringify({ id: 'pin-u-1', username: 'sophia' })),
          );
        }
        return Promise.resolve(
          new Response(JSON.stringify({ items: [{ id: 'board-1', name: 'Affiliate Clips' }] })),
        );
      });

      const state = await buildSignedState('user-1', SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/pinterest/callback?code=pin-code&state=${encodeURIComponent(state)}`,
      );
      const res = await pinterestCallbackGet(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=pinterest',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'pinterest',
          external_account_id: 'board-1',
        }),
      );

      process.env.PINTEREST_REDIRECT_URI = 'https://override.example.com/pin/cb';
      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-pin-1' }, error: null });
      const resUpdate = await pinterestCallbackGet(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });

  describe('Zalo callback & binder', () => {
    it('redirects on OAuth error and on resolveOauthTenantId forbidden', async () => {
      const errRes = await handleZaloCallback(
        new NextRequest('https://app.example.com/api/oauth/zalo/callback?error=access_denied'),
      );
      expect(errRes.status).toBe(307);
      expect(errRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=oauth_denied',
      );

      mockResolveOauthTenantId.mockResolvedValueOnce({ ok: false, errorCode: 'no_workspace' });
      const state = await buildSignedState('user-1', SECRET);
      const forbiddenRes = await handleZaloCallback(
        new NextRequest(
          `https://app.example.com/api/oauth/zalo/callback?code=z-code&state=${encodeURIComponent(state)}`,
        ),
      );
      expect(forbiddenRes.status).toBe(307);
      expect(forbiddenRes.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&error=no_workspace',
      );
    });

    it('binds Zalo channel on insert and update with explicit and fallback redirect URI', async () => {
      globalThis.fetch = vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('oauth.zaloapp.com')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                access_token: 'zalo-tok',
                refresh_token: 'zalo-ref',
                expires_in: 3600,
              }),
            ),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: { oa_id: 'oa-123', name: 'Sophia OA' },
            }),
          ),
        );
      });

      const state = await buildSignedState('user-1', SECRET);
      const req = new NextRequest(
        `https://app.example.com/api/oauth/zalo/callback?code=z-code&oa_id=oa-123&state=${encodeURIComponent(state)}`,
      );
      const res = await handleZaloCallback(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'https://app.example.com/dashboard/settings?tab=connections&connected=zalo',
      );
      expect(mockDbInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 'org-workspace-1',
          provider: 'zalo',
          external_account_id: 'oa-123',
        }),
      );

      process.env.ZALO_REDIRECT_URI = 'https://override.example.com/zalo/cb';
      mockDbSingle.mockResolvedValueOnce({ data: { id: 'existing-zalo-1' }, error: null });
      const resUpdate = await handleZaloCallback(req);
      expect(resUpdate.status).toBe(307);
      expect(mockDbUpdate).toHaveBeenCalled();
    });
  });
});
