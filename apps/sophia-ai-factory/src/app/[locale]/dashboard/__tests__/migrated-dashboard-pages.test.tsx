import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockRedirect,
  mockHeaders,
  mockGetCurrentUser,
  mockIsUserAdminWithRole,
  mockRequireMasterTier,
  mockGetD1,
  mockCreateServerClient,
  mockResolveOrgId,
  mockCheckAdminAccess,
  mockCheckCreatorAccess,
  mockListUserCredentials,
  mockListUserDraftJobs,
  mockListViralSounds,
  mockListUserDubbingLineages,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockHeaders: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockIsUserAdminWithRole: vi.fn(),
  mockRequireMasterTier: vi.fn(),
  mockGetD1: vi.fn(),
  mockCreateServerClient: vi.fn(),
  mockResolveOrgId: vi.fn(),
  mockCheckAdminAccess: vi.fn(),
  mockCheckCreatorAccess: vi.fn(),
  mockListUserCredentials: vi.fn(),
  mockListUserDraftJobs: vi.fn(),
  mockListViralSounds: vi.fn(),
  mockListUserDubbingLineages: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: mockRedirect }));
vi.mock('next/headers', () => ({ headers: mockHeaders }));
vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));
vi.mock('@/seed/auth/better-auth-session', () => ({ getCurrentUser: mockGetCurrentUser }));
vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: mockIsUserAdminWithRole,
}));
vi.mock('@/app/(app)/dashboard/admin/domains/brand-domains-console', () => ({
  BrandDomainsConsole: () => <div data-testid="brand-domains-console" />,
}));
vi.mock('@/components/stitch/v2/a27/a27-screen-switch', () => ({
  A27ScreenSwitch: () => <div data-testid="a27" />,
}));
vi.mock('@/seed/auth/require-master-tier', () => ({ requireMasterTier: mockRequireMasterTier }));
vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
  createServerClient: mockCreateServerClient,
}));
vi.mock('@/seed/auth/workspace-access', () => ({ resolveOrgId: mockResolveOrgId }));
vi.mock('@/app/(app)/dashboard/admin/sop-reviews/modules', () => ({
  checkAdminAccess: mockCheckAdminAccess,
  AdminSOPReviewsContent: () => <div data-testid="sop-reviews-content" />,
}));
vi.mock('@/app/(app)/dashboard/sop-creator/ServerGate', () => ({
  checkCreatorAccess: mockCheckCreatorAccess,
}));
vi.mock('@/app/(app)/dashboard/sop-creator/SOPClientTabs', () => ({
  SOPClientTabs: () => <div data-testid="sop-client-tabs" />,
}));
vi.mock('@/app/(app)/dashboard/sop-creator/new/new-listing-form', () => ({
  NewListingForm: () => <div data-testid="new-listing-form" />,
}));
vi.mock('@/app/(app)/dashboard/sop-creator/[id]/modules', () => ({
  ListingDetail: () => <div data-testid="listing-detail" />,
}));
vi.mock('@/app/(app)/dashboard/sop-creator/apply/actions', () => ({
  submitCreatorApplication: vi.fn(),
}));
vi.mock('@/app/(app)/dashboard/sop-creator/apply/apply-form-fields', () => ({
  CreatorApplicationFormCard: () => <div data-testid="creator-apply-form" />,
}));
vi.mock('@/app/(app)/dashboard/admin/monitoring/components/monitoring-dashboard-view', () => ({
  MonitoringDashboardView: () => <div data-testid="monitoring-view" />,
}));
vi.mock('@/app/(app)/dashboard/publish/schedule/ScheduleManagementClient', () => ({
  ScheduleManagementClient: () => <div data-testid="schedule-client" />,
}));
vi.mock('@/app/(app)/dashboard/repurpose/RepurposeWorkflowClient', () => ({
  RepurposeWorkflowClient: () => <div data-testid="repurpose-client" />,
}));
vi.mock('@/components/social-publisher/social-publisher-page-client', () => ({
  SocialPublisherPageClient: () => <div data-testid="social-publisher-client" />,
}));
vi.mock('@/components/viral-expansion/viral-expansion-cockpit-view', () => ({
  ViralExpansionCockpitView: () => <div data-testid="viral-expansion-view" />,
}));
vi.mock('@/components/stitch/screens/provenance/provenance-chain-client', () => ({
  ProvenanceChainClient: () => <div data-testid="provenance-client" />,
}));
vi.mock('@/components/sop-marketplace/marketplace-unavailable-notice', () => ({
  MarketplaceUnavailableNotice: () => <div data-testid="marketplace-unavailable" />,
}));
vi.mock('@/components/stitch/v2/a23/a23-screen-switch', () => ({
  A23ScreenSwitch: () => <div data-testid="a23" />,
}));
vi.mock('@/components/stitch/v2/u09/u09-screen-switch', () => ({
  U09ScreenSwitch: () => <div data-testid="u09" />,
}));
vi.mock('@/components/stitch/v2/u20/u20-screen-switch', () => ({
  U20ScreenSwitch: () => <div data-testid="u20" />,
}));
vi.mock('@/components/stitch/v2/u21/u21-screen-switch', () => ({
  U21ScreenSwitch: () => <div data-testid="u21" />,
}));
vi.mock('@/components/stitch/v2/u22/u22-screen-switch', () => ({
  U22ScreenSwitch: () => <div data-testid="u22" />,
}));
vi.mock('@/components/stitch/v2/u24/u24-screen-switch', () => ({
  U24ScreenSwitch: () => <div data-testid="u24" />,
}));
vi.mock('@/land/social/platform-credentials-store', () => ({
  listUserCredentials: mockListUserCredentials,
}));
vi.mock('@/land/social/publish-job-store', () => ({
  listUserDraftJobs: mockListUserDraftJobs,
}));
vi.mock('@/tree/dubbing/dubbing-store', () => ({
  listViralSounds: mockListViralSounds,
  listUserDubbingLineages: mockListUserDubbingLineages,
}));

import MonitoringPage from '../admin/monitoring/page';
import AdminDomainsPage from '../admin/domains/page';
import AdminSOPReviewsPage from '../admin/sop-reviews/page';
import ProvenancePage from '../provenance/page';
import ScheduleManagementPage from '../publish/schedule/page';
import RepurposeWorkflowPage from '../repurpose/page';
import SocialPublisherPage from '../social-publisher/page';
import SOPCreatorPage from '../sop-creator/page';
import ApplyPage from '../sop-creator/apply/page';
import NewListingPage from '../sop-creator/new/page';
import SOPCreatorListingPage from '../sop-creator/[id]/page';
import ViralExpansionPage from '../viral-expansion/page';

function makeQueryChain(rows: unknown[] = []) {
  const chain: Record<string, unknown> = {
    from: vi.fn(() => chain),
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => Promise.resolve({ data: rows, error: null })),
  };
  return chain;
}

describe('Migrated [locale]/dashboard/** server pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(new Headers({ 'x-next-intl-locale': 'en' }));
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1', email: 'u@example.com' });
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });
    mockRequireMasterTier.mockResolvedValue({ id: 'admin-1', email: 'a@example.com' });
    mockResolveOrgId.mockResolvedValue('org-1');
    mockGetD1.mockResolvedValue({
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn().mockResolvedValue({
            total_records: 1,
            distinct_assets: 1,
            approved_count: 1,
            derived_count: 0,
            agent_count: 1,
            human_count: 0,
          }),
          all: vi.fn().mockResolvedValue({ results: [] }),
        })),
      })),
    });
    mockCreateServerClient.mockReturnValue(makeQueryChain([]));
    mockCheckAdminAccess.mockResolvedValue({ isAdmin: true, userId: 'admin-1' });
    mockCheckCreatorAccess.mockResolvedValue({
      userId: 'user-1',
      marketplaceAvailable: true,
      hasAccess: true,
    });
    mockListUserCredentials.mockResolvedValue([]);
    mockListUserDraftJobs.mockResolvedValue([]);
    mockListViralSounds.mockResolvedValue([]);
    mockListUserDubbingLineages.mockResolvedValue([]);
  });

  it('renders MonitoringPage for master user', async () => {
    const el = await MonitoringPage({ params: Promise.resolve({ locale: 'en' }) });
    expect(el).toBeTruthy();
  });

  it('redirects unauthenticated and non-admin users on AdminDomainsPage', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expect(AdminDomainsPage()).rejects.toThrow('NEXT_REDIRECT:/en/login');

    mockHeaders.mockResolvedValueOnce(new Headers({ 'x-next-intl-locale': 'vi' }));
    mockIsUserAdminWithRole.mockResolvedValueOnce({ isAdmin: false, dbRole: 'user' });
    await expect(AdminDomainsPage()).rejects.toThrow('NEXT_REDIRECT:/vi/dashboard?error=admin_required');
  });

  it('renders AdminSOPReviewsPage for admin and redirects non-admin', async () => {
    const el = await AdminSOPReviewsPage({ params: Promise.resolve({ locale: 'en' }) });
    expect(el).toBeTruthy();

    mockCheckAdminAccess.mockResolvedValueOnce({ isAdmin: false, userId: null });
    await expect(
      AdminSOPReviewsPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/dashboard');
  });

  it('renders ProvenancePage for authenticated user and redirects unauthenticated', async () => {
    const el = await ProvenancePage();
    expect(el).toBeTruthy();

    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expect(ProvenancePage()).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('renders ScheduleManagementPage and redirects unauthenticated', async () => {
    const el = await ScheduleManagementPage();
    expect(el).toBeTruthy();

    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expect(ScheduleManagementPage()).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('renders RepurposeWorkflowPage and redirects unauthenticated', async () => {
    const el = await RepurposeWorkflowPage();
    expect(el).toBeTruthy();

    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expect(RepurposeWorkflowPage()).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('renders SocialPublisherPage and redirects unauthenticated', async () => {
    const el = await SocialPublisherPage();
    expect(el).toBeTruthy();

    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expect(SocialPublisherPage()).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('renders ViralExpansionPage and redirects unauthenticated', async () => {
    const el = await ViralExpansionPage();
    expect(el).toBeTruthy();

    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expect(ViralExpansionPage()).rejects.toThrow('NEXT_REDIRECT:/en/login');
  });

  it('handles SOPCreatorPage access gates (auth, unavailable, no access, authorized)', async () => {
    expect(await SOPCreatorPage({ params: Promise.resolve({ locale: 'en' }) })).toBeTruthy();

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: null,
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(SOPCreatorPage({ params: Promise.resolve({ locale: 'vi' }) })).rejects.toThrow(
      'NEXT_REDIRECT:/vi/login?redirect=/dashboard/sop-creator',
    );

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: false,
      hasAccess: false,
    });
    expect(await SOPCreatorPage({ params: Promise.resolve({ locale: 'vi' }) })).toBeTruthy();

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(SOPCreatorPage({ params: Promise.resolve({ locale: 'vi' }) })).rejects.toThrow(
      'NEXT_REDIRECT:/vi/dashboard/sop-creator/apply',
    );
  });

  it('handles ApplyPage, NewListingPage, and SOPCreatorListingPage gates', async () => {
    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: true,
      hasAccess: false,
    });
    expect(
      await ApplyPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({ submitted: 'true' }),
      }),
    ).toBeTruthy();

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: true,
      hasAccess: true,
    });
    await expect(
      ApplyPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/dashboard/sop-creator');

    expect(await NewListingPage({ params: Promise.resolve({ locale: 'en' }) })).toBeTruthy();
    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: null,
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(NewListingPage({ params: Promise.resolve({ locale: 'en' }) })).rejects.toThrow(
      'NEXT_REDIRECT:/en/login?redirect=/dashboard/sop-creator/new',
    );

    expect(
      await SOPCreatorListingPage({ params: Promise.resolve({ locale: 'en', id: 'lst-1' }) }),
    ).toBeTruthy();
    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(
      SOPCreatorListingPage({ params: Promise.resolve({ locale: 'en', id: 'lst-1' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/dashboard/sop-creator/apply');
  });

  it('covers vi fallback, empty D1, and populated rows/error branches across migrated pages', async () => {
    mockHeaders.mockResolvedValue(new Headers());
    mockGetD1.mockResolvedValue(null);
    mockResolveOrgId.mockResolvedValue(null);
    mockCreateServerClient.mockReturnValue(
      makeQueryChain([
        {
          id: 'job-1',
          videoId: 'v-1',
          sourceVideoId: 'v-1',
          userId: 'user-1',
          target: 'youtube',
          provider: 'youtube',
          status: 'scheduled',
          caption: 'hello',
          scheduledAt: 1700000000,
          createdAt: 1700000000,
          retryCount: 0,
        },
      ]),
    );
    mockListUserCredentials.mockRejectedValueOnce(new Error('cred fail'));
    mockListViralSounds.mockRejectedValueOnce(new Error('sound fail'));

    expect(await MonitoringPage({ params: Promise.resolve({}) })).toBeTruthy();
    expect(await ProvenancePage()).toBeTruthy();
    expect(await ScheduleManagementPage()).toBeTruthy();
    expect(await RepurposeWorkflowPage()).toBeTruthy();
    expect(await SocialPublisherPage()).toBeTruthy();
    expect(await ViralExpansionPage()).toBeTruthy();

    // Populated provenance rows + credentials + viral sounds
    mockGetD1.mockResolvedValue({
      prepare: vi.fn(() => ({
        bind: vi.fn(() => ({
          first: vi.fn().mockResolvedValue({
            total_records: 2,
            distinct_assets: 1,
            approved_count: 1,
            derived_count: 1,
            agent_count: 1,
            human_count: 1,
          }),
          all: vi.fn().mockResolvedValue({
            results: [
              {
                id: 'p1',
                asset_id: 'a1',
                action: 'generate',
                actor_type: 'agent',
                model: 'gpt-4o',
                source_asset_id: null,
                created_at: 1700000000,
              },
            ],
          }),
        })),
      })),
    });
    mockResolveOrgId.mockResolvedValue('org-1');
    mockListUserCredentials.mockResolvedValueOnce([
      {
        platform: 'youtube',
        accountHandle: '@demo',
        accountName: 'Demo',
        status: 'connected',
        expiresAt: Math.floor(Date.now() / 1000) + 3600,
      },
    ]);
    mockListUserDraftJobs.mockResolvedValueOnce([]);
    mockListViralSounds.mockResolvedValueOnce([{ id: 's1', title: 'Beat' }]);
    mockListUserDubbingLineages.mockResolvedValueOnce([{ id: 'l1', locale: 'en' }]);

    expect(await ProvenancePage()).toBeTruthy();
    expect(await SocialPublisherPage()).toBeTruthy();
    expect(await ViralExpansionPage()).toBeTruthy();

    // Marketplace unavailable branches on ApplyPage, NewListingPage, SOPCreatorListingPage
    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: null,
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(
      ApplyPage({ params: Promise.resolve({ locale: 'vi' }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/login?redirect=/dashboard/sop-creator/apply');

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: false,
      hasAccess: false,
    });
    expect(
      await ApplyPage({ params: Promise.resolve({ locale: 'vi' }), searchParams: Promise.resolve({}) }),
    ).toBeTruthy();

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: false,
      hasAccess: false,
    });
    expect(await NewListingPage({ params: Promise.resolve({ locale: 'vi' }) })).toBeTruthy();

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(NewListingPage({ params: Promise.resolve({ locale: 'vi' }) })).rejects.toThrow(
      'NEXT_REDIRECT:/vi/dashboard/sop-creator/apply',
    );

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: null,
      marketplaceAvailable: true,
      hasAccess: false,
    });
    await expect(
      SOPCreatorListingPage({ params: Promise.resolve({ locale: 'vi', id: 'lst-1' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/login?redirect=/dashboard/sop-creator/lst-1');

    mockCheckCreatorAccess.mockResolvedValueOnce({
      userId: 'user-1',
      marketplaceAvailable: false,
      hasAccess: false,
    });
    expect(
      await SOPCreatorListingPage({ params: Promise.resolve({ locale: 'vi', id: 'lst-1' }) }),
    ).toBeTruthy();
  });
});
