import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/oauth/tiktok/callback/route';

const {
  mockGetCurrentUserFromHeaders,
  mockResolveOauthTenantId,
  mockConsumeOauthState,
  mockExchangeCodeForTokens,
  mockGetUserInfo,
  mockEncryptToken,
  mockDbInsert,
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
    mockExchangeCodeForTokens: vi.fn(),
    mockGetUserInfo: vi.fn(),
    mockEncryptToken: vi.fn().mockResolvedValue('enc:tiktok'),
    mockDbInsert: insert,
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

vi.mock('@/land/tiktok/tiktok-oauth-client', () => ({
  exchangeCodeForTokens: mockExchangeCodeForTokens,
  getUserInfo: mockGetUserInfo,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('TikTok OAuth callback', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;

    mockGetD1.mockResolvedValue({});
    mockConsumeOauthState.mockResolvedValue({
      userId: 'user-1',
      codeVerifier: 'tt-pkce-verifier-123',
    });
    mockGetCurrentUserFromHeaders.mockResolvedValue({ id: 'user-1' });
    mockResolveOauthTenantId.mockResolvedValue({ ok: true, tenantId: 'org-ws-99' });
    mockDbSingle.mockResolvedValue({ data: null, error: null });
    mockExchangeCodeForTokens.mockResolvedValue({
      access_token: 'act.tiktok',
      refresh_token: 'rft.tiktok',
      expires_in: 86400,
      open_id: 'tt-open-1',
    });
    mockGetUserInfo.mockResolvedValue({
      open_id: 'tt-open-1',
      display_name: 'Sophia TikTok',
      avatar_url: 'https://cdn.example.com/a.jpg',
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('uses request origin when NEXT_PUBLIC_APP_URL is unset, forwards PKCE verifier, binds workspace tenantId, and redirects to /dashboard/settings?tab=connections', async () => {
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=tt-code&state=tt-nonce-1',
    );

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&connected=tiktok',
    );
    expect(mockExchangeCodeForTokens).toHaveBeenCalledWith('tt-code', 'tt-pkce-verifier-123');
    expect(mockDbInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_id: 'org-ws-99',
        user_id: 'user-1',
        provider: 'tiktok',
        external_account_id: 'tt-open-1',
        display_name: 'Sophia TikTok',
      }),
    );
  });

  it('rejects replayed or expired state nonce with 400 Invalid or expired state', async () => {
    mockConsumeOauthState.mockResolvedValueOnce(null);
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=tt-code&state=replayed-nonce',
    );

    const res = await GET(req);

    expect(res.status).toBe(400);
    expect((await res.json()) as { error: string }).toEqual({
      error: 'Invalid or expired state',
    });
    expect(mockExchangeCodeForTokens).not.toHaveBeenCalled();
  });

  it('fails closed with 500 when D1 binding is missing', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=tt-code&state=tt-nonce-1',
    );

    const res = await GET(req);

    expect(res.status).toBe(500);
    expect(mockConsumeOauthState).not.toHaveBeenCalled();
  });

  it('redirects to /dashboard/settings?tab=connections&error=oauth_denied when provider returns error', async () => {
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?error=access_denied',
    );

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&error=oauth_denied',
    );
  });

  it('blocks non-ADMIN workspace members with workspace_forbidden redirect', async () => {
    mockResolveOauthTenantId.mockResolvedValueOnce({
      ok: false,
      errorCode: 'workspace_forbidden',
    });

    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=tt-code&state=tt-nonce-2',
    );

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&error=workspace_forbidden',
    );
    expect(mockDbInsert).not.toHaveBeenCalled();
  });

  it('persists tokens.scope into platform_configs when TikTok returns granted scopes', async () => {
    const run = vi.fn().mockResolvedValue({ success: true });
    const bind = vi.fn().mockReturnValue({ run });
    const prepare = vi.fn().mockReturnValue({ bind });
    mockGetD1.mockResolvedValueOnce({ prepare });
    mockExchangeCodeForTokens.mockResolvedValueOnce({
      access_token: 'act.tiktok',
      refresh_token: 'rft.tiktok',
      expires_in: 86400,
      open_id: 'tt-open-scope-1',
      scope: 'user.info.basic,video.upload',
    });
    mockGetUserInfo.mockResolvedValueOnce({
      open_id: 'tt-open-scope-1',
      display_name: 'Inbox Creator',
    });

    const req = new NextRequest(
      'https://aff.mekongmind.com/api/oauth/tiktok/callback?code=tt-code&state=tt-nonce-3',
    );
    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(prepare).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO platform_configs'));
    expect(bind).toHaveBeenCalledWith(
      'tiktok_granted_scopes:org-ws-99:tt-open-scope-1',
      expect.stringContaining('"video.upload"'),
      'user-1',
      expect.any(Number),
    );
    expect(run).toHaveBeenCalledTimes(1);
  });
});
