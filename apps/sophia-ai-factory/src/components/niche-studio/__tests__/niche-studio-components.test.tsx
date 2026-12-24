/**
 * Niche Studio Components Vitest Suite
 *
 * Verifies rendering of header, inputs, storyboard card, and video compliance player.
 * @module components/niche-studio/__tests__/niche-studio-components.test
 */

import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NicheStudioHeader } from '../niche-studio-header';
import { NicheFormProductInputs } from '../niche-form-product-inputs';
import { StoryboardPreviewCard } from '../storyboard-preview-card';
import { VideoCompliancePreviewPlayer } from '../video-compliance-preview-player';
import {
  createNicheVideoCampaignPlan,
  type NicheVideoCampaignPlan,
} from '@/tree/video/blueprints/niche-video-service';
import { NicheConversionStatsCard } from '../niche-conversion-stats-card';
import { NicheSyndicationPreviewCard } from '../niche-syndication-preview-card';
import { NicheHookVariantsCard } from '../niche-hook-variants-card';
import { NicheCampaignForm, resolveActiveLocale } from '../niche-campaign-form';
import {
  previewNicheVideoPlanAction,
  dispatchNicheVideoCampaignAction,
} from '@/forest/actions/niche-video-actions';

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
import { NICHE_BLUEPRINTS } from '../niche-campaign-selectors';
import { getBlueprintById } from '@/seed/config/video-blueprints';

const mockT = (key: string) => `trans_${key}`;

describe('Niche Studio Components', () => {
  describe('NicheStudioHeader', () => {
    it('renders title and operational readiness badges', () => {
      const { rerender } = render(<NicheStudioHeader t={mockT} />);
      expect(screen.getByText('trans_badge')).toBeDefined();
      expect(screen.getByText('trans_title')).toBeDefined();
      expect(screen.getByText('BYOK Setup Required')).toBeDefined();

      rerender(<NicheStudioHeader t={mockT} renderReady locale="vi" />);
      expect(screen.getByText('1-Key BYOK Sẵn sàng')).toBeDefined();

      rerender(<NicheStudioHeader t={mockT} renderReady locale="en" />);
      expect(screen.getByText('1-Key BYOK Ready')).toBeDefined();
    });
  });

  describe('NicheFormProductInputs', () => {
    it('renders input fields and fires onChange callback', () => {
      const handleChange = vi.fn();
      render(
        <NicheFormProductInputs
          values={{
            productName: 'Linear',
            productUrl: 'https://linear.app',
            affiliateCode: 'CODE10',
            subId: 'sub_01',
            vanityCoupon: 'SAVE10',
            jurisdiction: 'GLOBAL',
          }}
          onChange={handleChange}
          t={mockT}
        />,
      );

      const nameInput = screen.getByDisplayValue('Linear');
      fireEvent.change(nameInput, { target: { value: 'Linear App V2' } });

      expect(handleChange).toHaveBeenCalledWith('productName', 'Linear App V2');
    });

    it('renders optional KOL Persona selector with Standard Mode default and fires personaId changes', () => {
      const handleChange = vi.fn();
      render(
        <NicheFormProductInputs
          values={{
            productName: 'Linear',
            productUrl: 'https://linear.app',
            affiliateCode: 'CODE10',
            subId: 'sub_01',
            vanityCoupon: 'SAVE10',
            jurisdiction: 'GLOBAL',
          }}
          personas={[
            { id: 'persona_1', slug: 'alex-saas', displayName: 'Alex SaaS' },
          ]}
          onChange={handleChange}
          t={mockT}
        />,
      );

      const personaSelect = screen.getByLabelText('trans_kolPersona') as unknown as HTMLSelectElement;
      expect(personaSelect.value).toBe('');
      expect(screen.getByText('trans_personaStandardMode')).toBeDefined();
      expect(screen.getByText('Alex SaaS (alex-saas)')).toBeDefined();

      fireEvent.change(personaSelect, { target: { value: 'persona_1' } });
      expect(handleChange).toHaveBeenCalledWith('personaId', 'persona_1');

      fireEvent.change(personaSelect, { target: { value: '' } });
      expect(handleChange).toHaveBeenCalledWith('personaId', undefined);
    });
  });

  describe('StoryboardPreviewCard', () => {
    const planResult = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'FlowCraft AI',
      productUrl: 'https://flowcraft.ai',
      affiliateCode: 'SOPHIA',
    });
    if (!planResult.ok) {
      throw new Error(`Failed to create sample SaaS plan: ${planResult.error.message}`);
    }
    const samplePlan: NicheVideoCampaignPlan = planResult.value;

    it('renders plan summary, duration, and scene details', () => {
      render(<StoryboardPreviewCard plan={samplePlan} t={mockT} />);
      expect(screen.getByText(samplePlan.blueprint.name)).toBeDefined();
      expect(screen.getByText('60s (9:16)')).toBeDefined();
      expect(screen.getByText(new RegExp(samplePlan.storyboard.scenes[0].name))).toBeDefined();
      expect(screen.getByText(samplePlan.trackedUrl)).toBeDefined();
    });
  });

  describe('VideoCompliancePreviewPlayer', () => {
    it('renders placeholder state when plan is null', () => {
      render(
        <VideoCompliancePreviewPlayer
          plan={null}
          dispatchedPlanId={null}
          t={mockT}
        />,
      );
      expect(screen.getByText('trans_playerEmptyTitle')).toBeDefined();
    });

    it('renders compliance warning overlay and product name when plan is provided', () => {
      const cryptoResult = createNicheVideoCampaignPlan({
        niche: 'crypto_global',
        blueprintId: 'crypto_fee_discount_signup_bonus',
        productName: 'Bybit Derivatives',
        productUrl: 'https://bybit.com/register',
        affiliateCode: 'SOPHIA',
        jurisdiction: 'US',
      });
      if (!cryptoResult.ok) {
        throw new Error(`Failed to create crypto plan: ${cryptoResult.error.message}`);
      }
      const sampleCryptoPlan: NicheVideoCampaignPlan = cryptoResult.value;

      render(
        <VideoCompliancePreviewPlayer
          plan={sampleCryptoPlan}
          dispatchedPlanId="plan_crypto_999"
          t={mockT}
        />,
      );

      expect(screen.getByText('Bybit Derivatives')).toBeDefined();
      expect(
        screen.getByText(new RegExp(sampleCryptoPlan.overlaySpec!.bottomThirdBanner.text)),
      ).toBeDefined();
      expect(screen.getByText(/trans_dispatchedTitle/)).toBeDefined();
    });
  });

  describe('NicheConversionStatsCard', () => {
    it('renders truthful unavailable state when no postback telemetry is connected and real values when connected', () => {
      render(<NicheConversionStatsCard niche="saas_global" t={mockT} />);
      expect(screen.getByText(/trans_statsTitle/)).toBeDefined();
      expect(screen.getByText('Awaiting postback telemetry')).toBeDefined();
      expect(screen.queryByText('14.2K')).toBeNull();
      expect(screen.queryByText('$2,240/mo')).toBeNull();
      expect(screen.getByText('trans_metricMrr')).toBeDefined();

      render(
        <NicheConversionStatsCard
          niche="crypto_global"
          t={mockT}
          telemetry={{
            connected: true,
            views: 320,
            clicks: 42,
            conversions: 5,
            revenueUsd: 125.5,
          }}
        />,
      );
      expect(screen.getByText('trans_metricRebates')).toBeDefined();
      expect(screen.getByText('320')).toBeDefined();
      expect(screen.getByText('$125.50')).toBeDefined();
    });
  });

  describe('NicheSyndicationPreviewCard', () => {
    it('renders empty placeholder if syndication is null', () => {
      render(<NicheSyndicationPreviewCard syndication={null} t={mockT} />);
      expect(screen.getByText('trans_syndicationEmpty')).toBeDefined();
    });
  });

  describe('NicheHookVariantsCard', () => {
    it('renders empty placeholder if hookPackage is null', () => {
      render(
        <NicheHookVariantsCard
          hookPackage={null}
          selectedHookId={null}
          onSelectHook={vi.fn()}
          t={mockT}
        />,
      );
      expect(screen.getByText('trans_hooksEmpty')).toBeDefined();
    });
  });

  describe('NICHE_BLUEPRINTS canonical registry parity', () => {
    it('resolves every UI blueprint option in getBlueprintById without BLUEPRINT_NOT_FOUND', () => {
      for (const option of [
        ...NICHE_BLUEPRINTS.saas_global,
        ...NICHE_BLUEPRINTS.crypto_global,
      ]) {
        const bp = getBlueprintById(option.id);
        expect(bp, `Expected blueprint ${option.id} to exist in registry`).toBeDefined();
      }
    });
  });

  describe('resolveActiveLocale', () => {
    it('resolves explicit locale prop and falls back to pathname or vi', () => {
      expect(resolveActiveLocale('en')).toBe('en');
      expect(resolveActiveLocale('vi')).toBe('vi');
      expect(resolveActiveLocale(undefined)).toBe('vi');
    });
  });

  describe('NicheCampaignForm KOL Persona selector', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.clearAllMocks();
    });

    it('fetches /api/personas best-effort and forwards personaId only when selected', async () => {
      const planResult = createNicheVideoCampaignPlan({
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'FlowCraft AI',
        productUrl: 'https://flowcraft.ai',
        affiliateCode: 'SOPHIA',
      });
      if (!planResult.ok) throw new Error('Failed to build sample plan');

      vi.mocked(previewNicheVideoPlanAction).mockResolvedValue({
        success: true,
        data: planResult.value,
      });
      vi.mocked(dispatchNicheVideoCampaignAction).mockResolvedValue({
        success: true,
        data: {
          planId: 'plan_123',
          trackedUrl: 'https://flowcraft.ai/?ref=SOPHIA',
          dispatched: true,
        },
      });

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              personas: [{ id: 'persona_kol_1', slug: 'minh-kol', displayName: 'Minh KOL' }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
      );

      render(
        <NicheCampaignForm
          onPlanGenerated={vi.fn()}
          onDispatched={vi.fn()}
          locale="en"
          t={mockT}
        />,
      );

      const personaOption = await screen.findByText('Minh KOL (minh-kol)');
      expect(personaOption).toBeDefined();

      // Submit in Standard Mode (no persona selected) -> personaId omitted
      fireEvent.click(screen.getByRole('button', { name: 'trans_btnGenerate' }));
      await waitFor(() => {
        expect(dispatchNicheVideoCampaignAction).toHaveBeenCalledTimes(1);
      });
      const standardPayload = vi.mocked(dispatchNicheVideoCampaignAction).mock.calls[0]?.[0] as Record<string, unknown>;
      expect('personaId' in standardPayload).toBe(false);

      // Select persona -> personaId forwarded
      fireEvent.change(screen.getByLabelText('trans_kolPersona'), {
        target: { value: 'persona_kol_1' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'trans_btnGenerate' }));
      await waitFor(() => {
        expect(dispatchNicheVideoCampaignAction).toHaveBeenCalledTimes(2);
      });
      const kolPayload = vi.mocked(dispatchNicheVideoCampaignAction).mock.calls[1]?.[0] as Record<string, unknown>;
      expect(kolPayload.personaId).toBe('persona_kol_1');
    });

    it('gracefully keeps Standard Mode when /api/personas is unavailable', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

      render(
        <NicheCampaignForm
          onPlanGenerated={vi.fn()}
          onDispatched={vi.fn()}
          locale="vi"
          t={mockT}
        />,
      );

      const personaSelect = (await screen.findByLabelText(
        'trans_kolPersona',
      )) as unknown as HTMLSelectElement;
      expect(personaSelect.options.length).toBe(1);
      expect(personaSelect.value).toBe('');
    });

    it('updates brollMode select and always-Motion-Pro workspace toggle', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

      render(
        <NicheCampaignForm
          onPlanGenerated={vi.fn()}
          onDispatched={vi.fn()}
          locale="en"
          t={mockT}
        />,
      );

      const brollSelect = screen.getByLabelText('trans_brollModeLabel') as unknown as HTMLSelectElement;
      fireEvent.change(brollSelect, { target: { value: 'motion_pro_i2v' } });
      expect(brollSelect.value).toBe('motion_pro_i2v');

      const alwaysToggle = screen.getByRole('checkbox') as unknown as HTMLInputElement;
      fireEvent.click(alwaysToggle);
      await waitFor(() => {
        expect(alwaysToggle.checked).toBe(true);
      });
    });
  });
});

