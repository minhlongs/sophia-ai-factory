import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { handleInstagramOAuthCallback } from '@/app/api/oauth/instagram/callback/core/route-handler';

const {
  mockGetCurrentUserFromHeaders,
  mockResolveOauthTenantId,
  mockConsumeOauthState,
  mockEncryptToken,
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
    mockConsumeOauthState: vi.fn(),
    mockEncryptToken: vi.fn().mockResolvedValue('enc:token'),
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

vi.mock('@/seed/auth/oauth-state-store', () => ({
  consumeOauthState: mockConsumeOauthState,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
  getD1: mockGetD1,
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

describe('Instagram OAuth callback', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INSTAGRAM_APP_ID = 'ig-app-id';
    process.env.INSTAGRAM_APP_SECRET = 'ig-app-secret';
    delete process.env.INSTAGRAM_REDIRECT_URI;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;

    mockGetD1.mockResolvedValue({});
    mockConsumeOauthState.mockResolvedValue({ userId: 'user-1' });
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1' });
    mockResolveOauthTenantId.mockResolvedValue({ ok: true, tenantId: 'org-workspace-1' });
    mockDbSingle.mockResolvedValue({ data: null, error: null });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
  });

  it('binds Instagram Business Account from /v19.0/me/accounts with workspace tenantId and unified redirect_uri', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'short-token' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'long-token', expires_in: 5184000 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              { id: 'fb-page-1', name: 'Personal Page' },
              {
                id: 'fb-page-2',
                name: 'Sophia Brand Page',
                instagram_business_account: {
                  id: '17841400008460056',
                  username: 'sophia_official',
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    globalThis.fetch = fetchMock;

    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback?code=ig-code&state=ig-nonce-1',
    );

    const res = await handleInstagramOAuthCallback(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&connected=instagram',
    );

    // Verify unified redirect_uri sent to token exchange
    const firstCallInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const sentBody = new URLSearchParams(String(firstCallInit.body));
    expect(sentBody.get('redirect_uri')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback',
    );

    // Verify /v19.0/me/accounts endpoint was queried
    const accountsUrl = String(fetchMock.mock.calls[2]?.[0]);
    expect(accountsUrl).toContain('https://graph.facebook.com/v19.0/me/accounts');
    expect(accountsUrl).toContain('instagram_business_account{id,username}');

    // Verify IG Business Account ID and workspace tenantId were persisted
    expect(mockDbInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_id: 'org-workspace-1',
        user_id: 'user-1',
        provider: 'instagram',
        external_account_id: '17841400008460056',
        display_name: 'sophia_official',
      }),
    );
    expect(mockDbUpdate).not.toHaveBeenCalled();
  });

  it('rejects replayed or expired state nonce with 400 Invalid or expired state', async () => {
    mockConsumeOauthState.mockResolvedValueOnce(null);
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback?code=ig-code&state=replayed-nonce',
    );

    const res = await handleInstagramOAuthCallback(req);
    expect(res.status).toBe(400);
    expect((await res.json()) as { error: string }).toEqual({
      error: 'Invalid or expired state',
    });
    expect(mockDbInsert).not.toHaveBeenCalled();
  });

  it('fails closed with 500 when D1 binding is missing', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback?code=ig-code&state=ig-nonce-1',
    );

    const res = await handleInstagramOAuthCallback(req);
    expect(res.status).toBe(500);
    expect(mockConsumeOauthState).not.toHaveBeenCalled();
  });

  it('uses INSTAGRAM_REDIRECT_URI when configured', async () => {
    process.env.INSTAGRAM_REDIRECT_URI = 'https://custom.example.com/api/oauth/instagram/callback';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'short-token' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'long-token', expires_in: 5184000 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: 'fb-page-1',
                name: 'Brand Page',
                instagram_business_account: { id: 'ig-biz-99' },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    globalThis.fetch = fetchMock;

    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback?code=ig-code&state=ig-nonce-2',
    );

    await handleInstagramOAuthCallback(req);

    const firstCallInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const sentBody = new URLSearchParams(String(firstCallInit.body));
    expect(sentBody.get('redirect_uri')).toBe(
      'https://custom.example.com/api/oauth/instagram/callback',
    );
  });

  it('returns 502 error when no Facebook Page has a linked Instagram Business Account', async () => {
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'short-token' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'long-token', expires_in: 5184000 }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: 'fb-page-only', name: 'Page Without IG' }],
          }),
          { status: 200 },
        ),
      );

    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback?code=ig-code&state=ig-nonce-3',
    );

    const res = await handleInstagramOAuthCallback(req);
    expect(res.status).toBe(502);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('No Instagram Business Account linked to your Facebook Pages');
    expect(mockDbInsert).not.toHaveBeenCalled();
  });

  it('redirects to /dashboard/settings?tab=connections&error=workspace_forbidden for non-ADMIN workspace member', async () => {
    mockResolveOauthTenantId.mockResolvedValueOnce({
      ok: false,
      errorCode: 'workspace_forbidden',
    });

    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/instagram/callback?code=ig-code&state=ig-nonce-4',
    );

    const res = await handleInstagramOAuthCallback(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&error=workspace_forbidden',
    );
  });
});
