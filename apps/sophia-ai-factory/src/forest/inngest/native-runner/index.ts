/**
 * Cloudflare-Native D1 Durable Step Runner Orchestrator.
 *
 * Drives due workflows per tenant (`advanceTenantDurableWorkflows`) or globally
 * across all tenants (`advanceDueDurableWorkflows` for every-5-minute cron),
 * immediately chaining newly enqueued child workflows (`render:*`, `publish:*`)
 * while within the tick time budget.
 *
 * Layer: forest (infrastructure orchestrator)
 * @module forest/inngest/native-runner
 */

import { logger } from '@/seed/utils/logger-utility';
import { isMissingDurableWorkflowTableError } from '@/seed/workflows/durable-workflow-queue';
import type { DurableWorkflowRow } from '@/seed/workflows/durable-workflow-types';
import {
  executeSingleDurableWorkflow,
  type ExecuteWorkflowOptions,
  type WorkflowTickOutcome,
} from './workflow-executor';

export { createD1StepAdapter, WorkflowYieldSleep } from './d1-step-adapter';
export {
  executeSingleDurableWorkflow,
  isNonRetriableWorkflowError,
  MAX_WORKFLOW_ATTEMPTS,
  WORKFLOW_LEASE_MS,
  type ExecuteWorkflowOptions,
  type WorkflowHandlerFn,
  type WorkflowHandlerRegistry,
  type WorkflowTickOutcome,
} from './workflow-executor';

export interface AdvanceWorkflowsOptions extends ExecuteWorkflowOptions {
  limit?: number;
  timeBudgetMs?: number;
  childChainBudgetMs?: number;
}

export interface AdvanceWorkflowsSummary {
  processed: number;
  completed: number;
  sleeping: number;
  failed: number;
  skippedLocked: number;
  outcomes: WorkflowTickOutcome[];
}

const DEFAULT_TIME_BUDGET_MS = 20_000;
const DEFAULT_CHILD_CHAIN_BUDGET_MS = 15_000;

async function queryDueWorkflows(
  db: D1Database,
  nowMs: number,
  limit: number,
  tenantId?: string,
): Promise<DurableWorkflowRow[]> {
  try {
    const stmt = tenantId
      ? db
          .prepare(
            `SELECT id, tenant_id, workflow_name, event_json, status, wake_at_ms,
                    locked_until_ms, lock_owner, attempts, last_error, created_at_ms, updated_at_ms
               FROM opc_durable_workflows
              WHERE tenant_id = ?
                AND status IN ('pending', 'sleeping', 'running')
                AND wake_at_ms <= ?
                AND locked_until_ms <= ?
              ORDER BY wake_at_ms ASC, created_at_ms ASC
              LIMIT ?`,
          )
          .bind(tenantId, nowMs, nowMs, limit)
      : db
          .prepare(
            `SELECT id, tenant_id, workflow_name, event_json, status, wake_at_ms,
                    locked_until_ms, lock_owner, attempts, last_error, created_at_ms, updated_at_ms
               FROM opc_durable_workflows
              WHERE status IN ('pending', 'sleeping', 'running')
                AND wake_at_ms <= ?
                AND locked_until_ms <= ?
              ORDER BY wake_at_ms ASC, created_at_ms ASC
              LIMIT ?`,
          )
          .bind(nowMs, nowMs, limit);
    const rows = await stmt.all<DurableWorkflowRow>();
    return rows.results ?? [];
  } catch (err) {
    if (isMissingDurableWorkflowTableError(err)) return [];
    throw err;
  }
}

async function loadWorkflowById(
  db: D1Database,
  workflowId: string,
): Promise<DurableWorkflowRow | null> {
  return db
    .prepare(
      `SELECT id, tenant_id, workflow_name, event_json, status, wake_at_ms,
              locked_until_ms, lock_owner, attempts, last_error, created_at_ms, updated_at_ms
         FROM opc_durable_workflows
        WHERE id = ?
        LIMIT 1`,
    )
    .bind(workflowId)
    .first<DurableWorkflowRow>();
}

function recordOutcome(summary: AdvanceWorkflowsSummary, outcome: WorkflowTickOutcome): void {
  summary.outcomes.push(outcome);
  if (outcome.status === 'skipped_locked') {
    summary.skippedLocked += 1;
    return;
  }
  summary.processed += 1;
  if (outcome.status === 'completed') summary.completed += 1;
  else if (outcome.status === 'sleeping') summary.sleeping += 1;
  else if (outcome.status === 'failed') summary.failed += 1;
}

async function appendEligibleChildren(
  db: D1Database,
  childIds: string[],
  visited: Set<string>,
  queue: DurableWorkflowRow[],
): Promise<void> {
  for (const childId of childIds) {
    if (visited.has(childId)) continue;
    const childRow = await loadWorkflowById(db, childId);
    if (childRow) queue.push(childRow);
  }
}

async function runQueueWithChaining(
  db: D1Database,
  initialRows: DurableWorkflowRow[],
  options: AdvanceWorkflowsOptions,
): Promise<AdvanceWorkflowsSummary> {
  const now = options.now ?? (() => Date.now());
  const startedAt = now();
  const timeBudgetMs = options.timeBudgetMs ?? DEFAULT_TIME_BUDGET_MS;
  const childChainBudgetMs = options.childChainBudgetMs ?? DEFAULT_CHILD_CHAIN_BUDGET_MS;

  const summary: AdvanceWorkflowsSummary = {
    processed: 0,
    completed: 0,
    sleeping: 0,
    failed: 0,
    skippedLocked: 0,
    outcomes: [],
  };

  const queue: DurableWorkflowRow[] = [...initialRows];
  const visited = new Set<string>();

  while (queue.length > 0 && now() - startedAt < timeBudgetMs) {
    const row = queue.shift()!;
    if (visited.has(row.id)) continue;
    visited.add(row.id);

    const outcome = await executeSingleDurableWorkflow(db, row, options);
    recordOutcome(summary, outcome);

    if (outcome.enqueuedChildren.length > 0 && now() - startedAt < childChainBudgetMs) {
      await appendEligibleChildren(db, outcome.enqueuedChildren, visited, queue);
    }
  }

  return summary;
}

export async function advanceTenantDurableWorkflows(
  db: D1Database,
  tenantId: string,
  options: AdvanceWorkflowsOptions = {},
): Promise<AdvanceWorkflowsSummary> {
  const now = options.now ?? (() => Date.now());
  const limit = Math.max(1, Math.min(options.limit ?? 5, 20));
  const due = await queryDueWorkflows(db, now(), limit, tenantId);
  return runQueueWithChaining(db, due, options);
}

export async function advanceDueDurableWorkflows(
  db: D1Database,
  options: AdvanceWorkflowsOptions = {},
): Promise<AdvanceWorkflowsSummary> {
  const now = options.now ?? (() => Date.now());
  const limit = Math.max(1, Math.min(options.limit ?? 5, 25));
  const due = await queryDueWorkflows(db, now(), limit);
  return runQueueWithChaining(db, due, options);
}

/**
 * Best-effort schedules `advanceTenantDurableWorkflows` inside Cloudflare's
 * `ctx.waitUntil` so an approve/resume HTTP response returns immediately while
 * the first durable stage starts executing on the same edge isolate.
 */
export function scheduleTenantDurableWorkflowTick(
  db: D1Database,
  tenantId: string,
  options: AdvanceWorkflowsOptions = { timeBudgetMs: 20_000 },
): void {
  const work = advanceTenantDurableWorkflows(db, tenantId, options).catch((err) => {
    logger.warn('[native-runner] Background waitUntil tick failed', {
      tenantId,
      error: err instanceof Error ? err.message : String(err),
    });
  });

  import('@opennextjs/cloudflare')
    .then(({ getCloudflareContext }) => getCloudflareContext({ async: true }))
    .then((cfCtx) => {
      const ctx = cfCtx as { ctx?: { waitUntil?: (promise: Promise<unknown>) => void } };
      ctx.ctx?.waitUntil?.(work);
    })
    .catch(() => {
      // Local dev/test has no Cloudflare execution context; work runs best-effort.
    });
}
