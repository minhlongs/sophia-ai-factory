import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import {
  currencySubunitScale,
  formatAffiliateCurrencyAmount,
  buildAffiliateStudioSnapshot,
  handleRecordPartnerPerformance,
} from '../pilot-affiliate-studio-revenue';

const mockFetchDomainB = vi.fn();
vi.mock('@/land/affiliates/reconciliation/workspace-domain-b-reconciliation', () => ({
  fetchWorkspaceDomainBReconciliation: (...args: unknown[]) => mockFetchDomainB(...args),
}));

const mockListOffers = vi.fn();
const mockListCampaigns = vi.fn();
const mockListPerf = vi.fn();
const mockGetCampaignById = vi.fn();
const mockRecordPartnerPerf = vi.fn();
vi.mock('@/tree/first-value/pilot-affiliate-studio-repo', () => ({
  listPilotAffiliateOffers: (...args: unknown[]) => mockListOffers(...args),
  listPilotAffiliateCampaigns: (...args: unknown[]) => mockListCampaigns(...args),
  listPartnerPerformanceEntries: (...args: unknown[]) => mockListPerf(...args),
  getPilotAffiliateCampaignById: (...args: unknown[]) => mockGetCampaignById(...args),
  recordPartnerPerformanceReport: (...args: unknown[]) => mockRecordPartnerPerf(...args),
}));

const mockGetPilotQuotaStatus = vi.fn();
vi.mock('@/tree/first-value/pilot-state-repo', () => ({
  getPilotQuotaStatus: (...args: unknown[]) => mockGetPilotQuotaStatus(...args),
}));

const mockSafeRecordPilotEvent = vi.fn();
vi.mock('../first-value-pilot-actions', () => ({
  safeRecordPilotEvent: (...args: unknown[]) => mockSafeRecordPilotEvent(...args),
}));

function makeD1(networks: Array<{ network?: string }> | Error = []): D1Database {
  return {
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        all: vi.fn(async () => {
          if (networks instanceof Error) throw networks;
          return { results: networks };
        }),
      })),
    })),
  } as unknown as D1Database;
}

describe('pilot-affiliate-studio-revenue', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListOffers.mockResolvedValue([]);
    mockListCampaigns.mockResolvedValue([]);
    mockListPerf.mockResolvedValue([]);
    mockFetchDomainB.mockResolvedValue({ ok: false, error: 'none' });
    mockGetPilotQuotaStatus.mockResolvedValue({ estimatedSpendUsd: 1.5 });
    mockSafeRecordPilotEvent.mockResolvedValue(undefined);
  });

  it('computes subunit scale and formats currency amounts', () => {
    expect(currencySubunitScale('vnd')).toBe(1);
    expect(currencySubunitScale('USD')).toBe(100);
    expect(formatAffiliateCurrencyAmount(null, 'USD')).toBe('N/A');
    expect(formatAffiliateCurrencyAmount(null, 'USD', { unavailableLabel: 'Pending' })).toBe('Pending');
    expect(formatAffiliateCurrencyAmount(150000, 'VND')).toBe('150,000 VND');
    expect(formatAffiliateCurrencyAmount(42.5, 'EUR')).toBe('€42.50 EUR');
    expect(formatAffiliateCurrencyAmount(12.3, 'USDT')).toBe('12.30 USDT');
    expect(formatAffiliateCurrencyAmount(99, 'USD')).toBe('$99.00 USD');
  });

  it('builds snapshot for single USD currency with connected networks and partner clicks', async () => {
    mockListCampaigns.mockResolvedValue([
      { id: 'c1', reviewState: 'approved', estimatedAiCostMicroUsd: 500_000 },
      { id: 'c2', reviewState: 'draft', estimatedAiCostMicroUsd: 250_000 },
    ]);
    mockListPerf.mockResolvedValue([
      { clicksCount: 120, signupsCount: 10, qualifiedConversions: 3 },
      { clicksCount: null, signupsCount: 5, qualifiedConversions: 1 },
    ]);
    mockFetchDomainB.mockResolvedValue({
      ok: true,
      value: {
        isSingleCurrency: true,
        currencies: ['USD'],
        pendingCents: 2500,
        effectiveCommissionCents: 10000,
      },
    });

    const d1 = makeD1([{ network: 'accesstrade' }, { network: '  ' }]);
    const snap = await buildAffiliateStudioSnapshot(d1, { orgId: 'org-1', userId: 'u-1' });

    expect(snap.revenue.partnerFeedStatus).toBe('CONNECTED');
    expect(snap.revenue.connectedNetworks).toEqual(['accesstrade']);
    expect(snap.revenue.totalCampaigns).toBe(2);
    expect(snap.revenue.approvedCampaigns).toBe(1);
    expect(snap.revenue.clicksCount).toBe(120);
    expect(snap.revenue.clicksSource).toBe('PARTNER_REPORTED');
    expect(snap.revenue.pendingCommissionUsd).toBe(25);
    expect(snap.revenue.confirmedCommissionUsd).toBe(100);
    expect(snap.revenue.netRevenueUsd).toBe(98.5);
    expect(snap.revenue.netRevenueUnavailableReason).toBeNull();
  });

  it('handles multi-currency, non-USD currency, and fallback error branches', async () => {
    mockListOffers.mockRejectedValueOnce(new Error('migration missing'));
    mockGetPilotQuotaStatus.mockRejectedValueOnce(new Error('quota unavailable'));
    mockFetchDomainB.mockResolvedValueOnce({
      ok: true,
      value: {
        isSingleCurrency: false,
        currencies: ['USD', 'VND'],
        pendingCents: 100,
        effectiveCommissionCents: 200,
      },
    });

    const snapMulti = await buildAffiliateStudioSnapshot(makeD1(new Error('no table')), {
      orgId: 'org-1',
      userId: 'u-1',
    });
    expect(snapMulti.revenue.partnerFeedStatus).toBe('NOT_CONNECTED');
    expect(snapMulti.revenue.clicksSource).toBe('NOT_CONNECTED');
    expect(snapMulti.revenue.isMultiCurrency).toBe(true);
    expect(snapMulti.revenue.netRevenueUsd).toBeNull();
    expect(snapMulti.revenue.netRevenueUnavailableReason).toBe('MULTI_CURRENCY');

    mockFetchDomainB.mockResolvedValueOnce({
      ok: true,
      value: {
        isSingleCurrency: true,
        currencies: ['VND'],
        pendingCents: 50000,
        effectiveCommissionCents: 200000,
      },
    });
    const snapVnd = await buildAffiliateStudioSnapshot(makeD1([]), {
      orgId: 'org-1',
      userId: 'u-1',
    });
    expect(snapVnd.revenue.currency).toBe('VND');
    expect(snapVnd.revenue.confirmedCommissionUsd).toBe(200000);
    expect(snapVnd.revenue.netRevenueUnavailableReason).toBe('NON_USD_COMMISSION');
  });

  it('handles handleRecordPartnerPerformance 404, 201 created, and 200 replay', async () => {
    const d1 = makeD1([]);
    const user = { id: 'u-1', email: 'u1@example.com' };
    const payload = {
      action: 'record_partner_performance' as const,
      orgId: 'org-1',
      campaignId: 'c-1',
      reportSource: 'manual_partner_report' as const,
      reportPeriod: '2026-12',
      externalRefId: 'ref-1',
      clicksCount: 50,
      signupsCount: 5,
      qualifiedConversions: 2,
      pendingCommissionUsd: 10,
      confirmedCommissionUsd: 25,
      currency: 'USD' as const,
    };

    mockGetCampaignById.mockResolvedValueOnce(null);
    const res404 = await handleRecordPartnerPerformance(d1, user, payload, 1_700_000_000_000);
    expect(res404.status).toBe(404);

    mockGetCampaignById.mockResolvedValue({
      id: 'c-1',
      offerId: 'o-1',
      vertical: 'saas',
    });
    mockRecordPartnerPerf.mockResolvedValueOnce({
      duplicate: false,
      entry: { id: 'pperf_1' },
    });
    const res201 = await handleRecordPartnerPerformance(d1, user, payload, 1_700_000_000_000);
    expect(res201.status).toBe(201);

    mockRecordPartnerPerf.mockResolvedValueOnce({
      duplicate: true,
      entry: { id: 'pperf_1' },
    });
    const res200 = await handleRecordPartnerPerformance(d1, user, payload, 1_700_000_000_000);
    expect(res200.status).toBe(200);
  });
});
