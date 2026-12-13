import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  validatePromoCode: vi.fn(),
  recordRedemption: vi.fn(),
  claimPromoSlot: vi.fn(),
  releasePromoSlot: vi.fn(),
  finalizeRedemption: vi.fn(),
  revertReservedRedemption: vi.fn(),
  writeOrder: vi.fn(),
  triggerAutoHandover: vi.fn(),
}));

vi.mock('@/land/promo/promo-validator', () => ({
  validatePromoCode: mocks.validatePromoCode,
}));
vi.mock('@/land/promo/promo-repo', () => ({
  recordRedemption: mocks.recordRedemption,
  claimPromoSlot: mocks.claimPromoSlot,
  releasePromoSlot: mocks.releasePromoSlot,
  finalizeRedemption: mocks.finalizeRedemption,
  revertReservedRedemption: mocks.revertReservedRedemption,
}));
vi.mock('@/land/orders/pending-order-repo', () => ({
  writeOrder: mocks.writeOrder,
}));
vi.mock('@/tree/handover/auto-handover', () => ({
  triggerAutoHandover: mocks.triggerAutoHandover,
}));

import { processPromoReservation } from '../promo-checkout';
import { executeFreeOrderHandover } from '../promo-free-order-handover';

describe('D2-01: checkout promo reservation & free-order handover security', () => {
  const validFreePromo = {
    valid: true as const,
    code: 'FREE100',
    codeId: 'promo-id-1',
    discountType: 'free_full' as const,
    discountValue: 100,
    appliesToTier: 'PREMIUM',
    appliesToSku: null,
    description: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validatePromoCode.mockResolvedValue(validFreePromo);
    mocks.recordRedemption.mockResolvedValue({ id: 'redemp-1' });
    mocks.claimPromoSlot.mockResolvedValue(true);
    mocks.releasePromoSlot.mockResolvedValue(undefined);
    mocks.finalizeRedemption.mockResolvedValue(undefined);
    mocks.revertReservedRedemption.mockResolvedValue(undefined);
    mocks.writeOrder.mockResolvedValue(undefined);
    mocks.triggerAutoHandover.mockResolvedValue({
      handoverId: 'handover-1',
      magicLink: 'https://example.test/magic',
    });
  });

  it('fails closed when recordRedemption throws instead of returning valid free order', async () => {
    mocks.recordRedemption.mockRejectedValueOnce(new Error('D1 write failed'));

    await expect(
      processPromoReservation({
        promoCode: 'FREE100',
        userId: 'user-1',
        tier: 'PREMIUM',
        period: 'monthly',
      }),
    ).rejects.toThrow('D1 write failed');
  });

  it('fails closed when recordRedemption returns no id', async () => {
    mocks.recordRedemption.mockResolvedValueOnce(null);

    await expect(
      processPromoReservation({
        promoCode: 'FREE100',
        userId: 'user-1',
        tier: 'PREMIUM',
        period: 'monthly',
      }),
    ).rejects.toThrow('redemption record could not be created');
  });

  it('claims promo slot atomically BEFORE writeOrder and triggerAutoHandover', async () => {
    const order: string[] = [];
    mocks.claimPromoSlot.mockImplementationOnce(async () => {
      order.push('claim');
      return true;
    });
    mocks.writeOrder.mockImplementationOnce(async () => {
      order.push('writeOrder');
    });
    mocks.triggerAutoHandover.mockImplementationOnce(async () => {
      order.push('handover');
      return { handoverId: 'h-1', magicLink: 'https://example.test/m' };
    });

    const result = await executeFreeOrderHandover({
      userId: 'user-1',
      tier: 'PREMIUM',
      period: 'monthly',
      promoCode: 'FREE100',
      customerEmail: 'u@test.com',
      validation: validFreePromo,
      promoDiscountCents: 39900,
      promoTrialDays: 0,
      redemptionId: 'redemp-1',
    });

    expect(order).toEqual(['claim', 'writeOrder', 'handover']);
    expect(mocks.finalizeRedemption).toHaveBeenCalledWith('redemp-1', result.freeOrderId, 'h-1');
  });

  it('blocks free handover and reverts reservation when promo slot claim fails (exhausted)', async () => {
    mocks.claimPromoSlot.mockResolvedValueOnce(false);

    await expect(
      executeFreeOrderHandover({
        userId: 'user-2',
        tier: 'PREMIUM',
        period: 'monthly',
        promoCode: 'FREE100',
        customerEmail: 'u2@test.com',
        validation: validFreePromo,
        promoDiscountCents: 39900,
        promoTrialDays: 0,
        redemptionId: 'redemp-2',
      }),
    ).rejects.toThrow('usage limit reached');

    expect(mocks.writeOrder).not.toHaveBeenCalled();
    expect(mocks.triggerAutoHandover).not.toHaveBeenCalled();
    expect(mocks.revertReservedRedemption).toHaveBeenCalledWith('redemp-2');
  });

  it('rolls back promo slot and reverts reservation when triggerAutoHandover throws', async () => {
    mocks.triggerAutoHandover.mockRejectedValueOnce(new Error('handover down'));

    await expect(
      executeFreeOrderHandover({
        userId: 'user-1',
        tier: 'PREMIUM',
        period: 'monthly',
        promoCode: 'FREE100',
        customerEmail: 'u@test.com',
        validation: validFreePromo,
        promoDiscountCents: 39900,
        promoTrialDays: 0,
        redemptionId: 'redemp-1',
      }),
    ).rejects.toThrow('handover down');

    expect(mocks.releasePromoSlot).toHaveBeenCalledWith('promo-id-1');
    expect(mocks.revertReservedRedemption).toHaveBeenCalledWith('redemp-1');
  });

  it('records redemption directly when redemptionId is absent and handles null handover fields', async () => {
    mocks.triggerAutoHandover.mockResolvedValueOnce({});

    const result = await executeFreeOrderHandover({
      userId: 'user-1',
      tier: 'PREMIUM',
      period: 'monthly',
      promoCode: 'FREE100',
      validation: validFreePromo,
      promoDiscountCents: 39900,
      promoTrialDays: 7,
    });

    expect(mocks.finalizeRedemption).not.toHaveBeenCalled();
    expect(mocks.recordRedemption).toHaveBeenCalledWith(
      expect.objectContaining({ promoCodeId: 'promo-id-1', status: 'redeemed', handoverId: undefined }),
    );
    expect(result.handoverId).toBeNull();
    expect(result.magicLink).toBeNull();
  });

  it('succeeds non-fatally when finalizeRedemption throws after handover', async () => {
    mocks.finalizeRedemption.mockRejectedValueOnce(new Error('finalize transient error'));

    const result = await executeFreeOrderHandover({
      userId: 'user-1',
      tier: 'PREMIUM',
      period: 'monthly',
      promoCode: 'FREE100',
      validation: validFreePromo,
      promoDiscountCents: 39900,
      promoTrialDays: 0,
      redemptionId: 'redemp-1',
    });

    expect(result.handoverId).toBe('handover-1');
    expect(result.magicLink).toBe('https://example.test/magic');
  });

  it('swallows rollback errors and skips revertReservedRedemption when redemptionId is absent', async () => {
    mocks.writeOrder.mockRejectedValueOnce(new Error('order write failed'));
    mocks.releasePromoSlot.mockRejectedValueOnce(new Error('release failed'));

    await expect(
      executeFreeOrderHandover({
        userId: 'user-1',
        tier: 'PREMIUM',
        period: 'monthly',
        promoCode: 'FREE100',
        validation: validFreePromo,
        promoDiscountCents: 39900,
        promoTrialDays: 0,
      }),
    ).rejects.toThrow('order write failed');

    expect(mocks.releasePromoSlot).toHaveBeenCalledWith('promo-id-1');
    expect(mocks.revertReservedRedemption).not.toHaveBeenCalled();
  });
});
