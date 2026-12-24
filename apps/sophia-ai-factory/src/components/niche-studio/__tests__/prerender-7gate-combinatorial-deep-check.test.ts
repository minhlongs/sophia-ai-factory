/**
 * Exhaustive 7-Gate Pre-Render Combinatorial Deep-Check Suite ($0.00 Spend)
 *
 * Sweeps the full Cartesian matrix across all 7 pre-render gates:
 * 1. Jurisdiction compliance (saas_global / crypto_global × GLOBAL/US/EU/SG/JP/VN/unknown)
 * 2. Creator affiliateCode & URL auto-extractor
 * 3. Commission terms & 90-day payback math parser
 * 4. Miếu Toán margin guard (RED_VETO / YELLOW_PROBE_ONLY / GREEN_GO) & Auto-Tier B-Roll
 * 5. Capital Ladder 3-video/72h probe cap & Tier-2 promotion triggers
 * 6. KOL Persona niche fit & tenant-scoped B-Roll R2 asset guard
 * 7. Bilingual vi/en error localizer (code + raw-message fallbacks), Crypto jurisdiction
 *    dropdown annotations, and NicheCampaignForm save-offer/generate localization
 *
 * @module components/niche-studio/__tests__/prerender-7gate-combinatorial-deep-check.test
 */

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { evaluateJurisdictionCompliance } from '@/tree/video/compliance/jurisdiction-compliance-guard';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { extractCreatorAffiliateCode } from '@/tree/affiliates/affiliate-code-extractor';
import {
  parseCommissionUsdFromTerms,
  parsePayback90dCommissionUsdFromTerms,
} from '@/tree/affiliate/offers/commission-terms-parser';
import {
  evaluatePreDispatchMieuToanGuard,
  resolveAutoTierBrollMode,
} from '@/forest/actions/niche-video-margin-guard';
import { evaluateCapitalTier } from '@/tree/strategy/capital-ladder';
import { assertPersonaOfferFit } from '@/tree/video/persona/persona-offer-fit';
import { isTenantScopedBrollAssetRef } from '@/forest/actions/niche-video-action-helpers';
import { saveNicheWorkspaceOfferAction } from '@/forest/actions/opc-readiness-actions';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';
import { localizeNichePrerenderError } from '../niche-prerender-error-localizer';
import { NicheFormProductInputs } from '../niche-form-product-inputs';
import { NicheCampaignForm } from '../niche-campaign-form';

vi.mock('@/navigation', () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => React.createElement('a', { href, className }, children),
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
const ALL_JURISDICTIONS = ['GLOBAL', 'US', 'EU', 'SG', 'JP', 'VN'] as const;
const CRYPTO_ALLOWED = new Set<string>(['US', 'EU', 'JP']);

describe('7-Gate Pre-Render Combinatorial Deep-Check Matrix', () => {
  describe('Gate 1: Jurisdiction compliance × niche Cartesian matrix', () => {
    it.each(ALL_JURISDICTIONS)('allows saas_global for jurisdiction %s', (jurisdiction) => {
      const compliance = evaluateJurisdictionCompliance('saas_global', jurisdiction);
      expect(compliance.isAllowed).toBe(true);

      const plan = createNicheVideoCampaignPlan({
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'ElevenLabs',
        productUrl: 'https://elevenlabs.io',
        affiliateCode: 'ig8a7pwo482m',
        jurisdiction,
      });
      expect(plan.ok).toBe(true);
    });

    it.each(ALL_JURISDICTIONS)(
      'enforces fail-closed crypto_global matrix for jurisdiction %s',
      (jurisdiction) => {
        const compliance = evaluateJurisdictionCompliance('crypto_global', jurisdiction);
        const expectedAllowed = CRYPTO_ALLOWED.has(jurisdiction);
        expect(compliance.isAllowed).toBe(expectedAllowed);

        const plan = createNicheVideoCampaignPlan({
          niche: 'crypto_global',
          blueprintId: 'crypto_fee_discount_signup_bonus',
          productName: 'Bybit Global',
          productUrl: 'https://bybit.com/register',
          affiliateCode: 'vip88code',
          jurisdiction,
        });
        expect(plan.ok).toBe(expectedAllowed);

        if (!plan.ok) {
          const expectedCode =
            jurisdiction === 'VN'
              ? 'VIETNAM_PROMOTIONAL_BAN'
              : jurisdiction === 'SG'
                ? 'SINGAPORE_MAS_PSN08_RETAIL_BAN'
                : 'JURISDICTION_UNASSESSED_OR_BLOCKED';
          expect(plan.error.code).toBe(expectedCode);
        }
      },
    );

    it('fails closed on unassessed crypto jurisdictions and supports draftMode staging only for unassessed', () => {
      const ukCheck = evaluateJurisdictionCompliance('crypto_global', 'UK');
      expect(ukCheck.isAllowed).toBe(false);
      expect(ukCheck.reason).toBe('JURISDICTION_UNASSESSED_OR_BLOCKED');

      const stagedDraft = createNicheVideoCampaignPlan({
        niche: 'crypto_global',
        blueprintId: 'crypto_fee_discount_signup_bonus',
        productName: 'Bybit Global',
        productUrl: 'https://bybit.com/register',
        jurisdiction: 'GLOBAL',
        draftMode: true,
      });
      expect(stagedDraft.ok).toBe(true);
      if (stagedDraft.ok) {
        expect(stagedDraft.value.requiresCeoApproval).toBe(true);
      }

      const vnDraft = createNicheVideoCampaignPlan({
        niche: 'crypto_global',
        blueprintId: 'crypto_fee_discount_signup_bonus',
        productName: 'Bybit Global',
        productUrl: 'https://bybit.com/register',
        jurisdiction: 'VN',
        draftMode: true,
      });
      expect(vnDraft.ok).toBe(false);
    });
  });

  describe('Gate 2: Creator affiliateCode extraction & live-campaign guard', () => {
    it('extracts partner codes from shortlinks and query params while rejecting blocked defaults', () => {
      expect(extractCreatorAffiliateCode('https://try.elevenlabs.io/ig8a7pwo482m').code).toBe(
        'ig8a7pwo482m',
      );
      expect(extractCreatorAffiliateCode('https://tool.dev/?via=creator42').code).toBe('creator42');
      expect(extractCreatorAffiliateCode('https://tool.dev/?ref=sophia_partner').code).toBe('');

      for (const badCode of ['', '   ', 'sophia_partner', 'SOPHIA_PARTNER']) {
        const res = createNicheVideoCampaignPlan({
          niche: 'saas_global',
          blueprintId: 'saas_problem_agitation_solution',
          productName: 'ElevenLabs',
          productUrl: 'https://elevenlabs.io',
          affiliateCode: badCode,
          jurisdiction: 'GLOBAL',
        });
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.error.code).toBe('MISSING_CREATOR_AFFILIATE_CODE');
        }
      }
    });
  });

  describe('Gate 3 & 4: Commission parser, Miếu Toán margin guard & Auto-Tier B-Roll', () => {
    it('parses honest USD commissions and fails closed on percentage-only terms without price', () => {
      expect(parseCommissionUsdFromTerms('30% recurring 12 months')).toBeUndefined();
      expect(
        parseCommissionUsdFromTerms('30% recurring 12 months', { productPriceUsd: 100 }),
      ).toBe(30);
      expect(
        parseCommissionUsdFromTerms('30% recurring', { estimatedCommissionUsd: 45 }),
      ).toBe(45);
      expect(parseCommissionUsdFromTerms('$50 CPA')).toBe(50);

      const payback90d = parsePayback90dCommissionUsdFromTerms('30% recurring 12 months', {
        productPriceUsd: 100,
      });
      expect(payback90d).toBeDefined();
      expect(payback90d ?? 0).toBeGreaterThan(30);
    });

    it('sweeps RED_VETO, YELLOW_PROBE_ONLY, GREEN_GO, and graceful skip in Miếu Toán guard', () => {
      const skipped = evaluatePreDispatchMieuToanGuard({
        estimatedVideoCostUsd: 0.5,
        channelIntent: 'SEARCH_HIGH_INTENT',
        hasByokCap: true,
      });
      expect(skipped).toEqual({ ok: true, skipped: true });

      const redVeto = evaluatePreDispatchMieuToanGuard({
        commissionUsd: 2,
        payback90dCommissionUsd: 2,
        estimatedVideoCostUsd: 5,
        channelIntent: 'FEED_COLD_FYP',
        hasByokCap: false,
      });
      expect(redVeto.ok).toBe(false);
      if (!redVeto.ok) {
        expect(redVeto.code).toBe('MIEU_TOAN_RED_NO_GO');
        expect(redVeto.evaluation.verdict).toBe('RED_VETO');
      }

      const yellowProbe = evaluatePreDispatchMieuToanGuard({
        commissionUsd: 20,
        payback90dCommissionUsd: 20,
        estimatedVideoCostUsd: 0.4,
        channelIntent: 'FEED_COLD_FYP',
        hasByokCap: false,
      });
      expect(yellowProbe.ok).toBe(true);
      if (yellowProbe.ok && !yellowProbe.skipped) {
        expect(yellowProbe.evaluation.verdict).toBe('YELLOW_PROBE_ONLY');
      }

      const greenGo = evaluatePreDispatchMieuToanGuard({
        commissionUsd: 60,
        payback90dCommissionUsd: 150,
        estimatedVideoCostUsd: 0.4,
        channelIntent: 'SEARCH_HIGH_INTENT',
        hasByokCap: true,
      });
      expect(greenGo.ok).toBe(true);
      if (greenGo.ok && !greenGo.skipped) {
        expect(greenGo.evaluation.verdict).toBe('GREEN_GO');
      }
    });

    it('enforces Auto-Tier B-Roll max-viral default across explicit, YELLOW, winning, cold, and low-budget states', () => {
      expect(
        resolveAutoTierBrollMode({
          explicitBrollMode: 'motion_pro_i2v',
          niche: 'saas_global',
          hookDirective: null,
          estimatedVideoCostUsd: 0.5,
        }),
      ).toBe('motion_pro_i2v');

      expect(
        resolveAutoTierBrollMode({
          niche: 'crypto_global',
          hookDirective: null,
          estimatedVideoCostUsd: 1.5,
        }),
      ).toBe('motion_pro_i2v');

      expect(
        resolveAutoTierBrollMode({
          niche: 'saas_global',
          hookDirective: {
            mode: 'winning',
            winningHook: 'Stop paying $99/mo',
            existingPatterns: [],
          },
          maxRenderCostCents: 250,
          estimatedVideoCostUsd: 2.5,
          mieuToanVerdict: 'YELLOW_PROBE_ONLY',
        }),
      ).toBe('motion_pro_i2v');

      expect(
        resolveAutoTierBrollMode({
          niche: 'saas_global',
          hookDirective: {
            mode: 'winning',
            winningHook: 'Stop paying $99/mo',
            existingPatterns: [],
          },
          maxRenderCostCents: 200,
          estimatedVideoCostUsd: 2.0,
          mieuToanVerdict: 'GREEN_GO',
        }),
      ).toBe('motion_pro_i2v');

      expect(
        resolveAutoTierBrollMode({
          niche: 'saas_global',
          hookDirective: null,
          maxRenderCostCents: 200,
          estimatedVideoCostUsd: 2.0,
          mieuToanVerdict: 'GREEN_GO',
        }),
      ).toBe('motion_pro_i2v');

      expect(
        resolveAutoTierBrollMode({
          niche: 'saas_global',
          hookDirective: null,
          maxRenderCostCents: 80,
          estimatedVideoCostUsd: 0.8,
          mieuToanVerdict: 'GREEN_GO',
        }),
      ).toBe('standard_4beat');
    });
  });

  describe('Gate 5: Capital Ladder 3-video/72h probe cap & Tier-2 promotion', () => {
    it('enforces 3-video/72h cap and promotes on clicks, trialLeads, conversions, or override', () => {
      const scout = evaluateCapitalTier({ scoutPassed: false });
      expect(scout.recommendedTier).toBe('TIER_0_SCOUT');

      const probeAvailable = evaluateCapitalTier({ scoutPassed: true, probeVideosIn72h: 2 });
      expect(probeAvailable.recommendedTier).toBe('TIER_1_PROBE');
      expect(probeAvailable.canProduce).toBe(true);
      expect(probeAvailable.remainingProbeQuota72h).toBe(1);

      const probeCapped = evaluateCapitalTier({ scoutPassed: true, probeVideosIn72h: 3 });
      expect(probeCapped.canProduce).toBe(false);
      expect(probeCapped.remainingProbeQuota72h).toBe(0);

      expect(evaluateCapitalTier({ clicks72h: 15 }).recommendedTier).toBe('TIER_2_HEYGEN');
      expect(evaluateCapitalTier({ trialLeads: 2 }).recommendedTier).toBe('TIER_2_HEYGEN');
      expect(evaluateCapitalTier({ conversions: 1 }).recommendedTier).toBe('TIER_2_HEYGEN');
      expect(evaluateCapitalTier({ forceTier2Override: true }).overrideAudited).toBe(true);
    });
  });

  describe('Gate 6: Persona niche fit & tenant-scoped B-Roll asset guard', () => {
    it('blocks cross-niche persona conflicts and allows matching or general personas', () => {
      expect(
        assertPersonaOfferFit({ displayName: 'Alex Dev', niche: 'saas_devtools' }, 'saas_global')
          .ok,
      ).toBe(true);
      expect(
        assertPersonaOfferFit({ displayName: 'General KOL', niche: 'lifestyle' }, 'crypto_global')
          .ok,
      ).toBe(true);

      const mismatch = assertPersonaOfferFit(
        { displayName: 'Alex Dev', niche: 'b2b_saas' },
        'crypto_global',
      );
      expect(mismatch.ok).toBe(false);
      if (!mismatch.ok) {
        expect(mismatch.code).toBe('PERSONA_NICHE_MISMATCH');
        expect(mismatch.reason.toLowerCase()).toContain('conflicts with offer niche');
      }
    });

    it('restricts R2 B-Roll keys to active tenant prefix and blocks traversal/unsafe schemes', () => {
      expect(isTenantScopedBrollAssetRef('tenants/ws_alpha/broll/clip.mp4', 'ws_alpha')).toBe(true);
      expect(isTenantScopedBrollAssetRef('tenants/ws_other/broll/clip.mp4', 'ws_alpha')).toBe(
        false,
      );
      expect(isTenantScopedBrollAssetRef('tenants/default/broll/clip.mp4', 'default')).toBe(false);
      expect(isTenantScopedBrollAssetRef('tenants/ws_alpha/../ws_other/a.mp4', 'ws_alpha')).toBe(
        false,
      );
      expect(isTenantScopedBrollAssetRef('https://cdn.example.com/clip.mp4', 'ws_alpha')).toBe(
        true,
      );
      expect(isTenantScopedBrollAssetRef('javascript:alert(1)', 'ws_alpha')).toBe(false);
      expect(isTenantScopedBrollAssetRef('http://insecure.example.com/a.mp4', 'ws_alpha')).toBe(
        false,
      );
    });
  });

  describe('Gate 7: Bilingual error localizer, Crypto dropdown UX & form error routing', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.clearAllMocks();
    });

    it('matches raw backend messages without error codes in both vi and en with $0.00 reassurance', () => {
      const rawCases: Array<{ rawError: string; expectVi: string; expectEn: string }> = [
        {
          rawError: 'Campaign rejected: Fail-Closed Regulated Crypto Policy (Unassessed Jurisdiction)',
          expectVi: 'US, EU hoặc JP',
          expectEn: 'US, EU, or JP',
        },
        {
          rawError: 'Blocked by Nghị định 52/2024/NĐ-CP',
          expectVi: 'Nghị định 52/2024',
          expectEn: 'Decree 52/2024',
        },
        {
          rawError: 'Blocked by MAS PSN08 retail crypto guidelines',
          expectVi: 'MAS PSN08',
          expectEn: 'MAS PSN08',
        },
        {
          rawError: 'Render blocked: Break even views exceed 5,000',
          expectVi: 'Miếu Toán',
          expectEn: '90-day payback',
        },
        {
          rawError: 'Chặn render do không đạt điểm hòa vốn',
          expectVi: 'Miếu Toán',
          expectEn: '90-day payback',
        },
        {
          rawError: 'Requested cap exceeds the proposed Gate 1 vertical ceiling ($25.00)',
          expectVi: '120–250 xu',
          expectEn: '120–250 cents',
        },
        {
          rawError: 'Persona "Alex" (niche: saas) conflicts with offer niche "crypto_global"',
          expectVi: 'KOL Persona',
          expectEn: 'KOL Persona',
        },
        {
          rawError: 'Kill switch is active (or its state is unknown); render blocked',
          expectVi: 'Kill Switch',
          expectEn: 'Kill Switch',
        },
      ];

      for (const entry of rawCases) {
        const viMsg = localizeNichePrerenderError({ rawError: entry.rawError, locale: 'vi' });
        const enMsg = localizeNichePrerenderError({ rawError: entry.rawError, locale: 'en' });
        expect(viMsg).toContain('$0.00');
        expect(viMsg).toContain(entry.expectVi);
        expect(enMsg).toContain('$0.00 fal.ai credit was spent');
        expect(enMsg).toContain(entry.expectEn);
      }

      // Explicit backend code must always outrank fuzzy raw-text substring heuristics.
      expect(
        localizeNichePrerenderError({
          code: 'KILL_SWITCH_ACTIVE_OR_UNKNOWN',
          rawError: 'Kill switch is active (or its state is unknown); render blocked',
          locale: 'vi',
        }),
      ).toContain('Kill Switch');
    });

    it('annotates Crypto jurisdiction dropdown options while preserving exact option values', () => {
      const baseValues = {
        productName: 'Bybit',
        productUrl: 'https://bybit.com',
        affiliateCode: 'vip88',
        subId: '',
        vanityCoupon: '',
        jurisdiction: 'US',
      };
      const { rerender } = render(
        React.createElement(NicheFormProductInputs, {
          values: baseValues,
          niche: 'crypto_global',
          locale: 'vi',
          onChange: vi.fn(),
          t: mockT,
        }),
      );

      const select = screen.getByLabelText('t_jurisdiction') as unknown as HTMLSelectElement;
      const optionValues = Array.from(select.options).map((opt) => opt.value);
      expect(optionValues).toEqual(['GLOBAL', 'US', 'EU', 'SG', 'JP', 'VN']);
      expect(select.options[0].textContent).toContain('⛔ Global — Chỉ SaaS (Chặn ở Crypto)');
      expect(select.options[1].textContent).toContain('✓ United States (FTC & CFTC 4.41)');
      expect(select.options[3].textContent).toContain('⛔ Singapore (MAS PSN08 — Chặn ở Crypto)');
      expect(select.options[5].textContent).toContain('⛔ Vietnam (NĐ 52/2024 — Chặn ở Crypto)');
      expect(screen.getByTestId('crypto-jurisdiction-helper').textContent).toContain(
        'Ngách Crypto Global bắt buộc chọn US, EU hoặc JP',
      );

      rerender(
        React.createElement(NicheFormProductInputs, {
          values: baseValues,
          niche: 'crypto_global',
          locale: 'en',
          onChange: vi.fn(),
          t: mockT,
        }),
      );
      expect(select.options[0].textContent).toContain('⛔ Global — SaaS Only (Blocked on Crypto)');
      expect(screen.getByTestId('crypto-jurisdiction-helper').textContent).toContain(
        'Crypto Global requires US, EU, or JP',
      );

      rerender(
        React.createElement(NicheFormProductInputs, {
          values: baseValues,
          niche: 'saas_global',
          locale: 'vi',
          onChange: vi.fn(),
          t: mockT,
        }),
      );
      expect(select.options[0].textContent).toBe('Global (Default)');
      expect(screen.queryByTestId('crypto-jurisdiction-helper')).toBeNull();
    });

    it('routes handleSaveOfferOnly (failure + throw), preview failure, and dispatch failure through localizer', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

      vi.mocked(saveNicheWorkspaceOfferAction)
        .mockResolvedValueOnce({
          success: false,
          error: 'Campaign rejected: Fail-Closed Regulated Crypto Policy (Unassessed Jurisdiction)',
        })
        .mockRejectedValueOnce(new Error('Kill switch is active; render blocked'));

      const validPlan = createNicheVideoCampaignPlan({
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'ElevenLabs',
        productUrl: 'https://elevenlabs.io',
        affiliateCode: 'ig8a7pwo482m',
      });
      if (!validPlan.ok) throw new Error('Expected valid sample plan');

      vi.mocked(previewNicheVideoPlanAction)
        .mockResolvedValueOnce({
          success: false,
          error: 'Campaign rejected: Fail-Closed Regulated Crypto Policy (Unassessed Jurisdiction)',
        })
        .mockResolvedValueOnce({
          success: true,
          data: validPlan.value,
        });
      vi.mocked(dispatchNicheVideoCampaignAction).mockResolvedValueOnce({
        success: false,
        error: 'Requested cap exceeds the proposed Gate 1 vertical ceiling',
      });

      render(
        React.createElement(NicheCampaignForm, {
          onPlanGenerated: vi.fn(),
          onDispatched: vi.fn(),
          locale: 'vi',
          t: mockT,
        }),
      );

      fireEvent.click(screen.getByRole('button', { name: 't_btnSaveOfferZeroCost' }));
      const saveAlert = await screen.findByRole('alert');
      expect(saveAlert.textContent).toContain('CHƯA trừ $0.00 nào từ ví fal.ai');
      expect(saveAlert.textContent).toContain('US, EU hoặc JP');
      expect(saveAlert.className).toContain('text-destructive');
      expect(saveAlert.className).not.toContain('text-rose-');

      // Throwing save action must recover button state and show localized Kill Switch alert.
      fireEvent.click(screen.getByRole('button', { name: 't_btnSaveOfferZeroCost' }));
      const throwAlert = await screen.findByRole('alert');
      expect(throwAlert.textContent).toContain('Kill Switch');
      expect(
        (screen.getByRole('button', { name: 't_btnSaveOfferZeroCost' }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);

      fireEvent.click(screen.getByRole('button', { name: 't_btnGenerate' }));
      const previewAlert = await screen.findByRole('alert');
      expect(previewAlert.textContent).toContain('US, EU hoặc JP');

      // Preview succeeds -> dispatch fails with raw budget ceiling message -> localized alert.
      fireEvent.click(screen.getByRole('button', { name: 't_btnGenerate' }));
      const dispatchAlert = await screen.findByRole('alert');
      expect(dispatchAlert.textContent).toContain('120–250 xu');
    });
  });
});
