/**
 * Single-Workflow Atomic CAS Executor for the Cloudflare-Native D1 Durable Runner.
 *
 * Acquires a 90s CAS lease on `opc_durable_workflows`, executes the exact shared
 * handler for `niche-video-dispatcher`, `execution-render-worker`, or
 * `execution-publish-worker`, and cleanly handles completion, sleep yields,
 * and retryable backoff without leaking leases.
 *
 * Layer: forest (infrastructure orchestrator)
 * @module forest/inngest/native-runner/workflow-executor
 */

import { logger } from '@/seed/utils/logger-utility';
import type { DurableStepAdapter, DurableWorkflowName, DurableWorkflowRow } from '@/seed/workflows/durable-workflow-types';
import { createD1StepAdapter, WorkflowYieldSleep } from './d1-step-adapter';

export const WORKFLOW_LEASE_MS = 90_000;
export const MAX_WORKFLOW_ATTEMPTS = 6;

const NON_RETRIABLE_RUN_STATE_RE = /^RUN_NOT_RENDER_QUEUED:\s*(failed|blocked|rendered|published)\b/;

export function isNonRetriableWorkflowError(err: unknown, message: string): boolean {
  if (err instanceof Error && err.name === 'NonRetriableError') {
    return true;
  }
  return NON_RETRIABLE_RUN_STATE_RE.test(message);
}

export type WorkflowHandlerFn = (args: {
  event: { data: unknown };
  step: DurableStepAdapter;
}) => Promise<unknown>;

export type WorkflowHandlerRegistry = Readonly<Record<DurableWorkflowName, WorkflowHandlerFn>>;

async function resolveDefaultWorkflowHandler(
  workflowName: DurableWorkflowName,
): Promise<WorkflowHandlerFn | null> {
  if (workflowName === 'niche-video-dispatcher') {
    const mod = await import('../functions/niche-video-dispatcher');
    return mod.runNicheVideoDispatcherHandler;
  }
  if (workflowName === 'execution-render-worker') {
    const mod = await import('../functions/execution-render-worker');
    return mod.runExecutionRenderWorkerHandler;
  }
  if (workflowName === 'execution-publish-worker') {
    const mod = await import('../functions/execution-publish-worker');
    return mod.runExecutionPublishWorkerHandler;
  }
  return null;
}

export interface WorkflowTickOutcome {
  workflowId: string;
  workflowName: DurableWorkflowName;
  status: 'completed' | 'sleeping' | 'failed' | 'skipped_locked';
  wakeAtMs?: number;
  error?: string;
  enqueuedChildren: string[];
}

export interface ExecuteWorkflowOptions {
  handlers?: Partial<WorkflowHandlerRegistry>;
  lockOwner?: string;
  leaseMs?: number;
  now?: () => number;
}

async function acquireWorkflowLease(
  db: D1Database,
  workflowId: string,
  lockOwner: string,
  nowMs: number,
  leaseMs: number,
): Promise<boolean> {
  const res = await db
    .prepare(
      `UPDATE opc_durable_workflows
          SET status = 'running',
              locked_until_ms = ?,
              lock_owner = ?,
              attempts = CASE WHEN status = 'running' THEN attempts + 1 ELSE attempts END,
              updated_at_ms = ?
        WHERE id = ?
          AND status IN ('pending', 'sleeping', 'running')
          AND wake_at_ms <= ?
          AND locked_until_ms <= ?`,
    )
    .bind(nowMs + leaseMs, lockOwner, nowMs, workflowId, nowMs, nowMs)
    .run();
  return (res.meta?.changes ?? 0) === 1;
}

async function markWorkflowCompleted(
  db: D1Database,
  workflowId: string,
  lockOwner: string,
  nowMs: number,
): Promise<void> {
  await db
    .prepare(
      `UPDATE opc_durable_workflows
          SET status = 'completed',
              locked_until_ms = 0,
              lock_owner = NULL,
              last_error = NULL,
              updated_at_ms = ?
        WHERE id = ? AND lock_owner = ?`,
    )
    .bind(nowMs, workflowId, lockOwner)
    .run();
}

async function markWorkflowError(
  db: D1Database,
  row: DurableWorkflowRow,
  lockOwner: string,
  errorMessage: string,
  nowMs: number,
  nonRetriable = false,
): Promise<{ status: 'failed' | 'sleeping'; wakeAtMs?: number }> {
  const nextAttempts = row.attempts + 1;
  const trimmedErr = errorMessage.slice(0, 1000);
  if (nonRetriable || nextAttempts >= MAX_WORKFLOW_ATTEMPTS) {
    await db
      .prepare(
        `UPDATE opc_durable_workflows
            SET status = 'failed',
                attempts = ?,
                locked_until_ms = 0,
                lock_owner = NULL,
                last_error = ?,
                updated_at_ms = ?
          WHERE id = ? AND lock_owner = ?`,
      )
      .bind(nextAttempts, trimmedErr, nowMs, row.id, lockOwner)
      .run();
    return { status: 'failed' };
  }

  const backoffMs = Math.min(60_000, 5_000 * nextAttempts);
  const wakeAtMs = nowMs + backoffMs;
  await db
    .prepare(
      `UPDATE opc_durable_workflows
          SET status = 'sleeping',
              attempts = ?,
              wake_at_ms = ?,
              locked_until_ms = 0,
              lock_owner = NULL,
              last_error = ?,
              updated_at_ms = ?
        WHERE id = ? AND lock_owner = ?`,
    )
    .bind(nextAttempts, wakeAtMs, trimmedErr, nowMs, row.id, lockOwner)
    .run();
  return { status: 'sleeping', wakeAtMs };
}

export async function executeSingleDurableWorkflow(
  db: D1Database,
  row: DurableWorkflowRow,
  options: ExecuteWorkflowOptions = {},
): Promise<WorkflowTickOutcome> {
  const now = options.now ?? (() => Date.now());
  const nowMs = now();
  const lockOwner = options.lockOwner ?? `worker_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const leaseMs = options.leaseMs ?? WORKFLOW_LEASE_MS;

  const acquired = await acquireWorkflowLease(db, row.id, lockOwner, nowMs, leaseMs);
  if (!acquired) {
    return {
      workflowId: row.id,
      workflowName: row.workflow_name,
      status: 'skipped_locked',
      enqueuedChildren: [],
    };
  }

  const handler =
    options.handlers?.[row.workflow_name] ??
    (await resolveDefaultWorkflowHandler(row.workflow_name));
  if (!handler) {
    const msg = `Unknown durable workflow: ${row.workflow_name}`;
    await markWorkflowError(db, { ...row, attempts: MAX_WORKFLOW_ATTEMPTS }, lockOwner, msg, now());
    return {
      workflowId: row.id,
      workflowName: row.workflow_name,
      status: 'failed',
      error: msg,
      enqueuedChildren: [],
    };
  }

  const enqueuedChildren: string[] = [];
  const step = createD1StepAdapter({
    db,
    workflowId: row.id,
    tenantId: row.tenant_id,
    lockOwner,
    now,
    onChildEnqueued: (childId) => enqueuedChildren.push(childId),
  });

  try {
    const parsedData = JSON.parse(row.event_json) as unknown;
    await handler({ event: { data: parsedData }, step });
    await markWorkflowCompleted(db, row.id, lockOwner, now());
    return {
      workflowId: row.id,
      workflowName: row.workflow_name,
      status: 'completed',
      enqueuedChildren,
    };
  } catch (err) {
    if (err instanceof WorkflowYieldSleep) {
      return {
        workflowId: row.id,
        workflowName: row.workflow_name,
        status: 'sleeping',
        wakeAtMs: err.wakeAtMs,
        enqueuedChildren,
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    const nonRetriable = isNonRetriableWorkflowError(err, msg);
    logger.warn('[native-runner] Workflow tick failed', {
      workflowId: row.id,
      workflowName: row.workflow_name,
      attempts: row.attempts + 1,
      nonRetriable,
      error: msg,
    });
    const next = await markWorkflowError(db, row, lockOwner, msg, now(), nonRetriable);
    return {
      workflowId: row.id,
      workflowName: row.workflow_name,
      status: next.status,
      ...(next.wakeAtMs !== undefined ? { wakeAtMs: next.wakeAtMs } : {}),
      error: msg,
      enqueuedChildren,
    };
  }
}
