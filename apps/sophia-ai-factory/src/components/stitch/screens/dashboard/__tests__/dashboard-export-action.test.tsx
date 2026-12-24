import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DashboardPage from '../dashboard-page';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/components/studio-kit/studio-command-palette', () => ({
  StudioCommandPalette: () => <div data-testid="mock-command-palette" />,
}));

vi.mock('@/forest/dashboard/dashboard-next-step-banner', () => ({
  DashboardNextStepBanner: () => <div data-testid="mock-next-step" />,
}));

vi.mock('../dashboard-onboarding-banner', () => ({
  DashboardOnboardingBanner: () => <div data-testid="mock-onboarding" />,
}));

vi.mock('../dashboard-control-deck-banner', () => ({
  DashboardControlDeckBanner: () => <div />,
}));

vi.mock('@/components/dashboard/local-engine-setup-guide', () => ({
  LocalEngineSetupGuide: () => <div />,
}));

vi.mock('../dashboard-metrics-grid', () => ({
  DashboardMetricsGrid: () => <div />,
}));

vi.mock('../dashboard-revenue-chart', () => ({
  DashboardRevenueChart: () => <div />,
}));

vi.mock('../dashboard-affiliates-card', () => ({
  DashboardAffiliatesCard: () => <div />,
}));

vi.mock('../dashboard-sources-drawer', () => ({
  DashboardSourcesDrawer: () => <div />,
}));

vi.mock('../dashboard-transactions-card', () => ({
  DashboardTransactionsCard: () => <div />,
}));

describe('DashboardPage Export Data action', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-csv-url');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
  });

  it('calls /api/v1/analytics/export?format=csv and shows inline status on success', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('date,revenue\r\n2026-11-29,9900\r\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="analytics-export-org-a-2026-11-29.csv"',
        },
      }),
    );

    render(<DashboardPage />);

    const exportBtn = screen.getByTestId('dashboard-export-data-btn');
    expect(exportBtn.tagName).toBe('BUTTON');
    expect(exportBtn.getAttribute('href')).toBeNull();

    fireEvent.click(exportBtn);

    await waitFor(() => {
      expect(screen.getByTestId('dashboard-export-status')).toBeTruthy();
    });

    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/analytics/export?format=csv', {
      method: 'GET',
      credentials: 'same-origin',
    });
    expect(screen.getByTestId('dashboard-export-status').textContent).toContain(
      'analytics-export-org-a-2026-11-29.csv',
    );
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv-url');
  });

  it('renders an inline role="alert" when the export endpoint returns an HTTP error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'FORBIDDEN', message: 'Organization required' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(<DashboardPage />);

    fireEvent.click(screen.getByTestId('dashboard-export-data-btn'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Organization required');
  });

  it('renders an inline role="alert" when fetch rejects with a network error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'));

    render(<DashboardPage />);

    fireEvent.click(screen.getByTestId('dashboard-export-data-btn'));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Network error while exporting CSV data.');
  });
});
