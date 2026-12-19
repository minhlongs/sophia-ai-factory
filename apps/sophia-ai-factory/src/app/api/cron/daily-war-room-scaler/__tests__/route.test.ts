import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { D1Database } from '@/seed/db/client';

const mockGetD1Safe = vi.fn();
const mockRunDailyWarRoomScaler = vi.fn();

vi.mock('@/seed/db/client', () => ({
  getD1Safe: () => mockGetD1Safe(),
}));

vi.mock('@/forest/cron/daily-war-room-scaler-cron', () => ({
  runDailyWarRoomScaler: (deps: unknown) => mockRunDailyWarRoomScaler(deps),
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: vi.fn(() => 'checkin-id'),
  finishCronCheckIn: vi.fn(),
  failCronCheckIn: vi.fn(),
}));

import { GET, POST } from '../route';

const TEST_CRON_SECRET = 'test-war-room-cron-secret-2026';

describe('/api/cron/daily-war-room-scaler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CRON_SECRET', TEST_CRON_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 401 on GET without Authorization header', async () => {
    const req = new NextRequest('https://worker.invalid/api/cron/daily-war-room-scaler');
    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(mockRunDailyWarRoomScaler).not.toHaveBeenCalled();
  });

  it('returns 401 on POST with invalid CRON_SECRET', async () => {
    const req = new NextRequest('https://worker.invalid/api/cron/daily-war-room-scaler', {
      method: 'POST',
      headers: { authorization: 'Bearer wrong-secret' },
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mockRunDailyWarRoomScaler).not.toHaveBeenCalled();
  });

  it('returns 503 when D1 binding is unavailable', async () => {
    mockGetD1Safe.mockResolvedValue(null);
    const req = new NextRequest('https://worker.invalid/api/cron/daily-war-room-scaler', {
      headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
    });

    const res = await GET(req);
    expect(res.status).toBe(503);
    expect(mockRunDailyWarRoomScaler).not.toHaveBeenCalled();
  });

  it('returns 200 on GET with valid CRON_SECRET and invokes runDailyWarRoomScaler with D1', async () => {
    const fakeDb = { prepare: vi.fn() } as unknown as D1Database;
    mockGetD1Safe.mockResolvedValue(fakeDb);
    mockRunDailyWarRoomScaler.mockResolvedValue({
      success: true,
      workspacesScanned: 2,
      campaignsEvaluated: 3,
      positiveRoiCount: 2,
      negativeRoiCount: 1,
      eventsEmitted: 2,
      chinhKySummary: {
        totalBudgetCents: 75_000,
        chinhBinhBudgetCents: 60_000,
        kyBinhBudgetCents: 15_000,
        chinhBinhCount: 2,
        kyBinhCount: 1,
      },
    });

    const req = new NextRequest('https://worker.invalid/api/cron/daily-war-room-scaler', {
      headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(mockRunDailyWarRoomScaler).toHaveBeenCalledWith({ db: fakeDb });

    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(body.eventsEmitted).toBe(2);
    expect(body.chinhKySummary).toEqual({
      totalBudgetCents: 75_000,
      chinhBinhBudgetCents: 60_000,
      kyBinhBudgetCents: 15_000,
      chinhBinhCount: 2,
      kyBinhCount: 1,
    });
  });

  it('returns 200 on POST with valid x-cron-secret header', async () => {
    const fakeDb = { prepare: vi.fn() } as unknown as D1Database;
    mockGetD1Safe.mockResolvedValue(fakeDb);
    mockRunDailyWarRoomScaler.mockResolvedValue({
      success: true,
      workspacesScanned: 0,
      campaignsEvaluated: 0,
      positiveRoiCount: 0,
      negativeRoiCount: 0,
      eventsEmitted: 0,
    });

    const req = new NextRequest('https://worker.invalid/api/cron/daily-war-room-scaler', {
      method: 'POST',
      headers: { 'x-cron-secret': TEST_CRON_SECRET },
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockRunDailyWarRoomScaler).toHaveBeenCalledWith({ db: fakeDb });
  });

  it('returns 500 when runDailyWarRoomScaler reports failure', async () => {
    const fakeDb = { prepare: vi.fn() } as unknown as D1Database;
    mockGetD1Safe.mockResolvedValue(fakeDb);
    mockRunDailyWarRoomScaler.mockResolvedValue({
      success: false,
      workspacesScanned: 1,
      campaignsEvaluated: 1,
      positiveRoiCount: 1,
      negativeRoiCount: 0,
      eventsEmitted: 0,
      failedWorkspaces: ['ws_1'],
      error: 'Failed to emit scaling events for 1 workspace(s)',
    });

    const req = new NextRequest('https://worker.invalid/api/cron/daily-war-room-scaler', {
      headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
    });

    const res = await GET(req);
    expect(res.status).toBe(500);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('error');
  });
});
