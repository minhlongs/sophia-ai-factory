/**
 * Unit & integration tests for mission-abandon-alert.ts and its
 * /api/cron/mission-abandon-scan caller.
 * Verifies real production alert dispatch, >= 5x baseline spike gating,
 * 2-hour KV throttle behavior, synthetic-monitor isolation, and fail-safe handling.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { triggerMissionAbandonSpikeAlert } from '../mission-abandon-alert';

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
  startCronCheckIn: vi.fn(() => ({ checkInId: 'ci-2' })),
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
import { GET as missionAbandonScanGET } from '@/app/api/cron/mission-abandon-scan/route';

const mockCreateRealtimeAlert = vi.mocked(createRealtimeAlert);
const mockLoggerError = vi.mocked(logger.error);
const mockGetD1Safe = vi.mocked(getD1Safe);

const TWO_HOURS_SECONDS = 2 * 60 * 60;

function makeMockD1(row: { window_count: number; baseline_hourly: number }) {
  const all = vi.fn(async () => ({ results: [row] }));
  const bind = vi.fn(() => ({ all }));
  const prepare = vi.fn(() => ({ bind }));
  return { prepare } as unknown as NonNullable<Awaited<ReturnType<typeof getD1Safe>>>;
}

describe('triggerMissionAbandonSpikeAlert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as Record<string, unknown>).EXPERIMENT_KV;
    delete (globalThis as Record<string, unknown>).__env__;
    delete (globalThis as Record<string, unknown>).__env;
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('dispatches a critical platform alert isolated to SYNTHETIC_USER_ID', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-abandon-001');

    const result = await triggerMissionAbandonSpikeAlert({
      windowAbandons: 25,
      baselineAbandons: 5,
      multiplier: 5,
      windowMs: 60 * 60 * 1000,
    });

    expect(result).toBe('alert-abandon-001');
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);
    expect(mockCreateRealtimeAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: SYNTHETIC_USER_ID,
        licenseNonce: '',
        type: 'platform.mission_abandon_spike',
        severity: 'critical',
        title: 'Mission Abandon Spike',
        message: '25 abandons in 60m — 5.00x above baseline (5).',
        metadata: {
          windowAbandons: 25,
          baselineAbandons: 5,
          multiplier: 5,
          ratio: '5.00',
          windowMs: 3600000,
          reason: 'MISSION_ABANDON_SPIKE',
        },
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('handles zero baseline safely with ratio "inf" and sets 2-day expiry', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-abandon-zero');
    const before = Date.now();

    const result = await triggerMissionAbandonSpikeAlert({
      windowAbandons: 12,
      baselineAbandons: 0,
      multiplier: 12,
      windowMs: 90 * 60 * 1000,
    });

    const after = Date.now();
    expect(result).toBe('alert-abandon-zero');
    const callArg = mockCreateRealtimeAlert.mock.calls[0][0];
    expect(callArg.message).toBe('12 abandons in 90m — infx above baseline (0).');
    expect(callArg.metadata).toMatchObject({ ratio: 'inf' });

    const expiresAt = callArg.expiresAt as Date;
    const twoDaysMs = 2 * 24 * 60 * 60 * 1000;
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + twoDaysMs - 1000);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + twoDaysMs + 1000);
  });

  it('fails safe by returning null and logging when createRealtimeAlert rejects', async () => {
    mockCreateRealtimeAlert.mockRejectedValueOnce(new Error('D1 write timeout'));

    const res1 = await triggerMissionAbandonSpikeAlert({
      windowAbandons: 50,
      baselineAbandons: 5,
      multiplier: 10,
      windowMs: 60 * 60 * 1000,
    });

    expect(res1).toBeNull();
    expect(mockLoggerError).toHaveBeenCalledWith('[mission-abandon-alert] dispatch failed', {
      error: 'D1 write timeout',
    });

    mockCreateRealtimeAlert.mockRejectedValueOnce(42);

    const res2 = await triggerMissionAbandonSpikeAlert({
      windowAbandons: 50,
      baselineAbandons: 5,
      multiplier: 10,
      windowMs: 60 * 60 * 1000,
    });

    expect(res2).toBeNull();
    expect(mockLoggerError).toHaveBeenCalledWith('[mission-abandon-alert] dispatch failed', {
      error: '42',
    });
  });

  it('fires via mission-abandon-scan when abandons >= 5x baseline and stays silent below threshold', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-abandon-spike');

    // Below 5x threshold (19 < 4 * 5 = 20) -> no alert
    mockGetD1Safe.mockResolvedValueOnce(makeMockD1({ window_count: 19, baseline_hourly: 4 }));
    const belowRes = await missionAbandonScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/mission-abandon-scan'),
    );
    expect(belowRes.status).toBe(200);
    expect((await belowRes.json()) as { alerted: number }).toMatchObject({ alerted: 0 });
    expect(mockCreateRealtimeAlert).not.toHaveBeenCalled();

    // At/above 5x threshold (25 >= 4 * 5 = 20) -> fires platform alert isolated to SYNTHETIC_USER_ID
    mockGetD1Safe.mockResolvedValueOnce(makeMockD1({ window_count: 25, baseline_hourly: 4 }));
    const aboveRes = await missionAbandonScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/mission-abandon-scan'),
    );
    expect(aboveRes.status).toBe(200);
    expect((await aboveRes.json()) as { alerted: number; throttled: boolean }).toMatchObject({
      alerted: 1,
      throttled: false,
    });
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);
    expect(mockCreateRealtimeAlert.mock.calls[0][0].userId).toBe(SYNTHETIC_USER_ID);
  });

  it('honors 2-hour KV throttle (abandon_alert:global) and suppresses duplicate spikes', async () => {
    const kvStore = new Map<string, string>();
    const kvPut = vi.fn(async (key: string, val: string) => {
      kvStore.set(key, val);
    });
    (globalThis as Record<string, unknown>).EXPERIMENT_KV = {
      get: vi.fn(async (key: string) => kvStore.get(key) ?? null),
      put: kvPut,
    };
    mockCreateRealtimeAlert.mockResolvedValue('alert-abandon-throttled');
    mockGetD1Safe.mockResolvedValue(makeMockD1({ window_count: 30, baseline_hourly: 5 }));

    const firstRes = await missionAbandonScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/mission-abandon-scan'),
    );
    const secondRes = await missionAbandonScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/mission-abandon-scan'),
    );

    expect((await firstRes.json()) as { alerted: number; throttled: boolean }).toMatchObject({
      alerted: 1,
      throttled: false,
    });
    expect((await secondRes.json()) as { alerted: number; throttled: boolean }).toMatchObject({
      alerted: 0,
      throttled: true,
    });
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);
    expect(kvPut).toHaveBeenCalledWith('abandon_alert:global', 'alert-abandon-throttled', {
      expirationTtl: TWO_HOURS_SECONDS,
    });
  });

  it('returns 503 safely when D1 binding is unavailable during scan', async () => {
    mockGetD1Safe.mockResolvedValue(null);

    const res = await missionAbandonScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/mission-abandon-scan'),
    );

    expect(res.status).toBe(503);
    expect(mockCreateRealtimeAlert).not.toHaveBeenCalled();
  });
});
