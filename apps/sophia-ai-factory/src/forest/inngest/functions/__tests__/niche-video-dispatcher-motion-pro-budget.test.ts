import { describe, it, expect } from 'vitest';
import {
  buildTierScopedDispatchData,
  type NicheVideoMieuToanDispatchData,
} from '../niche-video-dispatcher';

const baseHybridData: NicheVideoMieuToanDispatchData = {
  userId: 'user_1',
  tenantId: 'ws_1',
  niche: 'saas_global',
  blueprintId: 'saas_problem_agitation_solution',
  productName: 'ElevenLabs AI',
  productUrl: 'https://elevenlabs.io',
  renderMode: 'TIER_1_5_HYBRID_20_80',
  maxRenderCostCents: 250,
};

describe('buildTierScopedDispatchData hybrid motion_pro_i2v budget unlock', () => {
  it('preserves maxRenderCostCents = 250 for motion_pro_i2v so Veo 3.1 1080p executes', () => {
    const scoped = buildTierScopedDispatchData(
      { ...baseHybridData, brollMode: 'motion_pro_i2v', maxRenderCostCents: 250 },
      'TIER_2_HEYGEN',
      'TIER_1_5_HYBRID_20_80',
    );
    expect(scoped.maxRenderCostCents).toBe(250);
    expect(scoped.renderMode).toBe('TIER_1_5_HYBRID_20_80');
    expect(scoped.personaId).toBeUndefined();
  });

  it('never raises maxRenderCostCents above a CEO-approved cap and caps unspecified/high values at 1000c', () => {
    const unspecified = buildTierScopedDispatchData(
      { ...baseHybridData, brollMode: 'motion_pro_i2v', maxRenderCostCents: undefined },
      'TIER_2_HEYGEN',
      'TIER_1_5_HYBRID_20_80',
    );
    expect(unspecified.maxRenderCostCents).toBe(1000);

    const lowApproved = buildTierScopedDispatchData(
      { ...baseHybridData, brollMode: 'motion_pro_i2v', maxRenderCostCents: 45 },
      'TIER_2_HEYGEN',
      'TIER_1_5_HYBRID_20_80',
    );
    expect(lowApproved.maxRenderCostCents).toBe(45);

    const capped = buildTierScopedDispatchData(
      { ...baseHybridData, brollMode: 'motion_pro_i2v', maxRenderCostCents: 1500 },
      'TIER_2_HEYGEN',
      'TIER_1_5_HYBRID_20_80',
    );
    expect(capped.maxRenderCostCents).toBe(1000);

    const exact = buildTierScopedDispatchData(
      { ...baseHybridData, brollMode: 'motion_pro_i2v', maxRenderCostCents: 500 },
      'TIER_2_HEYGEN',
      'TIER_1_5_HYBRID_20_80',
    );
    expect(exact.maxRenderCostCents).toBe(500);
  });

  it('still clamps standard_4beat hybrid mode to <= 45c', () => {
    const scoped = buildTierScopedDispatchData(
      { ...baseHybridData, brollMode: 'standard_4beat', maxRenderCostCents: 250 },
      'TIER_2_HEYGEN',
      'TIER_1_5_HYBRID_20_80',
    );
    expect(scoped.maxRenderCostCents).toBeLessThanOrEqual(45);
  });
});
