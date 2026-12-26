import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  resolveAppOrigin,
  buildOauthDashboardRedirect,
  resolveOauthTenantId,
} from '@/seed/auth/oauth-callback-helpers';

const { mockResolveOrgId, mockHasWorkspaceRole, mockGetD1 } = vi.hoisted(() => ({
  mockResolveOrgId: vi.fn(),
  mockHasWorkspaceRole: vi.fn(),
  mockGetD1: vi.fn(),
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: mockResolveOrgId,
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  hasWorkspaceRole: mockHasWorkspaceRole,
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
  getD1: mockGetD1,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('oauth-callback-helpers', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.APP_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('resolveAppOrigin', () => {
    it('prefers NEXT_PUBLIC_APP_URL and strips trailing slashes', () => {
      process.env.NEXT_PUBLIC_APP_URL = 'https://sophia-ai-factory.minhlong-rice.workers.dev///';
      process.env.APP_URL = 'https://fallback.example.com';
      const req = new Request('https://req-origin.example.com/api/oauth/tiktok/callback');

      expect(resolveAppOrigin(req)).toBe('https://sophia-ai-factory.minhlong-rice.workers.dev');
    });

    it('falls back to APP_URL when NEXT_PUBLIC_APP_URL is unset', () => {
      process.env.APP_URL = 'https://sophia-ai-factory.minhlong-rice.workers.dev/';
      const req = new Request('https://req-origin.example.com/api/oauth/tiktok/callback');

      expect(resolveAppOrigin(req)).toBe('https://sophia-ai-factory.minhlong-rice.workers.dev');
    });

    it('falls back to request URL origin when both env vars are unset', () => {
      const req = new Request(
        'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback?code=abc',
      );

      expect(resolveAppOrigin(req)).toBe('https://sophia-ai-factory.minhlong-rice.workers.dev');
    });
  });

  describe('buildOauthDashboardRedirect', () => {
    it('builds /dashboard/settings?tab=connections redirect with encoded query params', () => {
      const req = new Request(
        'https://sophia-ai-factory.minhlong-rice.workers.dev/api/oauth/tiktok/callback',
      );

      expect(buildOauthDashboardRedirect(req, { connected: 'tiktok' })).toBe(
        'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&connected=tiktok',
      );
      expect(buildOauthDashboardRedirect(req, { error: 'workspace_forbidden' })).toBe(
        'https://sophia-ai-factory.minhlong-rice.workers.dev/dashboard/settings?tab=connections&error=workspace_forbidden',
      );
    });
  });

  describe('resolveOauthTenantId', () => {
    const mockDb = {} as Parameters<typeof resolveOauthTenantId>[1];

    it('returns userId for personal accounts without an org', async () => {
      mockResolveOrgId.mockResolvedValueOnce(null);

      const res = await resolveOauthTenantId('user-1', mockDb, '[test]');
      expect(res).toEqual({ ok: true, tenantId: 'user-1' });
      expect(mockHasWorkspaceRole).not.toHaveBeenCalled();
    });

    it('returns orgId when workspace member has ADMIN role', async () => {
      const fakeD1 = { prepare: vi.fn() };
      mockResolveOrgId.mockResolvedValueOnce('org-42');
      mockGetD1.mockResolvedValueOnce(fakeD1);
      mockHasWorkspaceRole.mockResolvedValueOnce(true);

      const res = await resolveOauthTenantId('user-1', mockDb, '[test]');
      expect(res).toEqual({ ok: true, tenantId: 'org-42' });
      expect(mockHasWorkspaceRole).toHaveBeenCalledWith('org-42', 'user-1', 'ADMIN', fakeD1);
    });

    it('returns workspace_forbidden when workspace member is not ADMIN', async () => {
      const fakeD1 = { prepare: vi.fn() };
      mockResolveOrgId.mockResolvedValueOnce('org-42');
      mockGetD1.mockResolvedValueOnce(fakeD1);
      mockHasWorkspaceRole.mockResolvedValueOnce(false);

      const res = await resolveOauthTenantId('user-2', mockDb, '[test]');
      expect(res).toEqual({ ok: false, errorCode: 'workspace_forbidden' });
    });

    it('returns workspace_forbidden when D1 binding is unavailable for org member', async () => {
      mockResolveOrgId.mockResolvedValueOnce('org-42');
      mockGetD1.mockResolvedValueOnce(null);

      const res = await resolveOauthTenantId('user-2', mockDb, '[test]');
      expect(res).toEqual({ ok: false, errorCode: 'workspace_forbidden' });
    });

    it('returns workspace_resolution_failed when org lookup throws', async () => {
      mockResolveOrgId.mockRejectedValueOnce(new Error('DB timeout'));

      const res = await resolveOauthTenantId('user-3', mockDb, '[test]');
      expect(res).toEqual({ ok: false, errorCode: 'workspace_resolution_failed' });
    });
  });
});
