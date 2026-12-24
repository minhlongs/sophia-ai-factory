import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEvaluateReEngagement = vi.hoisted(() => vi.fn());
const mockEvaluateWinBack = vi.hoisted(() => vi.fn());
const mockProcessDecisions = vi.hoisted(() => vi.fn());
const mockRunPostPurchaseNudgeSweep = vi.hoisted(() => vi.fn());
const mockRunFirstSuccessSweep = vi.hoisted(() => vi.fn());
const mockLoggerError = vi.hoisted(() => vi.fn());

vi.mock('@/tree/email/lifecycle-email-rules', () => ({
  evaluateReEngagementD14Emails: mockEvaluateReEngagement,
  evaluateWinBackEmails: mockEvaluateWinBack,
}));

vi.mock('../sweep-helpers', () => ({
  processDecisions: mockProcessDecisions,
}));

vi.mock('../sweep-post-purchase', () => ({
  runPostPurchaseNudgeSweep: mockRunPostPurchaseNudgeSweep,
  runFirstSuccessSweep: mockRunFirstSuccessSweep,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: mockLoggerError },
}));

import { runNonActivationSweeps } from '../sweep-non-activation';

function createMockDb(queryResults: Array<{ results?: unknown[] }>): D1Database {
  let callIndex = 0;
  return {
    prepare: vi.fn(() => ({
      all: vi.fn(async () => queryResults[callIndex++] ?? { results: [] }),
    })),
  } as unknown as D1Database;
}

describe('runNonActivationSweeps', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const nowSec = Math.floor(now / 1000);

  beforeEach(() => {
    vi.clearAllMocks();
    mockRunPostPurchaseNudgeSweep.mockResolvedValue(5);
    mockRunFirstSuccessSweep.mockResolvedValue(6);
  });

  it('processes re-engagement and win-back candidates including edge cases and errors', async () => {
    const db = createMockDb([
      {
        results: [
          {
            id: 're-bad',
            email: 'bad@example.com',
            name: null,
            createdAt: 'invalid-date',
            last_login_at: null,
            last_video_at: null,
            sub_status: null,
          },
          {
            id: 're-active',
            email: 'active@example.com',
            name: null,
            createdAt: '2026-11-26T00:00:00Z',
            last_login_at: '2026-11-28T00:00:00Z',
            last_video_at: 1700000000,
            sub_status: 'active',
          },
          {
            id: 're-inactive-err',
            email: 'err@example.com',
            name: 'Err',
            createdAt: '2026-11-26T00:00:00Z',
            last_login_at: null,
            last_video_at: null,
            sub_status: 'cancelled',
          },
        ],
      },
      {
        results: [
          {
            user_id: 'wb-bad',
            email: 'wbbad@example.com',
            name: null,
            updated_at: 'not-a-date',
          },
          {
            user_id: 'wb-ok',
            email: 'wbok@example.com',
            name: null,
            updated_at: '2026-10-10T00:00:00Z',
          },
          {
            user_id: 'wb-err',
            email: 'wberr@example.com',
            name: 'WB Err',
            updated_at: '2026-10-10T00:00:00Z',
          },
        ],
      },
    ]);

    mockEvaluateReEngagement
      .mockReturnValueOnce([{ templateKey: 're_d14' }])
      .mockImplementationOnce(() => {
        throw new Error('re boom');
      });
    mockEvaluateWinBack
      .mockReturnValueOnce([{ templateKey: 'wb_d60' }])
      .mockImplementationOnce(() => {
        throw new Error('wb boom');
      });
    mockProcessDecisions.mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    const counts = await runNonActivationSweeps(db, now, nowSec);

    expect(counts).toEqual({
      reEngagement: 1,
      winBack: 2,
      postPurchaseNudge: 5,
      firstSuccess: 6,
    });
    expect(mockEvaluateReEngagement).toHaveBeenCalledWith(
      expect.objectContaining({
        subscriptionActive: true,
        ownerFullName: 'active',
        lastActivityAt: Date.parse('2026-11-28T00:00:00Z'),
      }),
      now,
    );
    expect(mockEvaluateWinBack).toHaveBeenCalledWith(
      expect.objectContaining({
        cancelledAtIso: '2026-10-10',
        ownerFullName: 'wbok',
      }),
      now,
    );
    expect(mockLoggerError).toHaveBeenCalledTimes(2);
  });

  it('handles empty/undefined results cleanly', async () => {
    const db = createMockDb([{}, {}]);
    const counts = await runNonActivationSweeps(db, now, nowSec);
    expect(counts).toEqual({
      reEngagement: 0,
      winBack: 0,
      postPurchaseNudge: 5,
      firstSuccess: 6,
    });
  });
});
