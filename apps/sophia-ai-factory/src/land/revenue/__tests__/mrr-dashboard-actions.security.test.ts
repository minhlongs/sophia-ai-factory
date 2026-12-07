/**
 * MRR Dashboard Server Actions — Security & Authorization Regression Tests
 *
 * Proves that platform-wide MRR read/write Server Actions fail closed for
 * unauthenticated callers, non-admin tenants, invalid inputs, and DB errors.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetCurrentUser = vi.fn();
const mockIsUserAdminWithRole = vi.fn();
const mockGetD1 = vi.fn();
const mockGetHistory = vi.fn();
const mockSaveSnapshot = vi.fn();
const mockQueryCohort = vi.fn();
const mockGetLatestSnapshot = vi.fn();
const mockAggregateRealtime = vi.fn();

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (user: unknown) => mockIsUserAdminWithRole(user),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/tree/revenue/mrr-consolidation-engine', () => ({
  getLatestUnifiedRevenueSnapshot: (...args: unknown[]) => mockGetLatestSnapshot(...args),
  aggregateRealtimeMrrFromD1: (...args: unknown[]) => mockAggregateRealtime(...args),
  consolidateMrrChannels: () => ({ progress: { currentMrrCents: 1000 } }),
  getUnifiedRevenueSnapshotsHistory: (...args: unknown[]) => mockGetHistory(...args),
  saveUnifiedRevenueSnapshot: (...args: unknown[]) => mockSaveSnapshot(...args),
}));

vi.mock('@/tree/revenue/cohort-retention-calculator', () => ({
  queryCohortMatrix: (...args: unknown[]) => mockQueryCohort(...args),
}));

import {
  getUnifiedMrrOverviewAction,
  getMrrTrendSnapshotsAction,
  getCohortRetentionMatrixAction,
  recordUnifiedRevenueSnapshotAction,
} from '../mrr-dashboard-actions';

const VALID_SNAPSHOT_INPUT = {
  periodMonth: '2026-12',
  directSalesCents: 10000,
  affiliateSalesCents: 25000,
  contentSeoCents: 0,
  enterpriseDealsCents: 50000,
  activeCustomersCount: 15,
};

describe('MRR Dashboard Server Actions — Auth & Validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetD1.mockResolvedValue({ prepare: vi.fn() });
  });

  it('rejects unauthenticated callers on all 4 actions', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const r1 = await getUnifiedMrrOverviewAction();
    const r2 = await getMrrTrendSnapshotsAction(6);
    const r3 = await getCohortRetentionMatrixAction(6);
    const r4 = await recordUnifiedRevenueSnapshotAction(VALID_SNAPSHOT_INPUT);

    for (const res of [r1, r2, r3, r4]) {
      expect(res.success).toBe(false);
      expect(res.error).toContain('UNAUTHORIZED');
    }
    expect(mockSaveSnapshot).not.toHaveBeenCalled();
  });

  it('rejects authenticated non-admin tenants on all 4 actions (fails closed)', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'tenant-basic-1', email: 'basic@example.com' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });

    const r1 = await getUnifiedMrrOverviewAction();
    const r2 = await getMrrTrendSnapshotsAction(12);
    const r3 = await getCohortRetentionMatrixAction(12);
    const r4 = await recordUnifiedRevenueSnapshotAction(VALID_SNAPSHOT_INPUT);

    for (const res of [r1, r2, r3, r4]) {
      expect(res.success).toBe(false);
      expect(res.error).toContain('FORBIDDEN');
    }
    expect(mockGetHistory).not.toHaveBeenCalled();
    expect(mockQueryCohort).not.toHaveBeenCalled();
    expect(mockSaveSnapshot).not.toHaveBeenCalled();
  });

  it('validates input bounds and rejects malformed payloads even for admins', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'admin-1', email: 'admin@example.com' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });

    const badLimit = await getMrrTrendSnapshotsAction(999);
    expect(badLimit.success).toBe(false);
    expect(badLimit.error).toContain('INVALID_INPUT');

    const badMonths = await getCohortRetentionMatrixAction(0);
    expect(badMonths.success).toBe(false);
    expect(badMonths.error).toContain('INVALID_INPUT');

    const badSnapshot = await recordUnifiedRevenueSnapshotAction({
      ...VALID_SNAPSHOT_INPUT,
      periodMonth: 'not-a-month',
      directSalesCents: -500,
    });
    expect(badSnapshot.success).toBe(false);
    expect(badSnapshot.error).toContain('INVALID_INPUT');
    expect(mockSaveSnapshot).not.toHaveBeenCalled();
  });

  it('allows DB-verified admin with valid payload and sanitizes internal DB errors', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'admin-1', email: 'admin@example.com' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    mockSaveSnapshot.mockResolvedValue({ id: 'snap-1', periodMonth: '2026-12' });

    const ok = await recordUnifiedRevenueSnapshotAction(VALID_SNAPSHOT_INPUT);
    expect(ok.success).toBe(true);
    expect(mockSaveSnapshot).toHaveBeenCalledTimes(1);

    mockGetHistory.mockRejectedValue(new Error('D1_ERROR: no such column: secret_col'));
    const failed = await getMrrTrendSnapshotsAction(12);
    expect(failed.success).toBe(false);
    expect(failed.error).toBe('INTERNAL_ERROR');
  });
});
