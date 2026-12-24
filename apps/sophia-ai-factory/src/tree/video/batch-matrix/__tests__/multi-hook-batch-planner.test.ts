import { describe, expect, it } from 'vitest';
import { buildMultiHookBatchPlan } from '../multi-hook-batch-planner';

describe('buildMultiHookBatchPlan', () => {
  it('generates 3 Vietnamese hook variants sharing 1 16s B-Roll body with exact cent-integer BYOK economics', () => {
    const plan = buildMultiHookBatchPlan({
      productName: 'Sophia AI Studio',
      painPoint: 'mất 3 giờ cắt clip thủ công',
      proofMetric: 'xuất 3 Short 9:16 trong 4 phút',
      replacedTool: 'timeline cắt tay rời rạc',
      vanityCoupon: 'sophia20',
      baseSubId: 'Camp Q4 / Demo!',
      locale: 'vi',
    });

    expect(plan.locale).toBe('vi');
    expect(plan.vanityCoupon).toBe('SOPHIA20');
    expect(plan.baseSubId).toBe('camp_q4_demo');
    expect(plan.layoutMode).toBe('split_bottom_40');

    expect(plan.sharedBody.startSec).toBe(2.8);
    expect(plan.sharedBody.endSec).toBe(18.8);
    expect(plan.sharedBody.durationSec).toBe(16);
    expect(plan.sharedBody.bodyCue).toContain('SOPHIA20');
    expect(plan.sharedBody.bodyCue).toContain('Sophia AI Studio');

    expect(plan.variants).toHaveLength(3);
    expect(plan.variants.map((v) => v.angleId)).toEqual([
      'pain_loss_aversion',
      'versus_replacement',
      'hard_metric_proof',
    ]);
    expect(plan.variants.map((v) => v.subId)).toEqual([
      'camp_q4_demo_h1_pain',
      'camp_q4_demo_h2_vs',
      'camp_q4_demo_h3_proof',
    ]);
    expect(plan.variants.every((v) => v.hookWindowSec.start === 0 && v.hookWindowSec.end === 2.8)).toBe(true);
    expect(plan.variants[0].openingScript).toContain('mất 3 giờ cắt clip thủ công');
    expect(plan.variants[1].openingScript).toContain('timeline cắt tay rời rạc');
    expect(plan.variants[2].openingScript).toContain('xuất 3 Short 9:16 trong 4 phút');

    // Default costs: 3 * ($0.11 + $0.19 + $0.03) = $0.99 vs $0.19 + 3 * ($0.11 + $0.03) = $0.61
    expect(plan.economics.naiveThreeFullRendersUsd).toBe(0.99);
    expect(plan.economics.sharedBodyMatrixCostUsd).toBe(0.61);
    expect(plan.economics.savedUsd).toBe(0.38);
    expect(plan.economics.savedPercent).toBe(38);
    expect(plan.economics.variantCount).toBe(3);

    expect(plan.deadHookDemotionRule).toEqual({
      minClicks: 30,
      maxConversions: 0,
      action: 'auto_demote',
      description: expect.stringContaining('>= 30 click'),
    });
  });

  it('generates English creator scripts, supports pip_bottom_right layout, and computes custom standard-tier economics without floating-point drift', () => {
    const plan = buildMultiHookBatchPlan({
      productName: 'FlowCut Pro',
      painPoint: 'editing every hook from scratch',
      proofMetric: '42% faster turnaround',
      vanityCoupon: 'FLOW15',
      baseSubId: 'yt_shorts_01',
      locale: 'en',
      layoutMode: 'pip_bottom_right',
      singleVideoBrollCostUsd: 0.17,
      singleHookArollCostUsd: 0.07,
      singleComposeCostUsd: 0.02,
    });

    expect(plan.layoutMode).toBe('pip_bottom_right');
    expect(plan.sharedBody.bodyCue).toContain('PiP Bottom-Right');
    expect(plan.variants[0].openingScript).toContain('FlowCut Pro');
    expect(plan.variants[1].openingScript).toContain('your old manual stack');
    expect(plan.variants[2].openingScript).toContain('42% faster turnaround');

    // 3 * ($0.07 + $0.17 + $0.02) = $0.78 vs $0.17 + 3 * ($0.07 + $0.02) = $0.44
    expect(plan.economics.naiveThreeFullRendersUsd).toBe(0.78);
    expect(plan.economics.sharedBodyMatrixCostUsd).toBe(0.44);
    expect(plan.economics.savedUsd).toBe(0.34);
    expect(plan.economics.savedPercent).toBe(44);
    expect(plan.economics.costBasisLabel).toContain('not revenue');
  });

  it('handles blank inputs and clamps negative or NaN cost overrides safely', () => {
    const plan = buildMultiHookBatchPlan({
      productName: '   ',
      painPoint: '',
      proofMetric: '',
      vanityCoupon: '',
      baseSubId: '!!!',
      locale: 'en',
      singleVideoBrollCostUsd: -5,
      singleHookArollCostUsd: Number.NaN,
      singleComposeCostUsd: 0,
    });

    expect(plan.productName).toBe('Product');
    expect(plan.vanityCoupon).toBe('SAVE20');
    expect(plan.baseSubId).toBe('matrix');
    expect(plan.economics.sharedBrollCostUsd).toBe(0);
    expect(plan.economics.hookArollCostUsd).toBe(0.11);
    expect(plan.economics.savedUsd).toBe(0);
    expect(plan.economics.savedPercent).toBe(0);
  });
});
