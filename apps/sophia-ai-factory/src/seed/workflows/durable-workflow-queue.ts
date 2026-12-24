/**
 * Cloudflare-Native D1 Durable Workflow Queue Primitives.
 *
 * Allows `tree` (e.g. approval continuation) and `forest` (native runner)
 * to enqueue deterministic workflow rows into `opc_durable_workflows`
 * without violating 4-layer boundaries.
 *
 * Layer: seed (foundational D1 persistence).
 * @module seed/workflows/durable-workflow-queue
 */

import type { DurableWorkflowName } from './durable-workflow-types';

export interface EnqueueDurableWorkflowInput {
  id: string;
  tenantId: string;
  workflowName: DurableWorkflowName;
  eventData: Record<string, unknown>;
  /** When true, resets a previously failed/sleeping row back to pending with wake_at_ms=0. */
  resetIfFailed?: boolean;
  nowMs?: number;
}

export interface EnqueueDurableWorkflowResult {
  enqueued: boolean;
  tableMissing?: boolean;
}

export function isMissingDurableWorkflowTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('no such table: opc_durable_workflows') ||
    msg.includes('no such table: opc_durable_step_cache')
  );
}

/**
 * Idempotently inserts a workflow row into `opc_durable_workflows`.
 * Returns `{ enqueued: false, tableMissing: true }` if migration 0542 has not
 * been applied in the target D1/SQLite instance so callers can degrade safely.
 */
export async function enqueueDurableWorkflow(
  db: D1Database,
  input: EnqueueDurableWorkflowInput,
): Promise<EnqueueDurableWorkflowResult> {
  const nowMs = input.nowMs ?? Date.now();
  const eventJson = JSON.stringify(input.eventData);

  try {
    if (input.resetIfFailed) {
      await db
        .prepare(
          `INSERT INTO opc_durable_workflows
             (id, tenant_id, workflow_name, event_json, status, wake_at_ms, locked_until_ms,
              lock_owner, attempts, last_error, created_at_ms, updated_at_ms)
           VALUES (?, ?, ?, ?, 'pending', 0, 0, NULL, 0, NULL, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             event_json = excluded.event_json,
             status = 'pending',
             wake_at_ms = 0,
             locked_until_ms = 0,
             lock_owner = NULL,
             last_error = NULL,
             updated_at_ms = excluded.updated_at_ms
           WHERE opc_durable_workflows.status IN ('failed', 'sleeping')`,
        )
        .bind(input.id, input.tenantId, input.workflowName, eventJson, nowMs, nowMs)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO opc_durable_workflows
             (id, tenant_id, workflow_name, event_json, status, wake_at_ms, locked_until_ms,
              lock_owner, attempts, last_error, created_at_ms, updated_at_ms)
           VALUES (?, ?, ?, ?, 'pending', 0, 0, NULL, 0, NULL, ?, ?)
           ON CONFLICT(id) DO NOTHING`,
        )
        .bind(input.id, input.tenantId, input.workflowName, eventJson, nowMs, nowMs)
        .run();
    }
    return { enqueued: true };
  } catch (err) {
    if (isMissingDurableWorkflowTableError(err)) {
      return { enqueued: false, tableMissing: true };
    }
    throw err;
  }
}
