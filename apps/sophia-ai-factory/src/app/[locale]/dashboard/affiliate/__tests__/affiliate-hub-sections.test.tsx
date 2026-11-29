import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AffiliateHubSupplementarySections } from '../affiliate-hub-sections';

const mockGetD1 = vi.fn();
const mockGetWorkspaceWebhookReadiness = vi.fn();
const mockEnforceCommercialFeatureForUser = vi.fn();
const mockQueryWorkspacePartners = vi.fn();
const mockGetAffiliateKillSwitchState = vi.fn();

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/app/api/webhooks/affiliate/[network]/affiliate-network-configs', () => ({
  CANONICAL_WEBHOOK_NETWORK_LIST: ['accesstrade', 'shopee'],
  NETWORK_CONFIGS: {
    accesstrade: { secretEnv: 'ACCESSTRADE_SECRET' },
    shopee: { secretEnv: 'SHOPEE_SECRET' },
  },
  getWorkspaceWebhookReadiness: (...args: unknown[]) => mockGetWorkspaceWebhookReadiness(...args),
}));

vi.mock('@/seed/config/enforce-commercial-feature-server', () => ({
  enforceCommercialFeatureForUser: (...args: unknown[]) =>
    mockEnforceCommercialFeatureForUser(...args),
}));

vi.mock('@/forest/actions/workspace-partner-network-db-helpers', () => ({
  queryWorkspacePartners: (...args: unknown[]) => mockQueryWorkspacePartners(...args),
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: (...args: unknown[]) => mockGetAffiliateKillSwitchState(...args),
}));

vi.mock('@/components/affiliates/workspace/workspace-partner-network-card', () => ({
  WorkspacePartnerNetworkCard: ({
    initialPartners,
    cloudGateAllowed,
    locale,
  }: {
    initialPartners: unknown[];
    cloudGateAllowed: boolean;
    locale: string;
  }) => (
    <div
      data-testid="partner-network-card"
      data-count={initialPartners.length}
      data-allowed={String(cloudGateAllowed)}
      data-locale={locale}
    />
  ),
}));

vi.mock('@/land/affiliates/dashboard', () => ({
  AffiliateCockpitView: ({
    snapshot,
    locale,
  }: {
    snapshot: { killSwitchActive: boolean; metrics: { totalNetPayableCents: number } };
    locale: string;
  }) => (
    <div
      data-testid="cockpit-view"
      data-kill-switch={String(snapshot.killSwitchActive)}
      data-net-payable={String(snapshot.metrics.totalNetPayableCents)}
      data-locale={locale}
    />
  ),
}));

vi.mock('@/components/affiliates/portal/affiliate-portal-view', () => ({
  AffiliatePortalView: ({
    partnerId,
    initialKpi,
    initialItems,
  }: {
    partnerId: string;
    initialKpi: { totalSettledCents: number; partnerCode: string };
    initialItems: unknown[];
  }) => (
    <div
      data-testid="portal-view"
      data-partner-id={partnerId}
      data-settled={String(initialKpi.totalSettledCents)}
      data-code={initialKpi.partnerCode}
      data-items={String(initialItems.length)}
    />
  ),
}));

const baseProps = {
  userId: 'user-aff-1',
  partnerCode: 'PARTNER2026',
  commissionRatePct: 20,
  totalEarningsCents: 15000,
  pendingPayoutCents: 4000,
  availablePayoutCents: 11000,
  totalClicks: 320,
  totalConversions: 18,
  conversionRatePct: 5.6,
  locale: 'en',
};

describe('AffiliateHubSupplementarySections', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders webhook readiness statuses, partner network card, cockpit, and portal on happy path', async () => {
    mockGetD1.mockResolvedValue({ prepare: vi.fn() });
    mockGetWorkspaceWebhookReadiness.mockResolvedValue([
      { network: 'accesstrade', secretEnv: 'ACCESSTRADE_SECRET', configured: true },
      { network: 'shopee', secretEnv: 'SHOPEE_SECRET', configured: false },
    ]);
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mockQueryWorkspacePartners.mockResolvedValue([{ id: 'p-1', name: 'Partner One' }]);
    mockGetAffiliateKillSwitchState.mockResolvedValue({ active: false, known: true });

    const ui = await AffiliateHubSupplementarySections(baseProps);
    render(ui);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('accesstrade: Active')).toBeTruthy();
    expect(screen.getByText('shopee: Pending Secret')).toBeTruthy();
    expect(screen.getByTestId('partner-network-card').getAttribute('data-count')).toBe('1');
    expect(screen.getByTestId('partner-network-card').getAttribute('data-allowed')).toBe('true');
    expect(screen.getByTestId('cockpit-view').getAttribute('data-kill-switch')).toBe('false');
    expect(screen.getByTestId('portal-view').getAttribute('data-settled')).toBe('11000');
  });

  it('renders Vietnamese alert banner when D1 is unavailable and kill switch fails', async () => {
    mockGetD1.mockResolvedValue(null);
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: false });
    mockGetAffiliateKillSwitchState.mockRejectedValue(new Error('KV down'));

    const ui = await AffiliateHubSupplementarySections({ ...baseProps, locale: 'vi' });
    render(ui);

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Lỗi tải dữ liệu Affiliate');
    expect(alert.textContent).toContain('Không thể kết nối cơ sở dữ liệu Affiliate');
    expect(alert.textContent).toContain('Không thể kiểm tra trạng thái công tắc an toàn Affiliate');
    expect(screen.getByText('accesstrade: Chờ cấu hình')).toBeTruthy();
    expect(screen.getByTestId('partner-network-card').getAttribute('data-allowed')).toBe('false');
    expect(screen.getByTestId('cockpit-view').getAttribute('data-kill-switch')).toBe('true');
  });

  it('renders English error alerts when webhook readiness and partner queries throw', async () => {
    mockGetD1.mockResolvedValue({ prepare: vi.fn() });
    mockGetWorkspaceWebhookReadiness.mockRejectedValue(new Error('webhook query failed'));
    mockEnforceCommercialFeatureForUser.mockResolvedValue({ ok: true });
    mockQueryWorkspacePartners.mockRejectedValue(new Error('partners query failed'));
    mockGetAffiliateKillSwitchState.mockResolvedValue({ active: true, known: true });

    const ui = await AffiliateHubSupplementarySections(baseProps);
    render(ui);

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Affiliate Data Load Error');
    expect(alert.textContent).toContain('Failed to load affiliate network webhook readiness.');
    expect(alert.textContent).toContain('Failed to load workspace affiliate partners.');
    expect(screen.getByTestId('cockpit-view').getAttribute('data-kill-switch')).toBe('true');
  });
});
