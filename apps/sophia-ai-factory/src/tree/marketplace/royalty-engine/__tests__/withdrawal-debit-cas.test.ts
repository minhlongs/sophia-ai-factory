import { describe, it, expect, vi } from 'vitest';
import type { WithdrawalRequestInput } from '../../types';
import { executeDebitCas } from '../withdrawal-debit-cas';

function makeInput(db: WithdrawalRequestInput['db'], amountCents = 500): WithdrawalRequestInput {
  return {
    db,
    creatorId: 'creator_1',
    amountCents,
    rail: 'USDT',
    destinationAddress: 'T123456789',
  };
}

describe('executeDebitCas', () => {
  it('commits atomically via db.batch and returns updated balance and sequence', async () => {
    const batch = vi.fn().mockResolvedValue([{ success: true }, { success: true }]);
    const first = vi.fn().mockResolvedValue({ sequence_num: 3, balance_after_cents: 1200 });
    const db = {
      batch,
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({ first })),
      })),
    } as unknown as WithdrawalRequestInput['db'];

    const result = await executeDebitCas(makeInput(db, 500), 'wd_1', -500, 'pending', 1700000000);

    expect(result.sequenceNum).toBe(4);
    expect(result.remainingBalanceCents).toBe(700);
    expect(result.ledgerId).toContain('led_deb_');
    expect(batch).toHaveBeenCalledTimes(1);
  });

  it('throws INSUFFICIENT_CREATOR_BALANCE immediately without retrying', async () => {
    const first = vi.fn().mockResolvedValue({ sequence_num: 1, balance_after_cents: 100 });
    const db = {
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({ first })),
      })),
    } as unknown as WithdrawalRequestInput['db'];

    await expect(
      executeDebitCas(makeInput(db, 500), 'wd_low', -500, 'pending', 1700000000),
    ).rejects.toThrow('INSUFFICIENT_CREATOR_BALANCE');
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('commits sequentially when db.batch is unavailable and rolls back ledger on withdrawal failure', async () => {
    const deleteRun = vi.fn().mockResolvedValue({ success: true });
    const ledgerRun = vi.fn().mockResolvedValue({ success: true });
    const withdrawalRun = vi.fn().mockRejectedValue(new Error('non-cas fatal error'));

    const db = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn(() => {
          if (sql.includes('SELECT sequence_num')) {
            return { first: vi.fn().mockResolvedValue({ sequence_num: 0, balance_after_cents: 1000 }) };
          }
          if (sql.includes('INSERT INTO creator_earnings_ledger')) {
            return { run: ledgerRun };
          }
          if (sql.includes('INSERT INTO creator_withdrawal_requests')) {
            return { run: withdrawalRun };
          }
          return { run: deleteRun };
        }),
      })),
    } as unknown as WithdrawalRequestInput['db'];

    await expect(
      executeDebitCas(makeInput(db, 400), 'wd_fail', -400, 'pending', 1700000000),
    ).rejects.toThrow('non-cas fatal error');
    expect(ledgerRun).toHaveBeenCalledTimes(1);
    expect(withdrawalRun).toHaveBeenCalledTimes(1);
    expect(deleteRun).toHaveBeenCalledTimes(1);
  });

  it('retries on CAS constraint conflict and succeeds on subsequent attempt', async () => {
    let attempts = 0;
    const batch = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed');
      }
      return [{ success: true }, { success: true }];
    });

    const db = {
      batch,
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn().mockResolvedValue({ sequence_num: attempts, balance_after_cents: 1000 }),
        })),
      })),
    } as unknown as WithdrawalRequestInput['db'];

    const result = await executeDebitCas(makeInput(db, 200), 'wd_retry', -200, 'pending', 1700000000);
    expect(attempts).toBe(2);
    expect(result.remainingBalanceCents).toBe(800);
  });

  it('succeeds via sequential statements when db.batch is not provided', async () => {
    const ledgerRun = vi.fn().mockResolvedValue({ success: true });
    const withdrawalRun = vi.fn().mockResolvedValue({ success: true });

    const db = {
      prepare: vi.fn((sql: string) => ({
        bind: vi.fn(() => {
          if (sql.includes('SELECT sequence_num')) {
            return { first: vi.fn().mockResolvedValue(null) };
          }
          if (sql.includes('INSERT INTO creator_earnings_ledger')) {
            return { run: ledgerRun };
          }
          return { run: withdrawalRun };
        }),
      })),
    } as unknown as WithdrawalRequestInput['db'];

    // With null tail, balance is 0, so request 0 cents to verify sequential happy path
    const result = await executeDebitCas(makeInput(db, 0), 'wd_seq', 0, 'pending', 1700000000);
    expect(result.sequenceNum).toBe(1);
    expect(ledgerRun).toHaveBeenCalledTimes(1);
    expect(withdrawalRun).toHaveBeenCalledTimes(1);
  });
});
