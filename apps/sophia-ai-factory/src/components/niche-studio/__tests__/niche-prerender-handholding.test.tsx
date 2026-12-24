/**
 * Wave 6C — In-Studio Pre-Render Hand-Holding Test Suite
 *
 * Verifies URL-to-affiliateCode auto-extraction, bilingual VN/EN backend pre-flight
 * error localization ($0.00 fal.ai spend reassurance), live 4-Gate Pre-Render
 * Checklist transitions, 1-click Crypto jurisdiction fix, 4-Scenario Playbook
 * Drawer, and preservation of `vanityCoupon` on dispatch.
 *
 * @module components/niche-studio/__tests__/niche-prerender-handholding.test
 */

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  extractCreatorAffiliateCode,
  toSafeExternalHttpUrl,
} from '@/tree/affiliates/affiliate-code-extractor';
import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar';
import { localizeNichePrerenderError } from '../niche-prerender-error-localizer';
import { NichePrerenderChecklistStrip } from '../niche-prerender-checklist-strip';
import { NicheFormProductInputs } from '../niche-form-product-inputs';
import { NicheCampaignForm } from '../niche-campaign-form';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import type { OpcGate1ReadinessReport } from '@/tree/affiliate/readiness/opc-gate1-readiness';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getOpcGate1ReadinessAction: vi.fn(),
  saveNicheWorkspaceOfferAction: vi.fn(),
  connectNicheYoutubeChannelAction: vi.fn(),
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

const mockT = (key: string) => `t_${key}`;

function makeReadinessReport(
  overrides: Partial<OpcGate1ReadinessReport> = {},
): OpcGate1ReadinessReport {
  return {
    workspaceId: 'ws_1',
    userId: 'usr_1',
    adminAuthorized: true,
    killSwitchReady: true,
    killSwitchState: { active: false, known: true },
    byokProviders: ['fal-ai'],
    voiceByokReady: true,
    videoByokReady: true,
    youtubeChannelReady: false,
    youtubeChannelId: null,
    eligibleSaasOfferIds: ['off_1'],
    eligibleCryptoOfferIds: [],
    configPresentForGate1: true,
    gate1ReadyForLiveProof: true,
    verificationDepth: 'config_presence_only',
    credentialsLiveVerified: false,
    budgetApprovedByCeo: false,
    readinessCheckCostCents: 0,
    blockers: [],
    ...overrides,
  };
}

describe('extractCreatorAffiliateCode', () => {
  it('extracts partner shortlink slug from try.elevenlabs.io', () => {
    expect(extractCreatorAffiliateCode('https://try.elevenlabs.io/ig8a7pwo482m')).toEqual({
      code: 'ig8a7pwo482m',
      extractedFromUrl: true,
    });
  });

  it('extracts known affiliate query params in priority order and returns cleanProductUrl', () => {
    expect(extractCreatorAffiliateCode('https://app.example.com/?fpr=alex99')).toEqual({
      code: 'alex99',
      extractedFromUrl: true,
      cleanProductUrl: 'https://app.example.com',
    });
    expect(
      extractCreatorAffiliateCode('https://partner.saas.io/signup?ps_partner_key=ps123&ref=other'),
    ).toEqual({
      code: 'ps123',
      extractedFromUrl: true,
      cleanProductUrl: 'https://partner.saas.io/signup',
    });
    expect(extractCreatorAffiliateCode('https://tool.dev/?via=long')).toEqual({
      code: 'long',
      extractedFromUrl: true,
      cleanProductUrl: 'https://tool.dev',
    });
    expect(extractCreatorAffiliateCode('https://binance.com/register?ref=vip88')).toEqual({
      code: 'vip88',
      extractedFromUrl: true,
      cleanProductUrl: 'https://binance.com/register',
    });
    expect(extractCreatorAffiliateCode('https://bybit.com/invite?affiliate_id=bybit77')).toEqual({
      code: 'bybit77',
      extractedFromUrl: true,
      cleanProductUrl: 'https://bybit.com/invite',
    });
  });

  it('returns plain non-URL codes untouched and ignores non-referral URLs or generic routes', () => {
    expect(extractCreatorAffiliateCode('ig8a7pwo482m')).toEqual({
      code: 'ig8a7pwo482m',
      extractedFromUrl: false,
    });
    expect(extractCreatorAffiliateCode('alex_partner_99')).toEqual({
      code: 'alex_partner_99',
      extractedFromUrl: false,
    });
    expect(extractCreatorAffiliateCode('https://elevenlabs.io')).toEqual({
      code: '',
      extractedFromUrl: false,
    });
    expect(extractCreatorAffiliateCode('https://accounts.binance.com/register')).toEqual({
      code: '',
      extractedFromUrl: false,
    });
    expect(extractCreatorAffiliateCode('https://try.example.com/pricing')).toEqual({
      code: '',
      extractedFromUrl: false,
    });
    expect(extractCreatorAffiliateCode('https://example.com/?ref=sophia_partner')).toEqual({
      code: '',
      extractedFromUrl: false,
    });
  });

  it('sanitizes external portal URLs to http/https only and blocks javascript:/data: URIs', () => {
    expect(toSafeExternalHttpUrl('https://elevenlabs.io/affiliates')).toBe(
      'https://elevenlabs.io/affiliates',
    );
    expect(toSafeExternalHttpUrl('javascript:alert(1)')).toBeNull();
    expect(toSafeExternalHttpUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(toSafeExternalHttpUrl('not-a-url')).toBeNull();
  });
});

describe('localizeNichePrerenderError', () => {
  it('localizes MISSING_CREATOR_AFFILIATE_CODE in vi and en with $0.00 fal.ai reassurance', () => {
    const viMsg = localizeNichePrerenderError({
      code: 'MISSING_CREATOR_AFFILIATE_CODE',
      rawError: 'A creator-owned BYOK affiliateCode is required for live campaigns.',
      locale: 'vi',
    });
    expect(viMsg).toContain('$0.00');
    expect(viMsg).toContain('fal.ai');
    expect(viMsg).toContain('Mã Tiếp Thị');

    const enMsg = localizeNichePrerenderError({
      code: 'MISSING_CREATOR_AFFILIATE_CODE',
      rawError: 'A creator-owned BYOK affiliateCode is required.',
      locale: 'en',
    });
    expect(enMsg).toContain('$0.00 fal.ai credit was spent');
    expect(enMsg).toContain('Affiliate Code');
  });

  it('localizes compliance, Mieu Toan, and budget cap codes in both locales', () => {
    expect(
      localizeNichePrerenderError({ code: 'VIETNAM_PROMOTIONAL_BAN', locale: 'vi' }),
    ).toContain('Nghị định 52/2024');
    expect(
      localizeNichePrerenderError({ code: 'VIETNAM_PROMOTIONAL_BAN', locale: 'en' }),
    ).toContain('Decree 52/2024');

    expect(
      localizeNichePrerenderError({ code: 'JURISDICTION_UNASSESSED_OR_BLOCKED', locale: 'vi' }),
    ).toContain('US, EU hoặc JP');
    expect(
      localizeNichePrerenderError({ code: 'JURISDICTION_UNASSESSED_OR_BLOCKED', locale: 'en' }),
    ).toContain('US, EU, or JP');

    expect(
      localizeNichePrerenderError({ code: 'MIEU_TOAN_RED_NO_GO', locale: 'vi' }),
    ).toContain('Miếu Toán');
    expect(
      localizeNichePrerenderError({ code: 'MIEU_TOAN_RED_NO_GO', locale: 'en' }),
    ).toContain('90-day payback');

    expect(
      localizeNichePrerenderError({ code: 'BUDGET_CAP_EXCEEDED', locale: 'vi' }),
    ).toContain('120–250 xu');
    expect(
      localizeNichePrerenderError({ code: 'BUDGET_CAP_EXCEEDED', locale: 'en' }),
    ).toContain('120–250 cents');

    expect(
      localizeNichePrerenderError({
        rawError: 'BROLL_KEY_OUTSIDE_TENANT_SCOPE: B-Roll R2 key must be scoped to your workspace',
        locale: 'vi',
      }),
    ).toContain('$0.00');
  });
});

describe('NicheFormProductInputs URL auto-extraction & portal shortcut', () => {
  it('auto-extracts affiliateCode when pasting full referral URL into affiliateCode or productUrl', () => {
    const onChange = vi.fn();
    const baseValues = {
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      affiliateCode: '',
      subId: '',
      vanityCoupon: 'VOICE20',
      jurisdiction: 'GLOBAL',
    };
    const { rerender } = render(
      <NicheFormProductInputs
        values={baseValues}
        locale="vi"
        partnerPortalUrl="https://elevenlabs.io/affiliates"
        onChange={onChange}
        t={mockT}
      />,
    );

    const portalLink = screen.getByTestId('affiliate-portal-shortcut');
    expect(portalLink.getAttribute('href')).toBe('https://elevenlabs.io/affiliates');

    const affiliateInput = screen.getByLabelText('t_affiliateCode');
    fireEvent.change(affiliateInput, {
      target: { value: 'https://try.elevenlabs.io/ig8a7pwo482m' },
    });
    expect(onChange).toHaveBeenCalledWith('affiliateCode', 'ig8a7pwo482m');
    rerender(
      <NicheFormProductInputs
        values={{ ...baseValues, affiliateCode: 'ig8a7pwo482m' }}
        locale="vi"
        partnerPortalUrl="https://elevenlabs.io/affiliates"
        onChange={onChange}
        t={mockT}
      />,
    );
    expect(screen.getByTestId('affiliate-code-extracted-hint').textContent).toContain(
      'ig8a7pwo482m',
    );

    onChange.mockClear();
    rerender(
      <NicheFormProductInputs
        values={baseValues}
        locale="vi"
        partnerPortalUrl="https://elevenlabs.io/affiliates"
        onChange={onChange}
        t={mockT}
      />,
    );
    const productUrlInput = screen.getByLabelText('t_productUrl');
    fireEvent.change(productUrlInput, {
      target: { value: 'https://app.example.com/?fpr=alex99' },
    });
    expect(onChange).toHaveBeenCalledWith('productUrl', 'https://app.example.com/?fpr=alex99');
    expect(onChange).toHaveBeenCalledWith('affiliateCode', 'alex99');
  });

  it('blocks javascript: partnerPortalUrl and hides stale extractedHint on parent reset', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <NicheFormProductInputs
        values={{
          productName: 'ElevenLabs',
          productUrl: 'https://elevenlabs.io',
          affiliateCode: '',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'GLOBAL',
        }}
        locale="vi"
        partnerPortalUrl="javascript:alert(1)"
        onChange={onChange}
        t={mockT}
      />,
    );

    expect(screen.queryByTestId('affiliate-portal-shortcut')).toBeNull();

    fireEvent.change(screen.getByLabelText('t_affiliateCode'), {
      target: { value: 'https://try.elevenlabs.io/ig8a7pwo482m' },
    });
    rerender(
      <NicheFormProductInputs
        values={{
          productName: 'ElevenLabs',
          productUrl: 'https://elevenlabs.io',
          affiliateCode: 'ig8a7pwo482m',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'GLOBAL',
        }}
        locale="vi"
        partnerPortalUrl="https://elevenlabs.io/affiliates"
        onChange={onChange}
        t={mockT}
      />,
    );
    expect(screen.getByTestId('affiliate-code-extracted-hint')).toBeTruthy();

    rerender(
      <NicheFormProductInputs
        values={{
          productName: 'Linear',
          productUrl: 'https://linear.app',
          affiliateCode: '',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'GLOBAL',
        }}
        locale="vi"
        partnerPortalUrl="https://elevenlabs.io/affiliates"
        onChange={onChange}
        t={mockT}
      />,
    );
    expect(screen.queryByTestId('affiliate-code-extracted-hint')).toBeNull();
    expect(screen.getByTestId('affiliate-portal-shortcut')).toBeTruthy();
  });
});

describe('NichePrerenderChecklistStrip', () => {
  it('shows 4-gate readiness transitions, 1-click US fix for crypto_global, and expandable 4-scenario drawer', () => {
    const onQuickFix = vi.fn();
    const { rerender } = render(
      <NichePrerenderChecklistStrip
        niche="crypto_global"
        values={{
          productName: 'Binance Global',
          productUrl: 'https://accounts.binance.com/register',
          affiliateCode: '',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'VN',
          commissionTerms: '20% Spot Rebate',
          maxRenderCostCents: 250,
        }}
        readinessReport={makeReadinessReport()}
        partnerPortalUrl="https://www.binance.com/en/activity/affiliate"
        locale="vi"
        onQuickFixJurisdiction={onQuickFix}
      />,
    );

    expect(screen.getByTestId('niche-prerender-checklist').textContent).toContain('1/4');
    const quickFixBtn = screen.getByTestId('prerender-quickfix-us');
    fireEvent.click(quickFixBtn);
    expect(onQuickFix).toHaveBeenCalledWith('US');

    const toggleBtn = screen.getByTestId('niche-prerender-scenarios-toggle');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');

    const drawer = screen.getByTestId('niche-prerender-scenarios-drawer');
    expect(drawer.textContent).toContain('[TH1]');
    expect(drawer.textContent).toContain('[TH2]');
    expect(drawer.textContent).toContain('[TH3]');
    expect(drawer.textContent).toContain('[TH4]');
    expect(screen.getByRole('link', { name: /Hướng Dẫn Toàn Tập/i }).getAttribute('href')).toBe(
      '/guide',
    );
    expect(screen.getByRole('link', { name: /Runbook Vận Hành/i }).getAttribute('href')).toBe(
      '/dashboard/docs/runbooks',
    );

    rerender(
      <NichePrerenderChecklistStrip
        niche="crypto_global"
        values={{
          productName: 'Binance Global',
          productUrl: 'https://accounts.binance.com/register',
          affiliateCode: 'MY_REAL_REF',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'US',
          commissionTerms: '20% Spot Rebate',
          estimatedCommissionUsd: 35,
          maxRenderCostCents: 250,
        }}
        readinessReport={makeReadinessReport()}
        locale="vi"
        onQuickFixJurisdiction={onQuickFix}
      />,
    );
    expect(screen.getByTestId('niche-prerender-checklist').textContent).toContain('4/4');
  });

  it('marks raw non-referral URL in affiliateCode as not ready and reports missing admin auth distinctly', () => {
    render(
      <NichePrerenderChecklistStrip
        niche="saas_global"
        values={{
          productName: 'ElevenLabs',
          productUrl: 'https://elevenlabs.io',
          affiliateCode: 'https://elevenlabs.io',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'GLOBAL',
          commissionTerms: '$20 flat',
          maxRenderCostCents: 200,
        }}
        readinessReport={makeReadinessReport({ adminAuthorized: false })}
        locale="vi"
        onQuickFixJurisdiction={vi.fn()}
      />,
    );

    expect(screen.getByTestId('prerender-gate-1').textContent).toContain('Quản Trị Workspace');
    expect(screen.getByTestId('prerender-gate-2').textContent).toContain('chưa chứa mã ref');
  });
});

describe('NicheCampaignForm hand-holding & vanityCoupon preservation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('localizes MISSING_CREATOR_AFFILIATE_CODE in Vietnamese and preserves vanityCoupon on dispatch', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    vi.mocked(previewNicheVideoPlanAction).mockResolvedValueOnce({
      success: false,
      code: 'MISSING_CREATOR_AFFILIATE_CODE',
      error: 'A creator-owned BYOK affiliateCode is required for live campaigns.',
    });

    const onDispatchedDetails = vi.fn();
    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        onDispatchedDetails={onDispatchedDetails}
        locale="vi"
        t={mockT}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 't_btnGenerate' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('CHƯA trừ $0.00 nào từ ví fal.ai');

    const planResult = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      affiliateCode: 'ig8a7pwo482m',
    });
    if (!planResult.ok) throw new Error('Failed to create sample plan');

    vi.mocked(previewNicheVideoPlanAction).mockResolvedValueOnce({
      success: true,
      data: planResult.value,
    });
    vi.mocked(dispatchNicheVideoCampaignAction).mockResolvedValueOnce({
      success: true,
      data: {
        planId: 'plan_el_1',
        trackedUrl: 'https://elevenlabs.io/?ref=ig8a7pwo482m',
        dispatched: true,
      },
    });

    fireEvent.change(screen.getByLabelText('t_affiliateCode'), {
      target: { value: 'ig8a7pwo482m' },
    });
    fireEvent.change(screen.getByLabelText('t_vanityCoupon'), {
      target: { value: 'VOICE20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 't_btnGenerate' }));

    await waitFor(() => {
      expect(onDispatchedDetails).toHaveBeenCalledWith(
        expect.objectContaining({
          vanityCoupon: 'VOICE20',
        }),
      );
    });
  });

  it('wires prefilledZaiDeal.programUrl into partner portal shortcut links', () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const sampleDeal = ZAI_VERIFIED_DEALS[0];

    render(
      <NicheCampaignForm
        onPlanGenerated={vi.fn()}
        onDispatched={vi.fn()}
        prefilledZaiDeal={sampleDeal}
        locale="vi"
        t={mockT}
      />,
    );

    expect(screen.getByTestId('affiliate-portal-shortcut').getAttribute('href')).toBe(
      sampleDeal.programUrl,
    );
  });
});
