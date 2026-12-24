import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => Object.assign((key: string) => key, { has: () => false }),
}));

vi.mock('@/navigation', () => ({
  Link: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { buildU23Content, type U23QueueJobSummary } from '../u23/u23-contract';
import { U23GoldenDeskDark } from '../u23/u23-golden-desk-dark';
import { U23GoldenDeskLight } from '../u23/u23-golden-desk-light';
import { U23GoldenMobDark } from '../u23/u23-golden-mob-dark';

import { buildU24Content, type U24DraftSummary } from '../u24/u24-contract';
import type { ChannelCardData } from '@/components/social-publisher/channel-credentials-grid';

import { buildU26Content, type U26TelemetryStats } from '../u26/u26-contract';
import { U26GoldenDeskDark } from '../u26/u26-golden-desk-dark';
import { U26GoldenDeskLight } from '../u26/u26-golden-desk-light';
import { U26GoldenMobDark } from '../u26/u26-golden-mob-dark';
import { U26GoldenMobLight } from '../u26/u26-golden-mob-light';

import {
  buildU27Content,
  buildU27WindowKpis,
  filterTimelineByWindow,
  formatCurrencyUsd,
  formatInteger,
  formatPercent,
  type U27CampaignSummary,
  type U27LinkAttributionRow,
  type U27TimelinePoint,
} from '../u27/u27-contract';
import { U27GoldenDeskDark } from '../u27/u27-golden-desk-dark';
import { U27GoldenDeskLight } from '../u27/u27-golden-desk-light';
import { U27GoldenMobDark } from '../u27/u27-golden-mob-dark';
import { U27GoldenMobLight } from '../u27/u27-golden-mob-light';

import {
  buildU28Content,
  type U28ChannelSummary,
  type U28Metrics,
} from '../u28/u28-contract';
import { U28GoldenDeskDark } from '../u28/u28-golden-desk-dark';
import { U28GoldenDeskLight } from '../u28/u28-golden-desk-light';
import { U28GoldenMobDark } from '../u28/u28-golden-mob-dark';
import { U28GoldenMobLight } from '../u28/u28-golden-mob-light';

import { buildU30Content } from '../u30/u30-contract';
import { U30GoldenDeskLight } from '../u30/u30-golden-desk-light';
import { U30GoldenMobDark } from '../u30/u30-golden-mob-dark';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Stitch v2 U23 Publish Queue Golden Variants', () => {
  const nowMs = Date.UTC(2026, 11, 10, 12, 0, 0);
  const sampleJobs: U23QueueJobSummary[] = [
    {
      id: 'job-1',
      videoId: 'vid-1',
      videoTitle: 'Affiliate Short #1',
      provider: 'youtube_shorts',
      target: '@sophia_yt',
      status: 'pending',
      createdAt: nowMs - 3600_000,
      scheduledAt: nowMs + 3600_000,
      retryCount: 0,
    },
    {
      id: 'job-2',
      videoId: 'vid-2',
      videoTitle: 'TikTok Promo #2',
      provider: 'tiktok',
      target: '@sophia_tt',
      status: 'failed',
      createdAt: nowMs - 7200_000,
      scheduledAt: nowMs - 3600_000,
      errorMessage: 'Token expired',
      retryCount: 2,
    },
    {
      id: 'job-3',
      videoId: 'vid-3',
      videoTitle: 'Reels Launch #3',
      provider: 'instagram_reels',
      target: '@sophia_ig',
      status: 'live',
      createdAt: nowMs - 86_400_000,
      scheduledAt: nowMs - 43_200_000,
      retryCount: 0,
    },
  ];

  it('renders U23GoldenDeskDark and U23GoldenDeskLight across gate states', () => {
    const attentionContent = buildU23Content('vi', sampleJobs, {
      activeChannelCount: 3,
      showApprovalBanner: false,
      nowMs,
    });
    const { container: darkContainer } = render(
      <U23GoldenDeskDark
        content={attentionContent}
        queueSlot={<div data-testid="u23-queue-dark">Queue Table</div>}
      />,
    );
    expect(darkContainer.querySelector('[data-stitch-variant="U23_DESK_DARK"]')).not.toBeNull();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByTestId('u23-queue-dark')).toBeTruthy();

    cleanup();

    const approvalContent = buildU23Content('en', [sampleJobs[0]!], {
      activeChannelCount: 2,
      showApprovalBanner: true,
      nowMs,
    });
    const { container: lightContainer, rerender: rerenderLight } = render(
      <U23GoldenDeskLight
        content={approvalContent}
        queueSlot={<div data-testid="u23-queue-light">Queue Light</div>}
      />,
    );
    expect(lightContainer.querySelector('[data-stitch-variant="U23_DESK_LIGHT"]')).not.toBeNull();
    expect(screen.getByTestId('u23-queue-light')).toBeTruthy();

    rerenderLight(
      <U23GoldenDeskLight
        content={attentionContent}
        queueSlot={<div>Queue Attention Light</div>}
      />,
    );
    expect(screen.getByRole('alert')).toBeTruthy();

    const readyContent = buildU23Content('en', [], {
      activeChannelCount: 1,
      showApprovalBanner: false,
      nowMs,
    });
    rerenderLight(
      <U23GoldenDeskLight content={readyContent} queueSlot={<div>Queue Ready Light</div>} />,
    );
    expect(screen.queryByRole('alert')).toBeNull();

    cleanup();

    render(<U23GoldenDeskDark content={readyContent} queueSlot={<div>Empty Queue</div>} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('renders U23GoldenMobDark and filters job cards by chip', () => {
    const content = buildU23Content('vi', sampleJobs, {
      activeChannelCount: 3,
      showApprovalBanner: false,
      nowMs,
    });

    const { container } = render(
      <U23GoldenMobDark content={content} queueSlot={<div>Mob Queue</div>} />,
    );
    expect(container.querySelector('[data-stitch-variant="U23_MOB_DARK"]')).not.toBeNull();
    expect(screen.getByText('Affiliate Short #1')).toBeTruthy();
    expect(screen.getByText('Token expired')).toBeTruthy();

    const tabs = screen.getAllByRole('tab');
    // Click "in-progress" (0 items) to exercise empty filtered state
    fireEvent.click(tabs[2]!);
    expect(screen.getByText(content.mobileEmptyMessage)).toBeTruthy();

    // Click "failed" (1 item)
    fireEvent.click(tabs[3]!);
    expect(screen.getByText('TikTok Promo #2')).toBeTruthy();
  });
});

describe('Stitch v2 U24 Social Publisher Contract', () => {
  const nowMs = Date.UTC(2026, 11, 10, 12, 0, 0);
  const channels: ChannelCardData[] = [
    {
      channelId: 'ch-yt',
      platform: 'YOUTUBE_SHORTS',
      channelName: 'Sophia YT',
      connected: true,
      status: 'HEALTHY',
      dailyPostsUsed: 2,
      dailyPostsMax: 10,
      tokenExpiresAt: nowMs + 86_400_000 * 30,
      killSwitchActive: false,
    },
    {
      channelId: 'ch-tt',
      platform: 'TIKTOK_V2',
      channelName: 'Sophia TikTok',
      connected: true,
      status: 'EXPIRING_SOON',
      dailyPostsUsed: 1,
      dailyPostsMax: 5,
      tokenExpiresAt: nowMs + 86_400_000 * 2,
      killSwitchActive: false,
    },
    {
      channelId: 'ch-ig',
      platform: 'INSTAGRAM_REELS',
      channelName: 'Sophia IG',
      connected: true,
      status: 'KILL_SWITCH_ACTIVE',
      dailyPostsUsed: 0,
      dailyPostsMax: 5,
      tokenExpiresAt: 0,
      killSwitchActive: true,
    },
    {
      channelId: 'ch-off',
      platform: 'YOUTUBE_SHORTS',
      channelName: 'Backup YT',
      connected: false,
      status: 'DISCONNECTED',
      dailyPostsUsed: 0,
      dailyPostsMax: 5,
      tokenExpiresAt: 0,
      killSwitchActive: false,
    },
  ];

  const drafts: U24DraftSummary[] = [
    {
      id: 'd1',
      platform: 'YOUTUBE_SHORTS',
      title: 'Top 5 Affiliate AI Tools',
      status: 'draft',
      createdAt: nowMs,
      scheduledFor: nowMs + 3600_000,
    },
    {
      id: 'd2',
      platform: 'TIKTOK_V2',
      title: '   ',
      status: 'draft',
      createdAt: 0,
    },
  ];

  it('buildU24Content produces distinct vi/en content for populated and empty states', () => {
    const viPop = buildU24Content('vi', channels, drafts);
    const enPop = buildU24Content('en', channels, drafts);

    expect(viPop.locale).toBe('vi');
    expect(enPop.locale).toBe('en');
    expect(viPop.title).not.toBe(enPop.title);
    expect(viPop.channels).toHaveLength(4);
    expect(enPop.channels[3]?.expiryLabel).toBe('Not linked');
    expect(viPop.draftRows[1]?.title).toBe('Bản nháp chưa đặt tiêu đề');
    expect(enPop.draftRows[1]?.title).toBe('Untitled draft');
    expect(enPop.draftRows[1]?.createdAtLabel).toBe('—');
    expect(enPop.quotaMetricValue).toBe('3 / 25');

    const viEmpty = buildU24Content('vi', [], []);
    const enEmpty = buildU24Content('en', [], []);
    expect(viEmpty.statusLabel).not.toBe(enEmpty.statusLabel);
    expect(viEmpty.kpis[1]?.progressPercent).toBe(0);
    expect(enEmpty.kpis[2]?.value).toBe('0');
  });
});

describe('Stitch v2 U26 Affiliates Golden Variants', () => {
  const stats: U26TelemetryStats = {
    totalAffiliates: 2,
    activeAffiliates: 1,
    totalCommissionCents: 25000,
    pendingCommissionCents: 10000,
    settledCommissionCents: 15000,
    availableOffersCount: 6,
    currentPartnerCode: 'SOPHIA20',
    currentPartnerTier: 'GOLD',
    currentPartnerRatePct: 20,
    currentPartnerReferrals: 14,
    currentPartnerConversionPct: 4.5,
    partners: [
      {
        id: 'p-1',
        name: 'Alpha Media',
        codeOrEmail: 'ALPHA20',
        routingPath: '/api/r/ALPHA20',
        tierLabel: 'GOLD',
        commissionRatePct: 20,
        status: 'active',
        totalEarningsCents: 15000,
        pendingPayoutCents: 5000,
        settledPayoutCents: 10000,
        createdAtMs: Date.UTC(2026, 10, 1),
      },
      {
        id: 'p-2',
        name: 'Beta Creator',
        codeOrEmail: 'beta@creator.test',
        routingPath: null,
        tierLabel: 'SILVER',
        commissionRatePct: 10,
        status: 'pending',
        totalEarningsCents: 0,
        pendingPayoutCents: 0,
        settledPayoutCents: 0,
        createdAtMs: Date.UTC(2026, 11, 1),
      },
    ],
  };

  const variants = [
    { name: 'U26GoldenDeskDark', Component: U26GoldenDeskDark, attr: 'U26_DESK_DARK' },
    { name: 'U26GoldenDeskLight', Component: U26GoldenDeskLight, attr: 'U26_DESK_LIGHT' },
    { name: 'U26GoldenMobDark', Component: U26GoldenMobDark, attr: 'U26_MOB_DARK' },
    { name: 'U26GoldenMobLight', Component: U26GoldenMobLight, attr: 'U26_MOB_LIGHT' },
  ] as const;

  for (const { name, Component, attr } of variants) {
    it(`${name} renders partners, copy actions, tabs, filters, and empty states`, () => {
      const content = buildU26Content('vi', stats);
      const onSelectTab = vi.fn();
      const onSearchChange = vi.fn();
      const onStatusFilterChange = vi.fn();
      const onResetFilters = vi.fn();
      const onOpenInviteModal = vi.fn();
      const onRefreshStats = vi.fn();
      const onCopyEndpoint = vi.fn();

      const { container, rerender } = render(
        <Component
          content={content}
          filteredPartners={content.partners}
          activeTab="partners"
          onSelectTab={onSelectTab}
          searchQuery=""
          onSearchChange={onSearchChange}
          statusFilter="all"
          onStatusFilterChange={onStatusFilterChange}
          onResetFilters={onResetFilters}
          onOpenInviteModal={onOpenInviteModal}
          onRefreshStats={onRefreshStats}
          refreshState="success"
          refreshError={null}
          copiedId="self-partner"
          onCopyEndpoint={onCopyEndpoint}
          discoverySlot={<div data-testid="u26-discovery">Offer Discovery</div>}
        />,
      );

      expect(container.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByText('Alpha Media')).toBeTruthy();
      expect(screen.getByRole('status')).toBeTruthy();

      const copyButtons = screen.getAllByRole('button', { name: content.copyLinkLabel });
      for (const btn of copyButtons) {
        fireEvent.click(btn);
      }
      expect(onCopyEndpoint).toHaveBeenCalledWith('p-1', '/api/r/ALPHA20');

      const copiedButtons = screen.queryAllByRole('button', { name: content.copiedLabel });
      for (const btn of copiedButtons) {
        fireEvent.click(btn);
      }

      fireEvent.click(screen.getByRole('button', { name: content.refreshIdleLabel }));
      expect(onRefreshStats).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: content.inviteCtaLabel }));
      expect(onOpenInviteModal).toHaveBeenCalledTimes(1);

      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Alpha' } });
      expect(onSearchChange).toHaveBeenCalledWith('Alpha');

      const statusSelect = screen.queryByRole('combobox');
      if (statusSelect) {
        fireEvent.change(statusSelect, { target: { value: 'active' } });
        expect(onStatusFilterChange).toHaveBeenCalledWith('active');
      } else {
        const activeChip = screen.queryByRole('button', { name: content.filterActiveLabel });
        if (activeChip) {
          fireEvent.click(activeChip);
          expect(onStatusFilterChange).toHaveBeenCalledWith('active');
        }
      }

      fireEvent.click(screen.getByRole('tab', { name: content.discoveryTabLabel }));
      expect(onSelectTab).toHaveBeenCalledWith('discovery');

      // Empty filtered state + error banner
      rerender(
        <Component
          content={buildU26Content('en', { ...stats, currentPartnerCode: null, partners: [] })}
          filteredPartners={[]}
          activeTab="partners"
          onSelectTab={onSelectTab}
          searchQuery="nomatch"
          onSearchChange={onSearchChange}
          statusFilter="active"
          onStatusFilterChange={onStatusFilterChange}
          onResetFilters={onResetFilters}
          onOpenInviteModal={onOpenInviteModal}
          onRefreshStats={onRefreshStats}
          refreshState="error"
          refreshError="Sync failed"
          copiedId="p-1"
          onCopyEndpoint={onCopyEndpoint}
          discoverySlot={<div data-testid="u26-discovery">Offer Discovery</div>}
        />,
      );
      expect(screen.getByRole('alert').textContent).toContain('Sync failed');
      const enContent = buildU26Content('en', { ...stats, currentPartnerCode: null, partners: [] });
      fireEvent.click(screen.getByRole('button', { name: enContent.resetFilterLabel }));
      expect(onResetFilters).toHaveBeenCalledTimes(1);

      // Empty unfiltered state
      rerender(
        <Component
          content={enContent}
          filteredPartners={[]}
          activeTab="partners"
          onSelectTab={onSelectTab}
          searchQuery=""
          onSearchChange={onSearchChange}
          statusFilter="all"
          onStatusFilterChange={onStatusFilterChange}
          onResetFilters={onResetFilters}
          onOpenInviteModal={onOpenInviteModal}
          onRefreshStats={onRefreshStats}
          refreshState="loading"
          refreshError={null}
          copiedId={null}
          onCopyEndpoint={onCopyEndpoint}
          discoverySlot={<div data-testid="u26-discovery">Offer Discovery</div>}
        />,
      );
      expect(screen.getByText(enContent.emptyRegistryBody)).toBeTruthy();

      // Discovery tab panel
      rerender(
        <Component
          content={enContent}
          filteredPartners={[]}
          activeTab="discovery"
          onSelectTab={onSelectTab}
          searchQuery=""
          onSearchChange={onSearchChange}
          statusFilter="all"
          onStatusFilterChange={onStatusFilterChange}
          onResetFilters={onResetFilters}
          onOpenInviteModal={onOpenInviteModal}
          onRefreshStats={onRefreshStats}
          refreshState="idle"
          refreshError={null}
          copiedId={null}
          onCopyEndpoint={onCopyEndpoint}
          discoverySlot={<div data-testid="u26-discovery">Offer Discovery</div>}
        />,
      );
      expect(screen.getByTestId('u26-discovery')).toBeTruthy();
    });
  }
});

describe('Stitch v2 U27 Campaign ROI Contract & Golden Variants', () => {
  const nowMs = Date.UTC(2026, 11, 10, 12, 0, 0);
  const campaign: U27CampaignSummary = {
    id: 'camp-001',
    name: 'Q4 Affiliate Shorts',
    topic: 'AI Video Tools',
    rawStatus: 'active',
    roiStatus: 'winner',
    progress: 75,
    createdAtIso: '2026-11-01T00:00:00.000Z',
    activeCampaignCount: 3,
  };

  const links: U27LinkAttributionRow[] = Array.from({ length: 10 }, (_, idx) => ({
    id: `link-${idx + 1}`,
    name: `Campaign Link ${idx + 1}`,
    code: `CODE${idx + 1}`,
    targetUrl: `https://offer.example.com/item-${idx + 1}`,
    routingEndpoint: `/api/r/CODE${idx + 1}`,
    clicks: (idx + 1) * 100,
    conversions: idx + 1,
    conversionRatePct: 1,
    pendingUsd: idx === 0 ? 12.5 : 0,
    settledUsd: (idx + 1) * 25,
    status: idx === 0 ? 'live' : idx === 1 ? 'pending_verification' : 'dormant',
  }));

  const timeline: U27TimelinePoint[] = [
    {
      date: '2026-10-20',
      revenue: 150,
      label: 'Oct 20',
      conversions: 3,
      clicks: 300,
      pendingRevenue: 50,
      settledRevenue: 100,
    },
    {
      date: '2026-12-08',
      revenue: 220,
      label: 'Dec 8',
      conversions: 5,
      clicks: 400,
      pendingRevenue: 20,
      settledRevenue: 200,
    },
  ];

  it('u27-contract builders, window filtering, and formatters cover vi and en branches', () => {
    const viContent = buildU27Content({ locale: 'vi', campaign, links, timeline, nowMs });
    const enContent = buildU27Content({
      locale: 'en',
      campaign,
      links,
      timeline,
      nowMs,
      pageTitle: 'Custom ROI Title',
    });

    expect(viContent.locale).toBe('vi');
    expect(enContent.title).toBe('Custom ROI Title');
    expect(viContent.eyebrow).not.toBe(enContent.eyebrow);
    expect(viContent.paginationSummary(8, 10)).toContain('8');
    expect(enContent.paginationSummary(8, 10)).toContain('8');
    expect(viContent.emptyTimelineWindowMessage('7 ngày')).toContain('7 ngày');
    expect(enContent.emptyTimelineWindowMessage('7D')).toContain('7D');

    expect(filterTimelineByWindow([], '7d', nowMs)).toEqual([]);
    expect(filterTimelineByWindow(timeline, '7d', nowMs)).toHaveLength(1);
    expect(filterTimelineByWindow(timeline, '90d', nowMs)).toHaveLength(2);
    expect(
      filterTimelineByWindow([{ date: 'Dec 11, 2026', revenue: 10, label: 'Future' }], '7d', nowMs),
    ).toHaveLength(1);

    const kpisWithClicks = buildU27WindowKpis(enContent, timeline, '90d');
    expect(kpisWithClicks).toHaveLength(4);
    const kpisWithoutClicks = buildU27WindowKpis(
      viContent,
      [{ date: '2026-12-09', revenue: 50, label: 'Dec 9', conversions: 2 }],
      '7d',
    );
    expect(kpisWithoutClicks[1]?.label).toContain('7 ngày');

    expect(formatCurrencyUsd(Number.NaN, 'en')).toContain('0.00');
    expect(formatInteger(Number.NaN, 'vi')).toBe('0');
    expect(formatPercent(Number.NaN, 'en')).toContain('0.0%');
  });

  it('renders U27GoldenDeskDark and U27GoldenDeskLight with search, pagination, and empty states', () => {
    const deskVariants = [
      { Component: U27GoldenDeskDark, attr: 'U27_DESK_DARK' },
      { Component: U27GoldenDeskLight, attr: 'U27_DESK_LIGHT' },
    ] as const;

    for (const { Component, attr } of deskVariants) {
      const content = buildU27Content({ locale: 'en', campaign, links, timeline, nowMs });
      const onRefresh = vi.fn();
      const onExportCsv = vi.fn();

      const { container, rerender } = render(
        <Component
          content={content}
          statusBadgeSlot={<span>Winner</span>}
          attributionChartSlot={<div data-testid="u27-chart">Chart</div>}
          truthBadgeSlot={<span>Zero Synthetic</span>}
          refreshState="idle"
          actionFeedback={{ tone: 'success', message: 'Refreshed' }}
          onRefresh={onRefresh}
          onExportCsv={onExportCsv}
        />,
      );

      expect(container.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByRole('status').textContent).toBe('Refreshed');

      fireEvent.click(screen.getByRole('button', { name: content.refreshLabel }));
      fireEvent.click(screen.getByRole('button', { name: content.exportCsvLabel }));
      expect(onRefresh).toHaveBeenCalledTimes(1);
      expect(onExportCsv).toHaveBeenCalledTimes(1);

      // Pagination Next & Previous
      fireEvent.click(screen.getByRole('button', { name: content.nextLabel }));
      expect(screen.getByText('Campaign Link 9')).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: content.previousLabel }));
      expect(screen.getByText('Campaign Link 1')).toBeTruthy();

      // Search match and no-match
      const searchInput = screen.getByRole('searchbox');
      fireEvent.change(searchInput, { target: { value: 'CODE2' } });
      expect(screen.getByText('Campaign Link 2')).toBeTruthy();
      fireEvent.change(searchInput, { target: { value: 'NONEXISTENT_XYZ' } });
      expect(screen.getByText(content.emptySearchMessage)).toBeTruthy();

      // Empty links + loading + error feedback
      const emptyContent = buildU27Content({ locale: 'vi', campaign, links: [], timeline: [], nowMs });
      rerender(
        <Component
          content={emptyContent}
          statusBadgeSlot={<span>Pending</span>}
          attributionChartSlot={<div>Empty Chart</div>}
          truthBadgeSlot={<span>Verified</span>}
          refreshState="loading"
          actionFeedback={{ tone: 'error', message: 'Refresh error' }}
          onRefresh={onRefresh}
          onExportCsv={onExportCsv}
        />,
      );
      expect(screen.getByRole('alert').textContent).toBe('Refresh error');
      expect(screen.getByText(emptyContent.emptyLedgerTitle)).toBeTruthy();

      cleanup();
    }
  });

  it('renders U27GoldenMobDark and U27GoldenMobLight with window tabs and expand-to-90d CTA', () => {
    const oldOnlyTimeline: U27TimelinePoint[] = [
      { date: '2026-10-15', revenue: 120, label: 'Oct 15', conversions: 2 },
    ];
    const mobVariants = [
      { Component: U27GoldenMobDark, attr: 'U27_MOB_DARK' },
      { Component: U27GoldenMobLight, attr: 'U27_MOB_LIGHT' },
    ] as const;

    for (const { Component, attr } of mobVariants) {
      const content = buildU27Content({
        locale: 'en',
        campaign,
        links: links.slice(0, 3),
        timeline: oldOnlyTimeline,
        nowMs,
      });
      const onRefresh = vi.fn();

      const { container, rerender } = render(
        <Component
          content={content}
          statusBadgeSlot={<span>Winner</span>}
          attributionChartSlot={<div>Slot</div>}
          truthBadgeSlot={<span>Truth</span>}
          refreshState="idle"
          actionFeedback={{ tone: 'success', message: 'Synced' }}
          onRefresh={onRefresh}
          onExportCsv={vi.fn()}
        />,
      );

      expect(container.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      // Default 30d window has 0 points for Oct 15 -> expand to 90d button appears
      fireEvent.click(screen.getByRole('button', { name: content.expandWindowLabel }));
      // Switch to 7d tab
      fireEvent.click(screen.getByRole('tab', { name: content.timeWindowLabels['7d'] }));
      fireEvent.click(screen.getByRole('button', { name: content.refreshLabel }));
      expect(onRefresh).toHaveBeenCalledTimes(1);

      // Empty links + error feedback
      const emptyContent = buildU27Content({
        locale: 'vi',
        campaign,
        links: [],
        timeline: [],
        nowMs,
      });
      rerender(
        <Component
          content={emptyContent}
          statusBadgeSlot={<span>Pending</span>}
          attributionChartSlot={<div>Slot</div>}
          truthBadgeSlot={<span>Truth</span>}
          refreshState="loading"
          actionFeedback={{ tone: 'error', message: 'Failed' }}
          onRefresh={onRefresh}
          onExportCsv={vi.fn()}
        />,
      );
      expect(screen.getByRole('alert').textContent).toBe('Failed');
      expect(screen.getByText(emptyContent.emptyLedgerTitle)).toBeTruthy();

      cleanup();
    }
  });
});

describe('Stitch v2 U28 Monetization Golden Variants', () => {
  const metrics: U28Metrics = {
    totalRevenueCents: 125000,
    totalCostCents: 25000,
    netProfitCents: 100000,
    roi: 400,
    unitCount: 20,
    totalRevenueFormatted: '$1,250.00',
    totalCostFormatted: '$250.00',
    netProfitFormatted: '$1,000.00',
    roiFormatted: '400.0%',
    avgRevenueFormatted: '$62.50',
    avgCostFormatted: '$12.50',
    unitCountFormatted: '20',
    tier: 'PREMIUM',
    multiplier: 1.5,
    baseCostMCU: 10,
    adjustedCostMCU: 15,
    revenueProgressPercent: 80,
    costRatioPercent: 20,
    topChannelCount: 2,
    attributionCount: 20,
    hasFinancialData: true,
  };

  const topChannels: U28ChannelSummary[] = [
    {
      channel: 'YouTube Shorts',
      revenueFormatted: '$800.00',
      costFormatted: '$150.00',
      roiFormatted: '433%',
      unitCount: 12,
      revenueSharePercent: 64,
    },
    {
      channel: 'TikTok',
      revenueFormatted: '$450.00',
      costFormatted: '$100.00',
      roiFormatted: '350%',
      unitCount: 8,
      revenueSharePercent: 36,
    },
  ];

  const variants = [
    { name: 'U28GoldenDeskDark', Component: U28GoldenDeskDark, attr: 'U28_DESK_DARK' },
    { name: 'U28GoldenDeskLight', Component: U28GoldenDeskLight, attr: 'U28_DESK_LIGHT' },
    { name: 'U28GoldenMobDark', Component: U28GoldenMobDark, attr: 'U28_MOB_DARK' },
    { name: 'U28GoldenMobLight', Component: U28GoldenMobLight, attr: 'U28_MOB_LIGHT' },
  ] as const;

  for (const { name, Component, attr } of variants) {
    it(`${name} renders populated and empty topChannels across vi and en`, () => {
      const viContent = buildU28Content('vi');
      const { container } = render(
        <Component
          content={viContent}
          title="Doanh thu & ROI"
          subtitle="Đối soát thực tế"
          metrics={metrics}
          topChannels={topChannels}
          summaryCardsSlot={<div data-testid="u28-summary">Summary</div>}
          channelTableSlot={<div data-testid="u28-table">Table</div>}
          userName="Minh Long"
        />,
      );
      expect(container.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByTestId('u28-summary')).toBeTruthy();
      expect(screen.getByTestId('u28-table')).toBeTruthy();

      cleanup();

      const enContent = buildU28Content('en');
      const { container: emptyContainer } = render(
        <Component
          content={enContent}
          title="Monetization Hub"
          subtitle="Verified ledger"
          metrics={{ ...metrics, topChannelCount: 0 }}
          topChannels={[]}
          summaryCardsSlot={<div data-testid="u28-empty-summary">Summary</div>}
          channelTableSlot={<div data-testid="u28-empty-table">Table</div>}
        />,
      );
      expect(emptyContainer.querySelector(`[data-stitch-variant="${attr}"]`)).not.toBeNull();
      expect(screen.getByTestId('u28-empty-summary')).toBeTruthy();
    });
  }
});

describe('Stitch v2 U30 Settings Golden Variants', () => {
  const baseSnapshot = {
    userName: 'Minh Long',
    userEmail: 'ceo@sophia.test',
    workspaceId: 'ws-001',
    currentTier: 'ENTERPRISE',
    configuredProviders: ['openrouter', 'elevenlabs'],
    telegramPaired: true,
    lastSyncedEpochMs: Date.UTC(2026, 11, 10, 12, 0, 0),
  };

  it('renders U30GoldenDeskLight and U30GoldenMobDark with configured and empty providers', () => {
    const viPopulated = buildU30Content('vi', {
      ...baseSnapshot,
      configuredProviders: ['openrouter', 'elevenlabs', 'fal-ai', 'screenshotone', 'shotstack', 'muapi', 'inngest'],
    });
    expect(viPopulated.configuredProviders.map((p) => p.label)).toEqual([
      'OpenRouter',
      'ElevenLabs',
      'fal.ai (1-Key)',
      'ScreenshotOne',
      'Shotstack',
      'MuAPI',
      'Inngest',
    ]);
    expect(viPopulated.guards.find((g) => g.id === 'byok-vault')?.description).toContain(
      '1-Key fal.ai (FAL-RTK), cụm dự phòng WaveSpeedAI / Replicate',
    );
    const twoOfFour = buildU30Content('en', baseSnapshot);
    expect(twoOfFour.metrics.find((m) => m.id === 'byok-keys')?.progressPercent).toBe(50);
    expect(twoOfFour.guards.find((g) => g.id === 'byok-vault')?.description).toContain(
      '1-Key fal.ai (FAL-RTK)',
    );

    const { container: lightPop } = render(
      <U30GoldenDeskLight
        content={buildU30Content('vi', baseSnapshot)}
        settingsSlot={<div data-testid="u30-settings-light">Settings Form</div>}
      />,
    );
    expect(lightPop.querySelector('[data-stitch-variant="U30_DESK_LIGHT"]')).not.toBeNull();
    expect(screen.getByTestId('u30-settings-light')).toBeTruthy();

    cleanup();

    const emptyEn = buildU30Content('en', {
      ...baseSnapshot,
      configuredProviders: [],
      telegramPaired: false,
    });
    render(
      <U30GoldenDeskLight
        content={emptyEn}
        settingsSlot={<div>Empty Providers Slot</div>}
      />,
    );
    expect(screen.getByText(emptyEn.byokEmptyMessage)).toBeTruthy();

    cleanup();

    const { container: mobPop } = render(
      <U30GoldenMobDark
        content={buildU30Content('en', baseSnapshot)}
        settingsSlot={<div data-testid="u30-settings-mob">Mobile Settings</div>}
      />,
    );
    expect(mobPop.querySelector('[data-stitch-variant="U30_MOB_DARK"]')).not.toBeNull();
    expect(screen.getByTestId('u30-settings-mob')).toBeTruthy();

    cleanup();

    const emptyVi = buildU30Content('vi', {
      ...baseSnapshot,
      configuredProviders: [],
      telegramPaired: false,
    });
    const { container: mobEmpty } = render(
      <U30GoldenMobDark
        content={emptyVi}
        settingsSlot={<div data-testid="u30-settings-mob-empty">Mobile Empty</div>}
      />,
    );
    expect(mobEmpty.querySelector('[data-stitch-variant="U30_MOB_DARK"]')).not.toBeNull();
    expect(screen.getByTestId('u30-settings-mob-empty')).toBeTruthy();
  });
});
