/**
 * Cross-tenant isolation & contract security tests for GET /api/v1/quota/[tenantId]
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  validateJwt: vi.fn(),
  requireOrgMembership: vi.fn(),
  checkRateLimit: vi.fn(),
  getQuotaStatus: vi.fn(),
  from: vi.fn(),
}));

vi.mock('@/seed/security/jwt-validator', () => ({
  validateJwt: mocks.validateJwt,
}));
vi.mock('@/seed/db/org-membership', () => ({
  requireOrgMembership: mocks.requireOrgMembership,
}));
vi.mock('@/seed/security/rate-limiter', () => ({
  checkRateLimit: mocks.checkRateLimit,
}));
vi.mock('@/forest/quota/quota-enforcer', () => ({
  getQuotaStatus: mocks.getQuotaStatus,
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({ from: mocks.from }),
}));
vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { GET } from '../route';

describe('security: GET /api/v1/quota/[tenantId] cross-tenant isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validateJwt.mockResolvedValue({ valid: true, payload: { sub: 'user-tenant-a' } });
    mocks.requireOrgMembership.mockResolvedValue({ authorized: true, orgId: 'tenant-a', role: 'owner' });
    mocks.checkRateLimit.mockResolvedValue({ allowed: true, remaining: 99, resetAt: 1_700_000_000_000 });
  });

  it('rejects malformed tenantId with 400 before auth/DB', async () => {
    const req = new NextRequest('https://sophia.test/api/v1/quota/bad', {
      headers: { authorization: 'Bearer valid' },
    });
    const res = await GET(req, { params: Promise.resolve({ tenantId: '../tenant-b' }) });
    expect(res.status).toBe(400);
    expect(mocks.validateJwt).not.toHaveBeenCalled();
  });

  it('blocks Tenant A from reading Tenant B quota even WITHOUT x-raas-agency-id header (403 IDOR fix)', async () => {
    const req = new NextRequest('https://sophia.test/api/v1/quota/tenant-b', {
      headers: { authorization: 'Bearer valid-token-a' },
    });

    const res = await GET(req, { params: Promise.resolve({ tenantId: 'tenant-b' }) });
    const body = await res.json() as { message: string };

    expect(res.status).toBe(403);
    expect(body.message).toBe('Cross-tenant access denied');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('blocks Tenant A even when spoofing x-raas-agency-id to match Tenant B (403)', async () => {
    const req = new NextRequest('https://sophia.test/api/v1/quota/tenant-b', {
      headers: {
        authorization: 'Bearer valid-token-a',
        'x-raas-agency-id': 'tenant-b',
      },
    });

    const res = await GET(req, { params: Promise.resolve({ tenantId: 'tenant-b' }) });
    expect(res.status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('allows Tenant A to read own quota when org membership matches tenantId (200)', async () => {
    mocks.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            order: () => ({
              limit: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { nonce: 'lic-a', tier: 'PREMIUM', agency_id: 'tenant-a' },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    });
    mocks.getQuotaStatus.mockResolvedValue({
      status: 'ok',
      usage: { videos: 2, apiCalls: 10, tokens: 500, bandwidthMb: 12 },
      limits: { videos: 50, apiCalls: 1000, tokens: 100000, bandwidthMb: 5000 },
    });

    const req = new NextRequest('https://sophia.test/api/v1/quota/tenant-a', {
      headers: { authorization: 'Bearer valid-token-a' },
    });

    const res = await GET(req, { params: Promise.resolve({ tenantId: 'tenant-a' }) });
    expect(res.status).toBe(200);
  });
});
