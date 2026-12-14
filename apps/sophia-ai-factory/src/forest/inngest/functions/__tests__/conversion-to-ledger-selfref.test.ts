import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockFetchConversion,
  mockFetchTier,
  mockFetchVnPit,
  mockInsertPendingLedger,
  mockWriteRevenue,
} = vi.hoisted(() => ({
  mockFetchConversion: vi.fn(),
  mockFetchTier: vi.fn(),
  mockFetchVnPit: vi.fn(),
  mockInsertPendingLedger: vi.fn(),
  mockWriteRevenue: vi.fn(),
}));

vi.mock('../conversion-to-ledger-queries', () => ({
  fetchConversionRow: mockFetchConversion,
  fetchTenantTierForAffiliate: mockFetchTier,
  fetchTenantVnPitEnabled: mockFetchVnPit,
}));
vi.mock('@/land/payouts/commission-ledger', () => ({
  insertPendingLedger: mockInsertPendingLedger,
}));
vi.mock('@/land/analytics/tiktok-revenue-ingestion', () => ({
  writeConversionRevenueEvent: mockWriteRevenue,
}));
vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_cfg: unknown, _trigger: unknown, handler: unknown) => ({ handler }),
  },
}));

import { conversionToLedger } from '../conversion-to-ledger';

const runHandler = (conversionToLedger as unknown as {
  handler: (ctx: {
    event: { data: Record<string, unknown> };
    step: { run: <T>(_name: string, fn: () => Promise<T>) => Promise<T> };
  }) => Promise<Record<string, unknown>>;
}).handler;

describe('conversionToLedger — full SEC-07 self-referral signal forwarding', () => {
  const step = { run: async <T,>(_name: string, fn: () => Promise<T>) => fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchConversion.mockResolvedValue({
      id: 'conv-1',
      tenant_id: 't1',
      gross_amount_usd: 199,
      commission_usd: 59.7,
      attributed_at: 1700000000,
      status: 'approved',
      affiliate_id: 'aff-1',
      offer_id: 'off-1',
      commission_pct: 0.3,
    });
    mockFetchTier.mockResolvedValue('BASIC');
    mockFetchVnPit.mockResolvedValue(false);
    mockInsertPendingLedger.mockResolvedValue(undefined);
    mockWriteRevenue.mockResolvedValue({ ok: true });
  });

  it('blocks self-referral when normalized buyerEmail matches affiliateEmail', async () => {
    const res = await runHandler({
      event: {
        data: {
          conversionEventId: 'conv-1',
          tenantId: 't1',
          buyerUserId: 'buyer-2',
          affiliateEmail: 'founder@example.com',
          buyerEmail: 'founder+alias@example.com',
        },
      },
      step,
    });

    expect(res).toEqual({ skipped: true, reason: 'SAME_NORMALIZED_EMAIL' });
    expect(mockInsertPendingLedger).not.toHaveBeenCalled();
  });

  it('blocks self-referral when buyerPaymentWallet matches affiliatePaymentWallet', async () => {
    const res = await runHandler({
      event: {
        data: {
          conversionEventId: 'conv-1',
          tenantId: 't1',
          buyerUserId: 'buyer-2',
          affiliatePaymentWallet: '0xAbCdEf1234',
          buyerPaymentWallet: '0xabcdef1234',
        },
      },
      step,
    });

    expect(res).toEqual({ skipped: true, reason: 'SAME_PAYMENT_WALLET' });
    expect(mockInsertPendingLedger).not.toHaveBeenCalled();
  });

  it('blocks self-referral when buyerIpHash matches affiliateIpHash', async () => {
    const res = await runHandler({
      event: {
        data: {
          conversionEventId: 'conv-1',
          tenantId: 't1',
          buyerUserId: 'buyer-2',
          affiliateIpHash: 'hash-same-ip',
          buyerIpHash: 'hash-same-ip',
        },
      },
      step,
    });

    expect(res).toEqual({ skipped: true, reason: 'SAME_IP_FINGERPRINT' });
    expect(mockInsertPendingLedger).not.toHaveBeenCalled();
  });
});
