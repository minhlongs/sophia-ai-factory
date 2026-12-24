import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import AffiliatesDashboardPage from '../page';
import { DirectSaasReconciliationPanel } from '../direct-saas-reconciliation-panel';
import { computeDirectSaasReconciliationRows } from '@/land/affiliates/reconciliation/direct-saas-reconciliation-ledger';
import { computeDomainBReconciliation } from '@/land/affiliates/reconciliation/workspace-domain-b-reconciliation';

/**
 * Component-level checks (no browser). The dashboard must describe its own
 * load state honestly: a failed/unauthenticated read is never rendered as
 * "$0.00 earned", and a queued job is never called rendered media.
 */
describe('AffiliatesDashboardPage', () => {
  it('renders the VI workspace results view with an explicit load state and zero-payout direct reconciliation notice', async () => {
    const Component = await AffiliatesDashboardPage({
      params: Promise.resolve({ locale: 'vi' }),
    });

    const { container } = render(Component);

    expect(screen.getByText('Kết Quả Affiliate')).toBeDefined();
    expect(
      screen.getByText(
        'Chỉ số liệu hoa hồng affiliate bên ngoài của workspace — tách biệt với thanh toán gói dịch vụ và Refer Sophia.',
      ),
    ).toBeDefined();

    const loadState = screen.getByTestId('affiliate-load-state');
    expect(
      ['unauthenticated', 'unconnected', 'empty', 'ready', 'error'].includes(
        loadState.getAttribute('data-state') ?? '',
      ),
    ).toBe(true);
    expect(loadState.textContent?.trim().length).toBeGreaterThan(0);
    expect(screen.getByText('Hoa Hồng Hiệu Lực')).toBeDefined();
    expect(screen.getByText('Trạng Thái Sản Xuất')).toBeDefined();
    expect(screen.getByText('Queue chưa phải là media đã render')).toBeDefined();

    expect(screen.getByTestId('zero-payout-reconciliation-notice')).toBeDefined();
    expect(screen.getByTestId('zero-payout-reconciliation-badge')).toBeDefined();
    expect(container.textContent).not.toContain('10% Holdback');
    expect(container.textContent).not.toContain('Ký Quỹ Rủi Ro');
  });

  it('renders the EN workspace results view with an explicit load state and zero-payout direct reconciliation notice', async () => {
    const Component = await AffiliatesDashboardPage({
      params: Promise.resolve({ locale: 'en' }),
    });

    const { container } = render(Component);

    expect(screen.getByText('Affiliate Results')).toBeDefined();
    expect(
      screen.getByText(
        'External affiliate commission only — separate from subscription billing and Refer Sophia.',
      ),
    ).toBeDefined();

    const loadState = screen.getByTestId('affiliate-load-state');
    expect(
      ['unauthenticated', 'unconnected', 'empty', 'ready', 'error'].includes(
        loadState.getAttribute('data-state') ?? '',
      ),
    ).toBe(true);
    expect(loadState.textContent?.trim().length).toBeGreaterThan(0);
    expect(screen.getByText('Effective Commission')).toBeDefined();
    expect(screen.getByText('Production State')).toBeDefined();
    expect(screen.getByText('A queued job is not rendered media')).toBeDefined();

    expect(screen.getByTestId('zero-payout-reconciliation-notice')).toBeDefined();
    expect(container.textContent).not.toContain('10% Holdback');
  });

  it('renders per-source direct SaaS withdrawal rows, variance badges, and legacy intermediary warning', () => {
    const summary = computeDomainBReconciliation('ws_panel_1', [
      {
        id: 'p1',
        tenantId: 'ws_panel_1',
        network: 'firstpromoter',
        externalTxId: 'fp_1',
        grossAmountCents: 10000,
        commissionCents: 3000,
        status: 'approved',
        currency: 'USD',
      },
      {
        id: 'p2',
        tenantId: 'ws_panel_1',
        network: 'partnerstack',
        externalTxId: 'ps_1',
        grossAmountCents: 10000,
        commissionCents: 2000,
        status: 'paid_receipt',
        currency: 'USD',
      },
    ]);

    const report = computeDirectSaasReconciliationRows({
      summary,
      expectedByBrand: [
        {
          brandSlug: 'firstpromoter',
          brandName: 'HeyGen Partner Portal',
          partnerPortalUrl: 'https://partners.heygen.com',
          trackedClicks: 120,
          expectedConversions: 3,
          expectedCommissionCents: 9000,
        },
        {
          brandSlug: 'tolt',
          brandName: 'Tolt Direct',
          partnerPortalUrl: 'https://app.tolt.io',
          trackedClicks: 40,
          expectedConversions: 1,
          expectedCommissionCents: 2500,
        },
      ],
    });

    render(<DirectSaasReconciliationPanel report={report} isVi />);

    expect(screen.getByTestId('direct-saas-reconciliation-table')).toBeDefined();
    expect(screen.getByTestId('intermediary-legacy-warning')).toBeDefined();
    expect(screen.getByText('HeyGen Partner Portal')).toBeDefined();
    expect(screen.getByText('Hãng báo thiếu $')).toBeDefined();
    expect(screen.getByText('Chờ hãng đồng bộ')).toBeDefined();
    expect(screen.getByText('Trung gian cũ')).toBeDefined();
    const portalLinks = screen.getAllByRole('link', { name: 'Mở cổng đối tác hãng' });
    expect(portalLinks.some((link) => link.getAttribute('href') === 'https://partners.heygen.com/')).toBe(true);
  });
});
