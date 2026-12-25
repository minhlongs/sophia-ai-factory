import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '../route';

const mockVerifyCronAuth = vi.fn();
const mockGetD1 = vi.fn();
const mockRunSweep = vi.fn();
const mockRecordCronRun = vi.fn();

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: (...args: unknown[]) => mockVerifyCronAuth(...args),
}));
vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));
vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: () => ({ id: 'chk_1' }),
  finishCronCheckIn: vi.fn(),
  failCronCheckIn: vi.fn(),
}));
vi.mock('@/tree/cron/run-tracker', () => ({
  recordCronRun: (...args: unknown[]) => mockRecordCronRun(...args),
}));
vi.mock('@/tree/affiliate/zai-radar', () => ({
  runRolling347PolicyReverifySweep: (...args: unknown[]) => mockRunSweep(...args),
}));

describe('GET /api/cron/zai-347-policy-reverify', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyCronAuth.mockReturnValue(null);
    mockRecordCronRun.mockResolvedValue(undefined);
  });

  it('returns 503 when D1 binding is unavailable', async () => {
    mockGetD1.mockResolvedValue(null);
    const req = new NextRequest('https://aff.mekongmind.com/api/cron/zai-347-policy-reverify');
    const res = await GET(req);
    expect(res.status).toBe(503);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body).toEqual({ ok: false, error: 'no_d1' });
  });

  it('runs rolling sweep with clamped batchSize and returns cursor + changed counts', async () => {
    mockGetD1.mockResolvedValue({ prepare: vi.fn() });
    mockRunSweep.mockResolvedValue({
      sweptCount: 6,
      changedCount: 1,
      cursorNextIndex: 6,
      lastSweepAtIso: '2026-12-26T14:00:00.000Z',
      newEvents: [{ id: 'evt_live_1' }],
    });

    const req = new NextRequest(
      'https://aff.mekongmind.com/api/cron/zai-347-policy-reverify?batchSize=6',
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      sweptCount: number;
      changedCount: number;
      cursorNextIndex: number;
    };
    expect(body.ok).toBe(true);
    expect(body.sweptCount).toBe(6);
    expect(body.changedCount).toBe(1);
    expect(body.cursorNextIndex).toBe(6);
    expect(mockRunSweep).toHaveBeenCalledWith(expect.anything(), { batchSize: 6 });
    expect(mockRecordCronRun).toHaveBeenCalledWith(
      expect.anything(),
      'zai-347-policy-reverify',
      'success',
    );
  });
});
