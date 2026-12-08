/**
 * Scale performance, bounded queries, emitter-health regression, and concurrency
 * budget tests for Phase 4C/4D (>= 100 concurrent video jobs, p95 < 200ms).
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { queryEventCounts } from '../emitter-health-query';
import { getPerformanceEvents } from '../performance-event-queries';
import { aggregateMetricsFromEvents } from '../scoring/event-aggregator';
import { getExperiment, listExperiments } from '../experiment/experiment-queries';
import {
  TARGET_CONCURRENT_VIDEO_JOBS,
  API_P95_LATENCY_BUDGET_MS,
  clampConcurrencyLimit,
  runWithConcurrencyLimit,
  evaluateScaleSlo,
} from '../scale-budget';

interface Captured {
  sql: string;
  binds: unknown[];
}

function setD1Mock(rows: unknown[] = [], firstRow: unknown = null): Captured[] {
  const captured: Captured[] = [];
  const prepare = vi.fn().mockImplementation((sql: string) => ({
    bind: vi.fn().mockImplementation((...binds: unknown[]) => {
      captured.push({ sql, binds });
      return {
        all: vi.fn().mockResolvedValue({ results: rows, success: true }),
        first: vi.fn().mockResolvedValue(firstRow),
      };
    }),
  }));
  (globalThis as unknown as { __env: Record<string, unknown> }).__env = {
    ...((globalThis as unknown as { __env?: Record<string, unknown> }).__env ?? {}),
    DB: { prepare },
  };
  return captured;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('Emitter health query regression (cnt_24h alias)', () => {
  it('reads cnt_24h accurately from grouped D1 rows', async () => {
    setD1Mock([
      { event_type: 'mission.created', cnt_24h: 17, last_ms: 1700000000000 },
      { event_type: 'agent.failed', cnt_24h: 3, last_ms: 1700000005000 },
    ]);
    const counts = await queryEventCounts();
    expect(counts.get('mission.created')).toEqual({ count24h: 17, lastMs: 1700000000000 });
    expect(counts.get('agent.failed')).toEqual({ count24h: 3, lastMs: 1700000005000 });
  });
});

describe('Bounded performance & experiment D1 queries', () => {
  it('getPerformanceEvents applies bounded LIMIT/OFFSET and rejects empty workspaceId', async () => {
    const captured = setD1Mock([]);
    await expect(getPerformanceEvents('   ')).rejects.toThrow(/workspaceId/);
    await expect(
      getPerformanceEvents('ws-1', { dateRange: { from: 200, to: 100 } }),
    ).rejects.toThrow(/dateRange/);

    await getPerformanceEvents('ws-1', { limit: 99999, offset: -5 });
    expect(captured[0].sql).toContain('LIMIT');
    expect(captured[0].sql).toContain('OFFSET');
    expect(captured[0].binds).toEqual(['ws-1', 1000, 0]);
  });

  it('aggregateMetricsFromEvents applies bounded LIMIT and rejects invalid windows', async () => {
    const captured = setD1Mock([]);
    await expect(
      aggregateMetricsFromEvents({ workspaceId: 'ws-1', windowStart: 500, windowEnd: 100 }),
    ).rejects.toThrow(/windowStart/);

    await aggregateMetricsFromEvents({
      workspaceId: 'ws-1',
      windowStart: 100,
      windowEnd: 500,
      limit: 999999,
    });
    expect(captured[0].sql).toContain('LIMIT');
    expect(captured[0].binds).toEqual(['ws-1', 100, 500, 5000]);
  });

  it('listExperiments applies bounded LIMIT/OFFSET and getExperiment supports workspaceId isolation', async () => {
    const captured = setD1Mock([], null);
    await listExperiments('ws-1', { limit: 9999, offset: -10 });
    expect(captured[0].sql).toContain('LIMIT');
    expect(captured[0].sql).toContain('OFFSET');
    expect(captured[0].binds).toEqual(['ws-1', 500, 0]);

    await expect(getExperiment('exp-1', 'ws-1')).rejects.toThrow(/not found/);
    expect(captured[1].sql).toContain('workspace_id = ?2');
    expect(captured[1].binds).toEqual(['exp-1', 'ws-1']);
  });
});

describe('Scale concurrency & p95 latency budget guards', () => {
  it('supports >= 100 concurrent video jobs while bounding max in-flight concurrency', async () => {
    const jobs = Array.from({ length: 120 }, (_, i) => `video-job-${i}`);
    const { results, peakConcurrency } = await runWithConcurrencyLimit(
      jobs,
      TARGET_CONCURRENT_VIDEO_JOBS,
      async (jobId) => {
        await Promise.resolve();
        return `done:${jobId}`;
      },
    );

    expect(results).toHaveLength(120);
    expect(results[0]).toBe('done:video-job-0');
    expect(results[119]).toBe('done:video-job-119');
    expect(peakConcurrency).toBe(TARGET_CONCURRENT_VIDEO_JOBS);
  });

  it('clamps invalid or excessive concurrency limits safely', () => {
    expect(clampConcurrencyLimit(Number.NaN)).toBe(TARGET_CONCURRENT_VIDEO_JOBS);
    expect(clampConcurrencyLimit(0)).toBe(1);
    expect(clampConcurrencyLimit(10_000)).toBe(200);
  });

  it('evaluates p95 < 200ms latency budget and >= 100 concurrent jobs target accurately', () => {
    const fastLatencies = Array.from({ length: 100 }, (_, i) => 40 + (i % 120)); // max 159ms
    const passEval = evaluateScaleSlo(fastLatencies, 100);
    expect(passEval.budgetMs).toBe(API_P95_LATENCY_BUDGET_MS);
    expect(passEval.withinLatencyBudget).toBe(true);
    expect(passEval.meetsConcurrencyTarget).toBe(true);
    expect(passEval.p95Ms).toBeLessThan(200);

    const slowLatencies = Array.from({ length: 100 }, (_, i) => (i < 90 ? 50 : 260));
    const failEval = evaluateScaleSlo(slowLatencies, 50);
    expect(failEval.withinLatencyBudget).toBe(false);
    expect(failEval.meetsConcurrencyTarget).toBe(false);
  });
});
