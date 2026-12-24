import { describe, it, expect } from 'vitest';
import { computeApprovalPayloadHash } from '@/seed/security/approval-payload-hash';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { synthesizeNicheScript } from '@/tree/video/render/niche-script-synthesizer';
import { buildStageScriptOptions } from '@/forest/actions/niche-video-dispatch-core';
import { buildApprovalPayload } from '../niche-video-dispatcher-approval-steps';

describe('Phase 1 -> Phase 2 vanityCoupon approval payload hash parity', () => {
  it('produces identical SHA-256 approval payload hash when vanityCoupon is passed to synthesizeNicheScript in both phases', async () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'ElevenLabs AI',
      productUrl: 'https://elevenlabs.io',
      affiliateCode: 'SOPHIA30',
      vanityCoupon: 'SOPHIA30',
      locale: 'en',
      jurisdiction: 'US',
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const phase1Options = buildStageScriptOptions({
      persona: null,
      lockedWinningHook: null,
      proofCard: { title: 'ElevenLabs AI', proofBullets: ['AI Voice'] },
      vanityCoupon: 'SOPHIA30',
      renderMode: 'TIER_1_5_HYBRID_20_80',
    });
    const phase2Options = {
      proofCard: { title: 'ElevenLabs AI', proofBullets: ['AI Voice'] },
      vanityCoupon: 'SOPHIA30',
      hybridFormat: true,
    };
    const phase1Script = synthesizeNicheScript(planRes.value, 'en', phase1Options);
    const phase2Script = synthesizeNicheScript(planRes.value, 'en', phase2Options);

    expect(phase1Script.fullNarration).toContain('code SOPHIA30');
    expect(phase1Script.fullNarration).toBe(phase2Script.fullNarration);

    const payload1 = buildApprovalPayload(
      {
        userId: 'u1',
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'ElevenLabs AI',
        productUrl: 'https://elevenlabs.io',
        vanityCoupon: 'SOPHIA30',
        maxRenderCostCents: 250,
      },
      planRes.value,
      phase1Script.fullNarration,
    );
    const payload2 = buildApprovalPayload(
      {
        userId: 'u1',
        niche: 'saas_global',
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'ElevenLabs AI',
        productUrl: 'https://elevenlabs.io',
        vanityCoupon: 'SOPHIA30',
        maxRenderCostCents: 250,
      },
      planRes.value,
      phase2Script.fullNarration,
    );

    expect(await computeApprovalPayloadHash(payload1)).toBe(
      await computeApprovalPayloadHash(payload2),
    );

    const withPersona = buildStageScriptOptions({
      persona: {
        id: 'p1',
        displayName: 'Alex',
        contrarianThesis: 'Custom hook',
      } as never,
      lockedWinningHook: 'Locked hook',
      proofCard: null,
      vanityCoupon: null,
    });
    expect(withPersona.persona?.displayName).toBe('Alex');
    expect(withPersona.winningHook).toBe('Locked hook');
    expect(withPersona.hybridFormat).toBe(true);
  });
});
