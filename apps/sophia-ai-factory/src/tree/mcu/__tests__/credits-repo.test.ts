import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  prepare: vi.fn(),
  batch: vi.fn(),
  getD1: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
  getD1: mocks.getD1,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
  },
}));

import { addCredits, deductCredits, deductMissionCredits } from '../credits-repo';

function mockRun(changes = 1) {
  const run = vi.fn().mockResolvedValue({ meta: { changes } });
  const bind = vi.fn().mockReturnValue({ run });
  return { bind, run };
}

describe('credits-repo', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getD1.mockReturnValue({ prepare: mocks.prepare, batch: mocks.batch });
  });

  it('deductCredits uses raw D1 atomic update and writes a debit ledger row', async () => {
    const update = mockRun(1);
    const ledger = mockRun(1);
    mocks.prepare.mockReturnValueOnce({ first: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce(update).mockReturnValueOnce(ledger);
    mocks.batch.mockResolvedValue([{ meta: { changes: 1 } }]);

    await expect(deductCredits('user-1', 7, 'mission-1', 'command:test')).resolves.toBe(true);

    expect(mocks.prepare).toHaveBeenNthCalledWith(2, expect.stringContaining('UPDATE user_mcu_balance'));
    expect(update.bind).toHaveBeenCalledWith(7, 7, 'user-1', 7);
    expect(mocks.prepare).toHaveBeenNthCalledWith(3, expect.stringContaining('INSERT INTO mcu_transactions'));
    expect(mocks.batch).toHaveBeenCalledWith([{ run: update.run }, { run: ledger.run }]);
    expect(ledger.bind).toHaveBeenCalledWith('user-1', -7, 'command:test', 'mission-1', JSON.stringify({ auto: true }));
  });

  it('deductCredits returns false and skips ledger when balance update writes zero rows', async () => {
    const update = mockRun(0);
    const ledger = mockRun(0);
    mocks.prepare.mockReturnValueOnce({ first: vi.fn().mockResolvedValue(null) })
      .mockReturnValueOnce(update).mockReturnValueOnce(ledger);
    mocks.batch.mockResolvedValue([{ meta: { changes: 0 } }]);

    await expect(deductCredits('user-1', 7, 'mission-1', 'command:test')).resolves.toBe(false);

    expect(mocks.prepare).toHaveBeenNthCalledWith(3, expect.stringContaining('WHERE changes() = 1'));
  });

  it('addCredits uses raw D1 upsert and writes a credit ledger row', async () => {
    const upsert = mockRun(1);
    const ledger = mockRun(1);
    mocks.prepare.mockReturnValueOnce(upsert).mockReturnValueOnce(ledger);

    await expect(addCredits('user-1', 3, 'purchase', { mission_id: 'mission-1' })).resolves.toBe(true);

    expect(mocks.prepare).toHaveBeenNthCalledWith(1, expect.stringContaining('INSERT INTO user_mcu_balance'));
    expect(upsert.bind).toHaveBeenCalledWith('user-1', 3, 3);
    expect(mocks.prepare).toHaveBeenNthCalledWith(2, expect.stringContaining('INSERT INTO mcu_transactions'));
    expect(ledger.bind).toHaveBeenCalledWith('user-1', 3, 'purchase', JSON.stringify({ mission_id: 'mission-1' }));
  });

  it('addCredits returns false when raw D1 is unavailable', async () => {
    mocks.getD1.mockReturnValue(null);

    await expect(addCredits('user-1', 3, 'purchase')).resolves.toBe(false);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, -5])(
    'deductCredits returns false for non-positive or non-finite amount %s without touching D1 (#446)',
    async (badAmount) => {
      await expect(deductCredits('user-1', badAmount, 'mission-1', 'command:test')).resolves.toBe(false);
      expect(mocks.getD1).not.toHaveBeenCalled();
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, -5])(
    'addCredits returns false for non-positive or non-finite amount %s without touching D1 (#446)',
    async (badAmount) => {
      await expect(addCredits('user-1', badAmount, 'purchase')).resolves.toBe(false);
      expect(mocks.getD1).not.toHaveBeenCalled();
    },
  );

  it('deductCredits returns false when D1 is unavailable or throws', async () => {
    mocks.getD1.mockReturnValueOnce(null);
    await expect(deductCredits('user-1', 5, 'mission-1', 'command:test')).resolves.toBe(false);

    mocks.getD1.mockRejectedValueOnce(new Error('D1 boom'));
    await expect(deductCredits('user-1', 5, 'mission-1', 'command:test')).resolves.toBe(false);
  });

  it('deductMissionCredits validates parameters and handles D1 unavailability', async () => {
    const invalidRes = await deductMissionCredits('user-1', 0, 'mission-1', 'run');
    expect(invalidRes.ok).toBe(false);
    if (!invalidRes.ok) {
      expect(invalidRes.error.code).toBe('invalid_input');
    }

    mocks.getD1.mockReturnValueOnce(null);
    const unavailableRes = await deductMissionCredits('user-1', 5, 'mission-1', 'run');
    expect(unavailableRes.ok).toBe(false);
    if (!unavailableRes.ok) {
      expect(unavailableRes.error.code).toBe('storage_uncertain');
    }
  });
});
