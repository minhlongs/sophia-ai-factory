/**
 * Shared types and duration parser for Cloudflare-Native D1 Durable Step Runner.
 *
 * Layer: seed (foundational — zero domain imports).
 * @module seed/workflows/durable-workflow-types
 */

export type DurableWorkflowName =
  | 'niche-video-dispatcher'
  | 'execution-render-worker'
  | 'execution-publish-worker';

export type DurableWorkflowStatus =
  | 'pending'
  | 'running'
  | 'sleeping'
  | 'completed'
  | 'failed';

export interface DurableWorkflowRow {
  id: string;
  tenant_id: string;
  workflow_name: DurableWorkflowName;
  event_json: string;
  status: DurableWorkflowStatus;
  wake_at_ms: number;
  locked_until_ms: number;
  lock_owner: string | null;
  attempts: number;
  last_error: string | null;
  created_at_ms: number;
  updated_at_ms: number;
}

export interface DurableSendEventPayload {
  name: string;
  data: Record<string, unknown>;
}

/**
 * Minimal step interface compatible with both Inngest's `step` object and the
 * Cloudflare-Native D1 Durable Step Runner adapter.
 */
export interface DurableStepAdapter {
  run: <T>(stepId: string, fn: () => Promise<T>) => Promise<T>;
  sleep: (stepId: string, duration: string | number) => Promise<void>;
  sendEvent: (stepId: string, event: DurableSendEventPayload) => Promise<unknown>;
}

/**
 * Parses Inngest-style duration strings (`"15s"`, `"45s"`, `"2m"`, `"1h"`, `"500ms"`)
 * or raw millisecond numbers into milliseconds. Defaults to 15_000ms on invalid input.
 */
export function parseDurableSleepMs(duration: string | number): number {
  if (typeof duration === 'number' && Number.isFinite(duration) && duration >= 0) {
    return Math.round(duration);
  }
  const raw = String(duration).trim().toLowerCase();
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d)?$/.exec(raw);
  if (!match) return 15_000;
  const amount = Number.parseFloat(match[1]!);
  if (!Number.isFinite(amount) || amount < 0) return 15_000;
  const unit = match[2] ?? 'ms';
  switch (unit) {
    case 'ms':
      return Math.round(amount);
    case 's':
      return Math.round(amount * 1_000);
    case 'm':
      return Math.round(amount * 60_000);
    case 'h':
      return Math.round(amount * 3_600_000);
    case 'd':
      return Math.round(amount * 86_400_000);
    default:
      return 15_000;
  }
}
