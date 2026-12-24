import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAuthUser: vi.fn(),
  getRequiredD1: vi.fn(),
  processCreatorWithdrawal: vi.fn(),
  getCreatorBalance: vi.fn(),
  activateMarketplaceTemplate: vi.fn(),
}));

vi.mock('../types', () => ({
  requireAuthUser: mocks.requireAuthUser,
  getRequiredD1: mocks.getRequiredD1,
}));
vi.mock('@/tree/marketplace/royalty-engine', () => ({
  processCreatorWithdrawal: mocks.processCreatorWithdrawal,
  getCreatorBalance: mocks.getCreatorBalance,
}));
vi.mock('@/tree/marketplace/marketplace-service', () => ({
  activateMarketplaceTemplate: mocks.activateMarketplaceTemplate,
}));

import { requestWithdrawal, getCreatorRoyaltyBalance, activateTemplate } from '../purchase-handler';

describe('marketplace purchase-handler', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FEATURE_PAYOS = 'false';
    mocks.requireAuthUser.mockResolvedValue({ id: 'user_1' });
    mocks.getRequiredD1.mockResolvedValue({});
    mocks.processCreatorWithdrawal.mockResolvedValue({ withdrawalId: 'wd_1' });
    mocks.getCreatorBalance.mockResolvedValue({ availableBalanceCents: 5000 });
  });

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('rejects VIETQR withdrawals while VN rails are on standby without touching auth', async () => {
    const result = await requestWithdrawal({ amountCents: 5000, rail: 'VIETQR' });

    expect(result).toEqual({
      success: false,
      error: expect.stringMatching(/standby/i),
    });
    expect(mocks.requireAuthUser).not.toHaveBeenCalled();
    expect(mocks.processCreatorWithdrawal).not.toHaveBeenCalled();
  });

  it('processes USDT withdrawals while VN rails are on standby', async () => {
    const result = await requestWithdrawal({
      amountCents: 5000,
      rail: 'USDT',
      destinationAddress: 'TAddress',
    });

    expect(result).toEqual({ success: true, data: { withdrawalId: 'wd_1' } });
    expect(mocks.processCreatorWithdrawal).toHaveBeenCalledWith(
      expect.objectContaining({ creatorId: 'user_1', rail: 'USDT' }),
    );
  });

  it('processes VIETQR withdrawals when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';
    mocks.processCreatorWithdrawal.mockResolvedValueOnce({ withdrawalId: 'wd_vn' });

    const result = await requestWithdrawal({
      amountCents: 5000,
      rail: 'VIETQR',
      bankBin: '970422',
      bankAccountNumber: '12345678',
      bankAccountName: 'TRAN A',
    });

    expect(result).toEqual({ success: true, data: { withdrawalId: 'wd_vn' } });
    expect(mocks.processCreatorWithdrawal).toHaveBeenCalledWith(
      expect.objectContaining({ rail: 'VIETQR', bankBin: '970422' }),
    );
  });

  it('returns the error message when the withdrawal service throws', async () => {
    mocks.processCreatorWithdrawal.mockRejectedValueOnce(new Error('ledger unavailable'));

    const result = await requestWithdrawal({ amountCents: 5000, rail: 'USDT' });

    expect(result).toEqual({ success: false, error: 'ledger unavailable' });
  });

  it('reads the creator royalty balance for the current user or a target creator', async () => {
    const own = await getCreatorRoyaltyBalance();
    expect(own).toEqual({ success: true, data: { availableBalanceCents: 5000 } });
    expect(mocks.getCreatorBalance).toHaveBeenCalledWith({}, 'user_1');

    await getCreatorRoyaltyBalance('creator_2');
    expect(mocks.getCreatorBalance).toHaveBeenCalledWith({}, 'creator_2');

    mocks.getCreatorBalance.mockRejectedValueOnce(new Error('balance failed'));
    expect(await getCreatorRoyaltyBalance()).toEqual({ success: false, error: 'balance failed' });
  });

  it('activates a template and reports activation failures', async () => {
    mocks.activateMarketplaceTemplate.mockResolvedValueOnce({ royaltyCents: 700 });
    const ok = await activateTemplate({ templateId: 'tpl_1', videoJobId: 'job_1' });
    expect(ok).toEqual({ success: true, data: { royaltyCents: 700 } });
    expect(mocks.activateMarketplaceTemplate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ templateId: 'tpl_1', activatingUserId: 'user_1' }),
    );

    mocks.activateMarketplaceTemplate.mockRejectedValueOnce(new Error('activation failed'));
    expect(await activateTemplate({ templateId: 'tpl_1' })).toEqual({
      success: false,
      error: 'activation failed',
    });
  });
});
