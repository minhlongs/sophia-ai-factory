import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getD1: vi.fn(),
  listCreatorWithdrawals: vi.fn(),
  createCreatorWithdrawalRequest: vi.fn(),
  getCreatorUnencumberedBalance: vi.fn(),
  getVietQrPaymentInfo: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock('@/seed/db/client', () => ({ getD1: mocks.getD1 }));
vi.mock('@/land/creator/creator-withdrawal-service', () => ({
  listCreatorWithdrawals: mocks.listCreatorWithdrawals,
  createCreatorWithdrawalRequest: mocks.createCreatorWithdrawalRequest,
  getCreatorUnencumberedBalance: mocks.getCreatorUnencumberedBalance,
  getVietQrPaymentInfo: mocks.getVietQrPaymentInfo,
}));
vi.mock('@/land/sop-marketplace/availability', () => ({
  CREATOR_MARKETPLACE_V2_ENABLED: true,
  MARKETPLACE_TEMPORARILY_UNAVAILABLE: 'MARKETPLACE_TEMPORARILY_UNAVAILABLE',
  marketplaceTemporarilyUnavailableError: () => ({
    code: 'MARKETPLACE_TEMPORARILY_UNAVAILABLE',
    message: 'unavailable',
  }),
}));

import { GET, POST } from '../route';

const request = { id: 'req_1', rail: 'USDT' };

describe('/api/creator/withdrawals', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FEATURE_PAYOS = 'false';
    mocks.getCurrentUser.mockResolvedValue({ id: 'user_1' });
    mocks.getD1.mockResolvedValue({});
    mocks.listCreatorWithdrawals.mockResolvedValue({ items: [request], total: 1 });
    mocks.getCreatorUnencumberedBalance.mockResolvedValue({ availableBalanceCents: 5000 });
    mocks.createCreatorWithdrawalRequest.mockResolvedValue({ success: true, request });
    mocks.getVietQrPaymentInfo.mockReturnValue({ qr: 'qr-data' });
  });

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('lists withdrawals with derived VietQR metadata for existing records', async () => {
    const res = await GET(new NextRequest('http://localhost/api/creator/withdrawals?limit=5&offset=2'));

    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, any>;
    expect(json.withdrawals[0].vietQr).toEqual({ qr: 'qr-data' });
    expect(mocks.listCreatorWithdrawals).toHaveBeenCalledWith({}, 'user_1', { limit: 5, offset: 2 });
  });

  it('rejects VIETQR withdrawal requests with 503 while VN rails are on standby', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/creator/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amountCents: 5000, rail: 'VIETQR' }),
      }),
    );

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: 'VIETQR_STANDBY' });
    expect(mocks.createCreatorWithdrawalRequest).not.toHaveBeenCalled();
  });

  it('accepts USDT withdrawal requests while VN rails are on standby', async () => {
    const res = await POST(
      new NextRequest('http://localhost/api/creator/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amountCents: 5000, rail: 'USDT' }),
      }),
    );

    expect(res.status).toBe(201);
    expect(mocks.createCreatorWithdrawalRequest).toHaveBeenCalledWith({}, 'user_1', {
      amountCents: 5000,
      rail: 'USDT',
    });
  });

  it('accepts VIETQR withdrawal requests when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';

    const res = await POST(
      new NextRequest('http://localhost/api/creator/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amountCents: 5000, rail: 'VIETQR' }),
      }),
    );

    expect(res.status).toBe(201);
    expect(mocks.createCreatorWithdrawalRequest).toHaveBeenCalled();
  });

  it('returns 400 when the withdrawal service rejects the request', async () => {
    mocks.createCreatorWithdrawalRequest.mockResolvedValueOnce({ success: false, error: 'insufficient balance' });

    const res = await POST(
      new NextRequest('http://localhost/api/creator/withdrawals', {
        method: 'POST',
        body: JSON.stringify({ amountCents: 5000, rail: 'USDT' }),
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'insufficient balance' });
  });

  it('returns 401 for unauthenticated callers', async () => {
    mocks.getCurrentUser.mockResolvedValue(null);

    const res = await POST(
      new NextRequest('http://localhost/api/creator/withdrawals', { method: 'POST', body: '{}' }),
    );

    expect(res.status).toBe(401);
  });
});
