import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@/seed/db/client';

const mockRecoverExpiredLeases = vi.fn();
const mockGetTenantsActiveRenderCounts = vi.fn();
const mockGetTenantConcurrencyLimit = vi.fn();
const mockFetchLaneCandidates = vi.fn();
const mockTryAtomicLeaseCandidate = vi.fn();

vi.mock('../lease-recovery', () => ({
  recoverExpiredLeases: (...args: unknown[]) => mockRecoverExpiredLeases(...args),
}));

vi.mock('../tenant-concurrency', () => ({
  getTenantsActiveRenderCounts: (...args: unknown[]) => mockGetTenantsActiveRenderCounts(...args),
  getTenantConcurrencyLimit: (...args: unknown[]) => mockGetTenantConcurrencyLimit(...args),
}));

vi.mock('../lease-candidate-sql', () => ({
  fetchLaneCandidates: (...args: unknown[]) => mockFetchLaneCandidates(...args),
  tryAtomicLeaseCandidate: (...args: unknown[]) => mockTryAtomicLeaseCandidate(...args),
}));

import { leaseNextJob } from '../lease-service';

const mockDb = {} as unknown as D1Database;

describe('leaseNextJob', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRecoverExpiredLeases.mockResolvedValue(0);
    mockGetTenantConcurrencyLimit.mockReturnValue(2);
  });

  it('rejects invalid or blank orgId with TENANT_REQUIRED', async () => {
    const res = await leaseNextJob(mockDb, 'worker_1', '   ');
    expect(res).toEqual({ leased: false, reason: 'TENANT_REQUIRED' });
    expect(mockRecoverExpiredLeases).not.toHaveBeenCalled();
  });

  it('returns NO_JOBS when neither lane has candidates', async () => {
    mockFetchLaneCandidates.mockResolvedValue([]);
    const res = await leaseNextJob(mockDb, 'worker_1', 'org_1', 0, 'standard');
    expect(res).toEqual({ leased: false, reason: 'NO_JOBS' });
    expect(mockFetchLaneCandidates).toHaveBeenNthCalledWith(1, mockDb, 'standard', expect.any(Number), 'org_1');
    expect(mockFetchLaneCandidates).toHaveBeenNthCalledWith(2, mockDb, 'priority', expect.any(Number), 'org_1');
  });

  it('returns TENANT_CONCURRENCY_LIMIT when all candidates are throttled', async () => {
    mockFetchLaneCandidates
      .mockResolvedValueOnce([{ id: 'j1', org_id: 'org_1', tier: 'BASIC', priority_score: 10 }])
      .mockResolvedValueOnce([]);
    mockGetTenantsActiveRenderCounts.mockResolvedValue(new Map([['org_1', 2]]));

    const res = await leaseNextJob(mockDb, 'worker_1', 'org_1');
    expect(res).toEqual({ leased: false, reason: 'TENANT_CONCURRENCY_LIMIT' });
  });

  it('leases the first available candidate after skipping throttled or raced candidates', async () => {
    const leasedJob = { id: 'j2', orgId: 'org_1', status: 'rendering' };
    mockFetchLaneCandidates.mockResolvedValueOnce([
      { id: 'j1', org_id: 'org_1', tier: 'PRO', priority_score: 20 },
      { id: 'j2', org_id: 'org_1', tier: 'PRO', priority_score: 15 },
    ]);
    mockGetTenantsActiveRenderCounts.mockResolvedValue(new Map([['org_1', 0]]));
    mockTryAtomicLeaseCandidate
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(leasedJob);

    const res = await leaseNextJob(mockDb, 'worker_1', 'org_1', 90, 'priority');
    expect(res).toEqual({ leased: true, job: leasedJob });
    expect(mockTryAtomicLeaseCandidate).toHaveBeenCalledTimes(2);
  });
});
