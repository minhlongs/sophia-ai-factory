import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

import {
  claimPromoSlot,
  releasePromoSlot,
  incrementUsedCount,
  incrementAndRecord,
} from '../discount-calculator';
import {
  INCREMENT_PROMO_USED_SQL,
  DECREMENT_PROMO_USED_SQL,
  INSERT_REDEMPTION_SQL,
} from '../types';

function makeMockDb(runImpl: ReturnType<typeof vi.fn>) {
  const bind = vi.fn(() => ({ run: runImpl }));
  const prepare = vi.fn(() => ({ bind }));
  return { db: { prepare }, prepare, bind };
}

describe('discount-calculator repo operations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('claimPromoSlot', () => {
    it('throws when D1 binding is unavailable', async () => {
      mocks.getD1.mockResolvedValueOnce(null);

      await expect(claimPromoSlot('code-1')).rejects.toThrow('D1 database binding not available');
    });

    it('returns true when meta.changes === 1', async () => {
      const run = vi.fn().mockResolvedValueOnce({ success: true, meta: { changes: 1 } });
      const { db, prepare, bind } = makeMockDb(run);
      mocks.getD1.mockResolvedValueOnce(db);

      await expect(claimPromoSlot('code-1')).resolves.toBe(true);
      expect(prepare).toHaveBeenCalledWith(INCREMENT_PROMO_USED_SQL);
      expect(bind).toHaveBeenCalledWith('code-1');
    });

    it('returns false when meta.changes === 0 or meta is missing', async () => {
      const run = vi
        .fn()
        .mockResolvedValueOnce({ success: true, meta: { changes: 0 } })
        .mockResolvedValueOnce({ success: true });
      const { db } = makeMockDb(run);
      mocks.getD1.mockResolvedValue(db);

      await expect(claimPromoSlot('code-1')).resolves.toBe(false);
      await expect(claimPromoSlot('code-1')).resolves.toBe(false);
    });

    it('propagates DB errors', async () => {
      const run = vi.fn().mockRejectedValueOnce(new Error('D1 lock timeout'));
      const { db } = makeMockDb(run);
      mocks.getD1.mockResolvedValueOnce(db);

      await expect(claimPromoSlot('code-1')).rejects.toThrow('D1 lock timeout');
    });
  });

  describe('releasePromoSlot', () => {
    it('returns early without error when D1 binding is unavailable', async () => {
      mocks.getD1.mockResolvedValueOnce(null);

      await expect(releasePromoSlot('code-1')).resolves.toBeUndefined();
    });

    it('executes decrement SQL when D1 is available', async () => {
      const run = vi.fn().mockResolvedValueOnce({ success: true, meta: { changes: 1 } });
      const { db, prepare, bind } = makeMockDb(run);
      mocks.getD1.mockResolvedValueOnce(db);

      await expect(releasePromoSlot('code-1')).resolves.toBeUndefined();
      expect(prepare).toHaveBeenCalledWith(DECREMENT_PROMO_USED_SQL);
      expect(bind).toHaveBeenCalledWith('code-1');
    });

    it('propagates DB errors', async () => {
      const run = vi.fn().mockRejectedValueOnce(new Error('D1 write error'));
      const { db } = makeMockDb(run);
      mocks.getD1.mockResolvedValueOnce(db);

      await expect(releasePromoSlot('code-1')).rejects.toThrow('D1 write error');
    });
  });

  describe('incrementUsedCount', () => {
    it('throws when D1 binding is unavailable', async () => {
      mocks.getD1.mockResolvedValueOnce(null);

      await expect(incrementUsedCount('code-1')).rejects.toThrow('D1 database binding not available');
    });

    it('executes increment SQL when D1 is available', async () => {
      const run = vi.fn().mockResolvedValueOnce({ success: true, meta: { changes: 1 } });
      const { db, prepare, bind } = makeMockDb(run);
      mocks.getD1.mockResolvedValueOnce(db);

      await expect(incrementUsedCount('code-1')).resolves.toBeUndefined();
      expect(prepare).toHaveBeenCalledWith(INCREMENT_PROMO_USED_SQL);
      expect(bind).toHaveBeenCalledWith('code-1');
    });
  });

  describe('incrementAndRecord', () => {
    const baseInput = {
      codeId: 'code-1',
      promoCode: 'save20',
      userId: 'user-1',
      email: 'u@test.com',
      appliedToTier: 'PREMIUM',
      discountAppliedCents: 2000,
      trialDaysGranted: 0,
    };

    it('throws when claimPromoSlot fails (usage limit reached)', async () => {
      const run = vi.fn().mockResolvedValueOnce({ success: true, meta: { changes: 0 } });
      const { db } = makeMockDb(run);
      mocks.getD1.mockResolvedValueOnce(db);

      await expect(incrementAndRecord(baseInput)).rejects.toThrow(
        'Promo code usage limit reached or code is no longer active',
      );
    });

    it('claims slot and records redemption on success', async () => {
      const run = vi
        .fn()
        .mockResolvedValueOnce({ success: true, meta: { changes: 1 } })
        .mockResolvedValueOnce({ success: true, meta: { changes: 1 } });
      const { db, prepare } = makeMockDb(run);
      mocks.getD1.mockResolvedValue(db);

      const row = await incrementAndRecord(baseInput);

      expect(row.promo_code_id).toBe('code-1');
      expect(row.promo_code).toBe('SAVE20');
      expect(row.status).toBe('redeemed');
      expect(prepare).toHaveBeenNthCalledWith(1, INCREMENT_PROMO_USED_SQL);
      expect(prepare).toHaveBeenNthCalledWith(2, INSERT_REDEMPTION_SQL);
    });

    it('releases claimed slot and rethrows when recordRedemption fails', async () => {
      const run = vi
        .fn()
        .mockResolvedValueOnce({ success: true, meta: { changes: 1 } })
        .mockRejectedValueOnce(new Error('insert failed'))
        .mockResolvedValueOnce({ success: true, meta: { changes: 1 } });
      const { db, prepare } = makeMockDb(run);
      mocks.getD1.mockResolvedValue(db);

      await expect(incrementAndRecord(baseInput)).rejects.toThrow('insert failed');
      expect(prepare).toHaveBeenNthCalledWith(3, DECREMENT_PROMO_USED_SQL);
    });

    it('swallows releasePromoSlot error and still rethrows original recordRedemption error', async () => {
      const run = vi
        .fn()
        .mockResolvedValueOnce({ success: true, meta: { changes: 1 } })
        .mockRejectedValueOnce(new Error('insert failed'))
        .mockRejectedValueOnce(new Error('release also failed'));
      const { db } = makeMockDb(run);
      mocks.getD1.mockResolvedValue(db);

      await expect(incrementAndRecord(baseInput)).rejects.toThrow('insert failed');
    });
  });
});
