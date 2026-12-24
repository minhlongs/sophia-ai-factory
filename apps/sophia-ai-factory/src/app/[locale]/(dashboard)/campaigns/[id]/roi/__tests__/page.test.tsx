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
    links: Array<{ id: string; status: string; name: string; routingEndpoint?: string; clicks?: number }>;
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
      <span data-testid="link-endpoints">{props.links.map((l) => `${l.id}:${l.routingEndpoint ?? ''}:${l.clicks ?? 0}`).join(',')}</span>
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

  it('resolves Sun Tzu nvp_ campaign via agent_campaign_approvals and appends /api/track/<id> clicks', async () => {
    const { createFakeD1 } = await import('@/seed/testing/fake-d1-sqlite');
    const d1 = createFakeD1([
      `CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        org_id TEXT,
        title TEXT,
        topic TEXT,
        status TEXT,
        progress INTEGER,
        created_at TEXT
      );
      CREATE TABLE IF NOT EXISTS org_members (
        org_id TEXT NOT NULL,
        user_id TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS agent_campaign_approvals (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT NOT NULL,
        niche TEXT NOT NULL,
        status TEXT NOT NULL,
        payload_json TEXT,
        dispatch_json TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS affiliate_execution_runs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT NOT NULL,
        approval_id TEXT,
        state TEXT NOT NULL,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS tracking_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        destination_url TEXT NOT NULL,
        campaign_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS tracking_clicks (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        ts TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );`,
    ]);

    await d1
      .prepare(`INSERT INTO org_members (org_id, user_id) VALUES ('org_sun', 'u1')`)
      .run();
    await d1
      .prepare(
        `INSERT INTO agent_campaign_approvals
           (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
         VALUES
           ('ap_sun_1', 'org_sun', 'nvp_abc123', 'saas_global', 'executed',
            '{"scriptBody":"Hook"}', '{"productName":"Notion AI Suite"}', 1766400000000),
           ('ap_foreign', 'org_other', 'nvp_foreign_99', 'saas_global', 'executed',
            '{"scriptBody":"Secret"}', '{"productName":"Foreign Campaign"}', 1766400000000)`,
      )
      .run();
    await d1
      .prepare(
        `INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, approval_id, state, updated_at)
         VALUES
           ('run_0_old_fail', 'org_sun', 'nvp_abc123', 'ap_sun_1', 'failed', 1766400001000),
           ('run_1_retry_ok', 'org_sun', 'nvp_abc123', 'ap_sun_1', 'rendered', 1766400009000)`,
      )
      .run();
    await d1
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
         VALUES ('Ab12Cd34', 'org_sun', 'https://notion.so/?ref=s', 'nvp_abc123'),
                ('Zz99Yy88', 'org_other', 'https://evil.example', 'nvp_abc123')`,
      )
      .run();
    await d1
      .prepare(
        `INSERT INTO tracking_clicks (id, link_id)
         VALUES ('tc_1', 'Ab12Cd34'), ('tc_2', 'Ab12Cd34'), ('tc_3', 'Ab12Cd34')`,
      )
      .run();

    mockGetCurrentUser.mockResolvedValue({ id: 'u1' });
    mockResolveOrgId.mockResolvedValue('org_sun');
    mockCreateServerClient.mockReturnValue(d1);

    const element = await CampaignRoiPage({
      params: Promise.resolve({ locale: 'en', id: 'nvp_abc123' }),
    });
    render(element);

    expect(screen.getByText('Notion AI Suite')).toBeInTheDocument();
    expect(screen.getByTestId('link-statuses')).toHaveTextContent('Ab12Cd34:live');
    expect(screen.getByTestId('link-endpoints')).toHaveTextContent('Ab12Cd34:/api/track/Ab12Cd34:3');
    expect(screen.getByTestId('link-endpoints').textContent).not.toContain('Zz99Yy88');

    await expect(
      CampaignRoiPage({
        params: Promise.resolve({ locale: 'en', id: 'nvp_foreign_99' }),
      }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('covers Sun Tzu ROI loader status branches, timestamp formats, dormant links, and error fallbacks', async () => {
    const {
      loadSunTzuCampaignForRoi,
      loadSunTzuTrackingLinks,
      resolveRoiTenantScopes,
    } = await import('../suntzu-roi-loader');
    const { createFakeD1 } = await import('@/seed/testing/fake-d1-sqlite');

    const d1 = createFakeD1([
      `CREATE TABLE IF NOT EXISTS agent_campaign_approvals (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT NOT NULL,
        niche TEXT NOT NULL,
        status TEXT NOT NULL,
        payload_json TEXT,
        dispatch_json TEXT,
        created_at TEXT
      );
      CREATE TABLE IF NOT EXISTS affiliate_execution_runs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT NOT NULL,
        approval_id TEXT,
        state TEXT NOT NULL,
        updated_at INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS tracking_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        destination_url TEXT NOT NULL,
        campaign_id TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS tracking_clicks (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        ts TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );`,
    ]);

    // Missing org_members table -> graceful fallback to [userId, workspaceId]
    const scopes = await resolveRoiTenantScopes(d1 as never, 'u1', 'ws1');
    expect(scopes).toEqual(['u1', 'ws1']);

    await d1
      .prepare(
        `INSERT INTO agent_campaign_approvals
           (id, tenant_id, campaign_id, niche, status, payload_json, dispatch_json, created_at)
         VALUES
           ('ap_fail', 'u1', 'nvp_fail', 'saas', 'executed', NULL, NULL, '2026-12-20T00:00:00Z'),
           ('ap_queue', 'u1', 'nvp_queue', 'saas', 'executed', NULL, NULL, '1766400000'),
           ('ap_rej', 'u1', 'nvp_rej', 'saas', 'rejected', NULL, NULL, ''),
           ('ap_exec', 'u1', 'nvp_exec', 'saas', 'executed', NULL, NULL, NULL),
           ('ap_appr', 'u1', 'nvp_appr', 'saas', 'approved', NULL, NULL, NULL),
           ('ap_draft', 'u1', 'nvp_draft', 'saas', 'pending_ceo', NULL, NULL, NULL),
           ('ap_empty_cid', 'u1', '', 'saas', 'pending_ceo', NULL, NULL, NULL)`,
      )
      .run();
    await d1
      .prepare(
        `INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, approval_id, state, updated_at)
         VALUES
           ('r_fail', 'u1', 'nvp_fail', 'ap_fail', 'failed', 100),
           ('r_queue', 'u1', 'nvp_queue', 'ap_queue', 'render_queued', 100)`,
      )
      .run();
    await d1
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
         VALUES ('Dorm0001', 'u1', 'https://example.com/offer', 'nvp_draft')`,
      )
      .run();

    expect(await loadSunTzuCampaignForRoi(d1 as never, [], 'nvp_fail')).toBeNull();
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'nvp_fail')).toMatchObject({
      status: 'failed',
      progress: 50,
      created_at: '2026-12-20T00:00:00Z',
    });
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'nvp_queue')).toMatchObject({
      status: 'running',
      progress: 60,
    });
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'nvp_rej')).toMatchObject({
      status: 'failed',
      progress: 50,
      created_at: null,
    });
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'nvp_exec')).toMatchObject({
      status: 'completed',
      progress: 100,
    });
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'nvp_appr')).toMatchObject({
      status: 'running',
      progress: 60,
    });
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'nvp_draft')).toMatchObject({
      status: 'draft',
      progress: 25,
    });
    expect(await loadSunTzuCampaignForRoi(d1 as never, ['u1'], 'ap_empty_cid')).toMatchObject({
      id: 'ap_empty_cid',
    });

    const dormantLinks = await loadSunTzuTrackingLinks({
      d1: d1 as never,
      tenantScopes: ['u1'],
      campaignId: 'nvp_draft',
      fallbackTitle: null,
      locale: 'vi',
    });
    expect(dormantLinks).toHaveLength(1);
    expect(dormantLinks[0]).toMatchObject({
      id: 'Dorm0001',
      status: 'dormant',
      clicks: 0,
      name: 'Liên kết chiến dịch',
      routingEndpoint: '/api/track/Dorm0001',
    });
    expect(
      await loadSunTzuTrackingLinks({
        d1: d1 as never,
        tenantScopes: [],
        campaignId: 'nvp_draft',
        fallbackTitle: null,
        locale: 'en',
      }),
    ).toEqual([]);

    const throwingD1 = {
      prepare: () => {
        throw new Error('db offline');
      },
    };
    expect(await loadSunTzuCampaignForRoi(throwingD1 as never, ['u1'], 'nvp_fail')).toBeNull();
    expect(
      await loadSunTzuTrackingLinks({
        d1: throwingD1 as never,
        tenantScopes: ['u1'],
        campaignId: 'nvp_fail',
        fallbackTitle: 'T',
        locale: 'en',
      }),
    ).toEqual([]);
  });
});
