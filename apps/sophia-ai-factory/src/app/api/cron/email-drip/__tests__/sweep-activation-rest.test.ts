import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockEvaluateActivation = vi.hoisted(() => vi.fn());
const mockEvaluateToolsNudge = vi.hoisted(() => vi.fn());
const mockProcessDecisions = vi.hoisted(() => vi.fn());
const mockRunNonActivationSweeps = vi.hoisted(() => vi.fn());
const mockLoggerError = vi.hoisted(() => vi.fn());

vi.mock('@/tree/email/lifecycle-email-rules', () => ({
  evaluateActivationReminderEmails: mockEvaluateActivation,
  evaluateToolsNudgeEmails: mockEvaluateToolsNudge,
}));

vi.mock('../sweep-helpers', () => ({
  processDecisions: mockProcessDecisions,
}));

vi.mock('../sweep-non-activation', () => ({
  runNonActivationSweeps: mockRunNonActivationSweeps,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: mockLoggerError },
}));

import { runActivationAndRestSweeps } from '../sweep-activation-rest';

function createMockDb(queryResults: Array<{ results?: unknown[] }>): D1Database {
  let callIndex = 0;
  return {
    prepare: vi.fn(() => ({
      all: vi.fn(async () => queryResults[callIndex++] ?? { results: [] }),
    })),
  } as unknown as D1Database;
}

describe('runActivationAndRestSweeps', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const nowSec = Math.floor(now / 1000);

  beforeEach(() => {
    vi.clearAllMocks();
    mockRunNonActivationSweeps.mockResolvedValue({
      reEngagement: 2,
      winBack: 1,
      postPurchaseNudge: 3,
      firstSuccess: 4,
    });
  });

  it('sweeps activation and tools-nudge candidates, skipping invalid dates and logging errors', async () => {
    const db = createMockDb([
      {
        results: [
          {
            id: 'u-bad-date',
            email: 'bad@example.com',
            name: null,
            createdAt: 'not-a-date',
            first_login_at: null,
            first_video_at: null,
          },
          {
            id: 'u-act-ok',
            email: 'alice@example.com',
            name: null,
            createdAt: '2026-12-09T10:00:00Z',
            first_login_at: '2026-12-09T11:00:00Z',
            first_video_at: 1700000000,
          },
          {
            id: 'u-act-err',
            email: 'err@example.com',
            name: 'Err User',
            createdAt: '2026-12-09T10:00:00Z',
            first_login_at: null,
            first_video_at: null,
          },
        ],
      },
      {
        results: [
          {
            id: 'u-tools-ok',
            email: 'bob@example.com',
            name: 'Bob',
            createdAt: '2026-12-06T10:00:00Z',
            first_login_at: null,
            first_video_at: 1700000500,
          },
        ],
      },
    ]);

    mockEvaluateActivation
      .mockReturnValueOnce([{ templateKey: 'act_d1' }])
      .mockImplementationOnce(() => {
        throw new Error('eval boom');
      });
    mockEvaluateToolsNudge.mockReturnValueOnce([{ templateKey: 'tools_d4' }]);
    mockProcessDecisions.mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    const counts = await runActivationAndRestSweeps(db, now, nowSec);

    expect(counts).toEqual({
      activation: 1,
      toolsNudge: 2,
      reEngagement: 2,
      winBack: 1,
      postPurchaseNudge: 3,
      firstSuccess: 4,
    });
    expect(mockEvaluateActivation).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerFullName: 'alice',
        firstVideoCreatedAt: 1700000000 * 1000,
        locale: 'en',
      }),
      now,
    );
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[email-drip] Activation sweep failed for u-act-err',
      expect.any(Error),
    );
  });

  it('handles undefined query results gracefully', async () => {
    const db = createMockDb([{}, {}]);
    const counts = await runActivationAndRestSweeps(db, now, nowSec);
    expect(counts.activation).toBe(0);
    expect(counts.toolsNudge).toBe(0);
    expect(mockProcessDecisions).not.toHaveBeenCalled();
  });
});
