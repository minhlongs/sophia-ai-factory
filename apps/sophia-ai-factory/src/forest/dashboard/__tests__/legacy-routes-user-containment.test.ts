/**
 * Legacy Routes User Containment Regression Tests
 *
 * Verifies that regular customers (role='user') are redirected away from
 * out-of-flow legacy pages to the canonical Affiliate Video routes
 * (/[locale]/video-studio or /[locale]/dashboard), while platform admins
 * and Pilot-invite-only first-value users retain access.
 *
 * @module forest/dashboard/__tests__/legacy-routes-user-containment
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

class RedirectError extends Error {
  readonly target: string;
  constructor(target: string) {
    super(`NEXT_REDIRECT:${target}`);
    this.target = target;
  }
}

const mockRedirect = vi.fn((url: string): never => {
  throw new RedirectError(url);
});
const mockHeaders = vi.fn(async () => new Headers({ 'x-next-intl-locale': 'vi' }));
const mockGetCurrentUser = vi.fn();
const mockIsUserAdminWithRole = vi.fn();
const mockIsPilotInviteOnlyEnabled = vi.fn(() => false);
const mockGetD1 = vi.fn(async () => null);

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('next/headers', () => ({
  headers: () => mockHeaders(),
  cookies: vi.fn(async () => ({ get: () => undefined })),
}));

vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/seed/auth/is-user-admin', () => ({
  isUserAdminWithRole: (...args: unknown[]) => mockIsUserAdminWithRole(...args),
}));

vi.mock('@/seed/pilot/pilot-access-policy', () => ({
  isPilotInviteOnlyEnabled: () => mockIsPilotInviteOnlyEnabled(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: () => mockGetD1(),
  createServerClient: vi.fn(() => ({})),
}));

vi.mock('@/seed/db/get-d1', () => ({
  getD1: () => mockGetD1(),
}));

vi.mock('@/seed/config/flags', () => ({
  isVnPaymentRailsEnabled: () => false,
}));

vi.mock('@/components/first-value/first-value-journey-client', () => ({
  FirstValueJourneyClient: () => null,
}));
vi.mock('@/components/stitch/v2/u05/u05-screen-switch', () => ({
  U05ScreenSwitch: () => null,
}));
vi.mock('@/components/studio-kit/engine-workbench', () => ({
  EngineWorkbench: () => null,
}));
vi.mock('@/app/[locale]/dashboard/setup/whatsapp-templates/WhatsAppTemplatesClient', () => ({
  WhatsAppTemplatesClient: () => null,
}));
vi.mock('@/app/[locale]/(app)/creator/studio/creator-studio-client', () => ({
  CreatorStudioClient: () => null,
}));
vi.mock('@/app/[locale]/sop-marketplace/page', () => ({
  default: async () => null,
  generateMetadata: async () => ({}),
}));

import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';
import DashboardNicheStudioRoute from '@/app/[locale]/dashboard/niche-studio/page';
import FirstValueDashboardPage from '@/app/[locale]/dashboard/first-value/page';
import ImageStudioPage from '@/app/[locale]/dashboard/image-studio/page';
import CreatorStudioPage from '@/app/[locale]/(app)/creator/studio/page';
import DashboardEnginesPage from '@/app/[locale]/dashboard/engines/page';
import MissionsPage from '@/app/[locale]/dashboard/missions/page';
import NewMissionPage from '@/app/[locale]/dashboard/missions/new/page';
import DashboardSOPMarketplacePage from '@/app/[locale]/dashboard/sop-marketplace/page';
import SopsListPage from '@/app/[locale]/dashboard/sops/page';
import SOPCreatorPage from '@/app/[locale]/dashboard/sop-creator/page';
import CreativeEconomyPage from '@/app/[locale]/dashboard/creative-economy/page';
import ChallengesPage from '@/app/[locale]/dashboard/challenges/page';
import RepurposeWorkflowPage from '@/app/[locale]/dashboard/repurpose/page';
import ViralExpansionPage from '@/app/[locale]/dashboard/viral-expansion/page';
import SocialPublisherPage from '@/app/[locale]/dashboard/social-publisher/page';
import RealityLoopPage from '@/app/[locale]/dashboard/reality-loop/page';
import ControlDeckRoute from '@/app/[locale]/dashboard/control-deck/page';
import WhatsAppTemplatesPage from '@/app/[locale]/dashboard/setup/whatsapp-templates/page';

const REGULAR_CUSTOMER = { id: 'user-alex', email: 'alexnguyen2304@gmail.com', role: 'user' };
const ADMIN_USER = { id: 'user-admin', email: 'admin@sophia.ai', role: 'admin' };

async function expectRedirectTarget(fn: () => Promise<unknown>, expectedTarget: string) {
  try {
    await fn();
    expect.unreachable(`Expected redirect to ${expectedTarget}`);
  } catch (err) {
    expect(err).toBeInstanceOf(RedirectError);
    expect((err as RedirectError).target).toBe(expectedTarget);
  }
}

describe('legacy routes user containment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaders.mockResolvedValue(new Headers({ 'x-next-intl-locale': 'vi' }));
    mockGetCurrentUser.mockResolvedValue(REGULAR_CUSTOMER);
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: false, dbRole: 'user' });
    mockIsPilotInviteOnlyEnabled.mockReturnValue(false);
    mockGetD1.mockResolvedValue(null);
  });

  it('redirects unauthenticated callers to localized login with optional next param', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    await expectRedirectTarget(
      () =>
        requireAdminOrRedirect({
          locale: 'en',
          customerRedirectPath: '/dashboard',
          loginNextPath: '/dashboard/control-deck',
        }),
      '/en/login?next=%2Fen%2Fdashboard%2Fcontrol-deck',
    );
  });

  it('redirects niche-studio to canonical /video-studio and preserves offerId & campaignId', async () => {
    await expectRedirectTarget(
      () =>
        DashboardNicheStudioRoute({
          params: Promise.resolve({ locale: 'vi' }),
          searchParams: Promise.resolve({ offerId: 'offer-42', campaignId: 'camp-7' }),
        }),
      '/vi/video-studio?offerId=offer-42&campaignId=camp-7',
    );

    await expectRedirectTarget(
      () =>
        DashboardNicheStudioRoute({
          params: Promise.resolve({ locale: 'en' }),
        }),
      '/en/video-studio',
    );
  });

  it('redirects regular users from first-value to /video-studio when Pilot mode is off, but preserves Pilot & admin access', async () => {
    await expectRedirectTarget(
      () => FirstValueDashboardPage({ params: Promise.resolve({ locale: 'vi' }) }),
      '/vi/video-studio',
    );

    mockIsPilotInviteOnlyEnabled.mockReturnValueOnce(true);
    const pilotResult = await FirstValueDashboardPage({
      params: Promise.resolve({ locale: 'vi' }),
    });
    expect(pilotResult).toBeDefined();

    mockGetCurrentUser.mockResolvedValueOnce(ADMIN_USER);
    mockIsUserAdminWithRole.mockResolvedValueOnce({ isAdmin: true, dbRole: 'admin' });
    const adminResult = await FirstValueDashboardPage({
      params: Promise.resolve({ locale: 'en' }),
    });
    expect(adminResult).toBeDefined();
  });

  it('redirects regular customers from duplicate studio routes to /[locale]/video-studio', async () => {
    await expectRedirectTarget(
      () => ImageStudioPage({ params: Promise.resolve({ locale: 'vi' }) }),
      '/vi/video-studio',
    );
    await expectRedirectTarget(
      () => CreatorStudioPage({ params: Promise.resolve({ locale: 'en' }) }),
      '/en/video-studio',
    );
    await expectRedirectTarget(
      () => NewMissionPage({ params: Promise.resolve({ locale: 'vi' }) }),
      '/vi/video-studio',
    );
  });

  it('redirects regular customers from all legacy non-video routes to /[locale]/dashboard', async () => {
    const legacyDashboardInvokers: Array<[string, () => Promise<unknown>]> = [
      ['engines', () => DashboardEnginesPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['missions', () => MissionsPage({ params: Promise.resolve({ locale: 'vi' }) })],
      [
        'sop-marketplace',
        () =>
          DashboardSOPMarketplacePage({
            params: Promise.resolve({ locale: 'vi' }),
            searchParams: Promise.resolve({}),
          }),
      ],
      ['sops', () => SopsListPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['sop-creator', () => SOPCreatorPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['creative-economy', () => CreativeEconomyPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['challenges', () => ChallengesPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['repurpose', () => RepurposeWorkflowPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['viral-expansion', () => ViralExpansionPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['social-publisher', () => SocialPublisherPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['reality-loop', () => RealityLoopPage({ params: Promise.resolve({ locale: 'vi' }) })],
      ['control-deck', () => ControlDeckRoute({ params: Promise.resolve({ locale: 'vi' }) })],
      [
        'setup/whatsapp-templates',
        () => WhatsAppTemplatesPage({ params: Promise.resolve({ locale: 'vi' }) }),
      ],
    ];

    for (const [name, invoke] of legacyDashboardInvokers) {
      await expectRedirectTarget(invoke, '/vi/dashboard');
      expect(mockRedirect, name).toHaveBeenLastCalledWith('/vi/dashboard');
    }
  });

  it('allows platform admins through legacy pages', async () => {
    mockGetCurrentUser.mockResolvedValue(ADMIN_USER);
    mockIsUserAdminWithRole.mockResolvedValue({ isAdmin: true, dbRole: 'admin' });

    expect(
      await DashboardEnginesPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).toBeDefined();
    expect(
      await WhatsAppTemplatesPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).toBeDefined();
    expect(
      await CreatorStudioPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).toBeDefined();
  });

  it('keeps all legacy route files and image-preview-body.tsx on disk for parity guards', () => {
    const requiredFiles = [
      'src/app/[locale]/dashboard/niche-studio/page.tsx',
      'src/app/[locale]/dashboard/first-value/page.tsx',
      'src/app/[locale]/dashboard/engines/page.tsx',
      'src/app/[locale]/dashboard/missions/page.tsx',
      'src/app/[locale]/dashboard/missions/new/page.tsx',
      'src/app/[locale]/dashboard/image-studio/page.tsx',
      'src/app/[locale]/dashboard/image-studio/image-preview-body.tsx',
      'src/app/[locale]/dashboard/sop-marketplace/page.tsx',
      'src/app/[locale]/dashboard/sops/page.tsx',
      'src/app/[locale]/dashboard/sop-creator/page.tsx',
      'src/app/[locale]/dashboard/creative-economy/page.tsx',
      'src/app/[locale]/dashboard/challenges/page.tsx',
      'src/app/[locale]/dashboard/repurpose/page.tsx',
      'src/app/[locale]/dashboard/viral-expansion/page.tsx',
      'src/app/[locale]/dashboard/social-publisher/page.tsx',
      'src/app/[locale]/dashboard/reality-loop/page.tsx',
      'src/app/[locale]/dashboard/control-deck/page.tsx',
      'src/app/[locale]/dashboard/setup/whatsapp-templates/page.tsx',
      'src/app/[locale]/(app)/creator/studio/page.tsx',
    ];
    for (const rel of requiredFiles) {
      expect(existsSync(join(process.cwd(), rel)), rel).toBe(true);
    }
  });
});
