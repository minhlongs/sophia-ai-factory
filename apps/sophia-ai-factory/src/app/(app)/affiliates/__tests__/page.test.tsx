import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type {
  AffiliateInviteRow,
  AffiliateOffer,
  AffiliatePartnerRow,
} from '@/seed/types/affiliate';
import type { U26TelemetryStats } from '@/components/stitch/v2/u26/u26-contract';

const mockHeadersGet = vi.fn<(name: string) => string | null>();
const mockRedirect = vi.fn<(url: string) => never>();
const mockGetCurrentUser = vi.fn();
const mockGetD1 = vi.fn();
const mockGetPartnerSummary = vi.fn();
const mockGetAffiliateOffers = vi.fn();
const mockGetPartnerLedgerStats = vi.fn();

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => ({
    get: mockHeadersGet,
  })),
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/tree/affiliates/affiliate-ledger-service', () => ({
  getPartnerSummary: (...args: unknown[]) => mockGetPartnerSummary(...args),
  getAffiliateOffers: (...args: unknown[]) => mockGetAffiliateOffers(...args),
  getPartnerLedgerStats: (...args: unknown[]) => mockGetPartnerLedgerStats(...args),
}));

vi.mock('@/components/stitch/screens/affiliates/affiliate-discovery-panel', () => ({
  AffiliateDiscoveryPanel: ({ initialOffers }: { initialOffers: AffiliateOffer[] }) => (
    <div data-testid="discovery-panel">{initialOffers.length} offers</div>
  ),
}));

vi.mock('@/components/stitch/v2/u26/u26-screen-switch', () => ({
  U26ScreenSwitch: ({
    locale,
    initialStats,
    discoverySlot,
  }: {
    locale: string;
    initialStats: U26TelemetryStats;
    discoverySlot: React.ReactNode;
  }) => (
    <div data-testid="u26-switch" data-locale={locale}>
      <pre data-testid="u26-stats">{JSON.stringify(initialStats)}</pre>
      {discoverySlot}
    </div>
  ),
}));

import AffiliatesRoute from '../page';

interface MockD1Handlers {
  partnerRows?: () => Promise<{ results?: AffiliatePartnerRow[] }>;
  inviteRows?: () => Promise<{ results?: AffiliateInviteRow[] }>;
  partnerCounts?: () => Promise<{ total_partners: number | null; active_partners: number | null } | null>;
  commissionStats?: () => Promise<{
    total_comm: number | null;
    pending_comm: number | null;
    settled_comm: number | null;
  } | null>;
}

function createMockD1(handlers: MockD1Handlers) {
  return {
    prepare: vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        all: vi.fn(() => {
          if (sql.includes('FROM affiliate_invites')) {
            return handlers.inviteRows ? handlers.inviteRows() : Promise.resolve({ results: [] });
          }
          return handlers.partnerRows ? handlers.partnerRows() : Promise.resolve({ results: [] });
        }),
        first: vi.fn(() => {
          if (sql.includes('FROM affiliate_commissions')) {
            return handlers.commissionStats
              ? handlers.commissionStats()
              : Promise.resolve(null);
          }
          return handlers.partnerCounts ? handlers.partnerCounts() : Promise.resolve(null);
        }),
      })),
    })),
  };
}

describe('AffiliatesRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeadersGet.mockReturnValue('en');
    mockRedirect.mockImplementation((url: string) => {
      throw new Error(`NEXT_REDIRECT:${url}`);
    });
  });

  it('redirects unauthenticated users to localized login route', async () => {
    mockHeadersGet.mockReturnValue('en');
    mockGetCurrentUser.mockResolvedValueOnce(null);

    await expect(AffiliatesRoute()).rejects.toThrow('NEXT_REDIRECT:/en/login');
    expect(mockRedirect).toHaveBeenCalledWith('/en/login');

    mockHeadersGet.mockReturnValue(null);
    mockGetCurrentUser.mockResolvedValueOnce(null);

    await expect(AffiliatesRoute()).rejects.toThrow('NEXT_REDIRECT:/vi/login');
    expect(mockRedirect).toHaveBeenCalledWith('/vi/login');
  });

  it('loads scoped D1 totals, commissions, partners, and invites for an active partner', async () => {
    mockHeadersGet.mockReturnValue('en');
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user-1' });
    mockGetPartnerSummary.mockResolvedValueOnce({
      id: 'partner-1',
      partnerCode: 'SOPHIA20',
      tier: 'GOLD',
      commissionRatePct: 25,
      status: 'accepted',
      totalEarningsCents: 1000,
      pendingPayoutCents: 400,
      settledPayoutCents: 600,
    });
    mockGetAffiliateOffers.mockResolvedValueOnce({
      offers: [{ id: 'offer-1' } as AffiliateOffer],
      total: 1,
    });
    mockGetPartnerLedgerStats.mockResolvedValueOnce({
      totalReferrals: 14,
      conversionRatePct: 12.5,
    });

    const d1 = createMockD1({
      partnerRows: async () => ({
        results: [
          {
            id: 'p1',
            user_id: 'user-1',
            partner_code: 'ALPHA',
            tier: 'PRO',
            commission_rate_pct: 30,
            tier2_rate_pct: 5,
            parent_partner_id: null,
            usdt_trc20_address_encrypted: null,
            status: 'active',
            total_earnings_cents: 5000,
            pending_payout_cents: 1200,
            settled_payout_cents: 3800,
            created_at: 1700000001,
            updated_at: 1700000001,
          } as unknown as AffiliatePartnerRow,
          {
            id: 'p2',
            user_id: 'user-2',
            partner_code: 'BETA',
            tier: 'BASIC',
            commission_rate_pct: null as unknown as number,
            tier2_rate_pct: 0,
            parent_partner_id: null,
            usdt_trc20_address_encrypted: null,
            status: 'suspended',
            total_earnings_cents: null as unknown as number,
            pending_payout_cents: null as unknown as number,
            settled_payout_cents: null as unknown as number,
            created_at: null as unknown as number,
            updated_at: 0,
          } as unknown as AffiliatePartnerRow,
        ],
      }),
      inviteRows: async () => ({
        results: [
          {
            id: 'inv-1',
            inviter_user_id: 'user-1',
            partner_name: 'Alice Partner',
            email: 'alice@example.com',
            custom_commission_rate_pct: 15,
            status: 'pending',
            created_at: 1700000002,
          } as AffiliateInviteRow,
          {
            id: 'inv-2',
            inviter_user_id: 'user-1',
            partner_name: '',
            email: 'bob@example.com',
            custom_commission_rate_pct: null as unknown as number,
            status: 'revoked',
            created_at: null as unknown as number,
          } as AffiliateInviteRow,
        ],
      }),
      partnerCounts: async () => ({ total_partners: 5, active_partners: 3 }),
      commissionStats: async () => ({
        total_comm: 9000,
        pending_comm: 2500,
        settled_comm: 6500,
      }),
    });
    mockGetD1.mockResolvedValueOnce(d1);

    const element = await AffiliatesRoute();
    render(element);

    expect(screen.getByTestId('u26-switch').getAttribute('data-locale')).toBe('en');
    expect(screen.getByTestId('discovery-panel').textContent).toBe('1 offers');

    const stats = JSON.parse(screen.getByTestId('u26-stats').textContent || '{}') as U26TelemetryStats;
    expect(stats.totalAffiliates).toBe(5);
    expect(stats.activeAffiliates).toBe(3);
    expect(stats.totalCommissionCents).toBe(9000);
    expect(stats.pendingCommissionCents).toBe(2500);
    expect(stats.settledCommissionCents).toBe(6500);
    expect(stats.availableOffersCount).toBe(1);
    expect(stats.currentPartnerCode).toBe('SOPHIA20');
    expect(stats.currentPartnerTier).toBe('GOLD');
    expect(stats.currentPartnerRatePct).toBe(25);
    expect(stats.currentPartnerReferrals).toBe(14);
    expect(stats.currentPartnerConversionPct).toBe(12.5);
    expect(stats.partners).toHaveLength(4);
    expect(stats.partners[0]).toMatchObject({
      id: 'partner-p1',
      routingPath: '/api/r/ALPHA',
      status: 'active',
      commissionRatePct: 30,
    });
    expect(stats.partners[1]).toMatchObject({
      id: 'partner-p2',
      status: 'suspended',
      commissionRatePct: 20,
      totalEarningsCents: 0,
    });
    expect(stats.partners[2]).toMatchObject({
      id: 'invite-inv-1',
      name: 'Alice Partner',
      routingPath: null,
      tierLabel: 'INVITE',
      status: 'pending',
    });
    expect(stats.partners[3]).toMatchObject({
      id: 'invite-inv-2',
      name: 'bob@example.com',
      commissionRatePct: 20,
      status: 'suspended',
    });
  });

  it('handles null currentPartner with D1 available and nullish count/commission fields', async () => {
    mockHeadersGet.mockReturnValue('vi');
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user-2' });
    mockGetPartnerSummary.mockResolvedValueOnce(null);
    mockGetAffiliateOffers.mockResolvedValueOnce({ offers: [], total: 0 });

    const d1 = createMockD1({
      partnerRows: async () => ({ results: undefined }),
      inviteRows: async () => ({ results: undefined }),
      partnerCounts: async () => ({ total_partners: null, active_partners: null }),
    });
    mockGetD1.mockResolvedValueOnce(d1);

    const element = await AffiliatesRoute();
    render(element);

    expect(screen.getByTestId('u26-switch').getAttribute('data-locale')).toBe('vi');
    const stats = JSON.parse(screen.getByTestId('u26-stats').textContent || '{}') as U26TelemetryStats;
    expect(stats.totalAffiliates).toBe(0);
    expect(stats.activeAffiliates).toBe(0);
    expect(stats.currentPartnerCode).toBeNull();
    expect(stats.currentPartnerReferrals).toBe(0);
    expect(stats.partners).toEqual([]);
  });

  it('falls back gracefully when D1 is unavailable, throws, or individual queries reject', async () => {
    mockHeadersGet.mockReturnValue('en');
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user-3' });
    mockGetPartnerSummary.mockRejectedValueOnce(new Error('summary-fail'));
    mockGetAffiliateOffers.mockRejectedValueOnce(new Error('offers-fail'));
    mockGetD1.mockResolvedValueOnce(null);

    const first = await AffiliatesRoute();
    const { unmount } = render(first);
    const statsNullD1 = JSON.parse(screen.getByTestId('u26-stats').textContent || '{}') as U26TelemetryStats;
    expect(statsNullD1.totalAffiliates).toBe(0);
    expect(statsNullD1.availableOffersCount).toBe(0);
    unmount();

    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user-4' });
    mockGetPartnerSummary.mockResolvedValueOnce({
      id: 'partner-4',
      partnerCode: 'SUSP',
      tier: 'BASIC',
      commissionRatePct: 20,
      status: 'expired',
      totalEarningsCents: 300,
      pendingPayoutCents: 100,
      settledPayoutCents: 200,
    });
    mockGetAffiliateOffers.mockResolvedValueOnce({ offers: [], total: 0 });
    mockGetPartnerLedgerStats.mockRejectedValueOnce(new Error('ledger-fail'));
    mockGetD1.mockRejectedValueOnce(new Error('d1-down'));

    const second = await AffiliatesRoute();
    const { unmount: unmountSecond } = render(second);
    const statsD1Err = JSON.parse(screen.getByTestId('u26-stats').textContent || '{}') as U26TelemetryStats;
    expect(statsD1Err.totalAffiliates).toBe(1);
    expect(statsD1Err.activeAffiliates).toBe(0);
    expect(statsD1Err.totalCommissionCents).toBe(300);
    unmountSecond();

    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user-5' });
    mockGetPartnerSummary.mockResolvedValueOnce({
      id: 'partner-5',
      partnerCode: 'ACT',
      tier: 'PRO',
      commissionRatePct: 25,
      status: 'active',
      totalEarningsCents: 500,
      pendingPayoutCents: 200,
      settledPayoutCents: 300,
    });
    mockGetAffiliateOffers.mockResolvedValueOnce({ offers: [], total: 2 });
    mockGetPartnerLedgerStats.mockResolvedValueOnce(null);
    mockGetD1.mockResolvedValueOnce(
      createMockD1({
        partnerRows: () => Promise.reject(new Error('partner-query-fail')),
        inviteRows: () => Promise.reject(new Error('invite-query-fail')),
        partnerCounts: () => Promise.reject(new Error('count-query-fail')),
        commissionStats: () => Promise.reject(new Error('comm-query-fail')),
      }),
    );

    const third = await AffiliatesRoute();
    render(third);
    const statsQueryErr = JSON.parse(screen.getByTestId('u26-stats').textContent || '{}') as U26TelemetryStats;
    expect(statsQueryErr.totalAffiliates).toBe(1);
    expect(statsQueryErr.activeAffiliates).toBe(1);
    expect(statsQueryErr.totalCommissionCents).toBe(500);
    expect(statsQueryErr.partners).toEqual([]);
  });
});
