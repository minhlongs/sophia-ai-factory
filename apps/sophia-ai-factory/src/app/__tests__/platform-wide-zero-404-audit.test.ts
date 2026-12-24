/**
 * Platform-Wide Zero-404 Audit Suite
 *
 * Permanent regression gate verifying:
 * 1. All 51 NICHE_SLUGS resolve cleanly via resolveNicheContent (VI & EN) with $0.00
 *    deterministic fallback when D1 and KV/LLM fail, while unknown slugs still reject.
 * 2. Every href in both AdminSidebar components resolves to an actual src/app page.tsx.
 * 3. Legacy /dashboard/onboarding redirect page and /api/setup/skip route forward to live routes.
 * 4. Email templates, M10 privacy contract, Cmd+K static pages, CrossSellBanner,
 *    ActivityTable, PromoCtaSection, SopCard, Workflows, AuditHistoryTable, and Agency cards
 *    contain zero dead 404 or customer-bouncing routes.
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { NextRequest } from 'next/server';

const {
  mockGetBySlug,
  mockGenerateLandingPageContent,
  mockRedirect,
  mockRouterPush,
  mockGetCurrentUser,
  mockListUserApiKeyProviders,
  mockCheckLimit,
  mockSignOut,
  mockCheckCreatorAccess,
  mockRequireAdminOrRedirect,
} = vi.hoisted(() => ({
  mockGetBySlug: vi.fn(),
  mockGenerateLandingPageContent: vi.fn(),
  mockRedirect: vi.fn((target: string) => {
    throw new Error(`NEXT_REDIRECT:${target}`);
  }),
  mockRouterPush: vi.fn(),
  mockGetCurrentUser: vi.fn(),
  mockListUserApiKeyProviders: vi.fn(),
  mockCheckLimit: vi.fn((..._args: unknown[]) => ({
    allowed: true,
    remaining: 19,
    resetAt: Date.now() + 60_000,
  })),
  mockSignOut: vi.fn(async () => ({})),
  mockCheckCreatorAccess: vi.fn(async () => ({
    userId: null,
    hasAccess: false,
    marketplaceAvailable: true,
  })),
  mockRequireAdminOrRedirect: vi.fn(async () => undefined),
}));

vi.mock('next/navigation', () => ({
  redirect: (target: string) => mockRedirect(target),
  usePathname: () => '/admin',
  useRouter: () => ({ push: mockRouterPush, replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/seed/db/repositories/landing-pages-repo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/db/repositories/landing-pages-repo')>();
  return {
    ...actual,
    getBySlug: (...args: unknown[]) => mockGetBySlug(...args),
  };
});

vi.mock('@/tree/landing/llm-fallback-generator', () => ({
  generateLandingPageContent: (...args: unknown[]) => mockGenerateLandingPageContent(...args),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  listUserApiKeyProviders: (...args: unknown[]) => mockListUserApiKeyProviders(...args),
}));

vi.mock('@/forest/middleware/rate-limiter', () => ({
  globalRateLimiter: {
    checkLimit: (...args: unknown[]) => mockCheckLimit(...args),
  },
  createRateLimitResponse: vi.fn(() => new Response('rate-limited', { status: 429 })),
}));

vi.mock('@/seed/auth/better-auth-client', () => ({
  authClient: {
    signOut: () => mockSignOut(),
  },
}));

vi.mock('@/app/(app)/dashboard/sop-creator/ServerGate', () => ({
  checkCreatorAccess: () => mockCheckCreatorAccess(),
}));

vi.mock('@/app/[locale]/dashboard/_lib/require-admin-or-redirect', () => ({
  requireAdminOrRedirect: () => mockRequireAdminOrRedirect(),
}));

vi.mock('@/components/stitch/v2/u01/u01-screen-switch', () => ({
  U01ScreenSwitch: ({ redirectTo }: { redirectTo?: string }) =>
    React.createElement('div', { 'data-testid': 'u01', 'data-redirect': redirectTo ?? '' }),
}));

vi.mock('@/seed/email/cloudflare-email-client', () => ({
  isCloudflareEmailConfigured: vi.fn(async () => true),
}));

import { NICHE_SLUGS } from '@/seed/config/niche-list';
import { resolveNicheContent } from '@/components/landing/niche-page/content-resolver';
import { AdminSidebar, ADMIN_SIDEBAR_NAVIGATION } from '@/forest/admin/admin-sidebar';
import DashboardOnboardingRedirectPage from '@/app/[locale]/dashboard/onboarding/page';
import LocaleSignupRoute from '@/app/[locale]/signup/page';
import SOPCreatorPage from '@/app/[locale]/dashboard/sop-creator/page';
import ApplyPage from '@/app/[locale]/dashboard/sop-creator/apply/page';
import NewListingPage from '@/app/[locale]/dashboard/sop-creator/new/page';
import SOPCreatorListingPage from '@/app/[locale]/dashboard/sop-creator/[id]/page';
import { GET as setupSkipGet } from '@/app/api/setup/skip/route';
import { buildWelcomeHtml } from '@/seed/auth/server/plugin-configs';
import { renderPostPurchaseNudge } from '@/tree/email/templates/post-purchase-nudge';
import { renderPostPurchaseWelcome } from '@/tree/email/templates/post-purchase-welcome';
import { buildM10Content } from '@/components/stitch/v2/m10/m10-contract';
import { STATIC_PAGES } from '@/forest/components/cmd-k/cmd-k-action-builder';
import { CrossSellBanner } from '@/forest/components/dashboard/cross-sell-banner';
import { DashboardActivityTable } from '@/forest/dashboard/activity-table/activity-table-view';
import { PromoCtaSection } from '@/forest/solutions/interactive-sections/promo-cta-section';
import { SopCard } from '@/forest/components/sop/sop-card';
import { ListingActionsClient } from '@/app/(app)/dashboard/sop-creator/[id]/modules/listing-actions-client';
import { CreateWorkflowForm } from '@/forest/components/workflows/create-workflow-form';
import { WorkflowList } from '@/forest/components/workflows/workflow-list';
import { AuditHistoryTable } from '@/forest/components/audit/audit-history-table';
import { CampaignRevenueCards } from '@/forest/agency/admin-portal/campaign-revenue-cards';

const APP_ROOT = path.resolve(process.cwd(), 'src/app');

function collectLiveAppRoutes(dir: string, segments: string[] = []): Set<string> {
  const routes = new Set<string>();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'api') continue;
      const nextSegments =
        entry.name === '[locale]' || (entry.name.startsWith('(') && entry.name.endsWith(')'))
          ? segments
          : [...segments, entry.name];
      for (const route of collectLiveAppRoutes(full, nextSegments)) {
        routes.add(route);
      }
    } else if (entry.name === 'page.tsx') {
      routes.add(`/${segments.join('/')}`.replace(/\/+/g, '/'));
    }
  }
  return routes;
}

describe('Platform-Wide Zero-404 Audit Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('resolves all 51 NICHE_SLUGS in both VI and EN via $0.00 fallback when D1 and KV miss, and rejects unknown slugs', async () => {
    mockGetBySlug.mockResolvedValue(null);
    mockGenerateLandingPageContent.mockRejectedValue(
      new Error('No OpenRouter API key available for unauthenticated landing page'),
    );

    expect(NICHE_SLUGS.length).toBe(51);

    for (const slug of NICHE_SLUGS) {
      const viContent = await resolveNicheContent(slug, true);
      expect(viContent).not.toBeNull();
      expect(viContent!.heroTitle).toContain('FAL_KEY');
      expect(viContent!.features).toHaveLength(3);
      expect(viContent!.faq).toHaveLength(3);
      expect(viContent!.nicheLabel).toContain('/');

      const enContent = await resolveNicheContent(slug, false);
      expect(enContent).not.toBeNull();
      expect(enContent!.heroTitle).toContain('FAL_KEY');
      expect(enContent!.features).toHaveLength(3);
      expect(enContent!.faq).toHaveLength(3);
    }

    await expect(resolveNicheContent('invalid-niche-xyz', true)).resolves.toBeNull();

    // Verify KV-cached / generated path for both known and custom slugs in VI & EN
    const cachedPayload = {
      heroTitleVi: 'Cached VI',
      heroTitleEn: 'Cached EN',
      heroSubVi: 'Sub VI',
      heroSubEn: 'Sub EN',
      features: [{ icon: 'zap', title_vi: 'F VI', title_en: 'F EN', desc_vi: 'D VI', desc_en: 'D EN' }],
      faq: [{ question_vi: 'Q VI', question_en: 'Q EN', answer_vi: 'A VI', answer_en: 'A EN' }],
    };
    mockGenerateLandingPageContent.mockResolvedValueOnce(cachedPayload);
    const kvVi = await resolveNicheContent('saas', true);
    expect(kvVi).not.toBeNull();
    expect(kvVi!.heroTitle).toBe('Cached VI');
    expect(kvVi!.nicheLabel).toContain('SaaS');

    mockGenerateLandingPageContent.mockResolvedValueOnce(cachedPayload);
    const kvEn = await resolveNicheContent('custom-slug', false);
    expect(kvEn).not.toBeNull();
    expect(kvEn!.heroTitle).toBe('Cached EN');
    expect(kvEn!.nicheLabel).toBe('custom slug');
  });

  it('maps every href in both AdminSidebar components to an existing src/app/**/page.tsx route', async () => {
    const liveRoutes = collectLiveAppRoutes(APP_ROOT);

    for (const item of ADMIN_SIDEBAR_NAVIGATION) {
      expect(liveRoutes.has(item.href), `Missing route for forest AdminSidebar: ${item.href}`).toBe(
        true,
      );
    }

    const appSidebarSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/app/components/admin/admin-sidebar.tsx'),
      'utf8',
    );
    const appSidebarHrefs = [...appSidebarSrc.matchAll(/href:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(appSidebarHrefs.length).toBeGreaterThan(0);
    for (const href of appSidebarHrefs) {
      expect(liveRoutes.has(href), `Missing route for app AdminSidebar: ${href}`).toBe(true);
    }

    const { container } = render(React.createElement(AdminSidebar));
    const renderedHrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(renderedHrefs).not.toContain('/admin/analytics/usage');
    expect(renderedHrefs).not.toContain('/admin/promo-codes');
    expect(renderedHrefs).not.toContain('/admin/licenses');
    expect(renderedHrefs).not.toContain('/admin/payouts');
    expect(renderedHrefs).not.toContain('/admin/features');
    expect(renderedHrefs).not.toContain('/admin/affiliates');
    expect(renderedHrefs).not.toContain('/admin/settings');

    // Trigger Logout button to verify authClient.signOut() is invoked
    const logoutBtn = container.querySelector('button');
    expect(logoutBtn).not.toBeNull();
    fireEvent.click(logoutBtn!);
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  });

  it('redirects /[locale]/dashboard/onboarding and /api/setup/skip to live routes (zero 404)', async () => {
    await expect(
      DashboardOnboardingRedirectPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/setup');

    await expect(
      DashboardOnboardingRedirectPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/setup');

    // Unauthenticated skip -> /vi/login?next=/vi/dashboard
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const unauthRes = await setupSkipGet(new NextRequest('https://aff.mekongmind.com/api/setup/skip'));
    expect(unauthRes.headers.get('location')).toBe(
      'https://aff.mekongmind.com/vi/login?next=/vi/dashboard',
    );

    // Lookup failure -> /vi/dashboard?error=lookup
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1234567890ab' });
    mockListUserApiKeyProviders.mockRejectedValueOnce(new Error('D1 down'));
    const errRes = await setupSkipGet(new NextRequest('https://aff.mekongmind.com/api/setup/skip'));
    expect(errRes.headers.get('location')).toBe(
      'https://aff.mekongmind.com/vi/dashboard?error=lookup',
    );

    // Missing LLM key -> /vi/setup
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1234567890ab' });
    mockListUserApiKeyProviders.mockResolvedValueOnce([]);
    const noKeyRes = await setupSkipGet(new NextRequest('https://aff.mekongmind.com/api/setup/skip'));
    expect(noKeyRes.headers.get('location')).toBe('https://aff.mekongmind.com/vi/setup');

    // Has LLM key -> /vi/dashboard
    mockGetCurrentUser.mockResolvedValueOnce({ id: 'user_1234567890ab' });
    mockListUserApiKeyProviders.mockResolvedValueOnce(['openrouter']);
    const okRes = await setupSkipGet(new NextRequest('https://aff.mekongmind.com/api/setup/skip'));
    expect(okRes.headers.get('location')).toBe('https://aff.mekongmind.com/vi/dashboard');
  });

  it('eliminates /dashboard/onboarding from auth/email templates and /dashboard/first-value from M10 & Cmd+K', () => {
    const welcomeHtml = buildWelcomeHtml('alex@example.com', 'https://aff.mekongmind.com');
    expect(welcomeHtml).toContain('https://aff.mekongmind.com/setup');
    expect(welcomeHtml).not.toContain('/dashboard/onboarding');

    const nudgeVi = renderPostPurchaseNudge({ ownerFullName: 'Alex', locale: 'vi' });
    expect(nudgeVi.html).toContain('/vi/setup');
    expect(nudgeVi.html).not.toContain('/dashboard/onboarding');
    const nudgeEn = renderPostPurchaseNudge({ ownerFullName: 'Alex', locale: 'en' });
    expect(nudgeEn.html).toContain('/en/setup');

    const welcomeEn = renderPostPurchaseWelcome({
      ownerFullName: 'Alex',
      tier: 'MASTER',
      locale: 'en',
    });
    expect(welcomeEn.html).toContain('/en/setup');
    expect(welcomeEn.html).not.toContain('/dashboard/onboarding');
    const welcomeVi = renderPostPurchaseWelcome({
      ownerFullName: 'Alex',
      tier: 'MASTER',
      locale: 'vi',
    });
    expect(welcomeVi.html).toContain('/vi/setup');

    const m10 = buildM10Content('vi');
    expect(m10.backToSophiaHref).toBe('/dashboard');
    expect(m10.supportDeletionHref).toBe('/dashboard/settings?tab=account');

    const cmdKHrefs = STATIC_PAGES.map((p) => p.href);
    expect(cmdKHrefs).toContain('/setup');
    expect(cmdKHrefs).not.toContain('/setup-wizard');
  });

  it('renders canonical live links in CrossSellBanner, ActivityTable, PromoCta, SopCard, ListingActions, Workflows, AuditHistory, and Agency cards', async () => {
    // CrossSellBanner (raas + video)
    const { container: raasC, unmount: u1 } = render(
      React.createElement(CrossSellBanner, { variant: 'raas' }),
    );
    await waitFor(() => expect(raasC.querySelector('a')?.getAttribute('href')).toBe('/pricing'));
    u1();

    const { container: vidC, unmount: u2 } = render(
      React.createElement(CrossSellBanner, { variant: 'video' }),
    );
    await waitFor(() => expect(vidC.querySelector('a')?.getAttribute('href')).toBe('/video-studio'));
    u2();

    // DashboardActivityTable + ActivityRow
    const { container: actC, unmount: u3 } = render(
      React.createElement(DashboardActivityTable, {
        activities: [
          {
            id: 'act-1',
            date: '2026-12-22',
            title: 'Render #1',
            type: 'mission',
            status: 'completed',
          },
        ],
      }),
    );
    const actHrefs = [...actC.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(actHrefs).toContain('/dashboard/campaigns');
    expect(actHrefs).not.toContain('/dashboard/missions');
    u3();

    // PromoCtaSection
    const { container: promoC, unmount: u4 } = render(
      React.createElement(PromoCtaSection, {
        industry: { slug: 'saas', nameVi: 'SaaS', nameEn: 'SaaS' } as never,
        isVi: true,
      }),
    );
    expect(promoC.querySelector('a')?.getAttribute('href')).toBe('/signup?next=/video-studio');
    u4();

    // SopCard
    const { container: sopC, unmount: u5 } = render(
      React.createElement(SopCard, {
        template: {
          id: 't1',
          slug: 'auto-kol',
          name_vi: 'KOL Tự Động',
          name_en: 'Auto KOL',
          description_vi: 'Desc VI',
          description_en: 'Desc EN',
          category: 'video',
          credits_per_run: 5,
          setup_time_minutes: 3,
          is_featured: 1,
        } as never,
        locale: 'vi',
        alreadyInstalled: false,
        onInstallClick: vi.fn(),
      }),
    );
    expect(sopC.querySelector('a')?.getAttribute('href')).toBe('/dashboard/sop-marketplace');
    u5();

    // ListingActionsClient
    const { container: listC, unmount: u6 } = render(
      React.createElement(ListingActionsClient, {
        listingId: 'lst-1',
        locale: 'vi',
        status: 'draft',
        labels: {
          edit: 'Edit',
          submitForReview: 'Submit',
          underReview: 'Pending',
          archive: 'Archive',
          archived: 'Archived',
          viewInMarketplace: 'Marketplace',
        },
      }),
    );
    const listHrefs = [...listC.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(listHrefs).toContain('/vi/dashboard/sop-creator/lst-1');
    expect(listHrefs).toContain('/vi/dashboard/sop-marketplace');
    expect(listHrefs.some((h) => h?.endsWith('/edit'))).toBe(false);
    u6();

    // WorkflowList
    const { container: wfC, unmount: u7 } = render(
      React.createElement(WorkflowList, {
        workflows: [
          {
            id: 'wf-12345678',
            prompt: 'Build affiliate video',
            status: 'running',
            created_at: new Date().toISOString(),
          },
        ],
        locale: 'en',
      }),
    );
    expect(wfC.querySelector('a')?.getAttribute('href')).toBe('/dashboard/campaigns');
    u7();

    // CreateWorkflowForm submit redirects to /dashboard/campaigns
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ workflow_id: 'wf-99' }),
    }) as typeof fetch;
    const { container: formC, unmount: u8 } = render(
      React.createElement(CreateWorkflowForm, { locale: 'en' }),
    );
    const textarea = formC.querySelector('textarea')!;
    fireEvent.change(textarea, { target: { value: 'Create affiliate short video workflow' } });
    fireEvent.submit(formC.querySelector('form')!);
    await waitFor(() => expect(mockRouterPush).toHaveBeenCalledWith('/dashboard/campaigns'));
    global.fetch = originalFetch;
    u8();

    // AuditHistoryTable
    const { container: audC, unmount: u9 } = render(
      React.createElement(AuditHistoryTable, {
        runs: [
          {
            id: 'run-1',
            triggered_by_user_id: 'u-1',
            started_at: 1_700_000_000,
            completed_at: 1_700_000_060,
            total_score: 95,
            total_checks: 10,
            passed: 9,
            warned: 1,
            failed: 0,
          },
        ],
      }),
    );
    expect(audC.querySelector('a')?.getAttribute('href')).toBe('/admin/audit-vault');
    u9();

    // CampaignRevenueCards
    const { container: revC } = render(
      React.createElement(CampaignRevenueCards, {
        campaigns: [
          {
            id: 'camp-1',
            title: 'Launch',
            status: 'active',
            clientName: 'Acme',
            rendersCount: 4,
            mcuConsumed: 12,
          } as never,
        ],
        revenues: [],
        locale: 'vi',
        isVi: true,
      }),
    );
    expect(revC.querySelector('a')?.getAttribute('href')).toBe('/vi/agency');
  });

  it('routes non-pilot /signup to /video-studio and unauthenticated sop-creator pages to /[locale]/login', async () => {
    const prevPilot = process.env.PILOT_INVITE_ONLY;
    try {
      process.env.PILOT_INVITE_ONLY = 'false';
      const stdSignup = await LocaleSignupRoute({ searchParams: Promise.resolve({}) });
      const { container: c1, unmount: u1 } = render(stdSignup);
      expect(c1.querySelector('[data-testid="u01"]')?.getAttribute('data-redirect')).toBe(
        '/video-studio',
      );
      u1();

      process.env.PILOT_INVITE_ONLY = 'true';
      const pilotSignup = await LocaleSignupRoute({ searchParams: Promise.resolve({}) });
      const { container: c2, unmount: u2 } = render(pilotSignup);
      expect(c2.querySelector('[data-testid="u01"]')?.getAttribute('data-redirect')).toBe(
        '/dashboard/first-value',
      );
      u2();
    } finally {
      process.env.PILOT_INVITE_ONLY = prevPilot;
    }

    await expect(
      SOPCreatorPage({ params: Promise.resolve({ locale: 'vi' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/login?redirect=/dashboard/sop-creator');

    await expect(
      ApplyPage({
        params: Promise.resolve({ locale: 'vi' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/login?redirect=/dashboard/sop-creator/apply');

    await expect(
      NewListingPage({ params: Promise.resolve({ locale: 'en' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/en/login?redirect=/dashboard/sop-creator/new');

    await expect(
      SOPCreatorListingPage({ params: Promise.resolve({ locale: 'vi', id: 'lst-42' }) }),
    ).rejects.toThrow('NEXT_REDIRECT:/vi/login?redirect=/dashboard/sop-creator/lst-42');
  });
});
