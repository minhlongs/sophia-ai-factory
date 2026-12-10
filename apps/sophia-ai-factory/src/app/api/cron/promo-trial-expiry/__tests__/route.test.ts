import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockVerifyCronAuth = vi.hoisted(() => vi.fn());
const mockGetD1 = vi.hoisted(() => vi.fn());
const mockGetExpiredTrialUsers = vi.hoisted(() => vi.fn());
const mockDowngradeExpiredTrial = vi.hoisted(() => vi.fn());
const mockGetTrialEndingSoon = vi.hoisted(() => vi.fn());
const mockSendTrialEndedEmail = vi.hoisted(() => vi.fn());
const mockSendTrialWarningEmail = vi.hoisted(() => vi.fn());
const mockStartCronCheckIn = vi.hoisted(() => vi.fn());
const mockFinishCronCheckIn = vi.hoisted(() => vi.fn());
const mockFailCronCheckIn = vi.hoisted(() => vi.fn());

vi.mock('@/seed/security/cron-auth', () => ({
  verifyCronAuth: mockVerifyCronAuth,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

vi.mock('@/land/promo/promo-repo', () => ({
  getExpiredTrialUsers: mockGetExpiredTrialUsers,
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: mockStartCronCheckIn,
  finishCronCheckIn: mockFinishCronCheckIn,
  failCronCheckIn: mockFailCronCheckIn,
}));

vi.mock('../promo-trial-helpers', () => ({
  downgradeExpiredTrial: mockDowngradeExpiredTrial,
  getTrialEndingSoon: mockGetTrialEndingSoon,
  sendTrialEndedEmail: mockSendTrialEndedEmail,
  sendTrialWarningEmail: mockSendTrialWarningEmail,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { GET } from '../route';

function makeRequest(): NextRequest {
  return new NextRequest('http://localhost/api/cron/promo-trial-expiry');
}

describe('GET /api/cron/promo-trial-expiry', () => {
  const fakeDb = {} as unknown as D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockVerifyCronAuth.mockReturnValue(null);
    mockStartCronCheckIn.mockReturnValue({ id: 'ci-promo' });
    mockGetD1.mockResolvedValue(fakeDb);
  });

  it('returns auth error when verifyCronAuth fails', async () => {
    mockVerifyCronAuth.mockReturnValueOnce(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    );
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  it('downgrades expired trials, sends warning emails, and counts per-user failures', async () => {
    mockGetExpiredTrialUsers.mockResolvedValueOnce([
      { user_id: 'u1', email: 'u1@example.com' },
      { user_id: 'u2', email: null },
      { user_id: 'u3', email: 'u3@example.com' },
    ]);
    mockDowngradeExpiredTrial
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('downgrade failed'));
    mockSendTrialEndedEmail.mockResolvedValue(undefined);

    mockGetTrialEndingSoon.mockResolvedValueOnce([
      { email: 'warn1@example.com' },
      { email: null },
      { email: 'warn-fail@example.com' },
    ]);
    mockSendTrialWarningEmail
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('smtp fail'));

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      expired: 2,
      warned: 1,
      failed: 1,
      cron: 'promo-trial-expiry',
    });
    expect(mockSendTrialEndedEmail).toHaveBeenCalledTimes(1);
    expect(mockFinishCronCheckIn).toHaveBeenCalled();
  });

  it('returns 500 when D1 binding is unavailable', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    const res = await GET(makeRequest());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toContain('D1 database binding not available');
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });

  it('returns 500 with unknown error string when non-Error is thrown', async () => {
    mockGetExpiredTrialUsers.mockRejectedValueOnce('string-boom');
    const res = await GET(makeRequest());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: 'unknown' });
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });
});
