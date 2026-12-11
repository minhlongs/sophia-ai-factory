import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/oauth/tiktok/callback/route';

const {
  mockGetCurrentUserFromHeaders,
  mockResolveOauthTenantId,
  mockExchangeCodeForTokens,
  mockGetUserInfo,
  mockEncryptToken,
  mockDbInsert,
  mockDbSingle,
  mockCreateServerClient,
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
    mockExchangeCodeForTokens: vi.fn(),
    mockGetUserInfo: vi.fn(),
    mockEncryptToken: vi.fn().mockResolvedValue('enc:tiktok'),
    mockDbInsert: insert,
    mockDbSingle: single,
    mockCreateServerClient: vi.fn().mockReturnValue(db),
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

describe('TikTok OAuth callback', () => {
  const originalEnv = { ...process.env };
  const SECRET = 'test-oauth-state-secret-32-chars!!';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OAUTH_STATE_SECRET = SECRET;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;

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

  it('uses request origin when NEXT_PUBLIC_APP_URL is unset, binds workspace tenantId, and redirects to /dashboard/niche-studio', async () => {
    const state = await buildSignedState('user-1', SECRET);
    const req = new NextRequest(
      `https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=tt-code&state=${encodeURIComponent(state)}`,
    );

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/niche-studio?connected=tiktok',
    );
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

  it('redirects to /dashboard/niche-studio?error=oauth_denied when provider returns error', async () => {
    const req = new NextRequest(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?error=access_denied',
    );

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/niche-studio?error=oauth_denied',
    );
  });

  it('blocks non-ADMIN workspace members with workspace_forbidden redirect', async () => {
    const state = await buildSignedState('user-1', SECRET);
    mockResolveOauthTenantId.mockResolvedValueOnce({
      ok: false,
      errorCode: 'workspace_forbidden',
    });

    const req = new NextRequest(
      `https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=tt-code&state=${encodeURIComponent(state)}`,
    );

    const res = await GET(req);

    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/niche-studio?error=workspace_forbidden',
    );
    expect(mockDbInsert).not.toHaveBeenCalled();
  });
});
