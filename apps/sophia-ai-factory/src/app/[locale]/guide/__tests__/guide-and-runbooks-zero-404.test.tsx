/**
 * Permanent filesystem-backed Zero-404 Regression Gate for:
 * - Public Guide (/vi/guide, /en/guide, GuideQuickstart2026, M09ScreenSwitch)
 * - Post-Login Guides & SOPs (RunbookSovereignStatusStrip, RunbookSidebar,
 *   RunbookPaginationFooter, MarkdownRenderer across all 10 bilingual SOPs)
 * - Legacy route middleware redirects (handleLocaleRedirects)
 * - Settings Storage redirect (/dashboard/settings/storage -> ?tab=storage)
 */

import React from 'react';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it, vi, afterEach, beforeAll } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { NextRequest } from 'next/server';

const mockRedirect = vi.fn();
const mockSetRequestLocale = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (...args: unknown[]) => mockRedirect(...args),
  usePathname: () => '/vi/guide',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next-intl/server', () => ({
  setRequestLocale: (...args: unknown[]) => mockSetRequestLocale(...args),
  getTranslations: async () => (key: string) => key,
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'vi',
  useTranslations: () => (key: string) => key,
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() }),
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
    <a href={href} data-locale-link="true" {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/guide',
}));

import { GuideQuickstart2026 } from '../guide-quickstart-2026';
import GuidePage, { generateMetadata, generateStaticParams } from '../page';
import { M09ScreenSwitch } from '@/components/stitch/v2/m09/m09-screen-switch';
import DashboardSettingsStorageRoute from '../../dashboard/settings/storage/page';
import { RunbookSovereignStatusStrip } from '@/forest/components/runbooks/runbook-sovereign-status-strip';
import { RunbookSidebar } from '@/forest/components/runbooks/reader/runbook-sidebar';
import { RunbookPaginationFooter } from '@/forest/components/runbooks/reader/runbook-reader-helpers';
import { MarkdownRenderer } from '@/forest/components/runbooks/reader/markdown-renderer';
import { RUNBOOK_CATALOG } from '@/tree/handover/runbook';
import { handleLocaleRedirects, REDIRECTS } from '@/middleware/routing-helpers';
import { QuotaWarningBanner } from '@/forest/components/quota/quota-warning-banner';
import { DunningStatusBanner } from '@/forest/components/billing/dunning-status-banner';
import { InstallationListTable } from '@/forest/components/sop/installation-list-table';
import { InstallationRunsTab } from '@/forest/components/sop/installation-runs-tab';
import { SopRunTimeline } from '@/forest/components/sop/sop-run-timeline';
import { HandoverOnboardingBanner } from '@/forest/components/dashboard/handover-onboarding-banner';
import { PlanUpgradeWidget } from '@/forest/components/dashboard/plan-upgrade-widget';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

const APP_DIR = join(process.cwd(), 'src/app');

interface RoutePattern {
  readonly raw: string;
  readonly regex: RegExp;
}

function collectAppRoutes(dir: string, out: RoutePattern[] = []): RoutePattern[] {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      collectAppRoutes(fullPath, out);
      continue;
    }
    if (entry !== 'page.tsx' && entry !== 'page.ts' && entry !== 'route.ts') continue;
    const relDir = relative(APP_DIR, dir);
    const segments = relDir
      .split('/')
      .filter((seg) => seg.length > 0 && seg !== '[locale]' && !(seg.startsWith('(') && seg.endsWith(')')));
    if (segments.some((seg) => seg.startsWith('[...'))) continue;

    const routeStr = '/' + segments.join('/');
    const regexStr =
      '^' +
      (segments.length === 0
        ? '\\/'
        : segments
            .map((seg) => (seg.startsWith('[') && seg.endsWith(']') ? '\\/[^/]+' : `\\/${seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
            .join('')) +
      '$';
    out.push({ raw: routeStr, regex: new RegExp(regexStr) });
  }
  return out;
}

const VALID_APP_ROUTES = collectAppRoutes(APP_DIR);

function isValidInternalHref(href: string): boolean {
  if (!href) return false;
  if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('http://') || href.startsWith('https://')) {
    return true;
  }
  const [rawPath] = href.split(/[?#]/);
  const normalized = rawPath.replace(/^\/(?:vi|en)(?=\/|$)/, '') || '/';
  if (REDIRECTS[normalized]) return true;
  return VALID_APP_ROUTES.some((pattern) => pattern.regex.test(normalized));
}

function assertAllLinksResolve(container: HTMLElement, contextLabel: string): string[] {
  const anchors = Array.from(container.querySelectorAll('a[href]'));
  const hrefs = anchors.map((a) => a.getAttribute('href') ?? '');
  const doublePrefixed = anchors
    .filter((a) => a.getAttribute('data-locale-link') === 'true')
    .map((a) => a.getAttribute('href') ?? '')
    .filter((href) => /^\/(?:vi|en)(?:\/|$)/.test(href));
  expect(doublePrefixed, `${contextLabel} has double-prefixed locale Link(s): ${doublePrefixed.join(', ')}`).toEqual([]);
  const broken = hrefs.filter((href) => !isValidInternalHref(href));
  expect(broken, `${contextLabel} has broken 404 href(s): ${broken.join(', ')}`).toEqual([]);
  return hrefs;
}

afterEach(() => {
  cleanup();
  mockRedirect.mockReset();
  mockSetRequestLocale.mockReset();
});

describe('Guide & Runbooks Zero-404 Regression Gate', () => {
  it('verifies every rendered link in GuideQuickstart2026 & M09ScreenSwitch (vi & en) resolves without 404', () => {
    for (const locale of ['vi', 'en'] as const) {
      const { container: qsContainer } = render(<GuideQuickstart2026 locale={locale} />);
      const qsHrefs = assertAllLinksResolve(qsContainer, `GuideQuickstart2026(${locale})`);
      expect(qsHrefs).not.toContain('/dashboard/personas');
      expect(qsHrefs).toContain('/video-studio');
      expect(qsHrefs).toContain('/dashboard/settings?tab=apiKeys');
      expect(qsHrefs).toContain('/dashboard/settings?tab=storage');
      expect(qsHrefs).toContain('/dashboard/settings?tab=connections');
      cleanup();

      const { container: m09Container } = render(
        <M09ScreenSwitch
          locale={locale}
          eyebrow="Guide"
          interactiveGuideSlot={<GuideQuickstart2026 locale={locale} />}
          aeoSlot={<div />}
        />,
      );
      assertAllLinksResolve(m09Container, `M09ScreenSwitch(${locale})`);
      cleanup();
    }
  });

  it('calls setRequestLocale in GuidePage and exports static params for vi and en', async () => {
    expect(generateStaticParams()).toEqual([{ locale: 'vi' }, { locale: 'en' }]);

    await generateMetadata({ params: Promise.resolve({ locale: 'en' }) });
    expect(mockSetRequestLocale).toHaveBeenCalledWith('en');

    mockSetRequestLocale.mockReset();
    await GuidePage({ params: Promise.resolve({ locale: 'en' }) });
    expect(mockSetRequestLocale).toHaveBeenCalledWith('en');
  });

  it('redirects /dashboard/settings/storage cleanly to /[locale]/dashboard/settings?tab=storage', async () => {
    await DashboardSettingsStorageRoute({ params: Promise.resolve({ locale: 'vi' }) });
    expect(mockRedirect).toHaveBeenCalledWith('/vi/dashboard/settings?tab=storage');

    await DashboardSettingsStorageRoute({ params: Promise.resolve({ locale: 'en' }) });
    expect(mockRedirect).toHaveBeenCalledWith('/en/dashboard/settings?tab=storage');
  });

  it('verifies RunbookSovereignStatusStrip, RunbookSidebar, and RunbookPaginationFooter use locale-aware Links and zero 404s', () => {
    for (const isVi of [true, false]) {
      const { container } = render(
        <RunbookSovereignStatusStrip isVi={isVi} installedSopCount={10} readinessScore={100} />,
      );
      const hrefs = assertAllLinksResolve(container, `RunbookSovereignStatusStrip(isVi=${isVi})`);
      expect(hrefs).toContain('/dashboard/handover');
      expect(hrefs).toContain('/video-studio');
      expect(hrefs).toContain('/guide');
      expect(hrefs).not.toContain('/dashboard/sops');
      cleanup();
    }

    const { container: sidebarContainer } = render(
      <RunbookSidebar
        filteredRunbooks={RUNBOOK_CATALOG}
        activeSlug={RUNBOOK_CATALOG[0].slug}
        activeLocale="vi"
        searchQuery=""
        onSearchChange={() => {}}
        searchPlaceholder="Search..."
        emptySearchText="Empty"
        readTimeLabel="min"
      />,
    );
    const sidebarLinks = sidebarContainer.querySelectorAll('a[data-locale-link="true"]');
    expect(sidebarLinks.length).toBe(RUNBOOK_CATALOG.length);
    assertAllLinksResolve(sidebarContainer, 'RunbookSidebar');
    cleanup();

    const { container: footerContainer } = render(
      <RunbookPaginationFooter
        prevRunbook={RUNBOOK_CATALOG[0]}
        nextRunbook={RUNBOOK_CATALOG[2]}
        activeLocale="en"
        t={(k) => k}
      />,
    );
    const footerLinks = footerContainer.querySelectorAll('a[data-locale-link="true"]');
    expect(footerLinks.length).toBe(2);
    assertAllLinksResolve(footerContainer, 'RunbookPaginationFooter');
  });

  it('verifies MarkdownRenderer turns concrete internal app paths into clickable zero-404 Links across all 10 SOPs', () => {
    let totalLinkCount = 0;
    for (const sop of RUNBOOK_CATALOG) {
      for (const [lang, content] of [
        ['en', sop.contentEn],
        ['vi', sop.contentVi],
      ] as const) {
        const { container } = render(<MarkdownRenderer content={content} />);
        const hrefs = assertAllLinksResolve(container, `MarkdownRenderer(${sop.slug}:${lang})`);
        totalLinkCount += hrefs.length;
        expect(hrefs).not.toContain('/dashboard/personas');
        expect(hrefs).not.toContain('/dashboard/settings/providers');
        expect(hrefs).not.toContain('/dashboard/settings/channels');
        expect(hrefs).not.toContain('/dashboard/settings/data');
        expect(hrefs).not.toContain('/dashboard/settings/branding');
        expect(hrefs).not.toContain('/admin/custom-domains');
        expect(hrefs).not.toContain('/dashboard/admin/geo-block');
        cleanup();
      }
    }
    expect(totalLinkCount).toBeGreaterThan(20);

    // Placeholders and /api/* tokens must remain <code>, not <a>
    const { container } = render(
      <MarkdownRenderer content="Use `/video-studio`, `/c/[slug]`, and `/api/postback/{network}`." />,
    );
    const anchors = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(anchors).toEqual(['/video-studio']);
  });

  it('redirects legacy documented paths via handleLocaleRedirects with clean query strings (307)', () => {
    const cases: Array<[string, string, string]> = [
      ['/vi/dashboard/personas', '/vi/video-studio', ''],
      ['/en/dashboard/personas', '/en/video-studio', ''],
      ['/vi/dashboard/settings/providers', '/vi/dashboard/settings', '?tab=apiKeys'],
      ['/vi/dashboard/settings/channels', '/vi/dashboard/settings', '?tab=connections'],
      ['/vi/dashboard/settings/data', '/vi/dashboard/settings', '?tab=openCore'],
      ['/vi/dashboard/settings/branding', '/vi/settings/white-label', ''],
      ['/vi/dashboard/youtube/research', '/vi/dashboard/youtube/strategy', ''],
    ];

    for (const [inputPath, expectedPathname, expectedSearch] of cases) {
      const req = new NextRequest(`https://aff.mekongmind.com${inputPath}`);
      const pathLocale = inputPath.split('/')[1];
      const res = handleLocaleRedirects(req, inputPath, pathLocale);
      expect(res, `Expected 307 redirect for ${inputPath}`).not.toBeNull();
      expect(res!.status).toBe(307);
      const location = new URL(res!.headers.get('location')!);
      expect(location.pathname).toBe(expectedPathname);
      expect(location.search).toBe(expectedSearch);
      expect(isValidInternalHref(`${location.pathname}${location.search}`)).toBe(true);
    }
  });

  it('verifies workspace banners and SOP tables use locale-aware Links with valid targets', async () => {
    const { container: qContainer } = render(<QuotaWarningBanner maxUsage={95} />);
    expect(qContainer.querySelectorAll('a[data-locale-link="true"]').length).toBe(1);
    assertAllLinksResolve(qContainer, 'QuotaWarningBanner');
    cleanup();

    const { container: dContainer } = render(
      <DunningStatusBanner state="past_due" allowed failedPaymentCount={1} />,
    );
    expect(dContainer.querySelectorAll('a[data-locale-link="true"]').length).toBe(1);
    assertAllLinksResolve(dContainer, 'DunningStatusBanner');
    cleanup();

    const { container: pContainer } = render(
      <PlanUpgradeWidget currentTier="BASIC" showHistoryLink />,
    );
    expect(pContainer.querySelectorAll('a[data-locale-link="true"]').length).toBe(1);
    assertAllLinksResolve(pContainer, 'PlanUpgradeWidget');
    cleanup();

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        handover: {
          handoverId: 'h-1',
          agencyName: 'Demo',
          tier: 'MASTER',
          firstLoginAt: 1700000000,
          firstSopInstallAt: null,
          firstRunAt: null,
          status: 'active',
        },
      }),
    } as Response);
    const { container: bannerContainer } = render(
      <HandoverOnboardingBanner userId="u-zero404" locale="vi" />,
    );
    await waitFor(() => {
      expect(bannerContainer.querySelector('a[data-locale-link="true"]')).not.toBeNull();
    });
    const bannerHrefs = assertAllLinksResolve(bannerContainer, 'HandoverOnboardingBanner');
    expect(bannerHrefs).toContain('/setup');
    fetchSpy.mockRestore();
    cleanup();

    const { container: emptyList } = render(
      <InstallationListTable installations={[]} locale="vi" />,
    );
    assertAllLinksResolve(emptyList, 'InstallationListTable(empty)');
    cleanup();

    const { container: nonEmptyList } = render(
      <InstallationListTable
        locale="vi"
        installations={[
          {
            id: 'inst-1',
            user_id: 'user-1',
            template_id: 'tpl-1',
            customizations: null,
            enabled: 1,
            schedule_cron: null,
            last_run_at: null,
            next_run_at: null,
            run_count: 1,
            config_values: null,
            created_at: 1700000000,
            template: null,
          },
        ]}
      />,
    );
    expect(nonEmptyList.querySelectorAll('a[data-locale-link="true"]').length).toBe(1);
    assertAllLinksResolve(nonEmptyList, 'InstallationListTable(non-empty)');
    cleanup();

    const { container: runsContainer } = render(
      <InstallationRunsTab
        installationId="inst-1"
        runs={[
          {
            id: 'run-1',
            installation_id: 'inst-1',
            trigger_type: 'manual',
            status: 'completed',
            mission_ids: '[]',
            result_summary: null,
            requires_approval: 0,
            started_at: 1700000000,
            completed_at: 1700000010,
            error_message: null,
            created_at: 1700000000,
          },
        ]}
      />,
    );
    expect(runsContainer.querySelectorAll('a[data-locale-link="true"]').length).toBe(1);
    assertAllLinksResolve(runsContainer, 'InstallationRunsTab');
    cleanup();

    const { container: timelineContainer } = render(
      <SopRunTimeline
        initialRun={{
          id: 'run-1',
          installation_id: 'inst-1',
          trigger_type: 'manual',
          status: 'completed',
          mission_ids: '["m-1"]',
          missionIds: ['m-1'],
          result_summary: null,
          requires_approval: 0,
          started_at: 1700000000,
          completed_at: 1700000010,
          error_message: null,
          created_at: 1700000000,
        }}
      />,
    );
    expect(timelineContainer.querySelectorAll('a[data-locale-link="true"]').length).toBe(1);
    assertAllLinksResolve(timelineContainer, 'SopRunTimeline');
  });

  it('never creates /dashboard/setup/page.tsx (preserves onboarding-link-targets invariant)', () => {
    expect(existsSync(join(APP_DIR, '[locale]/dashboard/setup/page.tsx'))).toBe(false);
  });
});
