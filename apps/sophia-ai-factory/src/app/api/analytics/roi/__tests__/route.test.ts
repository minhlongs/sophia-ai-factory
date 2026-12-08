/**
 * Security & Validation Tests for GET /api/analytics/roi
 *
 * Verifies fail-closed auth (401/403), cross-tenant license isolation (Tenant A vs Tenant B),
 * non-enumeration error uniformity, Zod query validation, and sanitized errors.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  mockGetCurrentUser,
  mockResolveUserTier,
  mockCheckAdmin,
  mockVerifyLicenseAccess,
  mockCalculateRoiMetrics,
} = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockResolveUserTier: vi.fn(),
  mockCheckAdmin: vi.fn(),
  mockVerifyLicenseAccess: vi.fn(),
  mockCalculateRoiMetrics: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mockGetCurrentUser,
}));
vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: mockResolveUserTier,
}));
vi.mock('@/land/analytics/rbac', () => ({
  checkAdmin: mockCheckAdmin,
  verifyLicenseAccess: mockVerifyLicenseAccess,
}));
vi.mock('@/land/analytics/roi-calculator', () => ({
  calculateRoiMetrics: mockCalculateRoiMetrics,
}));

import { GET } from '../route';

function makeReq(query = ''): NextRequest {
  return new NextRequest(`http://localhost/api/analytics/roi${query}`);
}

describe('GET /api/analytics/roi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'tenant_a_user', email: 'a@example.com' });
    mockResolveUserTier.mockResolvedValue('ENTERPRISE');
    mockCheckAdmin.mockResolvedValue(false);
    mockVerifyLicenseAccess.mockResolvedValue({ allowed: true });
    mockCalculateRoiMetrics.mockResolvedValue({
      projectedAnnual: 1200,
      actualYTD: 300,
      paybackMonths: 2,
      costPerUsage: 0.02,
      roiPercent: 500,
      licenseCost: 200,
      totalCredits: 10000,
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeReq('?licenseNonce=lic_a'));
    expect(res.status).toBe(401);
  });

  it('returns 400 when licenseNonce is missing or oversized', async () => {
    expect((await GET(makeReq(''))).status).toBe(400);
    expect((await GET(makeReq(`?licenseNonce=${'x'.repeat(129)}`))).status).toBe(400);
  });

  it('defaults valuePerCredit to 0.01 when omitted and returns 200', async () => {
    const res = await GET(makeReq('?licenseNonce=lic_a'));
    expect(res.status).toBe(200);
    expect(mockCalculateRoiMetrics).toHaveBeenCalledWith('lic_a', 0.01);
  });

  it('rejects non-finite, zero, negative, trailing-garbage, or excessive valuePerCredit with 400', async () => {
    for (const bad of ['NaN', 'Infinity', '0', '-0.5', '10000', 'abc', '0.05abc']) {
      const res = await GET(makeReq(`?licenseNonce=lic_a&valuePerCredit=${bad}`));
      expect(res.status).toBe(400);
    }
  });

  it('blocks Tenant A from querying Tenant B license with uniform 403 (non-enumerable)', async () => {
    mockVerifyLicenseAccess.mockResolvedValueOnce({
      allowed: false,
      error: 'Access denied - you can only view your own license data',
    });
    const resOwnedByB = await GET(makeReq('?licenseNonce=lic_tenant_b'));
    const bodyOwnedByB = (await resOwnedByB.json()) as { error: string };

    mockVerifyLicenseAccess.mockResolvedValueOnce({
      allowed: false,
      error: 'License not found',
    });
    const resNonExistent = await GET(makeReq('?licenseNonce=lic_does_not_exist'));
    const bodyNonExistent = (await resNonExistent.json()) as { error: string };

    expect(resOwnedByB.status).toBe(403);
    expect(resNonExistent.status).toBe(403);
    expect(bodyOwnedByB.error).toBe('Access denied');
    expect(bodyNonExistent.error).toBe('Access denied');
  });

  it('allows admin to query any license and returns 404 if missing', async () => {
    mockCheckAdmin.mockResolvedValue(true);
    mockVerifyLicenseAccess.mockResolvedValue({ allowed: true });
    mockCalculateRoiMetrics.mockRejectedValueOnce(new Error('License not found'));

    const res = await GET(makeReq('?licenseNonce=lic_missing'));
    expect(res.status).toBe(404);
  });

  it('returns sanitized 500 error on unexpected failure', async () => {
    mockCalculateRoiMetrics.mockRejectedValueOnce(new Error('D1_INTERNAL_SECRET_CRASH'));
    const res = await GET(makeReq('?licenseNonce=lic_a'));
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Failed to calculate ROI metrics');
    expect(JSON.stringify(body)).not.toContain('D1_INTERNAL_SECRET_CRASH');
  });
});
