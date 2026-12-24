/**
 * Unit Tests for Hook Variant Generator
 *
 * Validates generation of diverse psychological hooks with retention projections.
 * @module tree/video/ab-testing/__tests__/niche-hook-variant-generator.test
 */

import { describe, it, expect } from 'vitest';
import { generateHookVariants } from '../niche-hook-variant-generator';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';

describe('Hook Variant Generator', () => {
  it('generates 4 distinct psychological hook variants', () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'SophiaAgent',
      productUrl: 'https://sophia.ai',
      affiliateCode: 'partner_1',
      locale: 'en',
    });

    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const pkg = generateHookVariants(planRes.value, 'en');
    expect(pkg.variants.length).toBe(4);

    // Check coverage of all angles
    const angles = pkg.variants.map((v) => v.angle);
    expect(angles).toContain('curiosity_gap');
    expect(angles).toContain('loss_aversion');
    expect(angles).toContain('shocking_stat');
    expect(angles).toContain('instant_benefit');
  });

  it('generates appropriate crypto-specific narratives', () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'crypto_global',
      blueprintId: 'crypto_fee_discount_signup_bonus',
      productName: 'BinanceBot',
      productUrl: 'https://binance.com',
      jurisdiction: 'US',
      affiliateCode: 'vip_1',
      locale: 'en',
    });

    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const pkg = generateHookVariants(planRes.value, 'en');
    const curiosityHook = pkg.variants.find((v) => v.angle === 'curiosity_gap');
    expect(curiosityHook?.narration).toContain('traders');
  });

  it('sets a recommended variant based on retention scores', () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'SophiaAgent',
      productUrl: 'https://sophia.ai',
      affiliateCode: 'partner_1',
      locale: 'en',
    });

    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const pkg = generateHookVariants(planRes.value, 'en');
    const rec = pkg.variants.find((v) => v.id === pkg.recommendedVariantId);

    expect(rec).toBeDefined();
    for (const v of pkg.variants) {
      expect(v.estimatedRetentionScore).toBeLessThanOrEqual(rec!.estimatedRetentionScore);
    }
  });

  it('eliminates fabricated 87%/99% AI-slop clichés across en/vi and saas/crypto', () => {
    const bannedPatterns = [
      /87%/i,
      /99%/i,
      /the secret nobody talks about/i,
      /top 1%/i,
      /60-second revolution/i,
      /bí mật chưa ai bật mí/i,
    ];

    const configs = [
      {
        niche: 'saas_global' as const,
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'HeyGen',
        productUrl: 'https://heygen.com',
        locale: 'en' as const,
      },
      {
        niche: 'saas_global' as const,
        blueprintId: 'saas_problem_agitation_solution',
        productName: 'HeyGen',
        productUrl: 'https://heygen.com',
        locale: 'vi' as const,
      },
      {
        niche: 'crypto_global' as const,
        blueprintId: 'crypto_fee_discount_signup_bonus',
        productName: 'BybitPro',
        productUrl: 'https://bybit.com',
        jurisdiction: 'US',
        locale: 'en' as const,
      },
      {
        niche: 'crypto_global' as const,
        blueprintId: 'crypto_fee_discount_signup_bonus',
        productName: 'BybitPro',
        productUrl: 'https://bybit.com',
        jurisdiction: 'US',
        locale: 'vi' as const,
      },
    ];

    for (const cfg of configs) {
      const planRes = createNicheVideoCampaignPlan({
        ...cfg,
        affiliateCode: 'partner_real',
      });
      expect(planRes.ok).toBe(true);
      if (!planRes.ok) continue;

      const pkg = generateHookVariants(planRes.value, cfg.locale);
      expect(pkg.variants).toHaveLength(4);
      expect(pkg.recommendedVariantId).toBe('hkv_1');

      for (const variant of pkg.variants) {
        const combined = `${variant.headline} ${variant.narration} ${variant.overlayText} ${variant.visualPrompt}`;
        for (const pattern of bannedPatterns) {
          expect(combined).not.toMatch(pattern);
        }
        expect(variant.narration).toContain(cfg.productName);
      }
    }
  });

  it('weaves optional vanityCoupon and commissionTerms into hooks in both locales', () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      affiliateCode: 'partner_el',
      locale: 'en',
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const withCouponEn = generateHookVariants(
      { ...planRes.value, vanityCoupon: 'SOPHIA20', commissionTerms: '22% recurring 12m' },
      'en',
    );
    expect(withCouponEn.variants.find((v) => v.angle === 'loss_aversion')?.narration).toContain('SOPHIA20');
    expect(withCouponEn.variants.find((v) => v.angle === 'shocking_stat')?.narration).toContain(
      '22% recurring 12m',
    );
    expect(withCouponEn.variants.find((v) => v.angle === 'instant_benefit')?.narration).toContain(
      '22% recurring 12m',
    );

    const withCouponOnlyVi = generateHookVariants(
      { ...planRes.value, vanityCoupon: 'SOPHIA20' },
      'vi',
    );
    expect(withCouponOnlyVi.variants.find((v) => v.angle === 'loss_aversion')?.narration).toContain(
      'mã SOPHIA20',
    );
    expect(withCouponOnlyVi.variants.find((v) => v.angle === 'shocking_stat')?.narration).toContain(
      'mã SOPHIA20',
    );
  });
});
