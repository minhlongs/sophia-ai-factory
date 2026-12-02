import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  isUserAdminWithRole: vi.fn(),
  getUnitEconomicsSummary: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: mocks.isUserAdminWithRole,
}));

vi.mock('@/land/economics/unit-economics-service', () => ({
  getUnitEconomicsSummary: mocks.getUnitEconomicsSummary,
}));

import { GET } from '../route';

function makeRequest(days = '30') {
  return new NextRequest(`http://localhost:3000/api/admin/unit-economics?days=${days}`);
}

describe('GET /api/admin/unit-economics security authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 and executes zero financial queries when unauthenticated', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
    expect(mocks.getUnitEconomicsSummary).not.toHaveBeenCalled();
  });

  it.each([
    ['BASIC', { id: 'u-basic', email: 'basic@example.com', role: 'user' }],
    ['PREMIUM', { id: 'u-prem', email: 'prem@example.com', role: 'user' }],
    ['ENTERPRISE', { id: 'u-ent', email: 'ent@example.com', role: 'user' }],
    ['MASTER', { id: 'u-master', email: 'master@example.com', role: 'user' }],
    ['Organization Admin', { id: 'u-org-admin', email: 'orgadmin@example.com', role: 'admin' }],
  ])('returns 403 and executes zero financial queries for non-Platform-Super-Admin (%s)', async (_label, user) => {
    mocks.getCurrentUser.mockResolvedValue(user);
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false, role: 'user' });

    const res = await GET(makeRequest());
    expect(res.status).toBe(403);
    expect(mocks.getUnitEconomicsSummary).not.toHaveBeenCalled();
  });

  it('returns 200 with unit economics summary for verified Platform Super Admin', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'u-super', email: 'super@example.com', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, role: 'admin' });
    mocks.getUnitEconomicsSummary.mockResolvedValue({ grossMarginPct: 72.5, days: 30 });

    const res = await GET(makeRequest('30'));
    expect(res.status).toBe(200);
    expect(mocks.getUnitEconomicsSummary).toHaveBeenCalledWith(30);
    const body = (await res.json()) as { success: boolean; data: { grossMarginPct: number } };
    expect(body.success).toBe(true);
    expect(body.data.grossMarginPct).toBe(72.5);
  });
});
