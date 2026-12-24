/**
 * Unit & integration tests for circuit-breaker-alert.ts and its
 * /api/cron/circuit-breaker-scan caller.
 * Verifies real production OPEN/HALF_OPEN alert dispatch, 15-minute KV cooldown
 * throttling, keyRef truncation, and safe degradation when KV or D1 is unavailable.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { triggerCircuitBreakerOpenAlert } from '../circuit-breaker-alert';

vi.mock('@/tree/alerts/realtime-alert-service', () => ({
  createRealtimeAlert: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/seed/config/synthetic-monitoring', () => ({
  SYNTHETIC_USER_ID: 'synthetic-monitor',
}));

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: vi.fn(() => null),
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: vi.fn(() => ({ checkInId: 'ci-3' })),
  finishCronCheckIn: vi.fn(),
  failCronCheckIn: vi.fn(),
}));

vi.mock('@/land/cron/run-tracker', () => ({
  wasRecentlyRun: vi.fn(async () => false),
  recordCronRun: vi.fn(async () => undefined),
}));

vi.mock('@/seed/db/client', () => ({
  getD1Safe: vi.fn(),
}));

import { createRealtimeAlert } from '@/tree/alerts/realtime-alert-service';
import { logger } from '@/seed/utils/logger-utility';
import { SYNTHETIC_USER_ID } from '@/seed/config/synthetic-monitoring';
import { getD1Safe } from '@/seed/db/client';
import { GET as circuitBreakerScanGET } from '@/app/api/cron/circuit-breaker-scan/route';

const mockCreateRealtimeAlert = vi.mocked(createRealtimeAlert);
const mockLoggerError = vi.mocked(logger.error);
const mockGetD1Safe = vi.mocked(getD1Safe);

const FIFTEEN_MINUTES_SECONDS = 15 * 60;

interface MockCircuitRow {
  service: string;
  key_ref: string;
  state: string;
  failure_count: number;
}

function makeMockD1(rows: MockCircuitRow[]) {
  const all = vi.fn(async () => ({ results: rows }));
  const prepare = vi.fn(() => ({ all }));
  return { prepare } as unknown as NonNullable<Awaited<ReturnType<typeof getD1Safe>>>;
}

describe('triggerCircuitBreakerOpenAlert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as Record<string, unknown>).EXPERIMENT_KV;
    delete (globalThis as Record<string, unknown>).__env__;
    delete (globalThis as Record<string, unknown>).__env;
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('fires a high-severity platform alert on OPEN breaker transition and truncates keyRef in message', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-cb-001');

    const result = await triggerCircuitBreakerOpenAlert({
      service: 'openrouter',
      keyRef: 'keyref-abcdef123456',
      failureCount: 5,
      state: 'OPEN',
    });

    expect(result).toBe('alert-cb-001');
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);
    expect(mockCreateRealtimeAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: SYNTHETIC_USER_ID,
        licenseNonce: '',
        type: 'platform.circuit_breaker',
        severity: 'high',
        title: 'Circuit OPEN — openrouter',
        message: 'Provider openrouter circuit opened after 5 failures (keyRef=keyref-a).',
        metadata: {
          service: 'openrouter',
          keyRef: 'keyref-abcdef123456',
          failureCount: 5,
          state: 'OPEN',
          reason: 'CIRCUIT_TRIP',
        },
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('sets expiresAt to 7 days from now', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-cb-expiry');
    const before = Date.now();

    await triggerCircuitBreakerOpenAlert({
      service: 'openrouter',
      keyRef: 'short',
      failureCount: 5,
      state: 'OPEN',
    });

    const after = Date.now();
    const callArg = mockCreateRealtimeAlert.mock.calls[0][0];
    const expiresAt = callArg.expiresAt as Date;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
  });

  it('handles failing D1 writes safely by returning null and logging error', async () => {
    mockCreateRealtimeAlert.mockRejectedValueOnce(new Error('D1 binding unavailable'));

    const res1 = await triggerCircuitBreakerOpenAlert({
      service: 'elevenlabs',
      keyRef: 'el-key-12345678',
      failureCount: 7,
      state: 'OPEN',
    });

    expect(res1).toBeNull();
    expect(mockLoggerError).toHaveBeenCalledWith('[circuit-breaker-alert] dispatch failed', {
      service: 'elevenlabs',
      error: 'D1 binding unavailable',
    });

    mockCreateRealtimeAlert.mockRejectedValueOnce('unexpected non-error rejection');

    const res2 = await triggerCircuitBreakerOpenAlert({
      service: 'did',
      keyRef: 'did-key-1234',
      failureCount: 3,
      state: 'HALF_OPEN',
    });

    expect(res2).toBeNull();
    expect(mockLoggerError).toHaveBeenCalledWith('[circuit-breaker-alert] dispatch failed', {
      service: 'did',
      error: 'unexpected non-error rejection',
    });
  });

  it('respects 15-minute KV cooldown per service+keyRef via circuit-breaker-scan', async () => {
    const kvStore = new Map<string, string>();
    const kvPut = vi.fn(async (key: string, val: string) => {
      kvStore.set(key, val);
    });
    (globalThis as Record<string, unknown>).EXPERIMENT_KV = {
      get: vi.fn(async (key: string) => kvStore.get(key) ?? null),
      put: kvPut,
    };
    mockCreateRealtimeAlert
      .mockResolvedValueOnce('alert-cb-openrouter')
      .mockResolvedValueOnce('alert-cb-heygen');

    mockGetD1Safe.mockResolvedValue(
      makeMockD1([
        { service: 'openrouter', key_ref: 'key-11112222', state: 'OPEN', failure_count: 5 },
        { service: 'heygen', key_ref: 'key-33334444', state: 'HALF_OPEN', failure_count: 3 },
      ]),
    );

    const firstRes = await circuitBreakerScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/circuit-breaker-scan'),
    );
    const secondRes = await circuitBreakerScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/circuit-breaker-scan'),
    );

    expect((await firstRes.json()) as { openCount: number; alerted: number }).toEqual({
      status: 'ok',
      openCount: 2,
      alerted: 2,
    });
    expect((await secondRes.json()) as { openCount: number; alerted: number }).toEqual({
      status: 'ok',
      openCount: 2,
      alerted: 0,
    });
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(2);
    expect(kvPut).toHaveBeenCalledWith('cb_alert:openrouter:key-11112222', 'alert-cb-openrouter', {
      expirationTtl: FIFTEEN_MINUTES_SECONDS,
    });
    expect(kvPut).toHaveBeenCalledWith('cb_alert:heygen:key-33334444', 'alert-cb-heygen', {
      expirationTtl: FIFTEEN_MINUTES_SECONDS,
    });
  });

  it('degrades safely when KV binding is absent (still dispatches alert) and when D1 is absent (503)', async () => {
    // Missing KV -> scan still dispatches alert (observability never silently lost)
    mockCreateRealtimeAlert.mockResolvedValue('alert-cb-no-kv');
    mockGetD1Safe.mockResolvedValueOnce(
      makeMockD1([{ service: 'nowpayments', key_ref: 'np-key-9999', state: 'OPEN', failure_count: 4 }]),
    );

    const noKvRes = await circuitBreakerScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/circuit-breaker-scan'),
    );
    expect(noKvRes.status).toBe(200);
    expect((await noKvRes.json()) as { alerted: number }).toMatchObject({ alerted: 1 });
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);

    // Missing D1 -> scan returns 503 without throwing
    mockGetD1Safe.mockResolvedValueOnce(null);
    const noD1Res = await circuitBreakerScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/circuit-breaker-scan'),
    );
    expect(noD1Res.status).toBe(503);
  });
});
