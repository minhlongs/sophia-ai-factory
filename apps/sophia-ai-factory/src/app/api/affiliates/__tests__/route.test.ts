import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getPartnerSummary: vi.fn(),
  getPartnerLedgerStats: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock('@/tree/affiliates/affiliate-ledger-service', () => ({
  getPartnerSummary: mocks.getPartnerSummary,
  getPartnerLedgerStats: mocks.getPartnerLedgerStats,
}));

import { GET } from '../route';

const activePartner = {
  id: 'p_1',
  partnerCode: 'AFF1',
  tier: 'GOLD',
  commissionRatePct: 25,
  status: 'active',
};

describe('GET /api/affiliates', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.FEATURE_PAYOS = 'false';
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.getPartnerSummary.mockResolvedValue(null);
    mocks.getPartnerLedgerStats.mockResolvedValue({ clicks: 1 });
  });

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('returns USDT-only program rails for anonymous visitors while VN rails are on standby', async () => {
    const res = await GET(new NextRequest('http://localhost/api/affiliates'));
    const json = (await res.json()) as Record<string, any>;

    expect(res.status).toBe(200);
    expect(json.programInfo.payoutRails).toEqual(['USDT']);
  });

  it('returns both rails for anonymous visitors when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';

    const res = await GET(new NextRequest('http://localhost/api/affiliates'));
    const json = (await res.json()) as Record<string, any>;

    expect(json.programInfo.payoutRails).toEqual(['USDT', 'VIETQR']);
  });

  it('returns USDT-only program rails for authenticated non-partners while VN rails are on standby', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user_1' });

    const res = await GET(new NextRequest('http://localhost/api/affiliates'));
    const json = (await res.json()) as Record<string, any>;

    expect(json.authenticated).toBe(true);
    expect(json.isPartner).toBe(false);
    expect(json.programInfo.payoutRails).toEqual(['USDT']);
  });

  it('returns both rails for authenticated non-partners when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';
    mocks.getCurrentUser.mockResolvedValue({ id: 'user_1' });

    const res = await GET(new NextRequest('http://localhost/api/affiliates'));
    const json = (await res.json()) as Record<string, any>;

    expect(json.programInfo.payoutRails).toEqual(['USDT', 'VIETQR']);
  });

  it('returns partner details with ledger activity for enrolled partners', async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: 'user_1' });
    mocks.getPartnerSummary.mockResolvedValue(activePartner);

    const res = await GET(new NextRequest('http://localhost/api/affiliates'));
    const json = (await res.json()) as Record<string, any>;

    expect(json.isPartner).toBe(true);
    expect(json.partner.id).toBe('p_1');
    expect(json.activity).toEqual({ clicks: 1 });
  });

  it('looks up partners by code and rejects missing or inactive codes', async () => {
    mocks.getPartnerSummary.mockResolvedValueOnce(activePartner);
    const found = await GET(new NextRequest('http://localhost/api/affiliates?code=AFF1'));
    expect(found.status).toBe(200);
    expect(((await found.json()) as Record<string, any>).partner.partnerCode).toBe('AFF1');

    mocks.getPartnerSummary.mockResolvedValueOnce(null);
    expect((await GET(new NextRequest('http://localhost/api/affiliates?code=NOPE'))).status).toBe(404);

    mocks.getPartnerSummary.mockResolvedValueOnce({ ...activePartner, status: 'suspended' });
    expect((await GET(new NextRequest('http://localhost/api/affiliates?code=SUSP'))).status).toBe(404);
  });

  it('returns 500 when the partner lookup throws', async () => {
    mocks.getPartnerSummary.mockRejectedValueOnce(new Error('boom'));

    const res = await GET(new NextRequest('http://localhost/api/affiliates?code=AFF1'));

    expect(res.status).toBe(500);
  });
});
