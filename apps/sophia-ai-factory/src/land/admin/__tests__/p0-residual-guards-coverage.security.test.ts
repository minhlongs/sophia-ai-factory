import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  isUserAdminWithRole: vi.fn(),
  checkAdmin: vi.fn(),
  fetchUnifiedRevenue: vi.fn(),
  getUserTier: vi.fn(),
  resolveOrgId: vi.fn(),
  listCustomDomainsByOrg: vi.fn(),
  getOrgBranding: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  headers: vi.fn().mockResolvedValue(new Headers({ 'x-next-intl-locale': 'en' })),
  getUnitEconomicsSummary: vi.fn(),
  createZeroedUnitEconomicsSummary: vi.fn(),
  getD1: vi.fn(),
  decryptSecret: vi.fn(),
  sendSinglePayout: vi.fn(),
  markBatchFailedAndLog: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('next/headers', () => ({ headers: mocks.headers }));
vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock('@/seed/auth/is-user-admin', () => ({ isUserAdminWithRole: mocks.isUserAdminWithRole }));
vi.mock('@/land/analytics/rbac', () => ({ checkAdmin: mocks.checkAdmin }));
vi.mock('@/land/analytics/queries/revenue-unified-query', () => ({
  fetchUnifiedRevenue: mocks.fetchUnifiedRevenue,
}));
vi.mock('@/seed/db/get-user-tier', () => ({ getUserTier: mocks.getUserTier }));
vi.mock('@/seed/auth/resolve-org-id', () => ({ resolveOrgId: mocks.resolveOrgId }));
vi.mock('@/tree/custom-domains/verification-service', () => ({
  listCustomDomainsByOrg: mocks.listCustomDomainsByOrg,
}));
vi.mock('@/tree/branding/org-branding-repo', () => ({ getOrgBranding: mocks.getOrgBranding }));
vi.mock('@/land/economics/unit-economics-service', () => ({
  getUnitEconomicsSummary: mocks.getUnitEconomicsSummary,
  createZeroedUnitEconomicsSummary: mocks.createZeroedUnitEconomicsSummary,
}));
vi.mock('@/forest/economics/unit-economics-dashboard', () => ({
  UnitEconomicsDashboard: () => null,
}));
vi.mock('@/components/stitch/v2/a18/a18-screen-switch', () => ({
  A18ScreenSwitch: () => null,
}));
vi.mock('@/components/stitch/v2/a18/a18-contract', () => ({
  createA18Telemetry: vi.fn().mockReturnValue({}),
}));
vi.mock('@/seed/db/client', () => ({ getD1: mocks.getD1 }));
vi.mock('@/tree/crypto/encrypt-secret', () => ({ decryptSecret: mocks.decryptSecret }));
vi.mock('@/land/payouts/mass/single-payout', () => ({
  sendSinglePayout: mocks.sendSinglePayout,
  sleep: vi.fn().mockResolvedValue(undefined),
  RATE_LIMIT_MS: 0,
}));
vi.mock('@/land/payouts/mass/batch-payout-helpers', () => ({
  markBatchFailedAndLog: mocks.markBatchFailedAndLog,
}));

import { checkAdminAccess } from '@/app/(app)/dashboard/admin/sop-reviews/modules/types';
import { GET as getRevenueUnified } from '@/app/api/analytics/revenue-unified/route';
import { assertAuditVaultAccess } from '@/land/admin/enterprise-audit-auth';
import { assertEnterpriseSsoAccess } from '@/land/admin/sso/auth-guard';
import { assertVaultAccess } from '@/land/admin/vault-actions/auth-guard';
import { loadWhiteLabelData } from '@/app/[locale]/(app)/settings/white-label/components/data-loader';
import BareAdminUnitEconomicsPage from '@/app/(app)/admin/unit-economics/page';
import LocalizedAdminUnitEconomicsPage from '@/app/[locale]/(admin)/admin/unit-economics/page';
import { queueBatch } from '@/land/payouts/mass/batch-payout';

function makeMockD1(firstResult: unknown = null) {
  return {
    prepare: vi.fn().mockReturnValue({
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue(firstResult),
        run: vi.fn().mockResolvedValue({ meta: { changes: 1 } }),
      }),
    }),
  } as unknown as D1Database;
}

describe('P0 residual authorization guards & payout fail-closed coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('checkAdminAccess enforces DB-backed isUserAdminWithRole', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u1', email: 'u1@example.com', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: false, dbRole: 'user' });
    expect(await checkAdminAccess()).toEqual({ hasAccess: false, isAdmin: false, userId: 'u1' });

    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u2', email: 'u2@example.com', role: 'admin' });
    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: true, dbRole: 'admin' });
    expect(await checkAdminAccess()).toEqual({ hasAccess: true, isAdmin: true, userId: 'u2' });
  });

  it('GET /api/analytics/revenue-unified denies non-admin and allows platform admin', async () => {
    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u1', email: 'u1@example.com' });
    mocks.checkAdmin.mockResolvedValueOnce(false);
    const denied = await getRevenueUnified(new NextRequest('http://localhost/api/analytics/revenue-unified'));
    expect(denied.status).toBe(403);

    mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u2', email: 'u2@example.com' });
    mocks.checkAdmin.mockResolvedValueOnce(true);
    mocks.fetchUnifiedRevenue.mockResolvedValueOnce({ totalUsd: 100, days: 30, series: [] });
    const allowed = await getRevenueUnified(new NextRequest('http://localhost/api/analytics/revenue-unified'));
    expect(allowed.status).toBe(200);
  });

  it('assertAuditVaultAccess, assertEnterpriseSsoAccess, and assertVaultAccess reject session-only admin role', async () => {
    const db = makeMockD1(null);
    const fakeSessionAdmin = { id: 'u-spoof', email: 's@example.com', role: 'admin' };

    mocks.getCurrentUser.mockResolvedValue(fakeSessionAdmin);
    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    expect((await assertAuditVaultAccess(db)).ok).toBe(false);
    expect((await assertEnterpriseSsoAccess(db, 'org-other')).ok).toBe(false);
    expect((await assertVaultAccess(db)).ok).toBe(false);

    mocks.isUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    expect((await assertAuditVaultAccess(db)).ok).toBe(true);
    expect((await assertEnterpriseSsoAccess(db, 'org-other')).ok).toBe(true);
    expect((await assertVaultAccess(db)).ok).toBe(true);
  });

  it('loadWhiteLabelData ignores session user.role and honors DB admin or MASTER/ENTERPRISE tier', async () => {
    const user = { id: 'u1', email: 'u1@example.com', role: 'admin' } as never;
    mocks.resolveOrgId.mockResolvedValue('org-1');
    mocks.listCustomDomainsByOrg.mockResolvedValue([]);
    mocks.getOrgBranding.mockResolvedValue(null);

    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: false, dbRole: 'user' });
    mocks.getUserTier.mockResolvedValueOnce('BASIC');
    const basicRes = await loadWhiteLabelData(user, null);
    expect(basicRes.isMasterOrEnterprise).toBe(false);

    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: true, dbRole: 'admin' });
    mocks.getUserTier.mockResolvedValueOnce('BASIC');
    const adminRes = await loadWhiteLabelData(user, null);
    expect(adminRes.isMasterOrEnterprise).toBe(true);
  });

  it('Bare and Localized AdminUnitEconomicsPage redirect non-admin and render for DB admin', async () => {
    const fakeAdmin = { id: 'u1', email: 'u1@example.com', role: 'admin' };
    mocks.getCurrentUser.mockResolvedValue(fakeAdmin);
    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: false, dbRole: 'user' });
    await expect(BareAdminUnitEconomicsPage()).rejects.toThrow('NEXT_REDIRECT:/en/dashboard?error=admin_required');

    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: false, dbRole: 'user' });
    await expect(
      LocalizedAdminUnitEconomicsPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/dashboard?error=admin_required');

    mocks.getUnitEconomicsSummary.mockResolvedValue({
      grossMarginPct: 70,
      totalRevenueUsd: 100,
      totalCogsUsd: 30,
      days: 30,
      dataSource: 'live_d1',
    });
    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: true, dbRole: 'admin' });
    expect(await BareAdminUnitEconomicsPage()).toBeDefined();

    mocks.isUserAdminWithRole.mockResolvedValueOnce({ isAdmin: true, dbRole: 'admin' });
    expect(await LocalizedAdminUnitEconomicsPage({ params: Promise.resolve({ locale: 'en' }) })).toBeDefined();
  });

  it('queueBatch succeeds with configured NOWPAYMENTS_API_KEY and fails closed on provider error', async () => {
    const prevKey = process.env.NOWPAYMENTS_API_KEY;
    process.env.NOWPAYMENTS_API_KEY = 'test-np-key';
    mocks.getD1.mockResolvedValue(makeMockD1(null));
    mocks.decryptSecret.mockResolvedValue('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t');
    mocks.sendSinglePayout.mockResolvedValueOnce('ext_np_999');

    const ok = await queueBatch({
      batchId: 'b-ok',
      affiliateId: 'aff-1',
      network: 'TRC20',
      totalCents: 5000,
      recipientAddrEncrypted: 'enc',
    });
    expect(ok.externalPaymentId).toBe('ext_np_999');

    mocks.sendSinglePayout.mockRejectedValueOnce(new Error('Provider 503'));
    await expect(
      queueBatch({
        batchId: 'b-err',
        affiliateId: 'aff-1',
        network: 'TRC20',
        totalCents: 5000,
        recipientAddrEncrypted: 'enc',
      }),
    ).rejects.toThrow('Provider 503');
    expect(mocks.markBatchFailedAndLog).toHaveBeenCalledTimes(1);

    if (prevKey) process.env.NOWPAYMENTS_API_KEY = prevKey;
    else delete process.env.NOWPAYMENTS_API_KEY;
  });
});
