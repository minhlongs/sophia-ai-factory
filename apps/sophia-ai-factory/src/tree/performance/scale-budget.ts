/**
 * Scale Performance & Concurrency Budget Guards (Phase 4C/4D).
 *
 * Enforces Sophia's multi-tenant scale targets:
 *   - >= 100 concurrent video jobs (bounded worker pool concurrency)
 *   - p95 < 200ms API latency budget evaluation
 *
 * Layer: tree (domain-specific reusable). Imports seed only.
 *
 * @module tree/performance/scale-budget
 */

import { percentile } from '@/seed/observability/telemetry/metrics-percentiles';

/** Target concurrent video job capacity (Phase 4D roadmap). */
export const TARGET_CONCURRENT_VIDEO_JOBS = 100;

/** Hard upper bound for in-process batch concurrency to avoid isolate exhaustion. */
export const MAX_CONCURRENCY_LIMIT = 200;

/** Target p95 API response latency budget in milliseconds (Phase 4D roadmap). */
export const API_P95_LATENCY_BUDGET_MS = 200;

export interface ScaleSloEvaluation {
  sampleCount: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  budgetMs: number;
  withinLatencyBudget: boolean;
  peakConcurrency: number;
  meetsConcurrencyTarget: boolean;
}

/** Clamp requested concurrency into [1, MAX_CONCURRENCY_LIMIT]. */
export function clampConcurrencyLimit(requested: number): number {
  if (!Number.isFinite(requested)) return TARGET_CONCURRENT_VIDEO_JOBS;
  return Math.max(1, Math.min(MAX_CONCURRENCY_LIMIT, Math.floor(requested)));
}

/**
 * Execute an array of async tasks with a strict upper bound on simultaneous
 * in-flight executions. Preserves input ordering in the returned results array.
 */
export async function runWithConcurrencyLimit<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<{ results: R[]; peakConcurrency: number }> {
  if (items.length === 0) {
    return { results: [], peakConcurrency: 0 };
  }

  const limit = Math.min(clampConcurrencyLimit(concurrency), items.length);
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let active = 0;
  let peakConcurrency = 0;

  const runWorker = async (): Promise<void> => {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      active++;
      if (active > peakConcurrency) peakConcurrency = active;
      try {
        results[idx] = await worker(items[idx], idx);
      } finally {
        active--;
      }
    }
  };

  await Promise.all(Array.from({ length: limit }, () => runWorker()));
  return { results, peakConcurrency };
}

/**
 * Evaluate observed request latencies (ms) and peak concurrency against
 * Sophia's Phase 4D scale targets (p95 < 200ms, >= 100 concurrent video jobs).
 */
export function evaluateScaleSlo(
  durationsMs: readonly number[],
  peakConcurrency: number,
  budgetMs: number = API_P95_LATENCY_BUDGET_MS,
  concurrencyTarget: number = TARGET_CONCURRENT_VIDEO_JOBS,
): ScaleSloEvaluation {
  const valid = durationsMs.filter((d) => Number.isFinite(d) && d >= 0);
  const safeBudget = Number.isFinite(budgetMs) && budgetMs > 0 ? budgetMs : API_P95_LATENCY_BUDGET_MS;
  const safeTarget = Number.isFinite(concurrencyTarget) && concurrencyTarget > 0
    ? concurrencyTarget
    : TARGET_CONCURRENT_VIDEO_JOBS;
  const safePeak = Number.isFinite(peakConcurrency) && peakConcurrency >= 0 ? peakConcurrency : 0;

  const p50Ms = percentile(valid, 50);
  const p95Ms = percentile(valid, 95);
  const p99Ms = percentile(valid, 99);

  return {
    sampleCount: valid.length,
    p50Ms,
    p95Ms,
    p99Ms,
    budgetMs: safeBudget,
    withinLatencyBudget: valid.length > 0 && p95Ms < safeBudget,
    peakConcurrency: safePeak,
    meetsConcurrencyTarget: safePeak >= safeTarget,
  };
}
