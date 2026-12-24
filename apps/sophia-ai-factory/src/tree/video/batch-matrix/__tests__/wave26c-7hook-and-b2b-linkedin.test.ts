import { describe, expect, it } from 'vitest';
import {
  buildSaasPlatformRoutingPlan,
  classifySaasMotionFromSignals,
} from '../b2b-linkedin-1x1-routing-planner';
import {
  buildMultiHookBatchPlan,
  buildSevenArchetypeSharedBodyMatrix,
  OPUS_SEVEN_HOOK_ARCHETYPES,
  verifyHookPromiseMatchesSharedBody,
} from '../multi-hook-batch-planner';

describe('Wave-26C — 7-Archetype Shared-Body Hook Matrix & B2B LinkedIn 1:1 Auto-Splitter', () => {
  describe('1. 7-Archetype Shared-Body Hook Matrix (OpusClip 34,635-clip benchmark)', () => {
    it('preserves buildMultiHookBatchPlan 3-variant tuple untouched and generates 7 aligned archetypes with 3s Hook Stack timing', () => {
      const legacy = buildMultiHookBatchPlan({
        productName: 'ClipForge AI',
        painPoint: 'spending 4 hours trimming clips manually',
        proofMetric: '70% faster Shorts turnaround',
        vanityCoupon: 'CLIP20',
        baseSubId: 'legacy_3hook',
        locale: 'en',
      });
      expect(legacy.variants).toHaveLength(3);
      expect(legacy.economics.variantCount).toBe(3);

      const matrix = buildSevenArchetypeSharedBodyMatrix({
        productName: 'ClipForge AI',
        painPoint: 'spending 4 hours trimming clips manually',
        proofMetric: '70% faster Shorts turnaround',
        replacedTool: 'manual timeline editors',
        vanityCoupon: 'CLIP20',
        baseSubId: 'opus_7hook',
        locale: 'en',
        hookCount: 7,
        ctaCount: 2,
        sharedBodyDurationSec: 18,
        vocPainQuote: 'exporting vertical clips at midnight',
      });

      expect(OPUS_SEVEN_HOOK_ARCHETYPES).toHaveLength(7);
      expect(matrix.variants).toHaveLength(7);
      expect(matrix.variants.map((v) => v.archetypeId)).toEqual([...OPUS_SEVEN_HOOK_ARCHETYPES]);
      expect(matrix.ctaVariants).toHaveLength(2);
      expect(matrix.sharedBody.startSec).toBe(3);
      expect(matrix.sharedBody.durationSec).toBe(18);
      expect(matrix.sharedBody.endSec).toBe(21);
      expect(matrix.allHooksAlignedWithBody).toBe(true);

      for (const variant of matrix.variants) {
        expect(variant.hookWindowSec).toEqual({ start: 0, end: 3 });
        expect(variant.threeSecondStack.visualTrigger_0_0_to_0_5s).toContain('0.0–0.5s');
        expect(variant.threeSecondStack.spokenSeoCuriosity_0_5_to_1_5s).toContain('0.5–1.5s');
        expect(variant.threeSecondStack.beneficiaryContextLock_1_5_to_3_0s).toContain('1.5–3.0s');
        expect(variant.promiseAlignment.aligned).toBe(true);
      }

      // 7 hooks * 2 CTAs = 14 combos; naive = 14 * $0.33 = $4.62; shared = $0.19 + 7*$0.11 + 14*$0.03 = $1.38
      expect(matrix.economics.naiveFullRendersUsd).toBe(4.62);
      expect(matrix.economics.sharedBodyMatrixCostUsd).toBe(1.38);
      expect(matrix.economics.savedUsd).toBe(3.24);
      expect(matrix.economics.savedPercent).toBe(70);

      // Non-finite sharedBodyDurationSec safely falls back to 18s
      const nanBodyMatrix = buildSevenArchetypeSharedBodyMatrix({
        productName: 'ClipForge AI',
        painPoint: 'manual trimming',
        proofMetric: '70% faster',
        vanityCoupon: 'CLIP20',
        baseSubId: 'nan_guard',
        locale: 'en',
        sharedBodyDurationSec: Number.NaN,
      });
      expect(nanBodyMatrix.sharedBody.durationSec).toBe(18);
      expect(nanBodyMatrix.sharedBody.endSec).toBe(21);
    });

    it('flags clickbait promise mismatches and stale 2024 clichés via verifyHookPromiseMatchesSharedBody', () => {
      const clickbait = verifyHookPromiseMatchesSharedBody(
        'Hey guys wait for it — get instant millions 1000x free forever!',
        {
          productName: 'ClipForge AI',
          proofMetric: '70% faster turnaround',
          painPoint: 'manual editing',
        },
      );
      expect(clickbait.aligned).toBe(false);
      expect(clickbait.mismatchReasons.length).toBeGreaterThanOrEqual(3);

      const aligned = verifyHookPromiseMatchesSharedBody(
        'Watch ClipForge AI deliver 70% faster turnaround on live screen capture.',
        {
          productName: 'ClipForge AI',
          proofMetric: '70% faster turnaround',
          painPoint: 'manual editing',
        },
      );
      expect(aligned.aligned).toBe(true);
      expect(aligned.score).toBe(100);
    });
  });

  describe('2. B2B LinkedIn 1:1 Auto-Splitter & Consumer/PLG vs B2B SaaS Routing', () => {
    it('classifies Consumer/PLG SaaS into sound-on 18-26s 9:16 with Cal-AI 3-step workflow', () => {
      const classification = classifySaasMotionFromSignals({
        productName: 'CalSnap Mobile',
        monthlyPriceUsd: 19,
        category: 'consumer fitness mobile app',
        targetBuyerRole: 'solopreneur creator',
      });
      expect(classification.motion).toBe('consumer_plg_saas');

      const plan = buildSaasPlatformRoutingPlan({
        productName: 'CalSnap Mobile',
        monthlyPriceUsd: 19,
        category: 'consumer fitness mobile app',
        locale: 'en',
      });

      expect(plan.exportCount).toBe(1);
      expect(plan.durationWindowSec).toEqual({ minSec: 18, maxSec: 26 });
      expect(plan.muteFirstCaptionsRequired).toBe(false);
      expect(plan.primaryVerticalExport.targetAspect).toBe('9:16');
      expect(plan.primaryVerticalExport.outputWidth).toBe(1080);
      expect(plan.primaryVerticalExport.outputHeight).toBe(1920);
      expect(plan.paidSquare1x1Export).toBeNull();
      expect(plan.consumerPlgWorkflow?.strategyName).toBe('cal_ai_3step_organic_to_paid');
      expect(plan.b2bLinkedInWorkflow).toBeNull();
    });

    it('classifies B2B Enterprise SaaS into LinkedIn 30-90s (80/20), mute-first captions, and dual 9:16 + 1:1 (1080x1080) exports', () => {
      const plan = buildSaasPlatformRoutingPlan({
        productName: 'RevOps Governance Cloud',
        monthlyPriceUsd: 499,
        hasAnnualEnterpriseContract: true,
        requiresSeatLicensing: true,
        hasApiOrSso: true,
        targetBuyerRole: 'VP of RevOps & Security Procurement',
        locale: 'en',
        sourceWidth: 1920,
        sourceHeight: 1080,
      });

      expect(plan.classification.motion).toBe('b2b_enterprise_saas');
      expect(plan.durationWindowSec).toEqual({ minSec: 30, maxSec: 90 });
      expect(plan.muteFirstCaptionsRequired).toBe(true);
      expect(plan.exportCount).toBe(2);

      // Organic mobile video tab: 9:16 (1080x1920)
      expect(plan.primaryVerticalExport.targetAspect).toBe('9:16');
      expect(plan.primaryVerticalExport.outputWidth).toBe(1080);
      expect(plan.primaryVerticalExport.outputHeight).toBe(1920);
      expect(plan.primaryVerticalExport.ffmpegFilter).toContain('scale=1080:1920');

      // Paid LinkedIn Ads: 1:1 square (1080x1080)
      expect(plan.paidSquare1x1Export).not.toBeNull();
      expect(plan.paidSquare1x1Export!.targetAspect).toBe('1:1');
      expect(plan.paidSquare1x1Export!.outputWidth).toBe(1080);
      expect(plan.paidSquare1x1Export!.outputHeight).toBe(1080);
      expect(plan.paidSquare1x1Export!.ffmpegFilter).toContain('scale=1080:1080');

      expect(plan.b2bLinkedInWorkflow?.domainValuePct).toBe(80);
      expect(plan.b2bLinkedInWorkflow?.productPitchPct).toBe(20);
      expect(plan.b2bLinkedInWorkflow?.deliveryStyle).toBe('founder_low_polish_handheld');
      expect(plan.b2bLinkedInWorkflow?.mutedViewerSharePct).toBe(85);
      expect(plan.b2bLinkedInWorkflow?.captionStyle).toBe('oversized_high_contrast_mute_first');
      expect(plan.consumerPlgWorkflow).toBeNull();
    });
  });
});
