/**
 * D1-Backed Durable Step Adapter (`step.run`, `step.sleep`, `step.sendEvent`).
 *
 * Replays completed steps from `opc_durable_step_cache` with zero duplicate paid
 * provider calls, yields cleanly on `step.sleep` by releasing the workflow lease
 * and throwing `WorkflowYieldSleep`, and enqueues child workflows deterministically
 * on `step.sendEvent`.
 *
 * Layer: forest (infrastructure orchestrator)
 * @module forest/inngest/native-runner/d1-step-adapter
 */

import { enqueueDurableWorkflow } from '@/seed/workflows/durable-workflow-queue';
import {
  parseDurableSleepMs,
  type DurableSendEventPayload,
  type DurableStepAdapter,
  type DurableWorkflowName,
} from '@/seed/workflows/durable-workflow-types';

export class WorkflowYieldSleep extends Error {
  readonly wakeAtMs: number;
  readonly stepId: string;

  constructor(stepId: string, wakeAtMs: number) {
    super(`Workflow yielded for sleep step "${stepId}" until ${wakeAtMs}`);
    this.name = 'WorkflowYieldSleep';
    this.stepId = stepId;
    this.wakeAtMs = wakeAtMs;
  }
}

interface StepCacheRow {
  completed: number;
  result_json: string | null;
  wake_at_ms: number | null;
}

export interface D1StepAdapterOptions {
  db: D1Database;
  workflowId: string;
  tenantId: string;
  lockOwner: string;
  now?: () => number;
  onChildEnqueued?: (childWorkflowId: string) => void;
}

function resolveChildWorkflowTarget(
  event: DurableSendEventPayload,
  fallbackTenantId: string,
): { id: string; tenantId: string; workflowName: DurableWorkflowName } | null {
  const data = event.data ?? {};
  const tenantId =
    typeof data.tenantId === 'string' && data.tenantId.trim()
      ? data.tenantId.trim()
      : fallbackTenantId;
  const runId = typeof data.runId === 'string' ? data.runId.trim() : '';

  if (event.name === 'execution.render.requested' && runId) {
    return { id: `render:${runId}`, tenantId, workflowName: 'execution-render-worker' };
  }
  if (event.name === 'execution.publish.requested' && runId) {
    return { id: `publish:${runId}`, tenantId, workflowName: 'execution-publish-worker' };
  }
  if (event.name === 'niche.video.campaign.requested') {
    const approvalId = typeof data.approvalId === 'string' ? data.approvalId.trim() : '';
    const campaignId = typeof data.campaignId === 'string' ? data.campaignId.trim() : '';
    const suffix = approvalId || campaignId || `${Date.now()}`;
    return { id: `dispatch:${suffix}`, tenantId, workflowName: 'niche-video-dispatcher' };
  }
  return null;
}

export function createD1StepAdapter(options: D1StepAdapterOptions): DurableStepAdapter {
  const { db, workflowId, tenantId, lockOwner, onChildEnqueued } = options;
  const now = options.now ?? (() => Date.now());

  async function readStepCache(stepId: string): Promise<StepCacheRow | null> {
    return db
      .prepare(
        `SELECT completed, result_json, wake_at_ms
           FROM opc_durable_step_cache
          WHERE workflow_id = ? AND step_id = ?
          LIMIT 1`,
      )
      .bind(workflowId, stepId)
      .first<StepCacheRow>();
  }

  async function writeStepCompleted(stepId: string, resultJson: string | null): Promise<void> {
    const ts = now();
    await db
      .prepare(
        `INSERT INTO opc_durable_step_cache
           (workflow_id, step_id, completed, result_json, wake_at_ms, updated_at_ms)
         VALUES (?, ?, 1, ?, NULL, ?)
         ON CONFLICT(workflow_id, step_id) DO UPDATE SET
           completed = 1,
           result_json = excluded.result_json,
           wake_at_ms = NULL,
           updated_at_ms = excluded.updated_at_ms`,
      )
      .bind(workflowId, stepId, resultJson, ts)
      .run();
  }

  return {
    async run<T>(stepId: string, fn: () => Promise<T>): Promise<T> {
      const cached = await readStepCache(stepId);
      if (cached && cached.completed === 1) {
        return (cached.result_json !== null ? JSON.parse(cached.result_json) : undefined) as T;
      }
      const value = await fn();
      const serialized = value === undefined ? null : JSON.stringify(value);
      await writeStepCompleted(stepId, serialized);
      return value;
    },

    async sleep(stepId: string, duration: string | number): Promise<void> {
      const cached = await readStepCache(stepId);
      if (cached && cached.completed === 1) return;

      const ts = now();
      const wakeAtMs =
        cached && typeof cached.wake_at_ms === 'number' && cached.wake_at_ms > 0
          ? cached.wake_at_ms
          : ts + parseDurableSleepMs(duration);

      if (ts >= wakeAtMs) {
        await writeStepCompleted(stepId, null);
        return;
      }

      if (!cached) {
        await db
          .prepare(
            `INSERT INTO opc_durable_step_cache
               (workflow_id, step_id, completed, result_json, wake_at_ms, updated_at_ms)
             VALUES (?, ?, 0, NULL, ?, ?)
             ON CONFLICT(workflow_id, step_id) DO NOTHING`,
          )
          .bind(workflowId, stepId, wakeAtMs, ts)
          .run();
      }

      await db
        .prepare(
          `UPDATE opc_durable_workflows
              SET status = 'sleeping',
                  wake_at_ms = ?,
                  locked_until_ms = 0,
                  lock_owner = NULL,
                  attempts = 0,
                  last_error = NULL,
                  updated_at_ms = ?
            WHERE id = ? AND lock_owner = ?`,
        )
        .bind(wakeAtMs, ts, workflowId, lockOwner)
        .run();

      throw new WorkflowYieldSleep(stepId, wakeAtMs);
    },

    async sendEvent(stepId: string, event: DurableSendEventPayload): Promise<unknown> {
      const cached = await readStepCache(stepId);
      if (cached && cached.completed === 1) {
        return cached.result_json !== null ? JSON.parse(cached.result_json) : { replayed: true };
      }

      const target = resolveChildWorkflowTarget(event, tenantId);
      if (target) {
        await enqueueDurableWorkflow(db, {
          id: target.id,
          tenantId: target.tenantId,
          workflowName: target.workflowName,
          eventData: event.data,
          nowMs: now(),
        });
        await writeStepCompleted(stepId, JSON.stringify({ childWorkflowId: target.id }));
        onChildEnqueued?.(target.id);
        return { ids: [target.id] };
      }

      await writeStepCompleted(stepId, JSON.stringify({ skipped: true, name: event.name }));
      return { ids: [] };
    },
  };
}
