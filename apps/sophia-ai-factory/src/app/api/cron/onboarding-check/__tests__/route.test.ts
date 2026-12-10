import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockVerifyCronAuth = vi.hoisted(() => vi.fn());
const mockRecordCronRun = vi.hoisted(() => vi.fn());
const mockWasRecentlyRun = vi.hoisted(() => vi.fn());
const mockStartCronCheckIn = vi.hoisted(() => vi.fn());
const mockFinishCronCheckIn = vi.hoisted(() => vi.fn());
const mockFailCronCheckIn = vi.hoisted(() => vi.fn());
const mockGetD1 = vi.hoisted(() => vi.fn());

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: mockVerifyCronAuth,
}));

vi.mock('@/land/cron/run-tracker', () => ({
  recordCronRun: mockRecordCronRun,
  wasRecentlyRun: mockWasRecentlyRun,
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: mockStartCronCheckIn,
  finishCronCheckIn: mockFinishCronCheckIn,
  failCronCheckIn: mockFailCronCheckIn,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { GET } from '../route';

function makeRequest(): NextRequest {
  return new NextRequest('http://localhost/api/cron/onboarding-check');
}

describe('GET /api/cron/onboarding-check', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyCronAuth.mockReturnValue(null);
    mockStartCronCheckIn.mockReturnValue({ id: 'ci-1' });
    mockWasRecentlyRun.mockResolvedValue(false);
    mockRecordCronRun.mockResolvedValue(undefined);
  });

  it('returns auth error when verifyCronAuth rejects', async () => {
    mockVerifyCronAuth.mockReturnValueOnce(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }));
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  it('returns 503 when D1 binding is unavailable', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    const res = await GET(makeRequest());
    expect(res.status).toBe(503);
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });

  it('skips when recently run within idempotency window', async () => {
    mockGetD1.mockResolvedValueOnce({} as unknown as D1Database);
    mockWasRecentlyRun.mockResolvedValueOnce(true);
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, skipped: 'recent_run' });
    expect(mockFinishCronCheckIn).toHaveBeenCalled();
  });

  it('flags at-risk tenants and skips on-track tenants', async () => {
    const oldDate = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString();
    const freshDate = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();

    const runMock = vi.fn().mockResolvedValue({ success: true });
    const db = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('FROM tenants')) {
          return {
            all: vi.fn().mockResolvedValue({
              results: [
                {
                  id: 't-risk',
                  name: 'Risk Co',
                  onboarding_status: 'in_progress',
                  onboarding_progress_pct: 10,
                  created_at: oldDate,
                },
                {
                  id: 't-ok',
                  name: 'Fresh Co',
                  onboarding_status: 'in_progress',
                  onboarding_progress_pct: 50,
                  created_at: freshDate,
                },
              ],
            }),
          };
        }
        if (sql.includes('FROM onboarding_progress')) {
          return {
            bind: vi.fn(() => ({
              all: vi.fn().mockResolvedValue({ results: [{ milestone: 'kickoff_completed' }] }),
            })),
          };
        }
        return {
          bind: vi.fn(() => ({ run: runMock })),
        };
      }),
    } as unknown as D1Database;

    mockGetD1.mockResolvedValueOnce(db);

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, checked: 2, atRisk: 1, alertsLogged: 1, errors: [] });
    expect(runMock).toHaveBeenCalledTimes(2);
    expect(mockRecordCronRun).toHaveBeenCalledWith(db, 'onboarding-check', 'success');
    expect(mockFinishCronCheckIn).toHaveBeenCalled();
  });

  it('records failure and returns 500 when per-tenant check throws', async () => {
    const oldDate = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    const db = {
      prepare: vi.fn((sql: string) => {
        if (sql.includes('FROM tenants')) {
          return {
            all: vi.fn().mockResolvedValue({
              results: [
                {
                  id: 't-err',
                  name: 'Err Co',
                  onboarding_status: 'in_progress',
                  onboarding_progress_pct: 0,
                  created_at: oldDate,
                },
              ],
            }),
          };
        }
        return {
          bind: vi.fn(() => ({
            all: vi.fn().mockRejectedValue(new Error('milestone query failed')),
          })),
        };
      }),
    } as unknown as D1Database;

    mockGetD1.mockResolvedValueOnce(db);

    const res = await GET(makeRequest());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; errors: string[] };
    expect(body.ok).toBe(false);
    expect(body.errors).toEqual(['t-err: milestone query failed']);
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });

  it('handles fatal sweep error and returns 500', async () => {
    const db = {
      prepare: vi.fn(() => ({
        all: vi.fn().mockRejectedValue(new Error('D1 crashed')),
      })),
    } as unknown as D1Database;

    mockGetD1.mockResolvedValueOnce(db);

    const res = await GET(makeRequest());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'internal_error' });
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });
});
