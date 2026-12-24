/**
 * Deal Radar & Affiliate Discovery Zero-404 Routing Regression Suite
 *
 * Verifies:
 * 1. Zero known-404 URLs across ZAI_VERIFIED_DEALS (24), affiliate-programs.json (20),
 *    and CURATED_SAAS_DIRECTORY (19), with all URLs using valid https:// origins.
 * 2. ZaiDealRadarPanel renders clear tactile Affiliate Portal pills (VI & EN)
 *    and NicheStudioView scrolls #niche-campaign-form into view on 1-Click deal load.
 * 3. adoptAffiliateOfferAction returns live customer routes (/video-studio &
 *    /dashboard/publish/queue) — never admin-locked /creator/studio.
 * 4. DrawerFeedbackAlert uses locale-aware @/navigation Link for internal deepLinks
 *    and safe external anchors for external URLs.
 * 5. AffiliateOffersGrid Promote CTA links to /video-studio?offerId=... via @/navigation Link.
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Sparkles } from 'lucide-react';

import { ZAI_VERIFIED_DEALS, findVerifiedZaiDeal } from '@/tree/affiliate/zai-radar';
import affiliateProgramsData from '@/seed/data/affiliate-programs.json';
import { CURATED_SAAS_DIRECTORY } from '@/tree/affiliate/offers/curated-saas-directory';
import { ZaiDealRadarPanel } from '../zai-deal-radar-panel';
import { NicheStudioView } from '../niche-studio-view';
import { adoptAffiliateOfferAction } from '@/forest/actions/affiliate/discovery-actions';
import { DrawerFeedbackAlert } from '@/components/stitch/screens/affiliates/drawer/drawer-feedback-alert';
import { AffiliateOffersGrid } from '@/components/stitch/screens/affiliate/affiliate-offers-grid';
import type { Offer } from '@/components/stitch/screens/affiliate/affiliate-dashboard-types';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'vi',
}));

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} data-testid="locale-nav-link" {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/forest/actions/zai-radar-actions', () => ({
  listZaiRadarCatalogAction: vi.fn(async () => ({
    success: true,
    data: {
      verifiedDeals: ZAI_VERIFIED_DEALS,
      tenantCrmEntries: [],
      hasByokLlmKey: false,
    },
  })),
  probeSaasDomainWithByokAction: vi.fn(),
  saveTenantZaiDealAction: vi.fn(),
}));

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getOpcGate1ReadinessAction: vi.fn(async () => ({ success: false })),
  saveNicheWorkspaceOfferAction: vi.fn(),
  getWorkspaceBrollModeAction: vi.fn(async () => ({
    success: true,
    data: { mode: 'standard_4beat' as const },
  })),
  setWorkspaceBrollModeAction: vi.fn(async () => ({
    success: true,
    data: { mode: 'motion_pro_i2v' as const },
  })),
}));

vi.mock('@/forest/actions/niche-video-actions', () => ({
  previewNicheVideoPlanAction: vi.fn(),
  dispatchNicheVideoCampaignAction: vi.fn(),
}));

vi.mock('@/components/video/workspace-video-history-panel', () => ({
  WorkspaceVideoHistoryPanel: () => <div data-testid="mock-video-history" />,
}));

vi.mock('@/components/approval-queue/campaign-queue-view', () => ({
  CampaignApprovalQueue: () => <div data-testid="mock-approval-queue" />,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => null),
}));

const KNOWN_DEAD_404_FRAGMENTS = [
  'pipedrive.com/en/affiliate-program',
  'tella.com/affiliates',
  'tolt.io/affiliate-program',
  'cal.com/partners',
  'carrd.co/docs/general/referrals',
  'smartsuite.com/affiliate',
  'glide.com/partners',
  'loom.com/affiliates',
  'semrush.com/affiliate',
  'surveysparrow.com/affiliate',
  'webflow.com/partners/affiliates',
  'zapier.com/affiliate',
  'ahrefs.com/affiliates',
  'raycast.com/affiliate',
  'tolt.io/marketplace',
] as const;

describe('Deal Radar & Affiliate Discovery Zero-404 Catalog Guard', () => {
  it('contains zero known-404 URLs across all 3 deal catalogs and enforces https://', () => {
    expect(ZAI_VERIFIED_DEALS).toHaveLength(24);
    expect(affiliateProgramsData.programs).toHaveLength(20);
    expect(CURATED_SAAS_DIRECTORY).toHaveLength(19);

    const allUrls: string[] = [
      ...ZAI_VERIFIED_DEALS.flatMap((d) => [d.productUrl, d.programUrl, d.evidenceUrl]),
      ...affiliateProgramsData.programs.map((p) => p.link),
      ...CURATED_SAAS_DIRECTORY.map((p) => p.partnerSignupUrl),
    ];

    for (const url of allUrls) {
      expect(url.startsWith('https://')).toBe(true);
      expect(url).not.toMatch(/https:\/\/[^/]+\/\//);
      for (const deadFragment of KNOWN_DEAD_404_FRAGMENTS) {
        expect(url.toLowerCase()).not.toContain(deadFragment);
      }
    }

    const heygen = findVerifiedZaiDeal('heygen.com');
    expect(heygen?.slug).toBe('heygen');
    expect(heygen?.programUrl).toBe('https://heygen.com/affiliate-program');
    expect(heygen?.directWithdrawalPortalUrl).toBe('https://heygen.com/affiliate-program');
  });
});

describe('ZaiDealRadarPanel Portal Links & NicheStudioView Scroll-to-Form', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders clear external Direct SaaS Withdrawal Portal pills in EN and VI and triggers onLoadDeal', () => {
    const onLoadDeal = vi.fn();
    const { rerender } = render(<ZaiDealRadarPanel locale="en" onLoadDeal={onLoadDeal} />);

    const enPortal = screen.getByTestId('zai-deal-portal-heygen');
    expect(enPortal.textContent).toBe('Self-Withdraw $ on SaaS Brand Portal ↗');
    expect(enPortal.getAttribute('href')).toBe('https://heygen.com/affiliate-program');
    expect(enPortal.getAttribute('target')).toBe('_blank');
    expect(enPortal.getAttribute('rel')).toBe('noopener noreferrer');
    expect(enPortal.className).toContain('min-h-[44px]');

    rerender(<ZaiDealRadarPanel locale="vi" onLoadDeal={onLoadDeal} />);
    const viPortal = screen.getByTestId('zai-deal-portal-heygen');
    expect(viPortal.textContent).toBe('Tự Rút $ Trực Tiếp Tại Cổng Hãng SaaS ↗');

    const loadButtons = screen.getAllByRole('button', { name: '1-Click Nạp Vào Xưởng Video' });
    fireEvent.click(loadButtons[0]);
    expect(onLoadDeal).toHaveBeenCalledWith(ZAI_VERIFIED_DEALS[0]);
  });

  it('scrolls #niche-campaign-form into view when 1-Click Nạp Vào Xưởng Video is clicked in NicheStudioView', async () => {
    const scrollIntoViewMock = vi.fn();
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(0);
        return 1;
      });

    render(<NicheStudioView />);

    const formContainer = document.getElementById('niche-campaign-form');
    expect(formContainer).not.toBeNull();
    if (formContainer) {
      formContainer.scrollIntoView = scrollIntoViewMock;
    }

    const loadButtons = screen.getAllByRole('button', { name: '1-Click Nạp Vào Xưởng Video' });
    fireEvent.click(loadButtons[0]);

    await waitFor(() => {
      expect(scrollIntoViewMock).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'start',
      });
    });

    rafSpy.mockRestore();
  });
});

describe('Affiliate Discovery Adoption DeepLinks & AffiliateOffersGrid Promote CTA', () => {
  it('adoptAffiliateOfferAction returns live customer routes and never /creator/studio', async () => {
    const studioRes = await adoptAffiliateOfferAction({
      offerId: 'semrush',
      target: 'creator_studio',
    });
    expect(studioRes.success).toBe(true);
    expect(studioRes.deepLink).toMatch(/^\/video-studio\?offerId=semrush&campaignId=camp_/);
    expect(studioRes.deepLink).not.toContain('/creator/studio');

    const queueRes = await adoptAffiliateOfferAction({
      offerId: 'shopify',
      target: 'distribution_queue',
    });
    expect(queueRes.success).toBe(true);
    expect(queueRes.deepLink).toMatch(/^\/dashboard\/publish\/queue\?campaignId=camp_/);
    expect(queueRes.deepLink).not.toContain('/creator/studio');
  });

  it('DrawerFeedbackAlert renders internal deepLinks via @/navigation Link and external via anchor', () => {
    const { rerender } = render(
      <DrawerFeedbackAlert
        feedback={{
          type: 'success',
          message: 'Adopted into Video Studio',
          deepLink: '/video-studio?offerId=semrush&campaignId=camp_123',
        }}
      />,
    );

    const internalLink = screen.getByTestId('locale-nav-link');
    expect(internalLink.getAttribute('href')).toBe(
      '/video-studio?offerId=semrush&campaignId=camp_123',
    );

    rerender(
      <DrawerFeedbackAlert
        feedback={{
          type: 'success',
          message: 'External partner portal',
          deepLink: 'https://www.semrush.com/company/partners/',
        }}
      />,
    );

    const externalLink = screen.getByRole('link', { name: /Open Campaign View/i });
    expect(externalLink.getAttribute('href')).toBe('https://www.semrush.com/company/partners/');
    expect(externalLink.getAttribute('target')).toBe('_blank');

    rerender(
      <DrawerFeedbackAlert
        feedback={{
          type: 'success',
          message: 'Unsafe javascript deepLink',
          deepLink: 'javascript:alert(1)',
        }}
      />,
    );
    expect(screen.queryByRole('link', { name: /Open Campaign View/i })).toBeNull();

    rerender(
      <DrawerFeedbackAlert
        feedback={{
          type: 'success',
          message: 'Protocol-relative deepLink',
          deepLink: '//evil.example/phish',
        }}
      />,
    );
    expect(screen.queryByRole('link', { name: /Open Campaign View/i })).toBeNull();
  });

  it('AffiliateOffersGrid Promote links navigate to /video-studio?offerId=... via @/navigation Link', () => {
    const offers: Offer[] = [
      {
        id: 'semrush pro',
        name: 'Semrush Pro',
        commissionLabel: '40% Recurring',
        description: 'SEO toolkit',
        icon: Sparkles,
        iconBgClass: 'bg-primary/10',
        iconColorClass: 'text-primary',
      },
    ];

    render(<AffiliateOffersGrid offers={offers} />);

    const promoteLink = screen.getByRole('link', { name: 'offers.promote Semrush Pro' });
    expect(promoteLink.getAttribute('data-testid')).toBe('locale-nav-link');
    expect(promoteLink.getAttribute('href')).toBe('/video-studio?offerId=semrush%20pro');
    expect(promoteLink.className).toContain('min-h-[44px]');
  });
});
