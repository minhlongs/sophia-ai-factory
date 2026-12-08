/**
 * Unit & integration tests for billing-anomaly-alert.ts and its
 * /api/cron/billing-anomaly-scan caller.
 * Verifies real production alert dispatch, >= 3x baseline threshold gating,
 * 6-hour KV throttle enforcement, tenant scoping, and fail-safe error handling.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { triggerBillingAnomalyAlert } from '../billing-anomaly-alert';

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

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: vi.fn(() => null),
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: vi.fn(() => ({ checkInId: 'ci-1' })),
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
import { getD1Safe } from '@/seed/db/client';
import { GET as billingAnomalyScanGET } from '@/app/api/cron/billing-anomaly-scan/route';

const mockCreateRealtimeAlert = vi.mocked(createRealtimeAlert);
const mockLoggerError = vi.mocked(logger.error);
const mockGetD1Safe = vi.mocked(getD1Safe);

const SIX_HOURS_SECONDS = 6 * 60 * 60;

interface MockWorkspaceSpendRow {
  workspace_id: string;
  spend_24h_cents: number;
  baseline_daily_cents: number;
  owner_user_id: string;
}

function makeMockD1(rows: MockWorkspaceSpendRow[]) {
  const all = vi.fn(async () => ({ results: rows }));
  const bind = vi.fn(() => ({ all }));
  const prepare = vi.fn(() => ({ bind }));
  return { prepare } as unknown as NonNullable<Awaited<ReturnType<typeof getD1Safe>>>;
}

describe('triggerBillingAnomalyAlert', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as Record<string, unknown>).EXPERIMENT_KV;
    delete (globalThis as Record<string, unknown>).__env__;
    delete (globalThis as Record<string, unknown>).__env;
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('dispatches a tenant-scoped alert with formatted ratio and dollar amounts', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-billing-001');

    const result = await triggerBillingAnomalyAlert({
      userId: 'owner-user-123',
      workspaceId: 'ws-alpha',
      currentSpendCents: 3500,
      baselineSpendCents: 1000,
      multiplier: 3.5,
    });

    expect(result).toBe('alert-billing-001');
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);
    expect(mockCreateRealtimeAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'owner-user-123',
        licenseNonce: '',
        type: 'platform.billing_anomaly',
        severity: 'medium',
        title: 'Billing Anomaly Detected',
        message: 'Spend 3.50x above baseline ($35.00 vs $10.00 expected).',
        metadata: {
          workspaceId: 'ws-alpha',
          currentSpendCents: 3500,
          baselineSpendCents: 1000,
          multiplier: 3.5,
          ratio: '3.50',
          reason: 'BILLING_ANOMALY',
        },
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('handles zero baseline safely with ratio "inf" and sets 3-day expiry', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-billing-zero-base');
    const before = Date.now();

    const result = await triggerBillingAnomalyAlert({
      userId: 'owner-user-zero',
      workspaceId: 'ws-zero',
      currentSpendCents: 500,
      baselineSpendCents: 0,
      multiplier: 999,
    });

    const after = Date.now();
    expect(result).toBe('alert-billing-zero-base');
    const callArg = mockCreateRealtimeAlert.mock.calls[0][0];
    expect(callArg.message).toBe('Spend infx above baseline ($5.00 vs $0.00 expected).');
    expect(callArg.metadata).toMatchObject({ ratio: 'inf' });

    const expiresAt = callArg.expiresAt as Date;
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + threeDaysMs - 1000);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + threeDaysMs + 1000);
  });

  it('fails safe by returning null and logging on Error and non-Error rejections', async () => {
    mockCreateRealtimeAlert.mockRejectedValueOnce(new Error('D1 connection lost'));

    const res1 = await triggerBillingAnomalyAlert({
      userId: 'owner-err-1',
      workspaceId: 'ws-err-1',
      currentSpendCents: 4000,
      baselineSpendCents: 1000,
      multiplier: 4,
    });

    expect(res1).toBeNull();
    expect(mockLoggerError).toHaveBeenCalledWith('[billing-anomaly-alert] dispatch failed', {
      userId: 'owner-err-1',
      error: 'D1 connection lost',
    });

    mockCreateRealtimeAlert.mockRejectedValueOnce('raw string failure');

    const res2 = await triggerBillingAnomalyAlert({
      userId: 'owner-err-2',
      workspaceId: 'ws-err-2',
      currentSpendCents: 4000,
      baselineSpendCents: 1000,
      multiplier: 4,
    });

    expect(res2).toBeNull();
    expect(mockLoggerError).toHaveBeenCalledWith('[billing-anomaly-alert] dispatch failed', {
      userId: 'owner-err-2',
      error: 'raw string failure',
    });
  });

  it('fires via billing-anomaly-scan when spend >= 3x baseline and does not fire on normal spend', async () => {
    mockCreateRealtimeAlert.mockResolvedValue('alert-scan-fire');
    mockGetD1Safe.mockResolvedValue(
      makeMockD1([
        {
          workspace_id: 'ws-anomaly',
          spend_24h_cents: 3500,
          baseline_daily_cents: 1000,
          owner_user_id: 'user-anomaly',
        },
        {
          workspace_id: 'ws-normal',
          spend_24h_cents: 2999,
          baseline_daily_cents: 1000,
          owner_user_id: 'user-normal',
        },
      ]),
    );

    const res = await billingAnomalyScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/billing-anomaly-scan'),
    );
    const body = (await res.json()) as { status: string; scanned: number; alerted: number };

    expect(res.status).toBe(200);
    expect(body).toEqual({ status: 'ok', scanned: 2, alerted: 1 });
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(1);
    expect(mockCreateRealtimeAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-anomaly',
        metadata: expect.objectContaining({ workspaceId: 'ws-anomaly' }),
      }),
    );
  });

  it('honors KV throttle (6h TTL) and isolates throttle keys per tenant workspace', async () => {
    const kvStore = new Map<string, string>();
    const kvPut = vi.fn(async (key: string, val: string) => {
      kvStore.set(key, val);
    });
    (globalThis as Record<string, unknown>).EXPERIMENT_KV = {
      get: vi.fn(async (key: string) => kvStore.get(key) ?? null),
      put: kvPut,
    };
    mockCreateRealtimeAlert
      .mockResolvedValueOnce('alert-ws-a')
      .mockResolvedValueOnce('alert-ws-b');

    mockGetD1Safe.mockResolvedValue(
      makeMockD1([
        {
          workspace_id: 'ws-tenant-a',
          spend_24h_cents: 4000,
          baseline_daily_cents: 1000,
          owner_user_id: 'user-tenant-a',
        },
        {
          workspace_id: 'ws-tenant-b',
          spend_24h_cents: 8000,
          baseline_daily_cents: 2000,
          owner_user_id: 'user-tenant-b',
        },
      ]),
    );

    const firstRes = await billingAnomalyScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/billing-anomaly-scan'),
    );
    const secondRes = await billingAnomalyScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/billing-anomaly-scan'),
    );

    expect((await firstRes.json()) as { alerted: number }).toMatchObject({ alerted: 2 });
    expect((await secondRes.json()) as { alerted: number }).toMatchObject({ alerted: 0 });
    expect(mockCreateRealtimeAlert).toHaveBeenCalledTimes(2);
    expect(kvPut).toHaveBeenCalledWith('billing_alert:ws-tenant-a', 'alert-ws-a', {
      expirationTtl: SIX_HOURS_SECONDS,
    });
    expect(kvPut).toHaveBeenCalledWith('billing_alert:ws-tenant-b', 'alert-ws-b', {
      expirationTtl: SIX_HOURS_SECONDS,
    });
  });

  it('returns 503 safely when D1 binding is unavailable during scan', async () => {
    mockGetD1Safe.mockResolvedValue(null);

    const res = await billingAnomalyScanGET(
      new NextRequest('https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/cron/billing-anomaly-scan'),
    );

    expect(res.status).toBe(503);
    expect(mockCreateRealtimeAlert).not.toHaveBeenCalled();
  });
});
