import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { reconcileStuckPublishingJobs } from '../publish-reconciler';

interface StuckRow {
  id: string;
  tenant_id: string;
  channel_id: string;
  provider: string;
  status: string;
  external_post_id: string | null;
  claim_token: string | null;
}

function makeFakeD1(opts: {
  staleRows: StuckRow[];
  resultsByJob?: Record<string, { id: string }>;
  pendingLedgerKeys?: Set<string>;
}) {
  const executedUpdates: Array<{ sql: string; args: unknown[] }> = [];

  const prepare = vi.fn((sql: string) => ({
    bind: (...args: unknown[]) => ({
      all: async () => ({ results: opts.staleRows }),
      first: async () => {
        if (sql.includes('FROM publishing_results')) {
          const jobId = String(args[0]);
          return opts.resultsByJob?.[jobId] ?? null;
        }
        if (sql.includes('FROM publish_ledger')) {
          const key = `${args[0]}:${args[1]}:${args[2]}`;
          return opts.pendingLedgerKeys?.has(key) ? { idempotency_key: key } : null;
        }
        return null;
      },
      run: async () => {
        executedUpdates.push({ sql, args });
        return { meta: { changes: 1 } };
      },
    }),
  }));

  return {
    db: { prepare } as unknown as D1Database,
    executedUpdates,
  };
}

describe('reconcileStuckPublishingJobs', () => {
  it('converges stale rows via 3-way CAS and skips pending approval leases', async () => {
    const { db, executedUpdates } = makeFakeD1({
      staleRows: [
        {
          id: 'job_live',
          tenant_id: 't1',
          channel_id: 'c1',
          provider: 'youtube',
          status: 'processing',
          external_post_id: 'yt_1',
          claim_token: 'run_1',
        },
        {
          id: 'job_pending_approval',
          tenant_id: 't1',
          channel_id: 'c2',
          provider: 'youtube',
          status: 'uploading',
          external_post_id: null,
          claim_token: 'run_2',
        },
        {
          id: 'job_quarantine',
          tenant_id: 't1',
          channel_id: 'c3',
          provider: 'tiktok',
          status: 'processing',
          external_post_id: 'tt_9',
          claim_token: 'run_3',
        },
        {
          id: 'job_retry_safe',
          tenant_id: 't1',
          channel_id: 'c4',
          provider: 'youtube',
          status: 'uploading',
          external_post_id: null,
          claim_token: 'run_4',
        },
      ],
      resultsByJob: { job_live: { id: 'res_1' } },
      pendingLedgerKeys: new Set(['t1:c2:youtube']),
    });

    const summary = await reconcileStuckPublishingJobs(db, { nowSec: 5000, staleClaimTtlSec: 900, limit: 50 });

    expect(summary).toEqual({
      inspected: 4,
      reconciledLive: 1,
      quarantined: 1,
      resetRetrySafe: 1,
      skippedPendingApproval: 1,
    });
    expect(executedUpdates).toHaveLength(3);
    expect(executedUpdates[0].sql).toContain("reconciliation_state = 'reconciled_live'");
    expect(executedUpdates[1].sql).toContain("reconciliation_state = 'reconciliation_required'");
    expect(executedUpdates[2].sql).toContain("reconciliation_state = 'reconciled_retry_safe'");
  });
});
