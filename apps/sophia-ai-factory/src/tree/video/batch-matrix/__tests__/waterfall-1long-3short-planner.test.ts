import { describe, expect, it } from 'vitest';
import { buildWaterfall1Long3ShortPlan } from '../index';

describe('buildWaterfall1Long3ShortPlan', () => {
  it('plans 1 Long 16:9 YouTube Pillar + 3 Short 9:16 Hook Shorts for saas_global in vi', () => {
    const plan = buildWaterfall1Long3ShortPlan({
      productName: 'Linear App',
      productUrl: 'https://linear.app',
      niche: 'saas_global',
      baseSubId: 'Camp Q4!!',
      vanityCoupon: 'save20',
      locale: 'vi',
      brollMode: 'standard_4beat',
    });

    expect(plan.NO_FAKE_REVENUE).toBe(true);
    expect(plan.baseSubId).toBe('camp_q4');
    expect(plan.vanityCoupon).toBe('SAVE20');
    expect(plan.estimatedPerSlotByokUsd).toBe(0.28);
    expect(plan.estimatedTotalByokUsd).toBe(1.12);
    expect(plan.slots).toHaveLength(4);

    expect(plan.slots[0]).toMatchObject({
      slotId: 'pillar_16x9',
      role: 'youtube_pillar_long',
      aspectRatio: '16:9',
      blueprintId: 'saas_problem_agitation_solution',
      subId: 'camp_q4_long_16x9',
      badge: '1 DÀI · 16:9 YOUTUBE',
    });
    expect(plan.slots[0].title).toContain('SAVE20');

    expect(plan.slots[1]).toMatchObject({
      slotId: 'short_9x16_h1',
      role: 'viral_short_hook_1',
      aspectRatio: '9:16',
      blueprintId: 'saas_problem_agitation_solution',
      subId: 'camp_q4_s1_pain',
      badge: 'SHORT #1 · 9:16 HOOK NỖI ĐAU',
    });
    expect(plan.slots[2]).toMatchObject({
      slotId: 'short_9x16_h2',
      role: 'viral_short_hook_2',
      aspectRatio: '9:16',
      blueprintId: 'saas_tool_battle_vs',
      subId: 'camp_q4_s2_vs',
      badge: 'SHORT #2 · 9:16 SO SÁNH VS',
    });
    expect(plan.slots[3]).toMatchObject({
      slotId: 'short_9x16_h3',
      role: 'viral_short_hook_3',
      aspectRatio: '9:16',
      blueprintId: 'saas_fast_listicle_top_tools',
      subId: 'camp_q4_s3_proof',
      badge: 'SHORT #3 · 9:16 BẰNG CHỨNG ROI',
    });

    expect(plan.relatedVideoCrossLinkGuide).toContain('Video Liên Quan');
  });

  it('plans crypto_global blueprints in en with motion_pro_i2v pricing and fallback baseSubId', () => {
    const plan = buildWaterfall1Long3ShortPlan({
      productName: '   ',
      productUrl: ' https://bybit.com/register ',
      niche: 'crypto_global',
      baseSubId: '   ',
      vanityCoupon: '',
      locale: 'en',
      brollMode: 'motion_pro_i2v',
    });

    expect(plan.productName).toBe('Product');
    expect(plan.productUrl).toBe('https://bybit.com/register');
    expect(plan.baseSubId).toBe('product');
    expect(plan.vanityCoupon).toBeNull();
    expect(plan.estimatedPerSlotByokUsd).toBe(0.75);
    expect(plan.estimatedTotalByokUsd).toBe(3.0);

    expect(plan.slots[0].blueprintId).toBe('crypto_fee_discount_signup_bonus');
    expect(plan.slots[0].aspectRatio).toBe('16:9');
    expect(plan.slots[0].badge).toBe('1 LONG · 16:9 YOUTUBE');
    expect(plan.slots[1].blueprintId).toBe('crypto_fee_discount_signup_bonus');
    expect(plan.slots[1].aspectRatio).toBe('9:16');
    expect(plan.slots[2].blueprintId).toBe('crypto_trading_bot_copy_trading');
    expect(plan.slots[3].blueprintId).toBe('crypto_exchange_launchpool');
    expect(plan.relatedVideoCrossLinkGuide).toContain('Related Video');
  });

  it('sanitizes non-alphanumeric baseSubId to waterfall fallback', () => {
    const plan = buildWaterfall1Long3ShortPlan({
      productName: '!!!',
      productUrl: 'https://example.com',
      niche: 'saas_global',
      baseSubId: '@@@',
      locale: 'vi',
    });

    expect(plan.baseSubId).toBe('waterfall');
    expect(plan.brollMode).toBe('auto_roi_tier');
    expect(plan.slots.map((s) => s.subId)).toEqual([
      'waterfall_long_16x9',
      'waterfall_s1_pain',
      'waterfall_s2_vs',
      'waterfall_s3_proof',
    ]);
  });
});
