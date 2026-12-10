import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const mockNotFound = vi.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
const mockGetCurrentUser = vi.fn();
const mockCreateServerClient = vi.fn();
const mockResolveOrgId = vi.fn();
const mockGetTranslations = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
  notFound: () => mockNotFound(),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: (...args: unknown[]) => mockGetTranslations(...args),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: (...args: unknown[]) => mockCreateServerClient(...args),
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveOrgId: (...args: unknown[]) => mockResolveOrgId(...args),
}));

vi.mock('@/components/growth/roi-status-badge', () => ({
  RoiStatusBadge: ({ status }: { status: string }) => (
    <span data-testid="roi-status-badge">{status}</span>
  ),
}));

vi.mock('@/components/growth/attribution-chart', () => ({
  AttributionChart: ({ data, locale }: { data: unknown[]; locale: string }) => (
    <div data-testid="attribution-chart">
      {locale}:{data.length}
    </div>
  ),
}));

vi.mock('@/components/stitch/v2/u27/u27-screen-switch', () => ({
  U27ScreenSwitch: (props: {
    locale: string;
    pageTitle?: string;
    campaign: { name: string; roiStatus: string; activeCampaignCount: number };
    links: Array<{ id: string; status: string; name: string }>;
    timeline: Array<{ date: string; label: string }>;
    statusBadgeSlot: React.ReactNode;
    truthBadgeSlot: React.ReactNode;
    attributionChartSlot: React.ReactNode;
  }) => (
    <div data-testid="u27-screen">
      <span>{props.pageTitle ?? 'NO_TITLE'}</span>
      <span>{props.campaign.name}</span>
      <span>count:{props.campaign.activeCampaignCount}</span>
      <span data-testid="link-statuses">{props.links.map((l) => `${l.id}:${l.status}`).join(',')}</span>
      <span data-testid="timeline-labels">{props.timeline.map((t) => t.label).join(',')}</span>
      {props.statusBadgeSlot}
      {props.truthBadgeSlot}
      {props.attributionChartSlot}
    </div>
  ),
}));

import CampaignRoiPage, { generateMetadata } from '../page';

function makeTranslations(hasKey: boolean, value = 'Translated ROI') {
  const fn = Object.assign((key: string) => (key === 'roi_dashboard' ? value : key), {
    has: (key: string) => hasKey && key === 'roi_dashboard',
  });
  return fn;
}

interface MockD1Options {
  campaignRow?: Record<string, unknown> | null;
  campaignThrows?: boolean;
  countRow?: { count: number } | null;
  countThrows?: boolean;
  links?: Array<Record<string, unknown>>;
  linksThrows?: boolean;
  timeline?: Array<Record<string, unknown>>;
  timelineThrows?: boolean;
}

function createMockD1(opts: MockD1Options) {
  return {
    prepare: vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        first: vi.fn(async () => {
          if (sql.includes('SELECT COUNT(*) AS count')) {
            if (opts.countThrows) throw new Error('count failed');
            return opts.countRow ?? null;
          }
          if (opts.campaignThrows) throw new Error('campaign failed');
          return opts.campaignRow ?? null;
        }),
        all: vi.fn(async () => {
          if (sql.includes('FROM affiliate_links')) {
            if (opts.linksThrows) throw new Error('links failed');
            return { results: opts.links ?? [] };
          }
          if (opts.timelineThrows) throw new Error('timeline failed');
          return { results: opts.timeline ?? [] };
        }),
      })),
    })),
  };
}

describe('CampaignRoiPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetTranslations.mockResolvedValue(makeTranslations(true));
  });

  it('generates localized metadata with translation and fallback', async () => {
    mockGetTranslations.mockResolvedValueOnce(makeTranslations(true, 'Custom ROI'));
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'en', id: 'c1' }) }),
    ).resolves.toEqual({ title: 'Custom ROI' });

    mockGetTranslations.mockResolvedValueOnce(makeTranslations(false));
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'vi', id: 'c1' }) }),
    ).resolves.toEqual({ title: 'Bảng điều khiển ROI chiến dịch' });

    mockGetTranslations.mockResolvedValueOnce(makeTranslations(false));
    await expect(
      generateMetadata({ params: Promise.resolve({ locale: 'en', id: 'c1' }) }),
    ).resolves.toEqual({ title: 'Campaign ROI Dashboard' });
  });

  it('redirects unauthenticated users to login', async () => {
    mockGetCurrentUser.mockResolvedValue(null);
    await expect(
      CampaignRoiPage({ params: Promise.resolve({ locale: 'en', id: 'c1' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('calls notFound when campaign is missing or query throws', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockResolveOrgId.mockResolvedValue('org-1');
    mockCreateServerClient.mockReturnValue(createMockD1({ campaignRow: null }));

    await expect(
      CampaignRoiPage({ params: Promise.resolve({ locale: 'vi', id: 'missing' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');

    mockCreateServerClient.mockReturnValue(createMockD1({ campaignThrows: true }));
    await expect(
      CampaignRoiPage({ params: Promise.resolve({ locale: 'vi', id: 'err' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('renders winner campaign with live, pending_verification, and dormant links plus timeline', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockResolveOrgId.mockResolvedValue('org-1');
    mockCreateServerClient.mockReturnValue(
      createMockD1({
        campaignRow: {
          id: 'c1',
          title: 'Launch Campaign',
          topic: 'AI Video',
          status: 'active',
          progress: 80,
          created_at: '2026-01-01T00:00:00Z',
        },
        countRow: { count: 4 },
        links: [
          {
            id: 'l-live',
            code: 'CODE1',
            campaignName: 'Launch',
            targetUrl: 'https://offer.example.com',
            clicks: 20,
            conversions: 2,
            pendingUsd: 0,
            settledUsd: 100,
          },
          {
            id: 'l-pend-clicks',
            code: 'CODE2',
            campaignName: null,
            targetUrl: null,
            clicks: 5,
            conversions: 1,
            pendingUsd: 25,
            settledUsd: 0,
          },
          {
            id: 'l-pend-zero',
            code: 'CODE3',
            campaignName: null,
            targetUrl: null,
            clicks: 0,
            conversions: 1,
            pendingUsd: 15,
            settledUsd: 0,
          },
          {
            id: 'l-dormant',
            code: 'CODE4',
            campaignName: null,
            targetUrl: null,
            clicks: 0,
            conversions: 0,
            pendingUsd: 0,
            settledUsd: 0,
          },
        ],
        timeline: [
          { day: '2026-01-02', revenueUsd: 50, pendingUsd: 10, settledUsd: 40, conversions: 2 },
          { day: '', revenueUsd: 0, pendingUsd: 0, settledUsd: 0, conversions: 0 },
        ],
      }),
    );

    const element = await CampaignRoiPage({
      params: Promise.resolve({ locale: 'en', id: 'c1' }),
    });
    render(element);

    expect(screen.getByText('Launch Campaign')).toBeInTheDocument();
    expect(screen.getByTestId('roi-status-badge')).toHaveTextContent('winner');
    expect(screen.getByText('count:4')).toBeInTheDocument();
    expect(screen.getByTestId('link-statuses')).toHaveTextContent(
      'l-live:live,l-pend-clicks:pending_verification,l-pend-zero:pending_verification,l-dormant:dormant',
    );
    expect(screen.getByTestId('timeline-labels')).toHaveTextContent('2 conversions');
    expect(screen.getByText('VERIFIED LEDGER · ZERO SYNTHETIC')).toBeInTheDocument();
  });

  it('handles culled status, pending status, Vietnamese defaults, and DB query fallbacks', async () => {
    mockGetCurrentUser.mockResolvedValue({ id: 'u2' });
    mockResolveOrgId.mockResolvedValue(null);
    mockGetTranslations.mockResolvedValue(makeTranslations(false));

    mockCreateServerClient.mockReturnValue(
      createMockD1({
        campaignRow: {
          id: 'c-fail',
          title: null,
          topic: null,
          status: 'failed',
          progress: null,
          created_at: null,
        },
        countThrows: true,
        linksThrows: true,
        timelineThrows: true,
      }),
    );

    const failedEl = await CampaignRoiPage({
      params: Promise.resolve({ locale: 'vi', id: 'c-fail' }),
    });
    const { unmount } = render(failedEl);

    expect(screen.getByText('Chiến dịch không tên')).toBeInTheDocument();
    expect(screen.getByTestId('roi-status-badge')).toHaveTextContent('culled');
    expect(screen.getByText('count:1')).toBeInTheDocument();
    expect(screen.getByText('DỮ LIỆU THỰC · KHÔNG SỐ ẢO')).toBeInTheDocument();
    unmount();

    mockCreateServerClient.mockReturnValue(
      createMockD1({
        campaignRow: {
          id: 'c-pend',
          title: null,
          topic: null,
          status: 'draft',
          progress: 10,
          created_at: null,
        },
        links: [],
        timeline: [{ day: '2026-01-03', revenueUsd: 10, pendingUsd: 10, settledUsd: 0, conversions: 1 }],
      }),
    );

    const pendingEl = await CampaignRoiPage({
      params: Promise.resolve({ locale: 'vi', id: 'c-pend' }),
    });
    render(pendingEl);
    expect(screen.getByTestId('roi-status-badge')).toHaveTextContent('pending');
    expect(screen.getByTestId('timeline-labels')).toHaveTextContent('1 chuyển đổi');
  });
});
