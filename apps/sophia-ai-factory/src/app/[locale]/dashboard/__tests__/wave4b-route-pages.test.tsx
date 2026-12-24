import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({ get: () => 'vi' }),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn().mockResolvedValue((k: string) => k),
}));

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: vi.fn().mockResolvedValue({
    id: 'user-1',
    email: 'alex@example.com',
    full_name: 'Alex',
  }),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  getUserWorkspaceIds: vi.fn().mockResolvedValue(['ws-1']),
  resolveOrgId: vi.fn().mockResolvedValue('ws-1'),
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: vi.fn().mockResolvedValue('MASTER'),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  listUserApiKeyProviders: vi.fn().mockResolvedValue(['fal-ai']),
}));

vi.mock('@/tree/telegram/user-mappings-service', () => ({
  getChatIdByUserId: vi.fn().mockResolvedValue('12345'),
}));

vi.mock('@/components/approval-queue', () => ({
  ApprovalQueue: () => <div data-testid="approval-queue" />,
  CampaignApprovalQueue: () => <div data-testid="campaign-approval-queue" />,
  PublishLedgerApprovalQueue: () => <div data-testid="publish-ledger-approval-queue" />,
}));

vi.mock('@/components/approval-queue/stitch-mobile-companion-banner', () => ({
  StitchMobileCompanionBanner: () => <div data-testid="companion-banner" />,
}));

vi.mock('@/components/stitch/screens/settings/settings-page', () => ({
  default: ({ initialTab }: { initialTab?: string }) => (
    <div data-testid="settings-page-mock" data-initial-tab={initialTab} />
  ),
}));

vi.mock('@/components/stitch/v2/u30/u30-screen-switch', () => ({
  U30ScreenSwitch: ({
    embeddedInShell,
    settingsSlot,
  }: {
    embeddedInShell?: boolean;
    settingsSlot: React.ReactNode;
  }) => (
    <div data-testid="u30-switch-mock" data-embedded={String(Boolean(embeddedInShell))}>
      {settingsSlot}
    </div>
  ),
}));

import ApprovalsPage from '../approvals/page';
import DashboardSettingsRoute from '../settings/page';

afterEach(() => {
  cleanup();
});

describe('Wave-4B Dashboard Server Route Pages', () => {
  it('mounts DashboardSubnavPills on ApprovalsPage in VI and EN locales', async () => {
    const viEl = await ApprovalsPage({ params: Promise.resolve({ locale: 'vi' }) });
    render(viEl);
    const viActive = screen.getByRole('link', { name: 'Duyệt chiến dịch' });
    expect(viActive).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Hàng đợi xuất bản' })).toHaveAttribute(
      'href',
      '/dashboard/publish/queue',
    );
    cleanup();

    const enEl = await ApprovalsPage({ params: Promise.resolve({ locale: 'en' }) });
    render(enEl);
    expect(screen.getByRole('link', { name: 'Campaign Approvals' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    cleanup();

    const defaultEl = await ApprovalsPage();
    render(defaultEl);
    expect(screen.getByRole('link', { name: 'Duyệt chiến dịch' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('deep-links ?tab= on DashboardSettingsRoute, defaults to apiKeys, and passes embeddedInShell', async () => {
    const usageEl = await DashboardSettingsRoute({
      params: Promise.resolve({ locale: 'vi' }),
      searchParams: Promise.resolve({ tab: 'usage' }),
    });
    render(usageEl);
    expect(screen.getByTestId('u30-switch-mock')).toHaveAttribute('data-embedded', 'true');
    expect(screen.getByTestId('settings-page-mock')).toHaveAttribute('data-initial-tab', 'usage');
    cleanup();

    const invalidEl = await DashboardSettingsRoute({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({ tab: 'not-a-tab' }),
    });
    render(invalidEl);
    expect(screen.getByTestId('settings-page-mock')).toHaveAttribute('data-initial-tab', 'apiKeys');
    cleanup();

    const bareEl = await DashboardSettingsRoute({
      params: Promise.resolve({ locale: 'vi' }),
    });
    render(bareEl);
    expect(screen.getByTestId('settings-page-mock')).toHaveAttribute('data-initial-tab', 'apiKeys');
  });
});
