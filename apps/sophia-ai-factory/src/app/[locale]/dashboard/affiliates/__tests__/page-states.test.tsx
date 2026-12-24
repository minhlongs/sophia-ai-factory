import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockGetCurrentUser = vi.fn();
const mockResolveOrgId = vi.fn();
const mockCreateServerClient = vi.fn();
const mockGetAffiliateKillSwitchState = vi.fn();
const mockLoadWorkspaceAffiliateMetrics = vi.fn();
const mockFetchWorkspaceDomainBReconciliation = vi.fn();

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('@/seed/auth/resolve-org-id', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: (...args: unknown[]) => mockGetAffiliateKillSwitchState(...args),
}));

vi.mock('@/land/affiliates/affiliate-live-metrics', () => ({
  AFFILIATE_METRICS_UNAVAILABLE: {
    metrics: { totalVideosGenerated: 0, totalBridgeClicks: 0 },
    availability: { totalVideosGenerated: false, totalBridgeClicks: false },
  },
  loadWorkspaceAffiliateMetrics: (...args: unknown[]) =>
    mockLoadWorkspaceAffiliateMetrics(...args),
}));

vi.mock('@/land/affiliates/reconciliation/workspace-domain-b-reconciliation', () => ({
  fetchWorkspaceDomainBReconciliation: (...args: unknown[]) =>
    mockFetchWorkspaceDomainBReconciliation(...args),
}));

vi.mock('@/land/affiliates/dashboard', () => ({
  AffiliateCockpitView: ({ locale }: { locale: string }) => (
    <div data-testid="cockpit-view">{locale}</div>
  ),
  generateExecutiveCockpitSnapshot: vi.fn(() => ({ mock: true })),
  mapDomainBToReconciliationSummary: vi.fn(() => ({ tenantId: 'org-1' })),
}));

vi.mock('../affiliates-dashboard-sections', () => ({
  EMPTY_RECONCILIATION: { tenantId: '' },
  AffiliateHookRankingTable: ({ locale }: { locale: string }) => (
    <div data-testid="hook-ranking">{locale}</div>
  ),
}));

import AffiliatesDashboardPage, { loadWorkspaceAffiliateDashboardData } from '../page';

describe('AffiliatesDashboardPage states & loader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('handles getCurrentUser throwing as unauthenticated', async () => {
    mockGetCurrentUser.mockRejectedValue(new Error('auth down'));

    const data = await loadWorkspaceAffiliateDashboardData();
    expect(data.tenantId).toBe('unauthenticated');
    expect(data.view.state).toBe('unauthenticated');
  });

  it('renders ready single-currency state with unwrap() D1 and live metrics', async () => {
    const rawD1 = { prepare: vi.fn() };
    mockGetCurrentUser.mockResolvedValue({ id: 'u-1' });
    mockResolveOrgId.mockResolvedValue('org-1');
    mockCreateServerClient.mockReturnValue({ unwrap: () => rawD1 });
    mockLoadWorkspaceAffiliateMetrics.mockResolvedValue({
      metrics: { totalVideosGenerated: 12, totalBridgeClicks: 345 },
      availability: { totalVideosGenerated: true, totalBridgeClicks: true },
    });
    mockFetchWorkspaceDomainBReconciliation.mockResolvedValue({
      ok: true,
      value: {
        tenantId: 'org-1',
        connectedOfferCount: 2,
        totalEvents: 5,
        isSingleCurrency: true,
        currencies: ['USD'],
        effectiveCommissionCents: 12550,
        byCurrency: [{ currency: 'USD', effectiveCommissionCents: 12550 }],
      },
    });
    mockGetAffiliateKillSwitchState.mockResolvedValue({
      active: false,
      known: true,
      reason: 'OK',
    });

    const el = await AffiliatesDashboardPage({ params: Promise.resolve({ locale: 'en' }) });
    render(el);

    expect(screen.getByTestId('affiliate-load-state')).toHaveAttribute('data-state', 'ready');
    expect(screen.getByText('$125.50')).toBeInTheDocument();
    expect(screen.getByTestId('bridge-clicks-count')).toHaveTextContent('345');
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Workspace data')).toBeInTheDocument();
  });

  it('renders ready multi-currency state with direct prepare() D1 in Vietnamese', async () => {
    const rawD1 = { prepare: vi.fn() };
    mockGetCurrentUser.mockResolvedValue({ id: 'u-2' });
    mockResolveOrgId.mockResolvedValue(null);
    mockCreateServerClient.mockReturnValue(rawD1);
    mockLoadWorkspaceAffiliateMetrics.mockResolvedValue({
      metrics: { totalVideosGenerated: 3, totalBridgeClicks: 50 },
      availability: { totalVideosGenerated: true, totalBridgeClicks: true },
    });
    mockFetchWorkspaceDomainBReconciliation.mockResolvedValue({
      ok: true,
      value: {
        tenantId: 'u-2',
        connectedOfferCount: 2,
        totalEvents: 4,
        isSingleCurrency: false,
        currencies: ['USD', 'EUR'],
        effectiveCommissionCents: 0,
        byCurrency: [
          { currency: 'USD', effectiveCommissionCents: 5000 },
          { currency: 'EUR', effectiveCommissionCents: 2000 },
        ],
      },
    });
    mockGetAffiliateKillSwitchState.mockResolvedValue({
      active: false,
      known: true,
      reason: 'OK',
    });

    const el = await AffiliatesDashboardPage({ params: Promise.resolve({ locale: 'vi' }) });
    render(el);

    expect(screen.getByText('50.00 USD')).toBeInTheDocument();
    expect(screen.getByText('20.00 EUR')).toBeInTheDocument();
    expect(screen.getByText('Dữ liệu workspace')).toBeInTheDocument();
  });

  it('renders empty state CTA in VI and EN when no events exist and kill switch is known', async () => {
    const rawD1 = { prepare: vi.fn() };
    mockGetCurrentUser.mockResolvedValue({ id: 'u-3' });
    mockResolveOrgId.mockResolvedValue('org-3');
    mockCreateServerClient.mockReturnValue(rawD1);
    mockLoadWorkspaceAffiliateMetrics.mockResolvedValue({
      metrics: { totalVideosGenerated: 0, totalBridgeClicks: 0 },
      availability: { totalVideosGenerated: false, totalBridgeClicks: false },
    });
    mockFetchWorkspaceDomainBReconciliation.mockResolvedValue({
      ok: true,
      value: {
        tenantId: 'org-3',
        connectedOfferCount: 1,
        totalEvents: 0,
        isSingleCurrency: true,
        currencies: [],
        effectiveCommissionCents: 0,
        byCurrency: [],
      },
    });
    mockGetAffiliateKillSwitchState.mockResolvedValue({
      active: false,
      known: true,
      reason: 'OK',
    });

    const viEl = await AffiliatesDashboardPage({ params: Promise.resolve({ locale: 'vi' }) });
    const r1 = render(viEl);
    expect(screen.getByTestId('affiliate-load-state')).toHaveAttribute('data-state', 'empty');
    const viCta = screen.getByRole('link', { name: '+ Săn kèo ZAi & Tạo Video KOL' });
    expect(viCta).toBeInTheDocument();
    expect(viCta).toHaveAttribute('href', '/video-studio');
    expect(screen.getByTestId('bridge-clicks-unavailable')).toHaveTextContent('Không có số liệu');
    r1.unmount();

    const enEl = await AffiliatesDashboardPage({ params: Promise.resolve({ locale: 'en' }) });
    render(enEl);
    expect(screen.getByTestId('affiliate-load-state')).toHaveAttribute('data-state', 'empty');
    const enCta = screen.getByRole('link', { name: '+ Pick ZAi Deal & Create KOL Video' });
    expect(enCta).toBeInTheDocument();
    expect(enCta).toHaveAttribute('href', '/video-studio');
    expect(screen.getByTestId('bridge-clicks-unavailable')).toHaveTextContent('Not available');
  });

  it('renders unknown kill-switch warning banner in VI and EN', async () => {
    const rawD1 = { prepare: vi.fn() };
    mockGetCurrentUser.mockResolvedValue({ id: 'u-3b' });
    mockResolveOrgId.mockResolvedValue('org-3b');
    mockCreateServerClient.mockReturnValue(rawD1);
    mockLoadWorkspaceAffiliateMetrics.mockResolvedValue({
      metrics: { totalVideosGenerated: 0, totalBridgeClicks: 0 },
      availability: { totalVideosGenerated: false, totalBridgeClicks: false },
    });
    mockFetchWorkspaceDomainBReconciliation.mockResolvedValue({
      ok: true,
      value: {
        tenantId: 'org-3b',
        connectedOfferCount: 1,
        totalEvents: 0,
        isSingleCurrency: true,
        currencies: [],
        effectiveCommissionCents: 0,
        byCurrency: [],
      },
    });
    mockGetAffiliateKillSwitchState.mockResolvedValue({
      active: true,
      known: false,
      reason: 'KV_TIMEOUT',
    });

    const viEl = await AffiliatesDashboardPage({ params: Promise.resolve({ locale: 'vi' }) });
    const r1 = render(viEl);
    expect(screen.getByTestId('affiliate-load-state')).toHaveAttribute('data-state', 'error');
    expect(screen.getByText(/Trạng thái công tắc dừng khẩn cấp chưa xác minh/)).toBeInTheDocument();
    r1.unmount();

    const enEl = await AffiliatesDashboardPage({ params: Promise.resolve({ locale: 'en' }) });
    render(enEl);
    expect(screen.getByText(/Emergency halt state is unknown/)).toBeInTheDocument();
  });

  it('handles non-D1 client object and runtime exception in fetchAuthenticatedAffiliateState', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u-4' });
    mockResolveOrgId.mockResolvedValue('org-4');
    mockCreateServerClient.mockReturnValue({});
    mockGetAffiliateKillSwitchState.mockResolvedValue({
      active: false,
      known: true,
      reason: 'OK',
    });

    const noD1Data = await loadWorkspaceAffiliateDashboardData();
    expect(noD1Data.view.state).toBe('unconnected');

    mockCreateServerClient.mockImplementationOnce(() => {
      throw new Error('D1 boot failure');
    });
    const errData = await loadWorkspaceAffiliateDashboardData();
    expect(errData.killSwitch.known).toBe(false);
    expect(errData.killSwitch.reason).toBe('D1 boot failure');
    expect(errData.view.state).toBe('unconnected');
  });
});
