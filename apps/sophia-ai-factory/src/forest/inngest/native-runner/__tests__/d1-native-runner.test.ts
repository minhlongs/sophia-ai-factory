/**
 * Cloudflare-Native D1 Durable Step Runner — Real SQLite D1 Integration Tests.
 *
 * Verifies:
 * 1. `step.run` memoization (zero duplicate paid provider calls across replays)
 * 2. `step.sleep` yield/wake lifecycle with lease release
 * 3. Atomic CAS lease exclusion + stale-lease reclaim
 * 4. `step.sendEvent` deterministic child enqueue + immediate chaining (dispatch -> render -> publish)
 * 5. Retry backoff and terminal failure after MAX_WORKFLOW_ATTEMPTS
 * 6. Duration string parsing (`parseDurableSleepMs`)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { enqueueDurableWorkflow } from '@/seed/workflows/durable-workflow-queue';
import { parseDurableSleepMs } from '@/seed/workflows/durable-workflow-types';
import {
  advanceDueDurableWorkflows,
  advanceTenantDurableWorkflows,
  executeSingleDurableWorkflow,
  isNonRetriableWorkflowError,
  MAX_WORKFLOW_ATTEMPTS,
} from '../index';

const MIGRATION_0542_SQL = readFileSync(
  resolve(process.cwd(), 'migrations/0542_opc_durable_workflows.sql'),
  'utf8',
);

async function createTestD1(): Promise<D1Database> {
  const db = createFakeD1();
  const stripped = MIGRATION_0542_SQL.replace(/^\s*--.*$/gm, '');
  const statements = stripped
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const sql of statements) {
    await db.prepare(sql).run();
  }
  return db as unknown as D1Database;
}

describe('parseDurableSleepMs', () => {
  it('parses ms, s, m, h, d, numbers, and falls back safely', () => {
    expect(parseDurableSleepMs('500ms')).toBe(500);
    expect(parseDurableSleepMs('15s')).toBe(15_000);
    expect(parseDurableSleepMs('45s')).toBe(45_000);
    expect(parseDurableSleepMs('2m')).toBe(120_000);
    expect(parseDurableSleepMs('1h')).toBe(3_600_000);
    expect(parseDurableSleepMs('1d')).toBe(86_400_000);
    expect(parseDurableSleepMs(2500)).toBe(2500);
    expect(parseDurableSleepMs('invalid')).toBe(15_000);
  });
});

describe('Cloudflare-Native D1 Durable Step Runner', () => {
  let db: D1Database;

  beforeEach(async () => {
    db = await createTestD1();
  });

  it('memoizes step.run and yields/resumes step.sleep with zero duplicate provider calls', async () => {
    let clock = 1_700_000_000_000;
    const providerSubmit = vi.fn().mockResolvedValue({ jobId: 'fal_job_1' });
    const providerPoll = vi.fn().mockResolvedValue({ status: 'completed', url: 'https://v3.fal.media/out.mp4' });
    const voidSideEffect = vi.fn().mockResolvedValue(undefined);

    await enqueueDurableWorkflow(db, {
      id: 'render:run_1',
      tenantId: 'tenant_user_1',
      workflowName: 'execution-render-worker',
      eventData: { tenantId: 'tenant_user_1', runId: 'run_1' },
      nowMs: clock,
    });

    const renderHandler = async ({ step }: Parameters<typeof executeSingleDurableWorkflow>[2] extends never ? never : { event: { data: unknown }; step: { run: <T>(id: string, fn: () => Promise<T>) => Promise<T>; sleep: (id: string, d: string | number) => Promise<void>; sendEvent: (id: string, e: { name: string; data: Record<string, unknown> }) => Promise<unknown> } }) => {
      const submitted = await step.run<{ jobId: string }>('submit-provider', () => providerSubmit());
      await step.run('void-step', () => voidSideEffect());
      await step.sleep('await-render-1', '15s');
      const polled = await step.run('poll-provider', () => providerPoll(submitted.jobId));
      return polled;
    };

    // Tick 1: runs submit + void-step, then yields on sleep('15s')
    const tick1 = await advanceTenantDurableWorkflows(db, 'tenant_user_1', {
      now: () => clock,
      handlers: { 'execution-render-worker': renderHandler },
    });
    expect(tick1.processed).toBe(1);
    expect(tick1.sleeping).toBe(1);
    expect(tick1.completed).toBe(0);
    expect(providerSubmit).toHaveBeenCalledTimes(1);
    expect(voidSideEffect).toHaveBeenCalledTimes(1);
    expect(providerPoll).toHaveBeenCalledTimes(0);

    // Tick 2 at +5s: still sleeping, nothing due yet
    clock += 5_000;
    const tick2 = await advanceTenantDurableWorkflows(db, 'tenant_user_1', {
      now: () => clock,
      handlers: { 'execution-render-worker': renderHandler },
    });
    expect(tick2.processed).toBe(0);
    expect(providerSubmit).toHaveBeenCalledTimes(1);

    // Tick 3 at +16s: wakes up, replays submit & void-step from D1 cache (0 duplicate calls!), runs poll, completes!
    clock += 11_000;
    const tick3 = await advanceTenantDurableWorkflows(db, 'tenant_user_1', {
      now: () => clock,
      handlers: { 'execution-render-worker': renderHandler },
    });
    expect(tick3.processed).toBe(1);
    expect(tick3.completed).toBe(1);
    expect(providerSubmit).toHaveBeenCalledTimes(1);
    expect(voidSideEffect).toHaveBeenCalledTimes(1);
    expect(providerPoll).toHaveBeenCalledTimes(1);
    expect(providerPoll).toHaveBeenCalledWith('fal_job_1');

    const row = await db
      .prepare('SELECT status, locked_until_ms FROM opc_durable_workflows WHERE id = ?')
      .bind('render:run_1')
      .first<{ status: string; locked_until_ms: number }>();
    expect(row?.status).toBe('completed');
    expect(row?.locked_until_ms).toBe(0);
  });

  it('chains dispatch -> render -> publish via step.sendEvent with zero platform Inngest calls', async () => {
    const clock = 1_700_000_000_000;
    const trace: string[] = [];

    await enqueueDurableWorkflow(db, {
      id: 'dispatch:app_1',
      tenantId: 'tenant_pure_user',
      workflowName: 'niche-video-dispatcher',
      eventData: { tenantId: 'tenant_pure_user', approvalId: 'app_1' },
      nowMs: clock,
    });

    const summary = await advanceDueDurableWorkflows(db, {
      now: () => clock,
      timeBudgetMs: 20_000,
      childChainBudgetMs: 15_000,
      handlers: {
        'niche-video-dispatcher': async ({ step }) => {
          await step.run('dispatch-step', async () => {
            trace.push('dispatch');
            return { runId: 'run_42' };
          });
          await step.sendEvent('request-execution-render', {
            name: 'execution.render.requested',
            data: { tenantId: 'tenant_pure_user', runId: 'run_42' },
          });
        },
        'execution-render-worker': async ({ event, step }) => {
          const { runId } = event.data as { runId: string };
          await step.run('render-step', async () => {
            trace.push(`render:${runId}`);
            return { ok: true };
          });
          await step.sendEvent('request-execution-publish', {
            name: 'execution.publish.requested',
            data: { tenantId: 'tenant_pure_user', runId },
          });
        },
        'execution-publish-worker': async ({ event, step }) => {
          const { runId } = event.data as { runId: string };
          await step.run('publish-step', async () => {
            trace.push(`publish:${runId}`);
            return { state: 'rendered', reason: 'publish_skipped_no_channel' };
          });
        },
      },
    });

    expect(trace).toEqual(['dispatch', 'render:run_42', 'publish:run_42']);
    expect(summary.completed).toBe(3);
    expect(summary.failed).toBe(0);
  });

  it('enforces atomic CAS lease and prevents concurrent execution until lease expires', async () => {
    let clock = 1_700_000_000_000;
    await enqueueDurableWorkflow(db, {
      id: 'dispatch:app_lock',
      tenantId: 'tenant_lock',
      workflowName: 'niche-video-dispatcher',
      eventData: { tenantId: 'tenant_lock' },
      nowMs: clock,
    });

    // Simulate another worker holding a live 90s lease
    await db
      .prepare(
        `UPDATE opc_durable_workflows
            SET status = 'running', locked_until_ms = ?, lock_owner = 'other_worker'
          WHERE id = ?`,
      )
      .bind(clock + 90_000, 'dispatch:app_lock')
      .run();

    const row = await db
      .prepare('SELECT * FROM opc_durable_workflows WHERE id = ?')
      .bind('dispatch:app_lock')
      .first();

    const skipped = await executeSingleDurableWorkflow(db, row as never, {
      now: () => clock,
      handlers: { 'niche-video-dispatcher': async () => ({ ok: true }) },
    });
    expect(skipped.status).toBe('skipped_locked');

    // Advance past 90s lease expiry — reclaim succeeds
    clock += 95_000;
    const reclaimed = await executeSingleDurableWorkflow(db, row as never, {
      now: () => clock,
      handlers: { 'niche-video-dispatcher': async () => ({ ok: true }) },
    });
    expect(reclaimed.status).toBe('completed');
  });

  it('backs off on transient error and marks failed after MAX_WORKFLOW_ATTEMPTS', async () => {
    let clock = 1_700_000_000_000;
    await enqueueDurableWorkflow(db, {
      id: 'render:run_err',
      tenantId: 'tenant_err',
      workflowName: 'execution-render-worker',
      eventData: { tenantId: 'tenant_err', runId: 'run_err' },
      nowMs: clock,
    });

    const failingHandler = async () => {
      throw new Error('Upstream 503');
    };

    for (let attempt = 1; attempt < MAX_WORKFLOW_ATTEMPTS; attempt += 1) {
      const res = await advanceTenantDurableWorkflows(db, 'tenant_err', {
        now: () => clock,
        handlers: { 'execution-render-worker': failingHandler },
      });
      expect(res.sleeping).toBe(1);
      expect(res.failed).toBe(0);
      clock += 65_000;
    }

    const finalRes = await advanceTenantDurableWorkflows(db, 'tenant_err', {
      now: () => clock,
      handlers: { 'execution-render-worker': failingHandler },
    });
    expect(finalRes.failed).toBe(1);
    expect(finalRes.outcomes[0]?.error).toContain('Upstream 503');
  });

  it('keeps attempts=0 across 8 consecutive step.sleep polls and blocks premature wake-up', async () => {
    let clock = 1_700_000_000_000;
    await enqueueDurableWorkflow(db, {
      id: 'render:run_multipoll',
      tenantId: 'tenant_mp',
      workflowName: 'execution-render-worker',
      eventData: { tenantId: 'tenant_mp', runId: 'run_multipoll' },
      nowMs: clock,
    });

    const multiPollHandler = async ({
      step,
    }: {
      event: { data: unknown };
      step: {
        run: <T>(id: string, fn: () => Promise<T>) => Promise<T>;
        sleep: (id: string, d: string | number) => Promise<void>;
        sendEvent: (id: string, e: { name: string; data: Record<string, unknown> }) => Promise<unknown>;
      };
    }) => {
      for (let i = 1; i <= 8; i += 1) {
        await step.sleep(`await-poll-${i}`, '15s');
        await step.run(`check-poll-${i}`, async () => ({ poll: i }));
      }
    };

    for (let i = 1; i <= 8; i += 1) {
      const tick = await advanceTenantDurableWorkflows(db, 'tenant_mp', {
        now: () => clock,
        handlers: { 'execution-render-worker': multiPollHandler },
      });
      expect(tick.sleeping).toBe(1);
      const row = await db
        .prepare('SELECT * FROM opc_durable_workflows WHERE id = ?')
        .bind('render:run_multipoll')
        .first<{ attempts: number; wake_at_ms: number }>();
      expect(row?.attempts).toBe(0);

      // Direct executeSingleDurableWorkflow before wake_at_ms must be skipped (no premature wake-up)
      const premature = await executeSingleDurableWorkflow(db, row as never, {
        now: () => clock + 5_000,
        handlers: { 'execution-render-worker': multiPollHandler },
      });
      expect(premature.status).toBe('skipped_locked');

      clock += 16_000;
    }

    const done = await advanceTenantDurableWorkflows(db, 'tenant_mp', {
      now: () => clock,
      handlers: { 'execution-render-worker': multiPollHandler },
    });
    expect(done.completed).toBe(1);
  });

  it('fast-fails immediately on NonRetriableError and terminal RUN_NOT_RENDER_QUEUED states without burning retries', async () => {
    const nonRetriableErr = new Error('Fatal schema mismatch');
    nonRetriableErr.name = 'NonRetriableError';

    expect(isNonRetriableWorkflowError(nonRetriableErr, nonRetriableErr.message)).toBe(true);
    expect(isNonRetriableWorkflowError(new Error('RUN_NOT_RENDER_QUEUED: failed'), 'RUN_NOT_RENDER_QUEUED: failed')).toBe(true);
    expect(isNonRetriableWorkflowError(new Error('RUN_NOT_RENDER_QUEUED: blocked'), 'RUN_NOT_RENDER_QUEUED: blocked')).toBe(true);
    expect(isNonRetriableWorkflowError(new Error('RUN_NOT_RENDER_QUEUED: rendered'), 'RUN_NOT_RENDER_QUEUED: rendered')).toBe(true);
    expect(isNonRetriableWorkflowError(new Error('RUN_NOT_RENDER_QUEUED: published'), 'RUN_NOT_RENDER_QUEUED: published')).toBe(true);
    expect(isNonRetriableWorkflowError(new Error('Upstream 503'), 'Upstream 503')).toBe(false);
    expect(isNonRetriableWorkflowError(new Error('RUN_NOT_RENDER_QUEUED: pending'), 'RUN_NOT_RENDER_QUEUED: pending')).toBe(false);

    const clock = 1_700_000_000_000;
    await enqueueDurableWorkflow(db, {
      id: 'render:run_nonretriable_err',
      tenantId: 'tenant_fastfail',
      workflowName: 'execution-render-worker',
      eventData: { tenantId: 'tenant_fastfail', runId: 'run_nonretriable_err' },
      nowMs: clock,
    });
    await enqueueDurableWorkflow(db, {
      id: 'render:run_terminal_state',
      tenantId: 'tenant_fastfail',
      workflowName: 'execution-render-worker',
      eventData: { tenantId: 'tenant_fastfail', runId: 'run_terminal_state' },
      nowMs: clock,
    });

    const summary = await advanceTenantDurableWorkflows(db, 'tenant_fastfail', {
      now: () => clock,
      handlers: {
        'execution-render-worker': async ({ event }) => {
          const { runId } = event.data as { runId: string };
          if (runId === 'run_nonretriable_err') {
            throw nonRetriableErr;
          }
          throw new Error('RUN_NOT_RENDER_QUEUED: failed');
        },
      },
    });

    expect(summary.failed).toBe(2);
    expect(summary.sleeping).toBe(0);

    const row1 = await db
      .prepare('SELECT status, attempts, locked_until_ms, lock_owner, last_error FROM opc_durable_workflows WHERE id = ?')
      .bind('render:run_nonretriable_err')
      .first<{ status: string; attempts: number; locked_until_ms: number; lock_owner: string | null; last_error: string }>();
    expect(row1).toEqual({
      status: 'failed',
      attempts: 1,
      locked_until_ms: 0,
      lock_owner: null,
      last_error: 'Fatal schema mismatch',
    });

    const row2 = await db
      .prepare('SELECT status, attempts, locked_until_ms, lock_owner, last_error FROM opc_durable_workflows WHERE id = ?')
      .bind('render:run_terminal_state')
      .first<{ status: string; attempts: number; locked_until_ms: number; lock_owner: string | null; last_error: string }>();
    expect(row2).toEqual({
      status: 'failed',
      attempts: 1,
      locked_until_ms: 0,
      lock_owner: null,
      last_error: 'RUN_NOT_RENDER_QUEUED: failed',
    });
  });
});
