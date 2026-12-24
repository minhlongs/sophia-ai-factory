/**
 * Wave-4B Unified DashboardShell + CTA Button Routing Sync Tests
 *
 * Verifies:
 * 1. DashboardSubnavPills renders bilingual switchers with 44px touch targets and aria-current.
 * 2. embeddedInShell={true} suppresses duplicate <aside> sidebars, fixed headers, mobile navs,
 *    and nested <main> elements across U06, U13, U14, U16, U23, U28, and U30 variants.
 * 3. Canonical CTA routing across U06, U13, U14, U16, U23, U27, U28, U29, U30,
 *    DashboardTopBarActions, MissionControlEmptyCard, QueueTable, and DashboardSidebarNav
 *    has zero legacy /dashboard/billing, /dashboard/setup, /settings/usage, or /dashboard/first-value hrefs.
 * 4. SettingsPage honors initialTab and ?tab= URL query synchronization.
 */

import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

vi.mock('@/seed/utils/logger/sentry-transport', () => ({
  sendToSentry: vi.fn(),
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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/dashboard',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/vi/dashboard/affiliates',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'vi',
  useTranslations: () => (key: string) => key,
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() }),
}));

vi.mock('@/components/growth/attribution-chart', () => ({
  AttributionChart: () => <div data-testid="attribution-chart" />,
}));

import {
  DashboardSubnavPills,
  MONETIZATION_SUBNAV_ITEMS,
  PUBLISHING_SUBNAV_ITEMS,
} from '../dashboard-subnav-pills';
import { DashboardTopBarActions } from '../dashboard-topbar-actions';
import { DashboardSidebarNav } from '../dashboard-sidebar-nav';
import { MissionControlEmptyCard } from '@/forest/components/dashboard/mission-control/mission-control-empty-error';
import { QueueTable } from '@/app/[locale]/dashboard/publish/queue/modules/queue-table';
import SettingsPage from '@/components/stitch/screens/settings/settings-page';

import { buildU06Content } from '@/components/stitch/v2/u06/u06-contract';
import { U06GoldenDeskDark } from '@/components/stitch/v2/u06/u06-golden-desk-dark';
import { U06GoldenDeskLight } from '@/components/stitch/v2/u06/u06-golden-desk-light';
import { U06GoldenMobDark } from '@/components/stitch/v2/u06/u06-golden-mob-dark';
import { U06GoldenMobLight } from '@/components/stitch/v2/u06/u06-golden-mob-light';

import { buildU13Content } from '@/components/stitch/v2/u13/u13-contract';
import { U13GoldenDeskDark } from '@/components/stitch/v2/u13/u13-golden-desk-dark';
import { U13GoldenDeskLight } from '@/components/stitch/v2/u13/u13-golden-desk-light';
import { U13GoldenMobDark } from '@/components/stitch/v2/u13/u13-golden-mob-dark';
import { U13GoldenMobLight } from '@/components/stitch/v2/u13/u13-golden-mob-light';

import { buildU14Content } from '@/components/stitch/v2/u14/u14-contract';
import { U14GoldenDeskDark } from '@/components/stitch/v2/u14/u14-golden-desk-dark';
import { U14GoldenDeskLight } from '@/components/stitch/v2/u14/u14-golden-desk-light';
import { U14GoldenMobDark } from '@/components/stitch/v2/u14/u14-golden-mob-dark';
import { U14GoldenMobLight } from '@/components/stitch/v2/u14/u14-golden-mob-light';

import { buildU16Content } from '@/components/stitch/v2/u16/u16-contract';
import { U16GoldenDeskDark } from '@/components/stitch/v2/u16/u16-golden-desk-dark';
import { U16GoldenDeskLight } from '@/components/stitch/v2/u16/u16-golden-desk-light';
import { U16GoldenMobDark } from '@/components/stitch/v2/u16/u16-golden-mob-dark';
import { U16GoldenMobLight } from '@/components/stitch/v2/u16/u16-golden-mob-light';

import { buildU23Content } from '@/components/stitch/v2/u23/u23-contract';
import { U23GoldenDeskDark } from '@/components/stitch/v2/u23/u23-golden-desk-dark';
import { U23GoldenDeskLight } from '@/components/stitch/v2/u23/u23-golden-desk-light';
import { U23GoldenMobDark } from '@/components/stitch/v2/u23/u23-golden-mob-dark';
import { U23GoldenMobLight } from '@/components/stitch/v2/u23/u23-golden-mob-light';

import { buildU27Content } from '@/components/stitch/v2/u27/u27-contract';
import { U27GoldenDeskDark } from '@/components/stitch/v2/u27/u27-golden-desk-dark';
import { U27GoldenDeskLight } from '@/components/stitch/v2/u27/u27-golden-desk-light';
import { U27GoldenMobLight } from '@/components/stitch/v2/u27/u27-golden-mob-light';

import { buildU28Content } from '@/components/stitch/v2/u28/u28-contract';
import { U28GoldenDeskDark } from '@/components/stitch/v2/u28/u28-golden-desk-dark';
import { U28GoldenDeskLight } from '@/components/stitch/v2/u28/u28-golden-desk-light';
import { U28GoldenMobDark } from '@/components/stitch/v2/u28/u28-golden-mob-dark';
import { U28GoldenMobLight } from '@/components/stitch/v2/u28/u28-golden-mob-light';

import { buildU29Content } from '@/components/stitch/v2/u29/u29-contract';
import { U29GoldenDeskDark } from '@/components/stitch/v2/u29/u29-golden-desk-dark';
import { U29GoldenDeskLight } from '@/components/stitch/v2/u29/u29-golden-desk-light';
import { U29GoldenMobDark } from '@/components/stitch/v2/u29/u29-golden-mob-dark';
import { U29GoldenMobLight } from '@/components/stitch/v2/u29/u29-golden-mob-light';

import { buildU30Content } from '@/components/stitch/v2/u30/u30-contract';
import { U30GoldenDeskDark } from '@/components/stitch/v2/u30/u30-golden-desk-dark';
import { U30GoldenDeskLight } from '@/components/stitch/v2/u30/u30-golden-desk-light';
import { U30GoldenMobDark } from '@/components/stitch/v2/u30/u30-golden-mob-dark';
import { U30GoldenMobLight } from '@/components/stitch/v2/u30/u30-golden-mob-light';
import { U06ScreenSwitch } from '@/components/stitch/v2/u06/u06-screen-switch';
import { U13ScreenSwitch } from '@/components/stitch/v2/u13/u13-screen-switch';
import { U14ScreenSwitch } from '@/components/stitch/v2/u14/u14-screen-switch';
import { U16ScreenSwitch } from '@/components/stitch/v2/u16/u16-screen-switch';
import { U23ScreenSwitch } from '@/components/stitch/v2/u23/u23-screen-switch';
import { U28ScreenSwitch } from '@/components/stitch/v2/u28/u28-screen-switch';
import { U30ScreenSwitch } from '@/components/stitch/v2/u30/u30-screen-switch';

const FORBIDDEN_LEGACY_HREFS = [
  '/dashboard/billing',
  '/dashboard/setup',
  '/settings/usage',
  '/dashboard/first-value',
];

function assertNoForbiddenHrefs(container: HTMLElement) {
  const hrefs = Array.from(container.querySelectorAll('a[href]')).map(
    (a) => a.getAttribute('href') ?? '',
  );
  for (const forbidden of FORBIDDEN_LEGACY_HREFS) {
    expect(hrefs).not.toContain(forbidden);
  }
}

afterEach(() => {
  cleanup();
});

describe('Wave-4B DashboardSubnavPills', () => {
  it('renders bilingual monetization switcher with aria-current and 44px touch targets', () => {
    const { rerender } = render(
      <DashboardSubnavPills
        items={MONETIZATION_SUBNAV_ITEMS}
        activeId="monetization"
        isVi
        ariaLabelVi="Chuyển mục doanh thu"
        ariaLabelEn="Switch monetization views"
      />,
    );

    const ledgerLink = screen.getByRole('link', { name: 'Sổ cái & Doanh thu' });
    const affiliatesLink = screen.getByRole('link', { name: 'Đối soát $ Trực Tiếp Hãng SaaS' });
    expect(ledgerLink).toHaveAttribute('href', '/dashboard/monetization');
    expect(ledgerLink).toHaveAttribute('aria-current', 'page');
    expect(ledgerLink.className).toContain('min-h-[44px]');
    expect(affiliatesLink).toHaveAttribute('href', '/dashboard/affiliates');
    expect(affiliatesLink).not.toHaveAttribute('aria-current');

    rerender(
      <DashboardSubnavPills
        items={PUBLISHING_SUBNAV_ITEMS}
        activeId="publish-queue"
        isVi={false}
        ariaLabelVi="Chuyển mục xuất bản"
        ariaLabelEn="Switch publishing views"
      />,
    );

    const approvalsLink = screen.getByRole('link', { name: 'Campaign Approvals' });
    const queueLink = screen.getByRole('link', { name: 'Publish Queue' });
    expect(approvalsLink).toHaveAttribute('href', '/dashboard/approvals');
    expect(queueLink).toHaveAttribute('href', '/dashboard/publish/queue');
    expect(queueLink).toHaveAttribute('aria-current', 'page');
  });
});

describe('Wave-4B embeddedInShell chrome deduplication & canonical CTAs', () => {
  it('suppresses duplicate shell <aside>/<main> on all 4 U06 variants and routes BYOK vault to /dashboard/settings?tab=apiKeys', () => {
    const content = buildU06Content('vi');
    const u06Props = {
      content,
      loadFailed: false,
      readiness: null,
      user: { name: 'Alex', email: 'alex@example.com', tier: 'MASTER', isAdmin: false },
      isAuthenticated: true,
      embeddedInShell: true,
    };

    for (const Variant of [U06GoldenDeskDark, U06GoldenDeskLight, U06GoldenMobDark, U06GoldenMobLight]) {
      const { container } = render(<Variant {...u06Props} />);
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();
    }

    const { container: deskDark } = render(<U06GoldenDeskDark {...u06Props} />);
    const hrefs = Array.from(deskDark.querySelectorAll('a[href]')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/dashboard/settings?tab=apiKeys');
  });

  it('suppresses duplicate shell <aside>/<main> on all 4 U13, U14, U16, U23, U28, and U30 variants', () => {
    const u13Content = buildU13Content('vi');
    const u13Metrics = {
      totalStrategies: 2,
      activeStrategies: 1,
      totalPillars: 4,
      totalHooks: 6,
      avgPillarsPerStrategy: 2,
      latestTargetAudience: 'Affiliate creators',
      latestStrategyDate: '22/12/2026',
      channelConfigCount: 1,
      uniqueContentTypes: 3,
    };
    for (const Variant of [U13GoldenDeskDark, U13GoldenDeskLight, U13GoldenMobDark, U13GoldenMobLight]) {
      const { container } = render(
        <Variant
          content={u13Content}
          title="Strategy"
          subtitle="Sub"
          channelConfigsLabel="Channels"
          channelConfigsCountText="1"
          triggerSlot={<div>Trigger</div>}
          strategyHistorySlot={<div>History</div>}
          metrics={u13Metrics}
          embeddedInShell
        />,
      );
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();

      const { container: standalone } = render(
        <Variant
          content={u13Content}
          title="Strategy"
          subtitle="Sub"
          channelConfigsLabel="Channels"
          channelConfigsCountText="1"
          triggerSlot={<div>Trigger</div>}
          strategyHistorySlot={<div>History</div>}
          metrics={u13Metrics}
        />,
      );
      expect(standalone.querySelectorAll('main').length).toBeGreaterThanOrEqual(1);
      cleanup();
    }

    const u14Content = buildU14Content('en');
    const u14Metrics = {
      totalScheduled: 3,
      scheduledCount: 1,
      generatingCount: 0,
      readyCount: 1,
      publishedCount: 1,
      attentionCount: 0,
      readinessPercent: 67,
      nextScheduledDate: '2026-12-23',
    };
    for (const Variant of [U14GoldenDeskDark, U14GoldenDeskLight, U14GoldenMobDark, U14GoldenMobLight]) {
      const { container } = render(
        <Variant
          content={u14Content}
          title="Calendar"
          subtitle="Sub"
          currentMonthLabel="December 2026"
          calendarGridSlot={<div>CAL</div>}
          metrics={u14Metrics}
          formatBreakdown={[]}
          upcomingEntries={[]}
          embeddedInShell
        />,
      );
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();

      const { container: standalone } = render(
        <Variant
          content={u14Content}
          title="Calendar"
          subtitle="Sub"
          currentMonthLabel="December 2026"
          calendarGridSlot={<div>CAL</div>}
          metrics={u14Metrics}
          formatBreakdown={[]}
          upcomingEntries={[]}
        />,
      );
      expect(standalone.querySelectorAll('main').length).toBeGreaterThanOrEqual(1);
      cleanup();
    }

    const u16Content = buildU16Content('vi');
    const u16Metrics = {
      totalScripts: 2,
      selectedWordCount: 180,
      selectedSectionCount: 5,
      totalSections: 5,
      selectedTitle: 'Hook Script',
      selectedStatus: 'ready',
      selectedDuration: '45s',
      selectedTone: 'direct',
      selectedPacing: 'fast',
      selectedCreatedAt: '22/12/2026',
      latestScriptDate: '22/12/2026',
      hasSelectedScript: true,
      sectionBreakdown: [],
    };
    for (const Variant of [U16GoldenDeskDark, U16GoldenDeskLight, U16GoldenMobDark, U16GoldenMobLight]) {
      const { container } = render(
        <Variant
          content={u16Content}
          title="Scripts"
          subtitle="Sub"
          scriptListSlot={<div>List</div>}
          scriptViewerSlot={<div>Viewer</div>}
          metrics={u16Metrics}
          embeddedInShell
        />,
      );
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();

      const { container: standalone } = render(
        <Variant
          content={u16Content}
          title="Scripts"
          subtitle="Sub"
          scriptListSlot={<div>List</div>}
          scriptViewerSlot={<div>Viewer</div>}
          metrics={u16Metrics}
        />,
      );
      expect(standalone.querySelectorAll('main').length).toBeGreaterThanOrEqual(1);
      cleanup();
    }

    const u23Content = buildU23Content('vi', [], {
      activeChannelCount: 1,
      showApprovalBanner: false,
      nowMs: Date.UTC(2026, 11, 22, 10, 0, 0),
    });
    for (const Variant of [U23GoldenDeskDark, U23GoldenDeskLight, U23GoldenMobDark, U23GoldenMobLight]) {
      const { container } = render(
        <Variant content={u23Content} queueSlot={<div>Queue</div>} embeddedInShell />,
      );
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();

      const { container: standalone } = render(
        <Variant content={u23Content} queueSlot={<div>Queue</div>} />,
      );
      expect(standalone.querySelectorAll('main').length).toBeGreaterThanOrEqual(1);
      cleanup();
    }

    const u28Content = buildU28Content('vi');
    const u28Metrics = {
      totalRevenueCents: 12000,
      totalCostCents: 2000,
      netProfitCents: 10000,
      roi: 500,
      unitCount: 5,
      totalRevenueFormatted: '$120.00',
      totalCostFormatted: '$20.00',
      netProfitFormatted: '$100.00',
      avgRevenueFormatted: '$24.00',
      avgCostFormatted: '$4.00',
      roiFormatted: '500%',
      unitCountFormatted: '5',
      revenueProgressPercent: 80,
      costRatioPercent: 17,
      tier: 'MASTER',
      baseCostMCU: 10,
      adjustedCostMCU: 10,
      multiplier: 1,
      topChannelCount: 2,
      attributionCount: 5,
      hasFinancialData: true,
    };
    for (const Variant of [U28GoldenDeskDark, U28GoldenDeskLight, U28GoldenMobDark, U28GoldenMobLight]) {
      const { container } = render(
        <Variant
          content={u28Content}
          title="Monetization"
          subtitle="Sub"
          metrics={u28Metrics}
          topChannels={[]}
          summaryCardsSlot={<div>Summary</div>}
          channelTableSlot={<div>Ledger</div>}
          embeddedInShell
        />,
      );
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();
    }

    const u30Content = buildU30Content('vi', {
      userName: 'Alex',
      userEmail: 'alex@example.com',
      workspaceId: 'ws-1',
      currentTier: 'MASTER',
      configuredProviders: ['fal-ai', 'wavespeed'],
      telegramPaired: true,
      lastSyncedEpochMs: Date.UTC(2026, 11, 22, 10, 0, 0),
    });
    expect(u30Content.configuredProviders.map((p) => p.label)).toEqual([
      'fal.ai (1-Key)',
      'WaveSpeedAI',
    ]);
    for (const Variant of [U30GoldenDeskDark, U30GoldenDeskLight, U30GoldenMobDark, U30GoldenMobLight]) {
      const { container } = render(
        <Variant content={u30Content} settingsSlot={<div>Settings</div>} embeddedInShell />,
      );
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      expect(container.querySelectorAll('main')).toHaveLength(0);
      assertNoForbiddenHrefs(container);
      cleanup();

      const { container: standalone } = render(
        <Variant content={u30Content} settingsSlot={<div>Settings</div>} />,
      );
      expect(standalone.querySelectorAll('main').length).toBeGreaterThanOrEqual(1);
      cleanup();
    }

    // Exercise ScreenSwitch embeddedInShell forwarding
    const switches = [
      <U06ScreenSwitch key="u06" locale="vi" loadFailed={false} readiness={null} user={null} isAuthenticated embeddedInShell />,
      <U13ScreenSwitch key="u13" locale="vi" title="S" subtitle="Sub" channelConfigsLabel="C" channelConfigsCountText="1" metrics={u13Metrics} triggerSlot={<div />} strategyHistorySlot={<div />} embeddedInShell />,
      <U14ScreenSwitch key="u14" locale="en" title="C" subtitle="Sub" currentMonthLabel="Dec" metrics={u14Metrics} formatBreakdown={[]} upcomingEntries={[]} calendarGridSlot={<div />} embeddedInShell />,
      <U16ScreenSwitch key="u16" locale="vi" title="Sc" subtitle="Sub" scriptListSlot={<div />} scriptViewerSlot={<div />} metrics={u16Metrics} embeddedInShell />,
      <U23ScreenSwitch key="u23" locale="vi" jobs={[]} activeChannelCount={1} showApprovalBanner={false} nowMs={Date.UTC(2026, 11, 22, 10, 0, 0)} queueSlot={<div />} embeddedInShell />,
      <U28ScreenSwitch key="u28" locale="vi" title="M" subtitle="Sub" metrics={u28Metrics} topChannels={[]} summaryCardsSlot={<div />} channelTableSlot={<div />} embeddedInShell />,
      <U30ScreenSwitch key="u30" locale="vi" snapshot={{ userName: 'Alex', userEmail: 'a@b.c', workspaceId: 'w', currentTier: 'MASTER', configuredProviders: [], telegramPaired: false, lastSyncedEpochMs: 0 }} settingsSlot={<div />} embeddedInShell />,
    ];
    for (const el of switches) {
      const { container } = render(el);
      expect(container.querySelectorAll('aside')).toHaveLength(0);
      cleanup();
    }
  });

  it('routes U27 and U29 CTAs to /video-studio and /pricing with updated 1-Key BYOK copy', () => {
    const u27Content = buildU27Content({
      locale: 'vi',
      campaign: {
        id: 'c-1',
        name: 'Test Campaign',
        topic: 'AI Video',
        rawStatus: 'active',
        roiStatus: 'winner',
        progress: 80,
        createdAtIso: '2026-12-22T00:00:00Z',
        activeCampaignCount: 1,
      },
      links: [],
      timeline: [],
      nowMs: Date.UTC(2026, 11, 22, 10, 0, 0),
    });
    for (const Variant of [U27GoldenDeskDark, U27GoldenDeskLight, U27GoldenMobLight]) {
      const { container } = render(
        <Variant
          content={u27Content}
          statusBadgeSlot={<span>Active</span>}
          attributionChartSlot={<div>Chart</div>}
          truthBadgeSlot={<span>Verified</span>}
          refreshState="idle"
          actionFeedback={null}
          onRefresh={vi.fn()}
          onExportCsv={vi.fn()}
        />,
      );
      assertNoForbiddenHrefs(container);
      const hrefs = Array.from(container.querySelectorAll('a[href]')).map((a) => a.getAttribute('href'));
      expect(hrefs).toContain('/video-studio');
      cleanup();
    }

    const u29Content = buildU29Content('en', {
      currentTier: 'PREMIUM',
      userEmail: 'alex@example.com',
      currentTierName: 'Premium',
      currentPriceUsd: 49,
      currentBillingType: 'monthly',
      currentMcuMonthly: 100,
      currentCampaignsPerMonth: 20,
      currentTeamMembers: 3,
      availableTiersCount: 4,
      lowestMonthlyPriceUsd: 29,
      yearlySavingsPercent: 20,
    });
    expect(u29Content.byokNoticeBody).toContain('1-Key fal.ai, WaveSpeedAI, and Replicate');
    for (const Variant of [U29GoldenDeskDark, U29GoldenDeskLight, U29GoldenMobDark, U29GoldenMobLight]) {
      const { container } = render(
        <Variant content={u29Content} checkoutSlot={<div>Checkout</div>} />,
      );
      assertNoForbiddenHrefs(container);
      const hrefs = Array.from(container.querySelectorAll('a[href]')).map((a) => a.getAttribute('href'));
      expect(hrefs).toContain('/pricing');
      cleanup();
    }
  });

  it('routes topbar bell, empty cards, queue table, and sidebar rail to canonical routes', () => {
    const { container: topbar } = render(
      <DashboardTopBarActions
        currentLocale="vi"
        onToggleLocale={vi.fn()}
        unreadNotificationCount={2}
        userName="Alex"
        userRole="MASTER"
        userInitials="AL"
      />,
    );
    assertNoForbiddenHrefs(topbar);
    expect(topbar.querySelector('[data-testid="notification-button"]')).toHaveAttribute(
      'href',
      '/dashboard/settings',
    );
    cleanup();

    const { container: emptyCard } = render(<MissionControlEmptyCard isVi />);
    assertNoForbiddenHrefs(emptyCard);
    expect(emptyCard.querySelector('a[href="/video-studio"]')).not.toBeNull();
    cleanup();

    const { container: queue } = render(
      <QueueTable
        jobs={[]}
        locale="vi"
        approvingJobId={null}
        onApprove={vi.fn()}
        onRetry={vi.fn()}
        t={(k) => k}
      />,
    );
    assertNoForbiddenHrefs(queue);
    expect(queue.querySelector('a[href="/video-studio"]')).not.toBeNull();
    cleanup();

    const { container: sidebar } = render(<DashboardSidebarNav currentPath="/vi/video-studio" isVi />);
    assertNoForbiddenHrefs(sidebar);
    expect(sidebar.querySelector('a[href="/video-studio"]')).not.toBeNull();
  });

  it('syncs SettingsPage activeTab from initialTab and ?tab= URL parameter and routes usage CTA to monetization', async () => {
    window.history.replaceState({}, '', '/vi/dashboard/settings?tab=usage');
    const { container } = render(<SettingsPage initialTab="apiKeys" />);
    await waitFor(() => {
      expect(screen.getByText('usagePanel.cta')).toBeInTheDocument();
    });
    assertNoForbiddenHrefs(container);
    expect(container.querySelector('a[href="/dashboard/monetization"]')).not.toBeNull();
    window.history.replaceState({}, '', '/vi/dashboard/settings');
  });
});
