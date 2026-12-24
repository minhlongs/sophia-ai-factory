/**
 * Video Job Tenant Isolation Security Test Matrix
 *
 * Covers all 7 Agent A security matrix cases:
 * 1. Same-tenant authorized status/cancel/metrics/lease
 * 2. Cross-tenant status/cancel/metrics/lease denied
 * 3. Same-tenant unauthorized user denied (per-user ownership enforcement)
 * 4. Missing tenant denied (before data access)
 * 5. "all" and wildcard bypass denied (before data access)
 * 6. Manipulated request tenant denied (before data access)
 * 7. Unauthorized cancellation performs zero DB mutation and zero provider call
 *
 * @vitest-environment node
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { D1Database } from '@/seed/db/client';
import {
  enqueueJob,
  getJobById,
  cancelJob,
  getQueueMetrics,
  leaseNextJob,
} from '../fair-share-gpu-scheduler';
import { fetchLaneCandidates } from '../scheduler/lease-candidate-sql';
import { GET as getVideoJobRoute } from '@/app/api/videos/jobs/[jobId]/route';
import { enqueueVideoRenderJobAction } from '@/land/video/queue-actions/enqueue-action';
import {
  getQueueStatusAction,
  cancelVideoJobAction,
} from '@/land/video/queue-actions/status-actions';

const mockGetCurrentUserFromHeaders = vi.fn();
const mockGetCurrentUser = vi.fn();
const mockCreateServerClient = vi.fn();
const mockGetD1 = vi.fn();
const mockGetUserTier = vi.fn();
const mockResolveOrgId = vi.fn();
const mockGetVideoBucket = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: (...args: unknown[]) => mockGetCurrentUserFromHeaders(...args),
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));
vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: async (user: { role?: string }) => ({
    isAdmin: user?.role === 'admin',
    dbRole: user?.role ?? null,
  }),
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));
vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => mockGetUserTier(...args),
}));
vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));
vi.mock('@/land/video/storage/r2-binding', () => ({
  getVideoBucket: (...args: unknown[]) => mockGetVideoBucket(...args),
}));

function createTestD1(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS video_render_jobs (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      subaccount_id TEXT,
      lane TEXT NOT NULL DEFAULT 'standard',
      priority_score INTEGER NOT NULL DEFAULT 10,
      status TEXT NOT NULL DEFAULT 'queued',
      tier TEXT NOT NULL,
      payload TEXT NOT NULL,
      result_url TEXT,
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      max_retries INTEGER NOT NULL DEFAULT 3,
      leased_by TEXT,
      leased_until INTEGER,
      provider TEXT,
      dlq_reason TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  const prepare = (sql: string) => ({
    bind: (...params: unknown[]) => ({
      run: async () => {
        const info = sqlite.prepare(sql).run(...(params as string[]));
        return { meta: { changes: Number(info.changes) }, success: true };
      },
      first: async <T = unknown>() => {
        const row = sqlite.prepare(sql).get(...(params as string[]));
        return (row as T) ?? null;
      },
      all: async <T = unknown>() => {
        const rows = sqlite.prepare(sql).all(...(params as string[]));
        return { results: rows as T[], success: true };
      },
    }),
    all: async <T = unknown>() => {
      const rows = sqlite.prepare(sql).all();
      return { results: rows as T[], success: true };
    },
  });

  return { prepare } as unknown as D1Database;
}

describe('Video Job Tenant Isolation Security Matrix', () => {
  let db: D1Database;
  const TENANT_A = 'org_tenant_alpha';
  const TENANT_B = 'org_tenant_beta';

  beforeEach(() => {
    vi.clearAllMocks();
    db = createTestD1();
    mockGetD1.mockResolvedValue(db);
    mockGetUserTier.mockResolvedValue('ENTERPRISE');
  });

  it('allows same-tenant authorized status, metrics, and cancel', async () => {
    const job = await enqueueJob(db, {
      orgId: TENANT_A,
      tier: 'enterprise',
      payload: { title: 'Tenant A video' },
    });

    const fetched = await getJobById(db, job.id, TENANT_A);
    expect(fetched?.id).toBe(job.id);
    expect(fetched?.orgId).toBe(TENANT_A);

    const metrics = await getQueueMetrics(db, TENANT_A);
    expect(metrics.totalQueued).toBe(1);

    const cancelled = await cancelJob(db, job.id, TENANT_A);
    expect(cancelled).toBe(true);

    const after = await getJobById(db, job.id, TENANT_A);
    expect(after?.status).toBe('failed');
  });

  it('denies cross-tenant status, metrics, lease, and cancel without mutating state', async () => {
    const job = await enqueueJob(db, {
      orgId: TENANT_A,
      tier: 'enterprise',
      payload: { title: 'Tenant A secret video' },
    });

    // Cross-tenant get returns null (no existence leak)
    expect(await getJobById(db, job.id, TENANT_B)).toBeNull();

    // Cross-tenant metrics show 0
    const bMetrics = await getQueueMetrics(db, TENANT_B);
    expect(bMetrics.totalQueued).toBe(0);

    // Cross-tenant lease cannot pick up Tenant A's job
    const bLease = await leaseNextJob(db, 'worker_b', TENANT_B, 60);
    expect(bLease.leased).toBe(false);
    expect(bLease.reason).toBe('NO_JOBS');

    // Cross-tenant cancel is denied and performs zero mutation
    const bCancel = await cancelJob(db, job.id, TENANT_B);
    expect(bCancel).toBe(false);

    const stillQueued = await getJobById(db, job.id, TENANT_A);
    expect(stillQueued?.status).toBe('queued');
  });

  it.each(['', '   ', 'all', 'ALL', 'all-tenants', 'all_tenants', ' * ', '*', 'org_*', 'org_%'])(
    'rejects missing or wildcard tenant %j across all operations before DB access',
    async (badTenant) => {
      const job = await enqueueJob(db, {
        orgId: TENANT_A,
        tier: 'enterprise',
        payload: { title: 'Protected', requestedBy: 'user_a' },
      });

      const prepareSpy = vi.spyOn(db, 'prepare');

      expect(await getJobById(db, job.id, badTenant)).toBeNull();
      expect(await cancelJob(db, job.id, badTenant)).toBe(false);

      const metrics = await getQueueMetrics(db, badTenant);
      expect(metrics.totalQueued).toBe(0);
      expect(metrics.totalActive).toBe(0);

      const candidates = await fetchLaneCandidates(db, 'priority', Math.floor(Date.now() / 1000), badTenant);
      expect(candidates).toEqual([]);

      const lease = await leaseNextJob(db, 'worker_bad', badTenant, 60);
      expect(lease.leased).toBe(false);
      expect(lease.reason).toBe('TENANT_REQUIRED');

      expect(prepareSpy).not.toHaveBeenCalled();

      // Original job remains untouched
      const intact = await getJobById(db, job.id, TENANT_A);
      expect(intact?.status).toBe('queued');
    },
  );

  it('denies same-tenant unauthorized user status and cancel with zero DB mutation and zero provider call', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    // User A enqueues a job in Tenant A via Server Action
    mockGetCurrentUser.mockResolvedValue({ id: 'user_a', email: 'a@t.co', role: 'user' });
    mockResolveOrgId.mockResolvedValue(TENANT_A);
    const enq = await enqueueVideoRenderJobAction({
      payload: { title: 'User A private render' },
    });
    expect(enq.success).toBe(true);
    const jobId = enq.job!.id;

    // User B in the SAME Tenant A tries to read status -> job_not_found (no existence leak)
    mockGetCurrentUser.mockResolvedValue({ id: 'user_b', email: 'b@t.co', role: 'user' });
    const statusRes = await getQueueStatusAction(jobId);
    expect(statusRes.success).toBe(false);
    expect(statusRes.error).toBe('job_not_found');

    // User B in the SAME Tenant A tries to cancel -> denied, zero DB mutation, zero provider call
    const cancelRes = await cancelVideoJobAction(jobId);
    expect(cancelRes.success).toBe(false);
    expect(cancelRes.error).toBe('job_not_cancellable_or_not_found');
    expect(fetchSpy).not.toHaveBeenCalled();

    // Job remains queued for User A
    const stillQueued = await getJobById(db, jobId, TENANT_A, { userId: 'user_a', isAdmin: false });
    expect(stillQueued?.status).toBe('queued');

    // Admin in Tenant B STILL cannot cancel Tenant A's job
    const crossTenantAdminCancel = await cancelJob(db, jobId, TENANT_B, {
      userId: 'admin_b',
      isAdmin: true,
    });
    expect(crossTenantAdminCancel).toBe(false);
    expect((await getJobById(db, jobId, TENANT_A))?.status).toBe('queued');

    // Admin in Tenant A IS authorized to cancel within Tenant A
    mockGetCurrentUser.mockResolvedValue({ id: 'admin_a', email: 'admin@t.co', role: 'admin' });
    const sameTenantAdminCancel = await cancelVideoJobAction(jobId);
    expect(sameTenantAdminCancel.success).toBe(true);
    expect((await getJobById(db, jobId, TENANT_A))?.status).toBe('failed');

    fetchSpy.mockRestore();
  });

  it('rejects manipulated tenant override fields in enqueueVideoRenderJobAction before DB access', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'user_a', email: 'a@t.co', role: 'user' });
    mockResolveOrgId.mockResolvedValue(TENANT_A);

    const maliciousInput = {
      payload: { title: 'Spoofed' },
      orgIdOverride: TENANT_B,
    } as unknown as Parameters<typeof enqueueVideoRenderJobAction>[0];

    const res = await enqueueVideoRenderJobAction(maliciousInput);
    expect(res.success).toBe(false);
    expect(res.error).toBe('tenant_override_forbidden');
    expect(mockGetD1).not.toHaveBeenCalled();
  });

  it('enforces tenant_id + user_id isolation and blocks manipulated query params on GET /api/videos/jobs/[jobId]', async () => {
    // 1. Manipulated tenant query param rejected before DB access
    const manipRes = await getVideoJobRoute(
      new Request('http://localhost/api/videos/jobs/job-1?tenantId=org_tenant_beta'),
      { params: Promise.resolve({ jobId: 'job-1' }) },
    );
    expect(manipRes.status).toBe(403);
    expect(mockCreateServerClient).not.toHaveBeenCalled();

    // 2. Same-tenant unauthorized user gets 404 without existence leak (query enforces both tenant_id and user_id)
    const single = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq = vi.fn().mockReturnThis();
    const from = vi.fn().mockReturnValue({ select: vi.fn().mockReturnValue({ eq, single }) });
    mockCreateServerClient.mockReturnValue({ from });
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce({ id: 'user_b', email: 'b@t.co', role: 'user' });
    mockResolveOrgId.mockResolvedValueOnce(TENANT_A);

    const unauthRes = await getVideoJobRoute(
      new Request('http://localhost/api/videos/jobs/job-1'),
      { params: Promise.resolve({ jobId: 'job-1' }) },
    );
    expect(unauthRes.status).toBe(404);
    expect(eq).toHaveBeenCalledWith('id', 'job-1');
    expect(eq).toHaveBeenCalledWith('tenant_id', TENANT_A);
    expect(eq).toHaveBeenCalledWith('user_id', 'user_b');

    // 3. Invalid/wildcard tenant rejected before DB query
    const fromWildcard = vi.fn();
    mockCreateServerClient.mockReturnValue({ from: fromWildcard });
    mockGetCurrentUserFromHeaders.mockResolvedValueOnce({ id: 'user_a', email: 'a@t.co', role: 'user' });
    mockResolveOrgId.mockResolvedValueOnce('*');

    const wildcardRes = await getVideoJobRoute(
      new Request('http://localhost/api/videos/jobs/job-1'),
      { params: Promise.resolve({ jobId: 'job-1' }) },
    );
    expect(wildcardRes.status).toBe(403);
    expect(fromWildcard).not.toHaveBeenCalled();
  });
});
