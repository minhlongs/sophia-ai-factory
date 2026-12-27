/**
 * ZAi Deal Radar Panel & 1-Click NicheCampaignForm Prefill Tests
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ZaiDealRadarPanel } from '../zai-deal-radar-panel';
import { NicheCampaignForm } from '../niche-campaign-form';
import { ZAI_VERIFIED_DEALS, type ZaiRadarDeal } from '@/tree/affiliate/zai-radar';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';
import { setWorkspaceBrollModeAction } from '@/forest/actions/opc-readiness-actions';

const mockListCatalog = vi.fn();
const mockProbeDomain = vi.fn();
const mockSaveDeal = vi.fn();
const mockDismissDeal = vi.fn();
const mockRestoreDeals = vi.fn();

vi.mock('@/forest/actions/zai-radar-actions', () => ({
  listZaiRadarCatalogAction: () => mockListCatalog(),
  probeSaasDomainWithByokAction: (input: unknown) => mockProbeDomain(input),
  saveTenantZaiDealAction: (input: unknown) => mockSaveDeal(input),
  dismissTenantZaiDealAction: (input: unknown) => mockDismissDeal(input),
  restoreTenantZaiDealsAction: (input?: unknown) => mockRestoreDeals(input),
}));

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getOpcGate1ReadinessAction: vi.fn(),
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

const mockT = (key: string) => key;

describe('ZaiDealRadarPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    try {
      window.localStorage.removeItem('sophia:zai-dismissed-v1');
    } catch {
      // ignore in restricted environments
    }
    mockListCatalog.mockResolvedValue({
      success: true,
      data: {
        verifiedDeals: ZAI_VERIFIED_DEALS,
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
      },
    });
    mockDismissDeal.mockResolvedValue({
      success: true,
      data: { dismissedDomains: [], tenantCrmEntries: [] },
    });
    mockRestoreDeals.mockResolvedValue({
      success: true,
      data: { dismissedDomains: [] },
    });
  });

  it('renders verified direct-brand deals, filters by FirstPromoter, and handles live BYOK probe error, intermediary hard-reject & success', async () => {
    const onLoadDeal = vi.fn();
    render(<ZaiDealRadarPanel locale="en" onLoadDeal={onLoadDeal} />);

    expect(screen.getByText('ZAi Direct-Brand SaaS Deal Radar')).toBeDefined();
    expect(
      screen.getByText(
        '100% Direct-Brand SaaS · Zero Middleman Marketplaces · $ Reconciliation Only (Self-Withdraw on SaaS)',
      ),
    ).toBeDefined();
    expect(screen.getByText('HeyGen')).toBeDefined();

    // Filter by FirstPromoter
    fireEvent.click(screen.getByRole('tab', { name: 'FirstPromoter' }));
    expect(screen.getByText('Framer')).toBeDefined();

    // Error state on probe
    mockProbeDomain.mockResolvedValueOnce({
      success: false,
      error: 'Passive stop: robots.txt disallows crawling.',
      code: 'ZAI_ROBOTS_DISALLOWED',
    });
    const input = screen.getByPlaceholderText(/Paste any SaaS URL/i);
    fireEvent.change(input, { target: { value: 'https://private-saas.example' } });
    fireEvent.click(screen.getByRole('button', { name: /BYOK Probe & Score/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('robots.txt');
    });

    // Intermediary marketplace probe -> shows REJECT alert & disables Load/Approve buttons
    const blockedIntermediaryDeal: ZaiRadarDeal = {
      ...ZAI_VERIFIED_DEALS[0],
      slug: 'middleman-ps',
      brandName: 'MiddlemanPS',
      domain: 'middlemanps.example',
      network: 'partnerstack',
      decision: 'REJECT',
      weightedScore: 15,
      hardRejectReason: 'INTERMEDIARY_MARKETPLACE_BLOCKED:partnerstack',
      settlementModel: 'intermediary_marketplace_blocked',
      directWithdrawalPortalUrl: undefined,
    };
    mockProbeDomain.mockResolvedValueOnce({
      success: true,
      data: { deal: blockedIntermediaryDeal, cacheHit: false, usedByokLlm: false },
    });
    fireEvent.change(input, { target: { value: 'https://middlemanps.example' } });
    fireEvent.click(screen.getByRole('button', { name: /BYOK Probe & Score/i }));

    await waitFor(() => {
      const rejectBanner = screen.getByTestId('zai-deal-rejected-middleman-ps');
      expect(rejectBanner.textContent).toContain('partnerstack');
      const blockedBtn = screen.getByRole('button', { name: /Blocked · Intermediary/i });
      expect((blockedBtn as HTMLButtonElement).disabled).toBe(true);
    });

    // Success state on direct-brand probe
    const customDeal: ZaiRadarDeal = {
      ...ZAI_VERIFIED_DEALS[1],
      slug: 'acme-pro',
      brandName: 'AcmePro',
      domain: 'acmepro.example',
    };
    mockProbeDomain.mockResolvedValueOnce({
      success: true,
      data: { deal: customDeal, cacheHit: true, usedByokLlm: false },
    });
    fireEvent.change(input, { target: { value: 'https://acmepro.example' } });
    fireEvent.click(screen.getByRole('button', { name: /BYOK Probe & Score/i }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('AcmePro');
    });
  });

  it('approves a deal to workspace CRM and fires 1-click Load into Sun Tzu Studio', async () => {
    const onLoadDeal = vi.fn();
    const targetDeal = ZAI_VERIFIED_DEALS[0];
    mockSaveDeal.mockResolvedValueOnce({
      success: true,
      data: {
        entry: {
          deal: targetDeal,
          status: 'approved_for_campaign',
          savedAtIso: '2026-12-22T00:00:00.000Z',
          humanApprovedAtIso: '2026-12-22T00:00:00.000Z',
          humanApprovedByUserId: 'usr_1',
        },
        tenantCrmEntries: [
          {
            deal: targetDeal,
            status: 'approved_for_campaign',
            savedAtIso: '2026-12-22T00:00:00.000Z',
          },
        ],
      },
    });

    render(<ZaiDealRadarPanel locale="en" onLoadDeal={onLoadDeal} />);

    const approveButtons = screen.getAllByRole('button', { name: 'Approve to CRM' });
    fireEvent.click(approveButtons[0]);

    await waitFor(() => {
      expect(mockSaveDeal).toHaveBeenCalledWith(
        expect.objectContaining({
          dealSlugOrDomain: targetDeal.domain,
          approveForCampaign: true,
        }),
      );
    });

    const loadButtons = screen.getAllByRole('button', { name: 'Load into Sun Tzu Studio' });
    fireEvent.click(loadButtons[0]);
    expect(onLoadDeal).toHaveBeenCalledWith(targetDeal);
  });

  it('prefills NicheCampaignForm fields and shows Hook Angle banner when prefilledZaiDeal is passed', async () => {
    const deal = ZAI_VERIFIED_DEALS[1]; // HeyGen
    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        defaultLocale="en"
        prefilledZaiDeal={deal}
        t={mockT}
      />,
    );

    await waitFor(() => {
      expect((screen.getByDisplayValue(deal.brandName) as HTMLInputElement).value).toBe(deal.brandName);
      expect((screen.getByDisplayValue(deal.productUrl) as HTMLInputElement).value).toBe(deal.productUrl);
      expect((screen.getByDisplayValue(deal.recommendedVanityCoupon) as HTMLInputElement).value).toBe(
        deal.recommendedVanityCoupon,
      );
    });
    expect(screen.getByText(deal.hookAngleEn)).toBeDefined();
    expect(screen.getByTestId('prefilled-zai-capital-ladder-pill').textContent).toContain(
      '~$0.28 1-Key Probe',
    );
  });

  it('defaults #niche-broll-mode to auto_roi_tier, omits explicit brollMode on dispatch, and forwards explicit motion_pro_i2v override', async () => {
    const mockPreview = vi.mocked(previewNicheVideoPlanAction);
    const mockDispatch = vi.mocked(dispatchNicheVideoCampaignAction);
    const mockSetWorkspaceMode = vi.mocked(setWorkspaceBrollModeAction);
    mockPreview.mockResolvedValue({
      success: true,
      data: {
        planId: 'plan_auto_1',
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'Linear',
        productUrl: 'https://linear.app',
        trackedUrl: 'https://linear.app?ref=test',
        compliance: {
          jurisdiction: 'GLOBAL',
          regulatoryRef: '#ad',
          requiredDisclosures: ['#ad'],
          prohibitedClaims: [],
        },
        scenes: [],
        totalDurationSec: 30,
        locale: 'en',
      } as never,
    });
    mockDispatch.mockResolvedValue({
      success: true,
      data: {
        planId: 'plan_auto_1',
        trackedUrl: 'https://linear.app?ref=test',
      } as never,
    });

    const onDispatchedDetails = vi.fn();
    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        onDispatchedDetails={onDispatchedDetails}
        defaultLocale="en"
        t={mockT}
      />,
    );

    const brollSelect = screen.getByLabelText('brollModeLabel') as unknown as HTMLSelectElement;
    expect(brollSelect.value).toBe('motion_pro_i2v');
    expect(brollSelect.options[0]?.value).toBe('motion_pro_i2v');

    // Submit with default Flagship 2026 motion_pro_i2v -> forwards brollMode: 'motion_pro_i2v'
    fireEvent.submit(document.getElementById('niche-campaign-form')!);
    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledTimes(1);
    });
    const firstDispatchPayload = mockDispatch.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(firstDispatchPayload.brollMode).toBe('motion_pro_i2v');
    expect(onDispatchedDetails).toHaveBeenCalledWith(
      expect.objectContaining({ brollMode: 'motion_pro_i2v' }),
    );

    // Explicit auto_roi_tier override omits brollMode on dispatch
    fireEvent.change(brollSelect, { target: { value: 'auto_roi_tier' } });
    expect(brollSelect.value).toBe('auto_roi_tier');
    fireEvent.submit(document.getElementById('niche-campaign-form')!);
    await waitFor(() => {
      expect(mockDispatch).toHaveBeenCalledTimes(2);
    });
    const secondDispatchPayload = mockDispatch.mock.calls[1]?.[0] as Record<string, unknown>;
    expect(secondDispatchPayload.brollMode).toBeUndefined();
    expect('brollMode' in secondDispatchPayload).toBe(false);

    // Toggle alwaysMotionPro on then off -> returns to auto_roi_tier
    const alwaysToggle = screen.getByRole('checkbox') as unknown as HTMLInputElement;
    fireEvent.click(alwaysToggle);
    await waitFor(() => {
      expect(alwaysToggle.checked).toBe(true);
      expect(brollSelect.value).toBe('motion_pro_i2v');
    });
    fireEvent.click(alwaysToggle);
    await waitFor(() => {
      expect(alwaysToggle.checked).toBe(false);
      expect(brollSelect.value).toBe('auto_roi_tier');
      expect(mockSetWorkspaceMode).toHaveBeenLastCalledWith({ mode: 'standard_4beat' });
    });
  });

  it('renders Capital Ladder, Break-Even Views, $0.00 Flow Probe, and empirical EPC/auto-pause badges in EN and VI', async () => {
    const estimatedDeal: ZaiRadarDeal = {
      ...ZAI_VERIFIED_DEALS[0],
      slug: 'est-deal',
      brandName: 'EstTool',
      domain: 'esttool.example',
      evBaseUsd: 10,
      termsEstimated: true,
    };
    const empiricalAutoPauseDeal = {
      ...ZAI_VERIFIED_DEALS[1],
      slug: 'paused-deal',
      brandName: 'ColdTool',
      domain: 'coldtool.example',
      evBaseUsd: 15,
      empiricalStats: {
        clicks: 42,
        conversions: 0,
        epcUsd: 0,
        autoPauseRecommended: true,
      },
    } as ZaiRadarDeal;
    const malformedEmpiricalDeal = {
      ...ZAI_VERIFIED_DEALS[2],
      slug: 'malformed-emp-deal',
      brandName: 'MalformedEmp',
      domain: 'malformed-emp.example',
      evBaseUsd: 20,
      empiricalStats: { clicks: 'bad' },
    } as unknown as ZaiRadarDeal;

    mockListCatalog.mockResolvedValue({
      success: true,
      data: {
        verifiedDeals: [estimatedDeal, empiricalAutoPauseDeal, malformedEmpiricalDeal],
        tenantCrmEntries: [],
        hasByokLlmKey: true,
      },
    });

    const { rerender } = render(<ZaiDealRadarPanel locale="en" onLoadDeal={vi.fn()} />);

    await waitFor(() => {
      const estStrip = screen.getByTestId('zai-deal-ladder-est-deal');
      expect(estStrip.textContent).toContain('$0.00 Flow Probe');
      expect(estStrip.textContent).toContain('V_BE ~150 views');

      const pausedStrip = screen.getByTestId('zai-deal-ladder-paused-deal');
      expect(pausedStrip.textContent).toContain('Pause / Pivot Hook');
      expect(pausedStrip.textContent).toContain('Live EPC: $0.00 (42 clicks)');
      expect(pausedStrip.textContent).toContain('≥30 clicks, 0 conversions');

      const malformedStrip = screen.getByTestId('zai-deal-ladder-malformed-emp-deal');
      expect(malformedStrip.textContent).not.toContain('Live EPC');
    });

    // Switch to Vietnamese locale
    rerender(<ZaiDealRadarPanel locale="vi" onLoadDeal={vi.fn()} />);
    await waitFor(() => {
      const estStrip = screen.getByTestId('zai-deal-ladder-est-deal');
      expect(estStrip.textContent).toContain('Bậc 0: $0.00 Flow Probe');

      const pausedStrip = screen.getByTestId('zai-deal-ladder-paused-deal');
      expect(pausedStrip.textContent).toContain('EPC thực: $0.00 (42 clicks)');
      expect(pausedStrip.textContent).toContain('Tạm dừng / Đổi góc hook: ≥30 clicks, 0 đơn');
    });

    // Also verify PrefilledZaiDealBanner in VI and EN for estimated deal & auto-pause deal
    const { rerender: rerenderForm } = render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        locale="vi"
        prefilledZaiDeal={estimatedDeal}
        t={mockT}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('prefilled-zai-capital-ladder-pill').textContent).toContain(
        '$0.00 Flow NLE Probe khuyên dùng cho kèo ước tính',
      );
    });

    rerenderForm(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        locale="en"
        prefilledZaiDeal={estimatedDeal}
        t={mockT}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('prefilled-zai-capital-ladder-pill').textContent).toContain(
        '$0.00 Flow NLE Probe recommended',
      );
    });

    rerenderForm(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        locale="vi"
        prefilledZaiDeal={empiricalAutoPauseDeal}
        t={mockT}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('prefilled-zai-capital-ladder-pill').textContent).toContain(
        'Tạm dừng / Đổi góc hook',
      );
    });

    rerenderForm(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        locale="en"
        prefilledZaiDeal={empiricalAutoPauseDeal}
        t={mockT}
      />,
    );
    await waitFor(() => {
      expect(screen.getByTestId('prefilled-zai-capital-ladder-pill').textContent).toContain(
        'Pause / Pivot Hook',
      );
    });
  });

  it('renders CSP-safe Brand Logos with no-referrer and falls back cleanly from DDG -> origin -> monogram on error', async () => {
    const validDeal = ZAI_VERIFIED_DEALS[0]; // ElevenLabs (elevenlabs.io)
    const malformedDomainDeal: ZaiRadarDeal = {
      ...ZAI_VERIFIED_DEALS[1],
      slug: 'malformed-domain',
      brandName: 'Nova Flow',
      domain: 'javascript:alert(1)',
    };
    mockListCatalog.mockResolvedValue({
      success: true,
      data: {
        verifiedDeals: [validDeal, malformedDomainDeal],
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
      },
    });

    render(<ZaiDealRadarPanel locale="en" onLoadDeal={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Nova Flow')).toBeDefined();
    });

    const logos = screen.getAllByTestId('zai-brand-logo');
    expect(logos).toHaveLength(2);

    // First logo: valid domain starts on DuckDuckGo favicon with referrerPolicy="no-referrer"
    const firstImg = logos[0].querySelector('img');
    expect(firstImg).not.toBeNull();
    expect(firstImg?.getAttribute('src')).toBe(`https://icons.duckduckgo.com/ip3/${validDeal.domain}.ico`);
    expect(firstImg?.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(firstImg?.getAttribute('alt')).toBe('');
    expect(firstImg?.getAttribute('aria-hidden')).toBe('true');

    // First error -> falls back to origin /favicon.ico
    fireEvent.error(firstImg!);
    const secondStageImg = logos[0].querySelector('img');
    expect(secondStageImg?.getAttribute('src')).toBe(`https://${validDeal.domain}/favicon.ico`);

    // Second error -> zero broken <img>, renders semantic monogram initials (2 uppercase chars for first curated deal)
    fireEvent.error(secondStageImg!);
    expect(logos[0].querySelector('img')).toBeNull();
    expect(logos[0].textContent).toBe('SA');

    // Second logo: invalid/malicious domain skips <img> entirely and renders monogram ("NF")
    expect(logos[1].querySelector('img')).toBeNull();
    expect(logos[1].textContent).toBe('NF');
  });

  it('dismisses unsuitable suggested deals with instant optimistic removal, single-deal Undo, and Restore All in EN and VI', async () => {
    const dealA = ZAI_VERIFIED_DEALS[0]; // ElevenLabs
    const dealB = ZAI_VERIFIED_DEALS[1]; // HeyGen
    mockListCatalog.mockResolvedValue({
      success: true,
      data: {
        verifiedDeals: [dealA, dealB],
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
      },
    });
    mockDismissDeal.mockImplementation(async ({ domainOrSlug }: { domainOrSlug: string }) => ({
      success: true,
      data: {
        dismissedDomains: [domainOrSlug],
        tenantCrmEntries: [],
      },
    }));

    const { rerender } = render(<ZaiDealRadarPanel locale="en" onLoadDeal={vi.fn()} />);
    await waitFor(() => {
      expect(screen.getByText(dealA.brandName)).toBeDefined();
      expect(screen.getByText(dealB.brandName)).toBeDefined();
    });

    // Dismiss dealA -> removed immediately, Undo banner & Restore hidden (1) appear
    fireEvent.click(screen.getByTestId(`zai-dismiss-deal-${dealA.slug}`));
    expect(screen.queryByText(dealA.brandName, { selector: 'h3' })).toBeNull();
    expect(screen.getByTestId('zai-undo-dismiss')).toBeDefined();
    expect(screen.getByTestId('zai-restore-all-dismissed').textContent).toContain('Restore hidden (1)');

    await waitFor(() => {
      expect(mockDismissDeal).toHaveBeenCalledWith({
        domainOrSlug: dealA.domain,
        removeFromCrm: true,
      });
    });

    // Click Undo -> restores dealA
    mockRestoreDeals.mockResolvedValueOnce({
      success: true,
      data: { dismissedDomains: [] },
    });
    fireEvent.click(screen.getByTestId('zai-undo-dismiss'));
    await waitFor(() => {
      expect(screen.getByText(dealA.brandName)).toBeDefined();
      expect(mockRestoreDeals).toHaveBeenCalledWith({ domainOrSlug: dealA.domain });
    });
    expect(screen.queryByTestId('zai-restore-all-dismissed')).toBeNull();

    // Switch to Vietnamese, dismiss dealB, then Restore All hidden
    rerender(<ZaiDealRadarPanel locale="vi" onLoadDeal={vi.fn()} />);
    fireEvent.click(screen.getByTestId(`zai-dismiss-deal-${dealB.slug}`));
    expect(screen.queryByText(dealB.brandName, { selector: 'h3' })).toBeNull();
    expect(screen.getByTestId('zai-undo-dismiss').textContent).toContain('Hoàn tác');
    expect(screen.getByTestId('zai-restore-all-dismissed').textContent).toContain(
      'Khôi phục kèo đã ẩn (1)',
    );

    mockRestoreDeals.mockResolvedValueOnce({
      success: true,
      data: { dismissedDomains: [] },
    });
    fireEvent.click(screen.getByTestId('zai-restore-all-dismissed'));
    await waitFor(() => {
      expect(screen.getByText(dealB.brandName)).toBeDefined();
      expect(mockRestoreDeals).toHaveBeenCalledWith(undefined);
    });
  });

  it('treats server dismissedDomains as authoritative over stale localStorage and serializes rapid Dismiss -> Undo without stale clobber', async () => {
    const dealA = ZAI_VERIFIED_DEALS[0];
    const dealB = ZAI_VERIFIED_DEALS[1];
    // Simulate stale localStorage left behind by another tenant or before another device restored
    try {
      window.localStorage.setItem('sophia:zai-dismissed-v1', JSON.stringify([dealA.domain]));
    } catch {
      // ignore
    }

    mockListCatalog.mockResolvedValue({
      success: true,
      data: {
        verifiedDeals: [dealA, dealB],
        tenantCrmEntries: [],
        hasByokLlmKey: true,
        dismissedDomains: [],
      },
    });

    // Defer dismiss response to test race condition when Undo is clicked before dismiss resolves
    let resolveDismiss!: (value: unknown) => void;
    mockDismissDeal.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveDismiss = resolve;
        }),
    );
    mockRestoreDeals.mockResolvedValueOnce({
      success: true,
      data: { dismissedDomains: [] },
    });

    render(<ZaiDealRadarPanel locale="en" onLoadDeal={vi.fn()} />);

    // Server authoritative empty list must keep dealA visible (no cross-tenant leakage)
    await waitFor(() => {
      expect(screen.getByText(dealA.brandName)).toBeDefined();
    });

    // Dismiss dealA, wait for queued server call to start, then immediately click Undo before dismiss resolves
    fireEvent.click(screen.getByTestId(`zai-dismiss-deal-${dealA.slug}`));
    expect(screen.queryByText(dealA.brandName, { selector: 'h3' })).toBeNull();

    await waitFor(() => {
      expect(mockDismissDeal).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByTestId('zai-undo-dismiss'));
    expect(screen.getByText(dealA.brandName)).toBeDefined();

    // Now resolve the older in-flight dismiss response -> stale response must NOT hide dealA again
    resolveDismiss({
      success: true,
      data: { dismissedDomains: [dealA.domain], tenantCrmEntries: [] },
    });

    await waitFor(() => {
      expect(mockRestoreDeals).toHaveBeenCalledWith({ domainOrSlug: dealA.domain });
    });
    expect(screen.getByText(dealA.brandName)).toBeDefined();
  });
});
