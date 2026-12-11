import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PromoCodeRow } from '../promo-types';

const mockGetCodeByCode = vi.fn();
const mockGetRedemptionCount = vi.fn();

vi.mock('../promo-repo', () => ({
  getCodeByCode: (...args: unknown[]) => mockGetCodeByCode(...args),
  getRedemptionCount: (...args: unknown[]) => mockGetRedemptionCount(...args),
}));

import { validatePromoCode } from '../promo-validator';

const NOW_SEC = Math.floor(Date.now() / 1000);

function makePromoRow(overrides: Partial<PromoCodeRow> = {}): PromoCodeRow {
  return {
    id: 'promo-1',
    code: 'SAVE20',
    description: '20% off',
    discount_type: 'percent_off',
    discount_value: 20,
    applies_to_tier: null,
    applies_to_sku: null,
    max_uses: 100,
    used_count: 10,
    max_uses_per_user: 1,
    valid_from: NOW_SEC - 3600,
    valid_until: NOW_SEC + 3600,
    status: 'active',
    created_by_admin_id: 'admin-1',
    created_at: NOW_SEC - 7200,
    metadata: null,
    ...overrides,
  };
}

describe('validatePromoCode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCodeByCode.mockResolvedValue(makePromoRow());
    mockGetRedemptionCount.mockResolvedValue(0);
  });

  it('returns not_found for empty or non-string codes without querying repo', async () => {
    expect(await validatePromoCode('')).toEqual({ valid: false, reason: 'not_found' });
    expect(await validatePromoCode(null as unknown as string)).toEqual({
      valid: false,
      reason: 'not_found',
    });
    expect(mockGetCodeByCode).not.toHaveBeenCalled();
  });

  it('normalizes code and returns not_found when repo returns null', async () => {
    mockGetCodeByCode.mockResolvedValue(null);

    const res = await validatePromoCode('  save20  ');

    expect(mockGetCodeByCode).toHaveBeenCalledWith('SAVE20');
    expect(res).toEqual({ valid: false, reason: 'not_found' });
  });

  it('returns expired when status is not active', async () => {
    mockGetCodeByCode.mockResolvedValue(makePromoRow({ status: 'disabled' }));

    expect(await validatePromoCode('SAVE20')).toEqual({ valid: false, reason: 'expired' });
  });

  it('returns not_started when valid_from is in the future', async () => {
    mockGetCodeByCode.mockResolvedValue(makePromoRow({ valid_from: NOW_SEC + 600 }));

    expect(await validatePromoCode('SAVE20')).toEqual({ valid: false, reason: 'not_started' });
  });

  it('returns expired when valid_until is in the past', async () => {
    mockGetCodeByCode.mockResolvedValue(makePromoRow({ valid_until: NOW_SEC - 60 }));

    expect(await validatePromoCode('SAVE20')).toEqual({ valid: false, reason: 'expired' });
  });

  it('returns max_uses when used_count reached max_uses', async () => {
    mockGetCodeByCode.mockResolvedValue(makePromoRow({ max_uses: 5, used_count: 5 }));

    expect(await validatePromoCode('SAVE20')).toEqual({ valid: false, reason: 'max_uses' });
  });

  it('enforces tier and sku restrictions when present', async () => {
    mockGetCodeByCode.mockResolvedValue(
      makePromoRow({ applies_to_tier: 'MASTER', applies_to_sku: 'sku-pro' }),
    );

    expect(await validatePromoCode('SAVE20', { tier: 'basic' })).toEqual({
      valid: false,
      reason: 'wrong_tier',
    });
    expect(await validatePromoCode('SAVE20', { tier: 'master', sku: 'sku-other' })).toEqual({
      valid: false,
      reason: 'wrong_sku',
    });

    const ok = await validatePromoCode('SAVE20', { tier: 'master', sku: 'sku-pro' });
    expect(ok.valid).toBe(true);
  });

  it('returns already_redeemed when user has reached max_uses_per_user', async () => {
    mockGetRedemptionCount.mockResolvedValue(1);

    const res = await validatePromoCode('SAVE20', { userId: 'user-1' });

    expect(mockGetRedemptionCount).toHaveBeenCalledWith('promo-1', 'user-1');
    expect(res).toEqual({ valid: false, reason: 'already_redeemed' });
  });

  it('returns valid details for public pre-check and eligible authenticated users', async () => {
    mockGetCodeByCode.mockResolvedValue(
      makePromoRow({ valid_until: null, max_uses: null, description: 'Launch promo' }),
    );

    const publicRes = await validatePromoCode('save20');
    expect(mockGetRedemptionCount).not.toHaveBeenCalled();
    expect(publicRes).toEqual({
      valid: true,
      code: 'SAVE20',
      codeId: 'promo-1',
      discountType: 'percent_off',
      discountValue: 20,
      appliesToTier: null,
      appliesToSku: null,
      description: 'Launch promo',
    });

    const userRes = await validatePromoCode('save20', { userId: 'user-2' });
    expect(mockGetRedemptionCount).toHaveBeenCalledWith('promo-1', 'user-2');
    expect(userRes.valid).toBe(true);
  });
});
