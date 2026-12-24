import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { handleApiPipeline } from '../api-pipeline';

vi.mock('../api-handler', () => ({
  handleApiRoute: vi.fn(),
}));

vi.mock('../auth', () => ({
  requireAuth: vi.fn(),
}));

vi.mock('../mfa', () => ({
  enforceMfaGate: vi.fn(),
}));

vi.mock('@/forest/middleware/auth-guard', () => ({
  withAuth: vi.fn(),
  isPublicApiRoute: vi.fn(),
}));

vi.mock('@/tree/usage-metering', () => ({
  emitUsageEvent: vi.fn().mockResolvedValue(undefined),
}));

import { handleApiRoute } from '../api-handler';
import { requireAuth } from '../auth';
import { enforceMfaGate } from '../mfa';
import { withAuth, isPublicApiRoute } from '@/forest/middleware/auth-guard';

describe('API Pipeline middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null for non-API routes', async () => {
    const req = new NextRequest('http://localhost/dashboard');
    const headers = new Headers();
    const res = await handleApiPipeline(req, '/dashboard', 'vi', Date.now(), headers, 'nonce-1', false);
    expect(res).toBeNull();
  });

  it('rejects invalid cron requests with 403', async () => {
    const req = new NextRequest('http://localhost/api/cron/test');
    const headers = new Headers();
    const res = await handleApiPipeline(req, '/api/cron/test', 'vi', Date.now(), headers, 'nonce-1', false);
    expect(res?.status).toBe(403);
  });

  it('propagates resolved user session and tier headers downstream without redundant withAuth call', async () => {
    const req = new NextRequest('http://localhost/api/v1/missions');
    const headers = new Headers();

    vi.mocked(isPublicApiRoute).mockReturnValue(false);
    vi.mocked(handleApiRoute).mockImplementation(async (request) => {
      // Simulating handleApiRoute authenticating the user and decorating request headers
      request.headers.set('x-user-id', 'usr_abc123');
      request.headers.set('x-user-role', 'admin');
      request.headers.set('x-user-tier', 'PRO');
      return null;
    });

    const res = await handleApiPipeline(req, '/api/v1/missions', 'vi', Date.now(), headers, 'nonce-1', false);

    expect(res?.status).toBe(200);
    // withAuth should NOT be called because userId is already resolved by handleApiRoute
    expect(withAuth).not.toHaveBeenCalled();
    // Headers must be propagated to requestHeaders
    expect(headers.get('x-user-id')).toBe('usr_abc123');
    expect(headers.get('x-user-role')).toBe('admin');
    expect(headers.get('x-user-tier')).toBe('PRO');
  });

  it('calls withAuth if handleApiRoute did not authenticate user on protected route and did not block', async () => {
    const req = new NextRequest('http://localhost/api/v1/missions');
    const headers = new Headers();

    vi.mocked(isPublicApiRoute).mockReturnValue(false);
    vi.mocked(handleApiRoute).mockResolvedValue(null);
    vi.mocked(withAuth).mockResolvedValue(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }));

    const res = await handleApiPipeline(req, '/api/v1/missions', 'vi', Date.now(), headers, 'nonce-1', false);

    expect(res?.status).toBe(401);
    expect(withAuth).toHaveBeenCalledTimes(1);
  });

  it('skips enforceSensitiveMfaGate for public token-based routes matching sensitive prefixes (D1-03)', async () => {
    const publicSensitivePaths = [
      '/api/checkout/status',
      '/api/account/delete/confirm',
      '/api/account/change-email/verify',
    ];

    for (const pathname of publicSensitivePaths) {
      vi.clearAllMocks();
      vi.mocked(isPublicApiRoute).mockReturnValue(true);
      vi.mocked(handleApiRoute).mockResolvedValue(null);

      const req = new NextRequest(`http://localhost${pathname}`);
      const headers = new Headers();
      const res = await handleApiPipeline(req, pathname, 'vi', Date.now(), headers, 'nonce-1', false);

      expect(res?.status).toBe(200);
      expect(requireAuth).not.toHaveBeenCalled();
      expect(enforceMfaGate).not.toHaveBeenCalled();
    }
  });

  it('still enforces MFA gate on non-public sensitive routes (D1-03)', async () => {
    vi.mocked(isPublicApiRoute).mockReturnValue(false);
    vi.mocked(handleApiRoute).mockImplementation(async (request) => {
      request.headers.set('x-user-id', 'usr_1');
      return null;
    });
    vi.mocked(requireAuth).mockResolvedValue({
      session: { session: { id: 'sess_1' } },
    } as never);
    vi.mocked(enforceMfaGate).mockResolvedValue(
      NextResponse.json({ error: 'MFA required' }, { status: 403 }),
    );

    const req = new NextRequest('http://localhost/api/account/delete');
    const headers = new Headers();
    const res = await handleApiPipeline(
      req,
      '/api/account/delete',
      'vi',
      Date.now(),
      headers,
      'nonce-1',
      false,
    );

    expect(res?.status).toBe(403);
    expect(requireAuth).toHaveBeenCalledTimes(1);
    expect(enforceMfaGate).toHaveBeenCalledWith('sess_1', '/api/account/delete', req);
  });
});
