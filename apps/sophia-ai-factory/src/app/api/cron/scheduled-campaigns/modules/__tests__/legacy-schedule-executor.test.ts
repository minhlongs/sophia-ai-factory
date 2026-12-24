import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CronRunContext } from '@/seed/observability/cron-check-in';
import type { D1Database } from '@/seed/db/client';

const mockCreateServerClient = vi.hoisted(() => vi.fn());
const mockRecordCronRun = vi.hoisted(() => vi.fn());
const mockFinishCronCheckIn = vi.hoisted(() => vi.fn());
const mockFailCronCheckIn = vi.hoisted(() => vi.fn());
const mockFetchLegacySchedules = vi.hoisted(() => vi.fn());
const mockProcessLegacyScheduleRow = vi.hoisted(() => vi.fn());

vi.mock('@/seed/db/client', () => ({
  createServerClient: mockCreateServerClient,
}));

vi.mock('@/land/cron/run-tracker', () => ({
  recordCronRun: mockRecordCronRun,
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  finishCronCheckIn: mockFinishCronCheckIn,
  failCronCheckIn: mockFailCronCheckIn,
}));

vi.mock('../legacy-schedule-row-processor', () => ({
  fetchLegacySchedules: mockFetchLegacySchedules,
  processLegacyScheduleRow: mockProcessLegacyScheduleRow,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { handleLegacyCron } from '../legacy-schedule-executor';

describe('handleLegacyCron', () => {
  const fakeD1 = {} as unknown as D1Database;
  const fakeDb = {} as unknown as ReturnType<typeof mockCreateServerClient>;
  const cronCtx = { checkInId: 'ci-1' } as unknown as CronRunContext;

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateServerClient.mockReturnValue(fakeDb);
    mockRecordCronRun.mockResolvedValue(undefined);
  });

  it('skips cleanly when legacy table is missing', async () => {
    mockFetchLegacySchedules.mockResolvedValueOnce({
      schedules: null,
      tableMissing: true,
      error: null,
    });

    const res = await handleLegacyCron('2026-12-10', fakeD1, cronCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      created: 0,
      message: 'Table not yet available',
    });
    expect(mockRecordCronRun).toHaveBeenCalledWith(fakeD1, expect.any(String), 'success');
    expect(mockFinishCronCheckIn).toHaveBeenCalled();
  });

  it('finishes cleanly when no schedules are due and d1 is null', async () => {
    mockFetchLegacySchedules.mockResolvedValueOnce({
      schedules: [],
      tableMissing: false,
      error: null,
    });

    const res = await handleLegacyCron('2026-12-10', null, cronCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      created: 0,
      message: 'No scheduled campaigns due',
    });
    expect(mockRecordCronRun).not.toHaveBeenCalled();
  });

  it('processes schedules and records success when all succeed', async () => {
    mockFetchLegacySchedules.mockResolvedValueOnce({
      schedules: [{ id: 's1' }, { id: 's2' }],
      tableMissing: false,
      error: null,
    });
    mockProcessLegacyScheduleRow
      .mockResolvedValueOnce({ created: true })
      .mockResolvedValueOnce({ created: false });

    const res = await handleLegacyCron('2026-12-10', fakeD1, cronCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      created: 1,
      total: 2,
    });
    expect(mockRecordCronRun).toHaveBeenCalledWith(fakeD1, expect.any(String), 'success', undefined);
  });

  it('records failure status when some schedule rows fail', async () => {
    mockFetchLegacySchedules.mockResolvedValueOnce({
      schedules: [{ id: 's1' }, { id: 's2' }],
      tableMissing: false,
      error: null,
    });
    mockProcessLegacyScheduleRow
      .mockResolvedValueOnce({ created: true })
      .mockResolvedValueOnce({ created: false, failureId: 's2' });

    const res = await handleLegacyCron('2026-12-10', fakeD1, cronCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      created: 1,
      total: 2,
      failures: ['s2'],
    });
    expect(mockRecordCronRun).toHaveBeenCalledWith(
      fakeD1,
      expect.any(String),
      'failure',
      'Failed schedules: s2',
    );
  });

  it('returns 500 when fetchError is present', async () => {
    mockFetchLegacySchedules.mockResolvedValueOnce({
      schedules: [{ id: 's1' }],
      tableMissing: false,
      error: new Error('query error'),
    });

    const res = await handleLegacyCron('2026-12-10', fakeD1, cronCtx);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Cron failed' });
    expect(mockRecordCronRun).toHaveBeenCalledWith(
      fakeD1,
      expect.any(String),
      'failure',
      'query error',
    );
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });
});
