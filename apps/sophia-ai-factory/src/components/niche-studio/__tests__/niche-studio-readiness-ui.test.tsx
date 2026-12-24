/**
 * Niche Studio Readiness Card & Financial Inputs UI Tests
 *
 * Verifies that `NicheFormProductInputs` renders editable `commissionTerms`
 * and `maxRenderCostCents` inputs with USD conversion, and `NicheGate1ReadinessCard`
 * renders all 6 Gate 1 checks and the unapproved budget proposal notice.
 * @module components/niche-studio/__tests__/niche-studio-readiness-ui.test
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  NicheFormProductInputs,
  type NicheProductFormValues,
} from '../niche-form-product-inputs';
import {
  DEFAULT_CRYPTO_FORM_VALUES,
  DEFAULT_SAAS_FORM_VALUES,
} from '../niche-campaign-selectors';
import { NicheGate1ReadinessCard } from '../niche-gate1-readiness-card';
import { HandoverVideoPreview } from '../handover-video-preview';
import type { OpcGate1ReadinessReport } from '@/tree/affiliate/readiness/opc-gate1-readiness';

vi.mock('@/forest/actions/opc-readiness-actions', () => ({
  getOpcGate1ReadinessAction: vi.fn(),
  saveNicheWorkspaceOfferAction: vi.fn(),
  connectNicheYoutubeChannelAction: vi.fn(),
}));

const t = (key: string) => key;

describe('NicheFormProductInputs financial & offer fields', () => {
  it('renders commissionTerms and maxRenderCostCents inputs with USD preview and fires onChange', () => {
    const onChange = vi.fn();
    const values: NicheProductFormValues = {
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      affiliateCode: 'SOPHIA_VIP',
      subId: 'sub_01',
      vanityCoupon: 'SAVE30',
      jurisdiction: 'GLOBAL',
      commissionTerms: '30% Recurring MRR',
      maxRenderCostCents: 250,
    };

    render(<NicheFormProductInputs values={values} onChange={onChange} t={t} />);

    const commissionInput = screen.getByLabelText('commissionTerms') as HTMLInputElement;
    expect(commissionInput.value).toBe('30% Recurring MRR');
    fireEvent.change(commissionInput, { target: { value: '40% PartnerStack MRR' } });
    expect(onChange).toHaveBeenCalledWith('commissionTerms', '40% PartnerStack MRR');

    const budgetInput = screen.getByLabelText('maxRenderCostCents') as HTMLInputElement;
    expect(budgetInput.value).toBe('250');
    expect(screen.getByText(/\$2\.50 USD/)).toBeTruthy();
    fireEvent.change(budgetInput, { target: { value: '500' } });
    expect(onChange).toHaveBeenCalledWith('maxRenderCostCents', 500);

    const affiliateInput = screen.getByLabelText('affiliateCode') as HTMLInputElement;
    fireEvent.change(affiliateInput, { target: { value: 'CREATOR_REAL_99' } });
    expect(onChange).toHaveBeenCalledWith('affiliateCode', 'CREATOR_REAL_99');

    const subIdInput = screen.getByLabelText('subId') as HTMLInputElement;
    fireEvent.change(subIdInput, { target: { value: 'sub_custom_1' } });
    expect(onChange).toHaveBeenCalledWith('subId', 'sub_custom_1');

    const estCommissionInput = screen.getByLabelText('estimatedCommissionUsd') as HTMLInputElement;
    fireEvent.change(estCommissionInput, { target: { value: '29.5' } });
    expect(onChange).toHaveBeenCalledWith('estimatedCommissionUsd', 29.5);
    fireEvent.change(estCommissionInput, { target: { value: '0' } });
    expect(onChange).toHaveBeenCalledWith('estimatedCommissionUsd', undefined);

    const privacySelect = screen.getByLabelText('publishPrivacyStatus') as unknown as HTMLSelectElement;
    expect(privacySelect.value).toBe('public');
    fireEvent.change(privacySelect, { target: { value: 'unlisted' } });
    expect(onChange).toHaveBeenCalledWith('privacyStatus', 'unlisted');
  });
});

describe('NicheGate1ReadinessCard', () => {
  it('renders readinessBadgeReady and truncated YouTube channel ID when all 6 config presence checks pass', () => {
    const onRefresh = vi.fn();
    const report: OpcGate1ReadinessReport = {
      workspaceId: 'ws_1',
      userId: 'usr_1',
      adminAuthorized: true,
      killSwitchReady: true,
      killSwitchState: { active: false, known: true },
      byokProviders: ['elevenlabs', 'heygen'],
      voiceByokReady: true,
      videoByokReady: true,
      youtubeChannelReady: true,
      youtubeChannelId: 'ch_youtube_owner_999999',
      eligibleSaasOfferIds: ['off_saas_1'],
      eligibleCryptoOfferIds: ['off_crypto_1'],
      configPresentForGate1: true,
      gate1ReadyForLiveProof: true,
      verificationDepth: 'config_presence_only',
      credentialsLiveVerified: false,
      budgetApprovedByCeo: false,
      readinessCheckCostCents: 0,
      blockers: [],
    };

    render(
      <NicheGate1ReadinessCard
        report={report}
        isLoading={false}
        onRefresh={onRefresh}
        t={t}
      />,
    );

    expect(screen.getByText('readinessBadgeReady')).toBeTruthy();
    expect(screen.getByText(/ch_youtube_o/)).toBeTruthy();
    expect(screen.queryByText(/ch_youtube_owner_999999/)).toBeNull();
    expect(screen.queryByTestId('gate1-fal-buying-drawer')).toBeNull();
    fireEvent.click(screen.getByText('readinessRefresh'));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('defaults SaaS and Crypto forms to fal_3key_economy Chinese KOL mode and renders 1-Key FAL_KEY label first', () => {
    expect(DEFAULT_SAAS_FORM_VALUES.talkingHeadMode).toBe('fal_3key_economy');
    expect(DEFAULT_CRYPTO_FORM_VALUES.talkingHeadMode).toBe('fal_3key_economy');

    const onChange = vi.fn();
    render(
      <NicheFormProductInputs
        values={{
          productName: 'Linear App',
          productUrl: 'https://linear.app',
          affiliateCode: '',
          subId: '',
          vanityCoupon: '',
          jurisdiction: 'GLOBAL',
        }}
        onChange={onChange}
        locale="vi"
        t={t}
      />,
    );

    const select = screen.getByLabelText(/Động Cơ A-Roll KOL Talking-Head/i) as unknown as HTMLSelectElement;
    expect(select.value).toBe('fal_3key_economy');
    expect(select.options[0]?.value).toBe('fal_3key_economy');
    expect(select.options[0]?.textContent).toContain('Kling Avatar v2 / OmniHuman v2');
    expect(select.options[1]?.value).toBe('auto_heygen');
    expect(select.options[1]?.textContent).toContain('Tùy chọn phụ');
  });

  it('shows expandable 60s 1-Key FAL_KEY buying guide drawer when voiceByokReady or videoByokReady is false', () => {
    const report: OpcGate1ReadinessReport = {
      workspaceId: 'ws_1',
      userId: 'usr_1',
      adminAuthorized: true,
      killSwitchReady: true,
      killSwitchState: { active: false, known: true },
      byokProviders: [],
      voiceByokReady: false,
      videoByokReady: false,
      youtubeChannelReady: true,
      youtubeChannelId: 'ch_123',
      eligibleSaasOfferIds: ['off_1'],
      eligibleCryptoOfferIds: [],
      configPresentForGate1: false,
      gate1ReadyForLiveProof: false,
      verificationDepth: 'config_presence_only',
      credentialsLiveVerified: false,
      budgetApprovedByCeo: false,
      readinessCheckCostCents: 0,
      blockers: ['Missing BYOK key'],
    };

    render(
      <NicheGate1ReadinessCard
        report={report}
        isLoading={false}
        onRefresh={vi.fn()}
        t={t}
      />,
    );

    const drawer = screen.getByTestId('gate1-fal-buying-drawer');
    expect(drawer).toBeTruthy();
    const toggleBtn = screen.getByRole('button', { name: /Hướng dẫn 60 giây/i });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText(/fal\.ai\/dashboard\/billing/i)).toBeTruthy();
    expect(screen.getByText(/fal\.ai\/dashboard\/keys/i)).toBeTruthy();
    expect(screen.getByText(/tắt Auto-Topup/i)).toBeTruthy();
  });

  it('does not flash the 60s FAL_KEY buying guide drawer while report is null (loading)', () => {
    render(
      <NicheGate1ReadinessCard
        report={null}
        isLoading={true}
        onRefresh={vi.fn()}
        t={t}
      />,
    );

    expect(screen.queryByTestId('gate1-fal-buying-drawer')).toBeNull();
  });

  it('renders 3-Pillar Multi-Cloud Failover + FAL-RTK strip and /dashboard/settings?tab=apiKeys link', () => {
    const report: OpcGate1ReadinessReport = {
      workspaceId: 'ws_1',
      userId: 'usr_1',
      adminAuthorized: true,
      killSwitchReady: true,
      killSwitchState: { active: false, known: true },
      byokProviders: ['fal-ai', 'wavespeed'],
      voiceByokReady: true,
      videoByokReady: true,
      youtubeChannelReady: true,
      youtubeChannelId: 'ch_123',
      eligibleSaasOfferIds: ['off_1'],
      eligibleCryptoOfferIds: [],
      configPresentForGate1: true,
      gate1ReadyForLiveProof: true,
      verificationDepth: 'config_presence_only',
      credentialsLiveVerified: false,
      budgetApprovedByCeo: false,
      readinessCheckCostCents: 0,
      blockers: [],
    };

    render(
      <NicheGate1ReadinessCard
        report={report}
        isLoading={false}
        onRefresh={vi.fn()}
        t={t}
      />,
    );

    const strip = screen.getByTestId('gate1-multi-cloud-strip');
    expect(strip).toBeTruthy();
    expect(screen.getByTestId('gate1-pillar-fal-ai').textContent).toContain('✓');
    expect(screen.getByTestId('gate1-pillar-wavespeed').textContent).toContain('✓');
    expect(screen.getByTestId('gate1-pillar-replicate').textContent).toContain('○');
    expect(strip.textContent).toContain('FAL-RTK Cost Guard');

    const manageLink = screen.getByRole('link', { name: /Quản lý khóa 1-Key|Manage 1-Key/i });
    expect(manageLink.getAttribute('href')).toContain('/dashboard/settings?tab=apiKeys');
  });

  it('renders 1-Key BYOK fal.ai KOL Kling/OmniHuman FAL-RTK wait copy while polling in HandoverVideoPreview', () => {
    const { rerender } = render(
      <HandoverVideoPreview
        videoUrl={null}
        shouldPoll={true}
        locale="vi"
        runId="run-1"
        productName="Linear"
      />,
    );
    expect(screen.getByText(/1-Key BYOK fal\.ai \(KOL Kling v2 \/ OmniHuman v2 · FAL-RTK\)/i)).toBeTruthy();

    rerender(
      <HandoverVideoPreview
        videoUrl={null}
        shouldPoll={true}
        locale="en"
        runId="run-1"
        productName="Linear"
      />,
    );
    expect(
      screen.getByText(/Rendering De-AI 30fps Sun Tzu MP4 via 1-Key BYOK fal\.ai \(KOL Kling v2 \/ OmniHuman v2 · FAL-RTK\)/i),
    ).toBeTruthy();
  });
});
