import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
  validatePromoCode: vi.fn(),
  claimPromoSlot: vi.fn(),
  releasePromoSlot: vi.fn(),
  recordRedemption: vi.fn(),
  setUserTrialExpiry: vi.fn(),
  triggerAutoHandover: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));
vi.mock('../promo-validator', () => ({
  validatePromoCode: mocks.validatePromoCode,
}));
vi.mock('../promo-repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../promo-repo')>();
  return {
    ...actual,
    claimPromoSlot: mocks.claimPromoSlot,
    releasePromoSlot: mocks.releasePromoSlot,
    recordRedemption: mocks.recordRedemption,
    setUserTrialExpiry: mocks.setUserTrialExpiry,
  };
});
vi.mock('@/tree/handover/auto-handover', () => ({
  triggerAutoHandover: mocks.triggerAutoHandover,
}));

import { INCREMENT_PROMO_USED_SQL, DECREMENT_PROMO_USED_SQL } from '../repo/types';
import { claimPromoSlot as realClaimPromoSlot, releasePromoSlot as realReleasePromoSlot } from '../repo/discount-calculator';
import { applyPromoCode } from '../promo-applier';

describe('D2-03: promo-applier atomic slot claim & TOCTOU race guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validatePromoCode.mockResolvedValue({
      valid: true,
      codeId: 'code-1',
      discountType: 'free_full',
      discountValue: 100,
      appliesToTier: 'PREMIUM',
    });
    mocks.claimPromoSlot.mockResolvedValue(true);
    mocks.releasePromoSlot.mockResolvedValue(undefined);
    mocks.recordRedemption.mockResolvedValue({ id: 'redemp-1' });
    mocks.setUserTrialExpiry.mockResolvedValue(undefined);
    mocks.triggerAutoHandover.mockResolvedValue({
      handoverId: 'handover-1',
      magicLink: 'https://example.test/magic',
    });
  });

  describe('SQL guards & repo helpers', () => {
    it('INCREMENT_PROMO_USED_SQL enforces status = active and max_uses bound', () => {
      expect(INCREMENT_PROMO_USED_SQL).toContain("status = 'active'");
      expect(INCREMENT_PROMO_USED_SQL).toContain('(max_uses IS NULL OR used_count < max_uses)');
      expect(DECREMENT_PROMO_USED_SQL).toContain('MAX(0, used_count - 1)');
    });

    it('claimPromoSlot returns true only when meta.changes === 1', async () => {
      const run = vi.fn().mockResolvedValueOnce({ success: true, meta: { changes: 1 } }).mockResolvedValueOnce({ success: true, meta: { changes: 0 } });
      mocks.getD1.mockResolvedValue({
        prepare: vi.fn(() => ({ bind: vi.fn(() => ({ run })) })),
      });

      await expect(realClaimPromoSlot('code-1')).resolves.toBe(true);
      await expect(realClaimPromoSlot('code-1')).resolves.toBe(false);
    });

    it('releasePromoSlot executes clamped decrement SQL', async () => {
      const run = vi.fn().mockResolvedValue({ success: true, meta: { changes: 1 } });
      const bind = vi.fn(() => ({ run }));
      const prepare = vi.fn(() => ({ bind }));
      mocks.getD1.mockResolvedValue({ prepare });

      await realReleasePromoSlot('code-1');
      expect(prepare).toHaveBeenCalledWith(DECREMENT_PROMO_USED_SQL);
      expect(bind).toHaveBeenCalledWith('code-1');
    });
  });

  describe('applyPromoCode ordering & rollback', () => {
    it('claims slot BEFORE calling triggerAutoHandover', async () => {
      const callOrder: string[] = [];
      mocks.claimPromoSlot.mockImplementationOnce(async () => {
        callOrder.push('claim');
        return true;
      });
      mocks.triggerAutoHandover.mockImplementationOnce(async () => {
        callOrder.push('handover');
        return { handoverId: 'h-1', magicLink: 'https://example.test/m' };
      });
      mocks.recordRedemption.mockImplementationOnce(async () => {
        callOrder.push('record');
        return { id: 'redemp-1' };
      });

      const res = await applyPromoCode({
        code: 'FREE100',
        userId: 'user-1',
        email: 'u@test.com',
        tier: 'PREMIUM',
      });

      expect(callOrder).toEqual(['claim', 'handover', 'record']);
      expect(res.redemptionId).toBe('redemp-1');
      expect(res.handoverId).toBe('h-1');
    });

    it('throws and never invokes triggerAutoHandover when atomic claim fails (TOCTOU race)', async () => {
      mocks.claimPromoSlot.mockResolvedValueOnce(false);

      await expect(
        applyPromoCode({
          code: 'FREE100',
          userId: 'user-2',
          email: 'u2@test.com',
          tier: 'PREMIUM',
        }),
      ).rejects.toThrow('usage limit reached');

      expect(mocks.triggerAutoHandover).not.toHaveBeenCalled();
      expect(mocks.recordRedemption).not.toHaveBeenCalled();
    });

    it('rolls back claimed slot when triggerAutoHandover fails', async () => {
      mocks.triggerAutoHandover.mockRejectedValueOnce(new Error('handover error'));

      await expect(
        applyPromoCode({
          code: 'FREE100',
          userId: 'user-1',
          email: 'u@test.com',
          tier: 'PREMIUM',
        }),
      ).rejects.toThrow('Promo redemption failed: handover could not be created');

      expect(mocks.releasePromoSlot).toHaveBeenCalledWith('code-1');
      expect(mocks.recordRedemption).not.toHaveBeenCalled();
    });

    it('keeps claimed slot and succeeds when recordRedemption fails after triggerAutoHandover succeeds', async () => {
      mocks.recordRedemption.mockRejectedValueOnce(new Error('D1 transient write failure'));

      const res = await applyPromoCode({
        code: 'FREE100',
        userId: 'user-1',
        email: 'u@test.com',
        tier: 'PREMIUM',
      });

      expect(mocks.releasePromoSlot).not.toHaveBeenCalled();
      expect(res.handoverId).toBe('handover-1');
      expect(res.magicLink).toBe('https://example.test/magic');
      expect(res.redemptionId).toBe('');
    });

    it('releases claimed slot when recordRedemption fails for non-handover discount types', async () => {
      mocks.validatePromoCode.mockResolvedValueOnce({
        valid: true,
        codeId: 'code-percent',
        discountType: 'percent_off',
        discountValue: 20,
        appliesToTier: 'PREMIUM',
      });
      mocks.recordRedemption.mockRejectedValueOnce(new Error('D1 write failure'));

      await expect(
        applyPromoCode({
          code: 'SAVE20',
          userId: 'user-1',
          email: 'u@test.com',
          tier: 'PREMIUM',
          paymentAmountCents: 10000,
        }),
      ).rejects.toThrow('D1 write failure');

      expect(mocks.triggerAutoHandover).not.toHaveBeenCalled();
      expect(mocks.releasePromoSlot).toHaveBeenCalledWith('code-percent');
    });
  });
});
