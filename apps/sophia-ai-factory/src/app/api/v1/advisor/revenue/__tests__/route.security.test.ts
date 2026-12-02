import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetCurrentUser = vi.fn();
const mockResolveUserTier = vi.fn();
const mockIsUserAdminWithRole = vi.fn();
const mockResolveRequestWorkspace = vi.fn();
const mockFetchRevenueSnapshot = vi.fn();
const mockFetchUnifiedRevenue = vi.fn();
const mockGetD1 = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: (userId: string) => mockResolveUserTier(userId),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (user: unknown) => mockIsUserAdminWithRole(user),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: (input: unknown) => mockResolveRequestWorkspace(input),
}));

vi.mock('@/land/analytics/queries/revenue-nowpayments', () => ({
  fetchRevenueSnapshot: (range: string) => mockFetchRevenueSnapshot(range),
}));

vi.mock('@/land/analytics/queries/revenue-unified-query', () => ({
  fetchUnifiedRevenue: (days: number) => mockFetchUnifiedRevenue(days),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { GET } from '../route';

interface LedgerEntry {
  tenant_id: string;
  status: 'pending' | 'payable' | 'paid';
  commission_cents: number;
  withheld_cents: number;
}

function createMockD1(entries: LedgerEntry[]) {
  const aggregate = (filtered: LedgerEntry[]) => {
    const byStatus = new Map<string, { status: string; net_cents: number; cnt: number }>();
    for (const row of filtered) {
      const current = byStatus.get(row.status) ?? { status: row.status, net_cents: 0, cnt: 0 };
      current.net_cents += row.commission_cents - row.withheld_cents;
      current.cnt += 1;
      byStatus.set(row.status, current);
    }
    return { results: Array.from(byStatus.values()) };
  };

  return {
    prepare: vi.fn((sql: string) => {
      const hasTenantFilter = /WHERE\s+tenant_id\s*=\s*\?/i.test(sql);
      return {
        bind: vi.fn((tenantId: string) => ({
          all: vi.fn(async () => {
            if (!hasTenantFilter) {
              throw new Error('Expected WHERE tenant_id = ? when bind() is called');
            }
            return aggregate(entries.filter((e) => e.tenant_id === tenantId));
          }),
        })),
        all: vi.fn(async () => {
          if (hasTenantFilter) {
            throw new Error('Missing bind(tenantId) for tenant-scoped query');
          }
          return aggregate(entries);
        }),
      };
    }),
  };
}

const SAMPLE_LEDGER: LedgerEntry[] = [
  { tenant_id: 'tenant-a', status: 'pending', commission_cents: 12000, withheld_cents: 2000 },
  { tenant_id: 'tenant-a', status: 'paid', commission_cents: 5000, withheld_cents: 0 },
  { tenant_id: 'tenant-b', status: 'payable', commission_cents: 90000, withheld_cents: 0 },
  { tenant_id: 'tenant-b', status: 'paid', commission_cents: 45000, withheld_cents: 5000 },
];

const PLATFORM_SNAPSHOT = {
  byTier: [
    { tier: 'ENTERPRISE', customers: 12, revenueUsd: 12000 },
    { tier: 'MASTER', customers: 3, revenueUsd: 9000 },
  ],
  totalRevenueUsd: 21000,
};

const PLATFORM_UNIFIED = {
  totalUsd: 21000,
  days: 30,
};

describe('GET /api/v1/advisor/revenue — tenant financial isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchRevenueSnapshot.mockResolvedValue(PLATFORM_SNAPSHOT);
    mockFetchUnifiedRevenue.mockResolvedValue(PLATFORM_UNIFIED);
    mockGetD1.mockResolvedValue(createMockD1(SAMPLE_LEDGER));
  });

  it('returns 401 for unauthenticated requests', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const res = await GET(new NextRequest('http://localhost/api/v1/advisor/revenue'));
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
    expect(mockFetchRevenueSnapshot).not.toHaveBeenCalled();
    expect(mockFetchUnifiedRevenue).not.toHaveBeenCalled();
  });

  it('returns 403 for BASIC non-admin users', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-basic', email: 'basic@example.com' });
    mockResolveUserTier.mockResolvedValue('BASIC');
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    const res = await GET(new NextRequest('http://localhost/api/v1/advisor/revenue'));
    const body = (await res.json()) as { error: string };

    expect(res.status).toBe(403);
    expect(body.error).toContain('ENTERPRISE');
    expect(mockFetchRevenueSnapshot).not.toHaveBeenCalled();
    expect(mockFetchUnifiedRevenue).not.toHaveBeenCalled();
  });

  it('isolates Tenant A from Tenant B and never leaks platform revenue to ENTERPRISE non-admin', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    mockResolveUserTier.mockResolvedValue('ENTERPRISE');
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'tenant-a',
      role: 'owner',
      isSolo: false,
    });

    const res = await GET(new NextRequest('http://localhost/api/v1/advisor/revenue'));
    const body = (await res.json()) as {
      scope: string;
      tenantId: string;
      snapshot: unknown;
      unified: unknown;
      totalCustomers: number;
      commissions: {
        pending_usd: number;
        payable_usd: number;
        paid_usd: number;
        total_entries: number;
      };
    };

    expect(res.status).toBe(200);
    expect(body.scope).toBe('tenant');
    expect(body.tenantId).toBe('tenant-a');
    expect(body.snapshot).toBeNull();
    expect(body.unified).toBeNull();
    expect(body.totalCustomers).toBe(0);
    expect(body.commissions).toEqual({
      pending_usd: 100,
      payable_usd: 0,
      paid_usd: 50,
      total_entries: 2,
    });
    expect(mockFetchRevenueSnapshot).not.toHaveBeenCalled();
    expect(mockFetchUnifiedRevenue).not.toHaveBeenCalled();
  });

  it('never leaks platform revenue to MASTER non-admin users', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-master', email: 'master@example.com' });
    mockResolveUserTier.mockResolvedValue('MASTER');
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: true,
      workspaceId: 'tenant-b',
      role: 'owner',
      isSolo: true,
    });

    const res = await GET(new NextRequest('http://localhost/api/v1/advisor/revenue'));
    const body = (await res.json()) as {
      scope: string;
      tenantId: string;
      snapshot: unknown;
      unified: unknown;
      commissions: {
        pending_usd: number;
        payable_usd: number;
        paid_usd: number;
        total_entries: number;
      };
    };

    expect(res.status).toBe(200);
    expect(body.scope).toBe('tenant');
    expect(body.tenantId).toBe('tenant-b');
    expect(body.snapshot).toBeNull();
    expect(body.unified).toBeNull();
    expect(body.commissions).toEqual({
      pending_usd: 0,
      payable_usd: 900,
      paid_usd: 400,
      total_entries: 2,
    });
    expect(mockFetchRevenueSnapshot).not.toHaveBeenCalled();
    expect(mockFetchUnifiedRevenue).not.toHaveBeenCalled();
  });

  it('denies 403 when non-admin requests an unauthorized tenant workspace', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    mockResolveUserTier.mockResolvedValue('ENTERPRISE');
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
    mockResolveRequestWorkspace.mockResolvedValue({
      ok: false,
      status: 403,
      code: 'WORKSPACE_FORBIDDEN',
      error: 'Access denied to requested workspace',
    });

    const req = new NextRequest('http://localhost/api/v1/advisor/revenue', {
      headers: { 'x-org-id': 'tenant-b' },
    });
    const res = await GET(req);
    const body = (await res.json()) as { error: string; code: string };

    expect(res.status).toBe(403);
    expect(body.code).toBe('WORKSPACE_FORBIDDEN');
    expect(mockFetchRevenueSnapshot).not.toHaveBeenCalled();
    expect(mockFetchUnifiedRevenue).not.toHaveBeenCalled();
  });

  it('returns platform-level analytics for verified Platform Super Admin', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'admin-1', email: 'admin@sophia.ai' });
    mockResolveUserTier.mockResolvedValue('BASIC');
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });

    const res = await GET(new NextRequest('http://localhost/api/v1/advisor/revenue'));
    const body = (await res.json()) as {
      scope: string;
      snapshot: typeof PLATFORM_SNAPSHOT;
      unified: typeof PLATFORM_UNIFIED;
      totalCustomers: number;
      commissions: {
        pending_usd: number;
        payable_usd: number;
        paid_usd: number;
        total_entries: number;
      };
    };

    expect(res.status).toBe(200);
    expect(body.scope).toBe('platform');
    expect(body.snapshot).toEqual(PLATFORM_SNAPSHOT);
    expect(body.unified).toEqual(PLATFORM_UNIFIED);
    expect(body.totalCustomers).toBe(15);
    expect(body.commissions).toEqual({
      pending_usd: 100,
      payable_usd: 900,
      paid_usd: 450,
      total_entries: 4,
    });
    expect(mockFetchRevenueSnapshot).toHaveBeenCalledWith('30d');
    expect(mockFetchUnifiedRevenue).toHaveBeenCalledWith(30);
    expect(mockResolveRequestWorkspace).not.toHaveBeenCalled();
  });
});
