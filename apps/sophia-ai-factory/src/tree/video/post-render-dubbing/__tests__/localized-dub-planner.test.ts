import { describe, it, expect } from 'vitest';
import {
  buildLocalizedDubBatchPlan,
  ESTIMATED_DUB_BYOK_COST_USD,
  MAX_DUB_BATCH_MARKETS,
  sanitizeBaseSubId,
} from '../localized-dub-planner';

describe('localized-dub-planner', () => {
  const baseInput = {
    basePlanId: 'nvp_Linear-2026!@#',
    productName: 'Linear App',
    productUrl: 'https://linear.app/features',
    niche: 'saas_global' as const,
    affiliateCode: 'creator_aff_01',
    vanityCoupon: 'LINEAR30',
    sourceLocale: 'vi' as const,
    targetLocales: ['en', 'ja', 'de', 'en', 'vi'] as const,
  };

  it('sanitizes basePlanId into deterministic subId prefix and falls back when empty', () => {
    expect(sanitizeBaseSubId('  nvp_Linear-2026!@#  ')).toBe('nvp_linear-2026');
    expect(sanitizeBaseSubId('!!!')).toBe('campaign');
  });

  it('deduplicates targetLocales, skips sourceLocale by default, mints deterministic subIds, and computes BYOK cost', () => {
    const res = buildLocalizedDubBatchPlan(baseInput);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.cleanBaseSubId).toBe('nvp_linear-2026');
    expect(res.value.skippedLocales).toEqual(['vi']);
    expect(res.value.slots).toHaveLength(3);
    expect(res.value.slots.map((s) => s.targetLocale)).toEqual(['en', 'ja', 'de']);
    expect(res.value.slots.map((s) => s.subId)).toEqual([
      'nvp_linear-2026_dub_en',
      'nvp_linear-2026_dub_ja',
      'nvp_linear-2026_dub_de',
    ]);
    expect(res.value.slots[0]?.campaignLocale).toBe('en');
    expect(res.value.slots[0]?.speakerGender).toBe('female');
    expect(res.value.totalEstimatedByokCostUsd).toBe(
      Math.round(3 * ESTIMATED_DUB_BYOK_COST_USD.standard_4beat * 100) / 100,
    );
    expect(res.value.costModel).toBe('byok_fal_1key_estimate');
  });

  it('preserves speakerGender, personaId, motion_pro_i2v cost, and allows explicit source re-dub', () => {
    const res = buildLocalizedDubBatchPlan({
      ...baseInput,
      targetLocales: ['vi', 'ko'],
      allowSourceRedub: true,
      speakerGender: 'male',
      personaId: 'persona_alex_01',
      brollMode: 'motion_pro_i2v',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.skippedLocales).toEqual([]);
    expect(res.value.slots[0]?.campaignLocale).toBe('vi');
    expect(res.value.slots[0]?.speakerGender).toBe('male');
    expect(res.value.slots[0]?.personaId).toBe('persona_alex_01');
    expect(res.value.slots[0]?.kolVoiceDescriptor).toContain('man');
    expect(res.value.totalEstimatedByokCostUsd).toBe(
      Math.round(2 * ESTIMATED_DUB_BYOK_COST_USD.motion_pro_i2v * 100) / 100,
    );
  });

  it('fails closed on invalid basePlanId, blank productName, unsafe URL, missing affiliateCode, empty markets, or > 4 markets', () => {
    const badPlan = buildLocalizedDubBatchPlan({ ...baseInput, basePlanId: '  ' });
    expect(badPlan.ok).toBe(false);
    if (!badPlan.ok) expect(badPlan.error.code).toBe('INVALID_BASE_PLAN');

    const badProduct = buildLocalizedDubBatchPlan({ ...baseInput, productName: '' });
    expect(badProduct.ok).toBe(false);
    if (!badProduct.ok) expect(badProduct.error.code).toBe('INVALID_PRODUCT');

    const badUrl = buildLocalizedDubBatchPlan({
      ...baseInput,
      productUrl: 'http://169.254.169.254/latest/meta-data',
    });
    expect(badUrl.ok).toBe(false);
    if (!badUrl.ok) expect(badUrl.error.code).toBe('UNSAFE_PRODUCT_URL');

    const badAff = buildLocalizedDubBatchPlan({ ...baseInput, affiliateCode: 'sophia_partner' });
    expect(badAff.ok).toBe(false);
    if (!badAff.ok) expect(badAff.error.code).toBe('MISSING_AFFILIATE_CODE');

    const emptyTargets = buildLocalizedDubBatchPlan({ ...baseInput, targetLocales: ['vi'] });
    expect(emptyTargets.ok).toBe(false);
    if (!emptyTargets.ok) expect(emptyTargets.error.code).toBe('NO_TARGET_MARKETS');

    const tooMany = buildLocalizedDubBatchPlan({
      ...baseInput,
      targetLocales: ['en', 'ja', 'ko', 'de', 'es'],
    });
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) {
      expect(tooMany.error.code).toBe('TOO_MANY_TARGET_MARKETS');
      expect(tooMany.error.message).toContain(String(MAX_DUB_BATCH_MARKETS));
    }
  });
});
