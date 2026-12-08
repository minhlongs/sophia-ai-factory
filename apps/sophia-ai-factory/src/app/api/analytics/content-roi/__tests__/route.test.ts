/**
 * Security, RBAC & Multi-Tenant Isolation Tests for GET /api/analytics/content-roi
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  mockGetCurrentUser,
  mockResolveUserTier,
  mockCheckAdmin,
  mockResolveContentRoi,
} = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockResolveUserTier: vi.fn(),
  mockCheckAdmin: vi.fn(),
  mockResolveContentRoi: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mockGetCurrentUser,
}));
vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: mockResolveUserTier,
}));
vi.mock('@/land/analytics/rbac', () => ({
  checkAdmin: mockCheckAdmin,
}));
vi.mock('@/forest/analytics/queries/content-roi-resolver', () => ({
  resolveContentRoi: mockResolveContentRoi,
}));

import { GET } from '../route';

function makeReq(query = ''): NextRequest {
  return new NextRequest(`http://localhost/api/analytics/content-roi${query}`);
}

describe('GET /api/analytics/content-roi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'tenant_a', email: 'a@example.com' });
    mockResolveUserTier.mockResolvedValue('ENTERPRISE');
    mockCheckAdmin.mockResolvedValue(false);
    mockResolveContentRoi.mockResolvedValue({
      workspaceId: 'tenant_a',
      projects: [],
      totalRevenueCents: 0,
      totalCostCents: 0,
      roi: 0,
      hasData: false,
    });
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    const res = await GET(makeReq());
    expect(res.status).toBe(401);
  });

  it('returns 400 when org_id is empty or exceeds max length', async () => {
    expect((await GET(makeReq('?org_id='))).status).toBe(400);
    expect((await GET(makeReq(`?org_id=${'a'.repeat(129)}`))).status).toBe(400);
  });

  it('blocks Tenant A from reading Tenant B via org_id with 403', async () => {
    const res = await GET(makeReq('?org_id=tenant_b'));
    expect(res.status).toBe(403);
    expect(mockResolveContentRoi).not.toHaveBeenCalled();
  });

  it('fails closed on BASIC, PREMIUM, and unknown tiers for non-admins', async () => {
    for (const tier of ['BASIC', 'PREMIUM', 'UNKNOWN_TIER', '']) {
      mockResolveUserTier.mockResolvedValueOnce(tier);
      const res = await GET(makeReq());
      expect(res.status).toBe(403);
    }
  });

  it('allows verified admin even with BASIC tier to query target org_id', async () => {
    mockCheckAdmin.mockResolvedValue(true);
    mockResolveUserTier.mockResolvedValue('BASIC');
    mockResolveContentRoi.mockResolvedValueOnce({
      workspaceId: 'tenant_b',
      projects: [],
      totalRevenueCents: 1500,
      totalCostCents: 500,
      roi: 3,
      hasData: true,
    });

    const res = await GET(makeReq('?org_id=tenant_b'));
    expect(res.status).toBe(200);
    expect(mockResolveContentRoi).toHaveBeenCalledWith('tenant_b');
  });

  it('sanitizes non-finite NaN/Infinity values from resolver before returning JSON', async () => {
    mockResolveContentRoi.mockResolvedValueOnce({
      workspaceId: 'tenant_a',
      totalRevenueCents: Number.NaN,
      totalCostCents: Number.POSITIVE_INFINITY,
      roi: Number.NEGATIVE_INFINITY,
      hasData: true,
      projects: [
        {
          workspaceId: 'tenant_a',
          contentProjectId: 'p1',
          title: 'Affiliate Video 1',
          budgetCents: -100,
          totalRevenueCents: Number.NaN,
          totalCostCents: -50,
          roi: Number.POSITIVE_INFINITY,
          events: -2,
          hasData: true,
          channels: [
            {
              channel: 'youtube_shorts',
              revenueCents: Number.NaN,
              costCents: -10,
              roi: Number.NaN,
              events: Number.POSITIVE_INFINITY,
            },
          ],
        },
      ],
    });

    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      totalRevenueCents: number;
      totalCostCents: number;
      roi: number;
      projects: Array<{
        budgetCents: number;
        totalRevenueCents: number;
        totalCostCents: number;
        roi: number;
        events: number;
        channels: Array<{ revenueCents: number; costCents: number; roi: number; events: number }>;
      }>;
    };

    expect(body.totalRevenueCents).toBe(0);
    expect(body.totalCostCents).toBe(0);
    expect(body.roi).toBe(0);
    expect(body.projects[0]!.budgetCents).toBe(0);
    expect(body.projects[0]!.roi).toBe(0);
    expect(body.projects[0]!.channels[0]!.roi).toBe(0);
    expect(body.projects[0]!.channels[0]!.events).toBe(0);
  });

  it('recomputes roi from sanitized cost/revenue when resolver returns corrupted negative cost', async () => {
    mockResolveContentRoi.mockResolvedValueOnce({
      workspaceId: 'tenant_a',
      totalRevenueCents: 1000,
      totalCostCents: -50,
      roi: -20,
      hasData: true,
      projects: [],
    });

    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      totalRevenueCents: number;
      totalCostCents: number;
      roi: number;
    };
    expect(body.totalRevenueCents).toBe(1000);
    expect(body.totalCostCents).toBe(0);
    expect(body.roi).toBe(0);
  });

  it('returns sanitized 500 error on resolver throw', async () => {
    mockResolveContentRoi.mockRejectedValueOnce(new Error('SQLITE_SECRET_FAILURE'));
    const res = await GET(makeReq());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Failed to query content ROI data');
    expect(JSON.stringify(body)).not.toContain('SQLITE_SECRET_FAILURE');
  });
});
