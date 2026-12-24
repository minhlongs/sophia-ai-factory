/**
 * GET /api/affiliates/stats — Security & Isolation Tests
 *
 * Ensures unauthenticated callers receive 401, non-admin authenticated partners
 * receive only their own partnerStats (stats: null), and DB-verified admins
 * receive platform-wide totals.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetCurrentUser = vi.fn();
const mockIsUserAdminWithRole = vi.fn();
const mockGetAffiliateLedgerStats = vi.fn();
const mockGetPartnerSummary = vi.fn();
const mockGetPartnerLedgerStats = vi.fn();

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (user: unknown) => mockIsUserAdminWithRole(user),
}));

vi.mock('@/tree/affiliates/affiliate-ledger-service', () => ({
  getAffiliateLedgerStats: () => mockGetAffiliateLedgerStats(),
  getPartnerSummary: (userId: string) => mockGetPartnerSummary(userId),
  getPartnerLedgerStats: (partnerId: string) => mockGetPartnerLedgerStats(partnerId),
}));

import { GET } from '../route';

describe('GET /api/affiliates/stats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/affiliates/stats');
    const res = await GET(req);

    expect(res.status).toBe(401);
    expect(mockGetAffiliateLedgerStats).not.toHaveBeenCalled();
  });

  it('hides platform-wide stats from non-admin authenticated users', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'partner-user-1', email: 'p1@example.com' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
    mockGetPartnerSummary.mockResolvedValue({ id: 'partner-1' });
    mockGetPartnerLedgerStats.mockResolvedValue({ totalEarnedCents: 12000 });

    const req = new NextRequest('http://localhost/api/affiliates/stats');
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      stats: unknown;
      partnerStats: { totalEarnedCents: number } | null;
    };
    expect(json.success).toBe(true);
    expect(json.stats).toBeNull();
    expect(json.partnerStats?.totalEarnedCents).toBe(12000);
    expect(mockGetAffiliateLedgerStats).not.toHaveBeenCalled();
  });

  it('returns platform-wide stats to DB-verified admins', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'admin-1', email: 'admin@example.com' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    mockGetAffiliateLedgerStats.mockResolvedValue({ totalPartners: 42, totalPaidCents: 990000 });
    mockGetPartnerSummary.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/affiliates/stats');
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      stats: { totalPartners: number } | null;
      partnerStats: unknown;
    };
    expect(json.success).toBe(true);
    expect(json.stats?.totalPartners).toBe(42);
    expect(mockGetAffiliateLedgerStats).toHaveBeenCalledTimes(1);
  });
});
