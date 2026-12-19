import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockFetchConversion,
  mockFetchTier,
  mockFetchVnPit,
  mockHasApprovedRoiRecord,
  mockInsertPendingLedger,
  mockWriteRevenue,
  mockRecordROI,
} = vi.hoisted(() => ({
  mockFetchConversion: vi.fn(),
  mockFetchTier: vi.fn(),
  mockFetchVnPit: vi.fn(),
  mockHasApprovedRoiRecord: vi.fn(),
  mockInsertPendingLedger: vi.fn(),
  mockWriteRevenue: vi.fn(),
  mockRecordROI: vi.fn(),
}));

vi.mock('../conversion-to-ledger-queries', () => ({
  fetchConversionRow: mockFetchConversion,
  fetchTenantTierForAffiliate: mockFetchTier,
  fetchTenantVnPitEnabled: mockFetchVnPit,
  hasApprovedRoiRecord: mockHasApprovedRoiRecord,
}));
vi.mock('@/land/payouts/commission-ledger', () => ({
  insertPendingLedger: mockInsertPendingLedger,
}));
vi.mock('@/land/analytics/tiktok-revenue-ingestion', () => ({
  writeConversionRevenueEvent: mockWriteRevenue,
}));
vi.mock('@/tree/roi/tracker', () => ({
  recordROI: mockRecordROI,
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
    mockHasApprovedRoiRecord.mockResolvedValue(true);
    mockInsertPendingLedger.mockResolvedValue(undefined);
    mockWriteRevenue.mockResolvedValue({ ok: true, written: 1 });
    mockRecordROI.mockResolvedValue({ id: 'roi_conv_conv-1', roi: 100 });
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

  it('records campaign ROI revenue with deterministic conv_ idempotencyKey after ledger insert', async () => {
    mockFetchConversion.mockResolvedValue({
      id: 'conv-camp-1',
      tenant_id: 't1',
      gross_amount_usd: 100,
      commission_usd: 30,
      attributed_at: 1700000000,
      status: 'approved',
      affiliate_id: 'aff-1',
      offer_id: 'off-1',
      commission_pct: 0.3,
      campaign_id: 'camp-99',
      video_id: 'vid-42',
    });

    const res = await runHandler({
      event: { data: { conversionEventId: 'conv-camp-1', tenantId: 't1', buyerUserId: 'buyer-2' } },
      step,
    });

    expect(mockInsertPendingLedger).not.toHaveBeenCalled();
    expect(res.settlementModel).toBe('creator_direct');
    expect(res.ledgerSkipped).toBe(true);
    expect(mockRecordROI).toHaveBeenCalledWith({
      workspaceId: 't1',
      entityType: 'campaign',
      entityId: 'camp-99',
      revenueCents: 2100,
      costCents: 0,
      recordedAt: 1700000000 * 1000,
      idempotencyKey: 'conv_conv-camp-1',
    });
    expect(res.roiRecorded).toBe(true);
  });

  it('falls back to video_id (asset) and then offer_id when campaign_id is absent', async () => {
    mockFetchConversion.mockResolvedValue({
      id: 'conv-vid-1',
      tenant_id: 't1',
      gross_amount_usd: 100,
      commission_usd: 30,
      attributed_at: 1700000000,
      status: 'approved',
      affiliate_id: 'aff-1',
      offer_id: 'off-1',
      commission_pct: 0.3,
      campaign_id: null,
      video_id: 'vid-42',
    });

    await runHandler({
      event: { data: { conversionEventId: 'conv-vid-1', tenantId: 't1', buyerUserId: 'buyer-2' } },
      step,
    });

    expect(mockRecordROI).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'asset',
        entityId: 'vid-42',
        idempotencyKey: 'conv_conv-vid-1',
      }),
    );
  });

  it('records compensating ROI clawback on rejected or refunded conversion with refund_ idempotencyKey', async () => {
    mockFetchConversion.mockResolvedValue({
      id: 'conv-ref-1',
      tenant_id: 't1',
      gross_amount_usd: 200,
      commission_usd: 60,
      attributed_at: 1700000500,
      status: 'rejected',
      affiliate_id: 'aff-1',
      offer_id: 'off-1',
      commission_pct: 0.3,
      campaign_id: 'camp-ref',
    });

    const res = await runHandler({
      event: { data: { conversionEventId: 'conv-ref-1', tenantId: 't1' } },
      step,
    });

    expect(mockInsertPendingLedger).not.toHaveBeenCalled();
    expect(mockRecordROI).toHaveBeenCalledWith({
      workspaceId: 't1',
      entityType: 'campaign',
      entityId: 'camp-ref',
      revenueCents: 0,
      costCents: 0,
      clawbackCents: 6000,
      recordedAt: 1700000500 * 1000,
      idempotencyKey: 'refund_conv-ref-1',
    });
    expect(res).toEqual({
      skipped: true,
      reason: 'Conversion already rejected',
      roiClawbackRecorded: true,
    });
  });

  it('treats ROI write failure as non-fatal and inserts ledger only for sophia_saas_referral', async () => {
    mockRecordROI.mockRejectedValueOnce(new Error('D1 unavailable'));

    const res = await runHandler({
      event: {
        data: {
          conversionEventId: 'conv-1',
          tenantId: 't1',
          buyerUserId: 'buyer-2',
          payoutSource: 'sophia_saas_referral',
        },
      },
      step,
    });

    expect(mockInsertPendingLedger).toHaveBeenCalledTimes(1);
    expect(res.settlementModel).toBe('sophia_saas_referral');
    expect(res.roiRecorded).toBe(false);
    expect(res.ledgerId).toBe('ldg_conv-1');
  });
});
