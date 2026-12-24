import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import { claimChallengeReward } from '../challenges-reward-claim';

const mockAddCredits = vi.fn();
vi.mock('@/tree/mcu/credits-repo', () => ({
  addCredits: (...args: unknown[]) => mockAddCredits(...args),
}));

const mockGetStreakInfo = vi.fn();
const mockApplyStreakBonus = vi.fn();
vi.mock('../streaks', () => ({
  getStreakInfo: (...args: unknown[]) => mockGetStreakInfo(...args),
  applyStreakBonus: (...args: unknown[]) => mockApplyStreakBonus(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

function makeDb(options: {
  updateChanges?: number;
  progressRow?: Record<string, unknown> | null;
  badgeInsertError?: unknown;
} = {}): D1Database {
  const { updateChanges = 1, progressRow = null, badgeInsertError } = options;
  return {
    prepare: vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        run: vi.fn(async () => {
          if (sql.includes('user_badges') && badgeInsertError !== undefined) {
            throw badgeInsertError;
          }
          return { meta: { changes: updateChanges } };
        }),
        first: vi.fn(async () => progressRow),
      })),
    })),
  } as unknown as D1Database;
}

describe('challenges-reward-claim', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAddCredits.mockResolvedValue(undefined);
    mockGetStreakInfo.mockResolvedValue({ currentStreak: 3 });
  });

  it('rejects invalid credit amount and unsupported reward type', async () => {
    const db = makeDb();
    expect(await claimChallengeReward(db, 'u1', 'c1', 'credits', '0')).toEqual({
      ok: false,
      reason: 'invalid_amount',
      applied: 'none',
    });
    expect(await claimChallengeReward(db, 'u1', 'c1', 'credits', 'abc')).toEqual({
      ok: false,
      reason: 'invalid_amount',
      applied: 'none',
    });
    expect(await claimChallengeReward(db, 'u1', 'c1', 'unknown_type', '10')).toEqual({
      ok: false,
      reason: 'unsupported_reward_type:unknown_type',
      applied: 'none',
    });
  });

  it('returns not_completed or already_claimed when atomic update changes 0 rows', async () => {
    const dbNotCompleted = makeDb({ updateChanges: 0, progressRow: null });
    expect(await claimChallengeReward(dbNotCompleted, 'u1', 'c1', 'credits', '50')).toEqual({
      ok: false,
      reason: 'not_completed',
      applied: 'none',
    });

    const dbAlreadyClaimed = makeDb({
      updateChanges: 0,
      progressRow: { completed_at: 123456, reward_claimed: 1 },
    });
    expect(await claimChallengeReward(dbAlreadyClaimed, 'u1', 'c1', 'credits', '50')).toEqual({
      ok: false,
      reason: 'already_claimed',
      applied: 'none',
    });
  });

  it('applies credits reward with and without streak multiplier', async () => {
    const db = makeDb({ updateChanges: 1 });
    mockApplyStreakBonus.mockReturnValueOnce({ boostedValue: 150, multiplier: 1.5 });
    const boosted = await claimChallengeReward(db, 'u1', 'c1', 'credits', '100');
    expect(boosted).toEqual({ ok: true, applied: 'credits:150 (streak 1.5x)' });

    mockApplyStreakBonus.mockReturnValueOnce({ boostedValue: 100, multiplier: 1.0 });
    const base = await claimChallengeReward(db, 'u1', 'c2', 'credits', '100');
    expect(base).toEqual({ ok: true, applied: 'credits:100' });
  });

  it('applies badge reward and gracefully skips when user_badges insert fails', async () => {
    const okDb = makeDb({ updateChanges: 1 });
    expect(await claimChallengeReward(okDb, 'u1', 'c3', 'badge', 'first_video')).toEqual({
      ok: true,
      applied: 'badge:first_video',
    });

    const errDb = makeDb({ updateChanges: 1, badgeInsertError: new Error('no such table') });
    expect(await claimChallengeReward(errDb, 'u1', 'c4', 'badge', 'first_video')).toEqual({
      ok: true,
      applied: 'badge:first_video (skipped)',
    });

    const nonErrDb = makeDb({ updateChanges: 1, badgeInsertError: 'raw error' });
    expect(await claimChallengeReward(nonErrDb, 'u1', 'c5', 'badge', 'first_video')).toEqual({
      ok: true,
      applied: 'badge:first_video (skipped)',
    });
  });

  it('returns pending status for commission_boost reward', async () => {
    const db = makeDb({ updateChanges: 1 });
    expect(await claimChallengeReward(db, 'u1', 'c6', 'commission_boost', '+5%')).toEqual({
      ok: true,
      applied: 'commission_boost:+5% (pending)',
    });
  });
});
