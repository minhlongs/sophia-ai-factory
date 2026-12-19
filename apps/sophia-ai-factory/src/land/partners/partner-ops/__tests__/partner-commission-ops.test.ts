import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getD1: vi.fn(),
  getCurrentUser: vi.fn(),
  getPartnerByUserId: vi.fn(),
  requestCommissionPayout: vi.fn(),
  accruePartnerCommission: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({ getD1: mocks.getD1 }));
vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock('@/tree/partners/partner-service', () => ({
  getPartnerByUserId: mocks.getPartnerByUserId,
  requestCommissionPayout: mocks.requestCommissionPayout,
  accruePartnerCommission: mocks.accruePartnerCommission,
}));

import {
  requestCommissionPayoutAction,
  recordAttributedCommissionAction,
} from '../partner-commission-ops';

const partner = { id: 'partner_1' };
const payoutResult = { success: true, payoutBatchId: 'batch_1' };

describe('partner-commission-ops', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FEATURE_PAYOS = 'false';
    mocks.getCurrentUser.mockResolvedValue({ id: 'user_1' });
    mocks.getD1.mockResolvedValue({});
    mocks.getPartnerByUserId.mockResolvedValue(partner);
    mocks.requestCommissionPayout.mockResolvedValue(payoutResult);
  });

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('rejects VIETQR payout requests while VN rails are on standby', async () => {
    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'VIETQR',
      destinationDetails: {},
    });

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'PAYOUT_RAIL_STANDBY' }),
    });
    expect(mocks.requestCommissionPayout).not.toHaveBeenCalled();
  });

  it('allows USDT payout requests while VN rails are on standby', async () => {
    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'USDT',
      destinationDetails: {},
    });

    expect(result).toEqual({ ok: true, value: payoutResult });
    expect(mocks.requestCommissionPayout).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ partnerId: 'partner_1', payoutRail: 'USDT' }),
    );
  });

  it('allows VIETQR payout requests when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';

    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'VIETQR',
      destinationDetails: {},
    });

    expect(result).toEqual({ ok: true, value: payoutResult });
    expect(mocks.requestCommissionPayout).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ payoutRail: 'VIETQR' }),
    );
  });

  it('returns UNAUTHORIZED when there is no current user', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'USDT',
      destinationDetails: {},
    });

    expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'UNAUTHORIZED' }) });
  });

  it('returns DB_UNAVAILABLE when D1 is unavailable', async () => {
    mocks.getD1.mockResolvedValue(null);

    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'USDT',
      destinationDetails: {},
    });

    expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'DB_UNAVAILABLE' }) });
  });

  it('returns NOT_FOUND when the partner profile is missing', async () => {
    mocks.getPartnerByUserId.mockResolvedValue(null);

    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'USDT',
      destinationDetails: {},
    });

    expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'NOT_FOUND' }) });
  });

  it('returns PAYOUT_REJECTED when the payout service rejects the request', async () => {
    mocks.requestCommissionPayout.mockResolvedValue({ success: false, error: 'below minimum' });

    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'USDT',
      destinationDetails: {},
    });

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'PAYOUT_REJECTED', message: 'below minimum' }),
    });
  });

  it('returns PAYOUT_FAILED when an unexpected error is thrown', async () => {
    mocks.requestCommissionPayout.mockRejectedValue(new Error('boom'));

    const result = await requestCommissionPayoutAction({
      amountCents: 5000,
      payoutRail: 'USDT',
      destinationDetails: {},
    });

    expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'PAYOUT_FAILED' }) });
  });

  it('accrues commissions and handles failure and thrown errors', async () => {
    const commission = { success: true, commissionId: 'comm_1' };
    mocks.accruePartnerCommission.mockResolvedValueOnce(commission);

    const ok = await recordAttributedCommissionAction({
      partnerId: 'partner_1',
      referredUserId: 'referred_1',
      referredTenantId: 'tenant_1',
      orderId: 'order_1',
      mrrCents: 1000,
      isNewCustomer: true,
      referredAtMs: 1,
    });
    expect(ok).toEqual({ ok: true, value: commission });

    mocks.accruePartnerCommission.mockResolvedValueOnce({ success: false, error: 'rejected' });
    const rejected = await recordAttributedCommissionAction({
      partnerId: 'partner_1',
      referredUserId: 'referred_1',
      referredTenantId: 'tenant_1',
      orderId: 'order_1',
      mrrCents: 1000,
      isNewCustomer: true,
      referredAtMs: 1,
    });
    expect(rejected).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'COMMISSION_REJECTED' }),
    });

    mocks.accruePartnerCommission.mockRejectedValueOnce(new Error('boom'));
    const failed = await recordAttributedCommissionAction({
      partnerId: 'partner_1',
      referredUserId: 'referred_1',
      referredTenantId: 'tenant_1',
      orderId: 'order_1',
      mrrCents: 1000,
      isNewCustomer: true,
      referredAtMs: 1,
    });
    expect(failed).toEqual({ ok: false, error: expect.objectContaining({ code: 'COMMISSION_FAILED' }) });
  });

  it('returns DB_UNAVAILABLE when accruing without a database', async () => {
    mocks.getD1.mockResolvedValue(null);

    const result = await recordAttributedCommissionAction({
      partnerId: 'partner_1',
      referredUserId: 'referred_1',
      referredTenantId: 'tenant_1',
      orderId: 'order_1',
      mrrCents: 1000,
      isNewCustomer: true,
      referredAtMs: 1,
    });

    expect(result).toEqual({ ok: false, error: expect.objectContaining({ code: 'DB_UNAVAILABLE' }) });
  });
});
