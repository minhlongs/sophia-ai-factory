import { describe, it, expect } from 'vitest';
import type { GpuMeshRegionHealth } from '@/seed/types/gpu-mesh';
import { GPU_MESH_CIRCUIT_BREAKER_CONFIG } from '@/seed/config/gpu-mesh';
import { evaluateCircuitBreakerTransition } from '../circuit-breaker-evaluator';

function makeHealth(overrides: Partial<GpuMeshRegionHealth> = {}): GpuMeshRegionHealth {
  return {
    region: 'us',
    healthStatus: 'healthy',
    circuitBreakerState: 'CLOSED',
    p95LatencyMs: 200,
    errorRatePct: 0,
    activeReservations: 0,
    availableCapacityPct: 100,
    lastProbeAt: 1000,
    probeDetails: {},
    updatedAt: 1000,
    ...overrides,
  };
}

describe('evaluateCircuitBreakerTransition', () => {
  it('stays CLOSED and healthy when metrics are below thresholds', () => {
    const details: Record<string, unknown> = { trippedAt: 500 };
    const result = evaluateCircuitBreakerTransition({
      now: 2000,
      p95Latency: 500,
      errorRate: 1,
      current: null,
      details,
    });

    expect(result).toEqual({ healthStatus: 'healthy', circuitBreakerState: 'CLOSED' });
    expect(details.trippedAt).toBeUndefined();
    expect(details.consecutiveSuccesses).toBe(0);
  });

  it('transitions CLOSED -> HALF_OPEN when degraded threshold is breached', () => {
    const details: Record<string, unknown> = {};
    const result = evaluateCircuitBreakerTransition({
      now: 2000,
      p95Latency: 1600,
      errorRate: 5,
      current: makeHealth({ circuitBreakerState: 'CLOSED' }),
      details,
    });

    expect(result).toEqual({ healthStatus: 'degraded', circuitBreakerState: 'HALF_OPEN' });
    expect(details.consecutiveSuccesses).toBe(0);
  });

  it('transitions CLOSED -> OPEN when trip threshold is breached by errorRate or latency', () => {
    const details: Record<string, unknown> = {};
    const result = evaluateCircuitBreakerTransition({
      now: 2000,
      p95Latency: 2600,
      errorRate: 0,
      current: makeHealth({ circuitBreakerState: 'CLOSED' }),
      details,
    });

    expect(result).toEqual({ healthStatus: 'unhealthy', circuitBreakerState: 'OPEN' });
    expect(details.trippedAt).toBe(2000);
    expect(details.consecutiveSuccesses).toBe(0);
  });

  it('keeps OPEN before cooldown elapses, using details.trippedAt or lastProbeAt fallback', () => {
    const details: Record<string, unknown> = {};
    const result = evaluateCircuitBreakerTransition({
      now: 1005,
      p95Latency: 100,
      errorRate: 0,
      current: makeHealth({ circuitBreakerState: 'OPEN', lastProbeAt: 1000 }),
      details,
    });

    expect(result).toEqual({ healthStatus: 'unhealthy', circuitBreakerState: 'OPEN' });
    expect(details.consecutiveSuccesses).toBe(0);
  });

  it('re-trips OPEN if cooldown elapsed but probe is still unhealthy', () => {
    const cooldown = GPU_MESH_CIRCUIT_BREAKER_CONFIG.cooldownPeriodSecs;
    const details: Record<string, unknown> = { trippedAt: 1000 };
    const result = evaluateCircuitBreakerTransition({
      now: 1000 + cooldown + 10,
      p95Latency: 3000,
      errorRate: 50,
      current: makeHealth({ circuitBreakerState: 'OPEN' }),
      details,
    });

    expect(result).toEqual({ healthStatus: 'unhealthy', circuitBreakerState: 'OPEN' });
    expect(details.trippedAt).toBe(1000 + cooldown + 10);
  });

  it('transitions OPEN -> HALF_OPEN when cooldown elapsed and probe is healthy', () => {
    const cooldown = GPU_MESH_CIRCUIT_BREAKER_CONFIG.cooldownPeriodSecs;
    const details: Record<string, unknown> = { trippedAt: 1000 };
    const result = evaluateCircuitBreakerTransition({
      now: 1000 + cooldown + 1,
      p95Latency: 200,
      errorRate: 0,
      current: makeHealth({ circuitBreakerState: 'OPEN' }),
      details,
    });

    expect(result).toEqual({ healthStatus: 'degraded', circuitBreakerState: 'HALF_OPEN' });
    expect(details.trippedAt).toBeUndefined();
    expect(details.consecutiveSuccesses).toBe(1);
  });

  it('transitions HALF_OPEN -> OPEN immediately on unhealthy probe', () => {
    const details: Record<string, unknown> = { consecutiveSuccesses: 1 };
    const result = evaluateCircuitBreakerTransition({
      now: 3000,
      p95Latency: 100,
      errorRate: 25,
      current: makeHealth({ circuitBreakerState: 'HALF_OPEN' }),
      details,
    });

    expect(result).toEqual({ healthStatus: 'unhealthy', circuitBreakerState: 'OPEN' });
    expect(details.trippedAt).toBe(3000);
    expect(details.consecutiveSuccesses).toBe(0);
  });

  it('increments consecutiveSuccesses in HALF_OPEN and closes once threshold is reached', () => {
    const threshold = GPU_MESH_CIRCUIT_BREAKER_CONFIG.consecutiveSuccessesToClose;
    const details: Record<string, unknown> = { consecutiveSuccesses: 0 };

    if (threshold > 1) {
      const mid = evaluateCircuitBreakerTransition({
        now: 3100,
        p95Latency: 100,
        errorRate: 0,
        current: makeHealth({ circuitBreakerState: 'HALF_OPEN' }),
        details,
      });
      expect(mid).toEqual({ healthStatus: 'degraded', circuitBreakerState: 'HALF_OPEN' });
      expect(details.consecutiveSuccesses).toBe(1);
    }

    details.consecutiveSuccesses = threshold - 1;
    details.trippedAt = 1000;
    const closed = evaluateCircuitBreakerTransition({
      now: 3200,
      p95Latency: 100,
      errorRate: 0,
      current: makeHealth({ circuitBreakerState: 'HALF_OPEN' }),
      details,
    });

    expect(closed).toEqual({ healthStatus: 'healthy', circuitBreakerState: 'CLOSED' });
    expect(details.trippedAt).toBeUndefined();
    expect(details.consecutiveSuccesses).toBe(0);
  });
});
