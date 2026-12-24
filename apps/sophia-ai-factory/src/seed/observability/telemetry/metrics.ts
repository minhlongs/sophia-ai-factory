/**
 * In-memory metrics ring buffer — per Worker isolate, best-effort.
 * Tracks request count, error count, and response durations per route.
 * snapshot() computes p50/p95/p99 percentiles from stored durations.
 * Ring buffer capped at MAX_DURATIONS per route to bound memory.
 *
 * Also exports to Workers Analytics Engine (WAE) and Sentry for persistent metrics.
 */

import type { AnalyticsEngineDataset } from '@cloudflare/workers-types';
import { writeToWAE, type SLOMetricPoint } from './wae-client';
import {
  type RouteStats,
  percentile,
  emitRouteSentrySample,
} from './metrics-percentiles';

export type { RouteStats };

const MAX_DURATIONS = 1000;
const MAX_ROUTES = 500;

// Emit to Sentry every N requests (to avoid rate limiting)
const SENTRY_EMIT_INTERVAL = 100;

// Stable per-isolate identifier (computed once per Worker isolate)
const ISOLATE_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

// Isolate-scoped map — persists across requests within same Worker instance
const statsMap = new Map<string, RouteStats>();

// WAE binding (set at startup from env)
let waeBinding: AnalyticsEngineDataset | undefined;

/** Set WAE binding (called once at Worker startup from middleware/env) */
export function setWAEBinding(binding: AnalyticsEngineDataset | undefined): void {
  waeBinding = binding;
}

/** The WAE binding resolved at startup, or undefined outside a Worker. */
export function getWAEBindingForMetrics(): AnalyticsEngineDataset | undefined {
  return waeBinding;
}

function getOrCreateRouteStats(route: string): RouteStats {
  const existing = statsMap.get(route);
  if (existing) return existing;
  if (statsMap.size >= MAX_ROUTES) {
    const oldestKey = statsMap.keys().next().value;
    if (oldestKey !== undefined) statsMap.delete(oldestKey);
  }
  const created: RouteStats = { count: 0, errors: 0, durations: [], sentryEmitCounter: 0 };
  statsMap.set(route, created);
  return created;
}

export function record(
  route: string,
  durationMs: number,
  isError: boolean,
  options?: { method?: string; status?: number }
): void {
  const safeDuration = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;
  const s = getOrCreateRouteStats(route);
  s.count++;
  if (isError) s.errors++;
  s.durations.push(safeDuration);
  if (s.durations.length > MAX_DURATIONS) {
    s.durations.shift();
  }

  // Export to Workers Analytics Engine (fire-and-forget)
  if (waeBinding) {
    const point: SLOMetricPoint = {
      route,
      method: options?.method || 'UNKNOWN',
      status: options?.status || (isError ? 500 : 200),
      durationMs: safeDuration,
      isError,
      timestamp: Date.now(),
      workerId: ISOLATE_ID,
    };
    writeToWAE(waeBinding, point);
  }

  // Periodically emit to Sentry for real-time alerting (fail-safe)
  s.sentryEmitCounter++;
  if (s.sentryEmitCounter >= SENTRY_EMIT_INTERVAL) {
    s.sentryEmitCounter = 0;
    try {
      emitRouteSentrySample(route, s);
    } catch {
      // Never throw from metrics recording in request paths
    }
  }
}

export function snapshot(): Array<{
  route: string;
  count: number;
  errors: number;
  p50: number;
  p95: number;
  p99: number;
}> {
  const result = [];
  for (const [route, s] of statsMap.entries()) {
    const sorted = [...s.durations].sort((a, b) => a - b);
    result.push({
      route,
      count: s.count,
      errors: s.errors,
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
      p99: percentile(sorted, 99),
    });
  }
  return result;
}

/** Reset all stats (for testing). */
export function reset(): void {
  statsMap.clear();
}

/** Get stats for a specific route (for cron aggregation) */
export function getRouteStats(route: string): RouteStats | undefined {
  return statsMap.get(route);
}

/** Get all route stats (for cron aggregation) */
export function getAllRouteStats(): Map<string, RouteStats> {
  return new Map(statsMap);
}