import type {
  CircuitBreakerState,
  GpuMeshRegionHealth,
  RegionHealthStatus,
} from '@/seed/types/gpu-mesh';
import { GPU_MESH_CIRCUIT_BREAKER_CONFIG } from '@/seed/config/gpu-mesh';

export interface CircuitBreakerEvaluationInput {
  now: number;
  p95Latency: number;
  errorRate: number;
  current: GpuMeshRegionHealth | null;
  details: Record<string, unknown>;
}

export interface CircuitBreakerEvaluationResult {
  healthStatus: RegionHealthStatus;
  circuitBreakerState: CircuitBreakerState;
}

interface StateTransitionResult extends CircuitBreakerEvaluationResult {
  consecutiveSuccesses: number;
}

function transitionFromOpen(
  now: number,
  isHealthy: boolean,
  current: GpuMeshRegionHealth | null,
  details: Record<string, unknown>,
): StateTransitionResult {
  const tripTime =
    typeof details.trippedAt === 'number'
      ? details.trippedAt
      : (current?.lastProbeAt ?? 0);
  const cooldownElapsed =
    now - tripTime >= GPU_MESH_CIRCUIT_BREAKER_CONFIG.cooldownPeriodSecs;

  if (!cooldownElapsed) {
    return { circuitBreakerState: 'OPEN', healthStatus: 'unhealthy', consecutiveSuccesses: 0 };
  }
  if (!isHealthy) {
    details.trippedAt = now;
    return { circuitBreakerState: 'OPEN', healthStatus: 'unhealthy', consecutiveSuccesses: 0 };
  }
  delete details.trippedAt;
  return { circuitBreakerState: 'HALF_OPEN', healthStatus: 'degraded', consecutiveSuccesses: 1 };
}

function transitionFromHalfOpen(
  now: number,
  isHealthy: boolean,
  consecutiveSuccesses: number,
  details: Record<string, unknown>,
): StateTransitionResult {
  if (!isHealthy) {
    details.trippedAt = now;
    return { circuitBreakerState: 'OPEN', healthStatus: 'unhealthy', consecutiveSuccesses: 0 };
  }
  const nextSuccesses = consecutiveSuccesses + 1;
  if (nextSuccesses >= GPU_MESH_CIRCUIT_BREAKER_CONFIG.consecutiveSuccessesToClose) {
    delete details.trippedAt;
    return { circuitBreakerState: 'CLOSED', healthStatus: 'healthy', consecutiveSuccesses: 0 };
  }
  return { circuitBreakerState: 'HALF_OPEN', healthStatus: 'degraded', consecutiveSuccesses: nextSuccesses };
}

function transitionFromClosed(
  now: number,
  isTripThreshold: boolean,
  isDegradedThreshold: boolean,
  details: Record<string, unknown>,
): StateTransitionResult {
  if (isTripThreshold) {
    details.trippedAt = now;
    return { circuitBreakerState: 'OPEN', healthStatus: 'unhealthy', consecutiveSuccesses: 0 };
  }
  if (isDegradedThreshold) {
    return { circuitBreakerState: 'HALF_OPEN', healthStatus: 'degraded', consecutiveSuccesses: 0 };
  }
  delete details.trippedAt;
  return { circuitBreakerState: 'CLOSED', healthStatus: 'healthy', consecutiveSuccesses: 0 };
}

export function evaluateCircuitBreakerTransition(
  input: CircuitBreakerEvaluationInput,
): CircuitBreakerEvaluationResult {
  const { now, p95Latency, errorRate, current, details } = input;

  const isTripThreshold =
    errorRate >= GPU_MESH_CIRCUIT_BREAKER_CONFIG.failureRateThresholdPct ||
    p95Latency > 2500;
  const isDegradedThreshold = errorRate >= 20.0 || p95Latency > 1500;
  const isHealthy = !isTripThreshold && !isDegradedThreshold;

  const prevState: CircuitBreakerState = current?.circuitBreakerState ?? 'CLOSED';
  const prevSuccesses =
    typeof details.consecutiveSuccesses === 'number' ? details.consecutiveSuccesses : 0;

  let next: StateTransitionResult;
  if (prevState === 'OPEN') {
    next = transitionFromOpen(now, isHealthy, current, details);
  } else if (prevState === 'HALF_OPEN') {
    next = transitionFromHalfOpen(now, isHealthy, prevSuccesses, details);
  } else {
    next = transitionFromClosed(now, isTripThreshold, isDegradedThreshold, details);
  }

  details.consecutiveSuccesses = next.consecutiveSuccesses;
  return { healthStatus: next.healthStatus, circuitBreakerState: next.circuitBreakerState };
}
