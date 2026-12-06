/**
 * Video Job Tenant Isolation Security Test Matrix
 *
 * Covers:
 * - Same-tenant authorized status/cancel/metrics/lease
 * - Cross-tenant status/cancel/metrics/lease denied
 * - Missing tenant denied (before data access)
 * - "all" and "*" wildcard bypass denied
 * - Unauthorized cancellation performs no mutation
 *
 * @vitest-environment node
 */

import { describe, it, expect, beforeEach } from 'vitest';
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
    db = createTestD1();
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

  it.each(['', '   ', 'all', 'ALL', ' * ', '*'])('rejects missing or wildcard tenant %j across all operations', async (badTenant) => {
    const job = await enqueueJob(db, {
      orgId: TENANT_A,
      tier: 'enterprise',
      payload: { title: 'Protected' },
    });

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

    // Original job remains untouched
    const intact = await getJobById(db, job.id, TENANT_A);
    expect(intact?.status).toBe('queued');
  });
});
