/**
 * B2B LinkedIn 1:1 Auto-Splitter & Consumer/PLG vs B2B SaaS Routing Planner.
 *
 * Classifies SaaS offers into `consumer_plg_saas` vs `b2b_enterprise_saas` and
 * prescribes platform-native duration, caption polarity, and dual-aspect exports
 * delegating pixel-exact crop/FFmpeg computation to `computeMultiPlatformReframePreset`.
 *
 * Pure tree-layer domain engine: zero DB, DOM, forest, or land imports.
 * @module tree/video/batch-matrix/b2b-linkedin-1x1-routing-planner
 */

import {
  computeMultiPlatformReframePreset,
  type MultiPlatformReframePreset,
} from '@/tree/video/pro-handover-finisher/multi-platform-reframe-presets';

export type SaasGoToMarketMotion = 'consumer_plg_saas' | 'b2b_enterprise_saas';

export interface SaasOfferSignals {
  readonly productName: string;
  readonly monthlyPriceUsd?: number | null;
  readonly hasAnnualEnterpriseContract?: boolean;
  readonly requiresSeatLicensing?: boolean;
  readonly hasApiOrSso?: boolean;
  readonly targetBuyerRole?: string;
  readonly category?: string;
  readonly productDescription?: string;
}

export interface SaasMotionClassification {
  readonly motion: SaasGoToMarketMotion;
  readonly b2bScore: number;
  readonly matchedSignals: readonly string[];
  readonly rationale: string;
}

export interface SaasRoutingPlanInput extends SaasOfferSignals {
  readonly locale?: 'vi' | 'en';
  readonly sourceWidth?: number;
  readonly sourceHeight?: number;
  readonly uiFocalX?: number;
  readonly uiFocalY?: number;
}

export interface ConsumerPlgWorkflowPrescription {
  readonly strategyName: 'cal_ai_3step_organic_to_paid';
  readonly steps: readonly [
    '1_organic_9x16_hook_validation',
    '2_comment_buyer_intent_capture',
    '3_paid_winner_boost',
  ];
  readonly primaryPlatforms: readonly ['tiktok', 'instagram_reels', 'youtube_shorts'];
}

export interface B2bLinkedInWorkflowPrescription {
  readonly strategyName: 'linkedin_dual_aspect_80_20_founder_led';
  readonly domainValuePct: 80;
  readonly productPitchPct: 20;
  readonly deliveryStyle: 'founder_low_polish_handheld';
  readonly mutedViewerSharePct: 85;
  readonly captionStyle: 'oversized_high_contrast_mute_first';
  readonly paidDesktopCtrLiftClaim: '+30% to +60% desktop CTR vs 9:16 vertical';
  readonly primaryPlatforms: readonly ['linkedin_organic_video_tab', 'linkedin_paid_ads'];
}

export interface SaasPlatformRoutingPlan {
  readonly productName: string;
  readonly locale: 'vi' | 'en';
  readonly classification: SaasMotionClassification;
  readonly durationWindowSec: { readonly minSec: number; readonly maxSec: number };
  readonly muteFirstCaptionsRequired: boolean;
  readonly primaryVerticalExport: MultiPlatformReframePreset;
  readonly paidSquare1x1Export: MultiPlatformReframePreset | null;
  readonly exportCount: 1 | 2;
  readonly consumerPlgWorkflow: ConsumerPlgWorkflowPrescription | null;
  readonly b2bLinkedInWorkflow: B2bLinkedInWorkflowPrescription | null;
}

const B2B_ROLE_OR_SIGNAL_PATTERN =
  /\b(enterprise|b2b|cto|cio|ciso|vp|revops|sales ops|procurement|soc2|soc 2|sso|saml|seat|seats|per-seat|api|crm|erp|compliance|workflow governance|admin console)\b/i;

const CONSUMER_PLG_SIGNAL_PATTERN =
  /\b(creator|solopreneur|mobile app|fitness|calorie|consumer|personal|tiktok|reels|self-serve|freemium|indie)\b/i;

export function classifySaasMotionFromSignals(
  signals: SaasOfferSignals,
): SaasMotionClassification {
  let b2bScore = 0;
  const matchedSignals: string[] = [];

  if (
    typeof signals.monthlyPriceUsd === 'number' &&
    Number.isFinite(signals.monthlyPriceUsd) &&
    signals.monthlyPriceUsd >= 0
  ) {
    if (signals.monthlyPriceUsd >= 99) {
      b2bScore += 2;
      matchedSignals.push(`high_arpa_price_${signals.monthlyPriceUsd}usd`);
    } else if (signals.monthlyPriceUsd <= 39) {
      b2bScore -= 1;
      matchedSignals.push(`plg_self_serve_price_${signals.monthlyPriceUsd}usd`);
    }
  }

  if (signals.hasAnnualEnterpriseContract) {
    b2bScore += 3;
    matchedSignals.push('annual_enterprise_contract');
  }
  if (signals.requiresSeatLicensing) {
    b2bScore += 2;
    matchedSignals.push('seat_based_licensing');
  }
  if (signals.hasApiOrSso) {
    b2bScore += 2;
    matchedSignals.push('api_or_sso_integration');
  }

  const combinedText = [
    signals.targetBuyerRole ?? '',
    signals.category ?? '',
    signals.productDescription ?? '',
  ].join(' ');

  if (B2B_ROLE_OR_SIGNAL_PATTERN.test(combinedText)) {
    b2bScore += 2;
    matchedSignals.push('b2b_buyer_or_enterprise_keywords');
  }
  if (CONSUMER_PLG_SIGNAL_PATTERN.test(combinedText)) {
    b2bScore -= 1;
    matchedSignals.push('consumer_plg_keywords');
  }

  const motion: SaasGoToMarketMotion = b2bScore >= 3 ? 'b2b_enterprise_saas' : 'consumer_plg_saas';
  const rationale =
    motion === 'b2b_enterprise_saas'
      ? `Classified as B2B Enterprise SaaS (score=${b2bScore}): route to LinkedIn 30–90s (80/20 value/product), mute-first oversized captions, and dual 9:16 organic + 1:1 paid export.`
      : `Classified as Consumer/PLG SaaS (score=${b2bScore}): route to sound-on 18–26s 9:16 TikTok/Reels/Shorts with Cal-AI 3-step organic-validation -> comment-intent -> paid-winner boost.`;

  return {
    motion,
    b2bScore,
    matchedSignals,
    rationale,
  };
}

export function buildSaasPlatformRoutingPlan(
  input: SaasRoutingPlanInput,
): SaasPlatformRoutingPlan {
  const productName = input.productName.trim() || 'SaaS Product';
  const locale = input.locale ?? 'en';
  const classification = classifySaasMotionFromSignals(input);

  if (classification.motion === 'b2b_enterprise_saas') {
    const organicMobile9x16 = computeMultiPlatformReframePreset({
      sourceWidth: input.sourceWidth,
      sourceHeight: input.sourceHeight,
      targetAspect: '9:16',
      layoutMode: 'auto_speaker_center',
      uiFocalX: input.uiFocalX,
      uiFocalY: input.uiFocalY,
    });

    const paidAdsSquare1x1 = computeMultiPlatformReframePreset({
      sourceWidth: input.sourceWidth,
      sourceHeight: input.sourceHeight,
      targetAspect: '1:1',
      layoutMode: 'auto_speaker_center',
      uiFocalX: input.uiFocalX,
      uiFocalY: input.uiFocalY,
    });

    return {
      productName,
      locale,
      classification,
      durationWindowSec: { minSec: 30, maxSec: 90 },
      muteFirstCaptionsRequired: true,
      primaryVerticalExport: organicMobile9x16,
      paidSquare1x1Export: paidAdsSquare1x1,
      exportCount: 2,
      consumerPlgWorkflow: null,
      b2bLinkedInWorkflow: {
        strategyName: 'linkedin_dual_aspect_80_20_founder_led',
        domainValuePct: 80,
        productPitchPct: 20,
        deliveryStyle: 'founder_low_polish_handheld',
        mutedViewerSharePct: 85,
        captionStyle: 'oversized_high_contrast_mute_first',
        paidDesktopCtrLiftClaim: '+30% to +60% desktop CTR vs 9:16 vertical',
        primaryPlatforms: ['linkedin_organic_video_tab', 'linkedin_paid_ads'],
      },
    };
  }

  const consumerVertical9x16 = computeMultiPlatformReframePreset({
    sourceWidth: input.sourceWidth,
    sourceHeight: input.sourceHeight,
    targetAspect: '9:16',
    layoutMode: 'split_60_40_ui_kol',
    uiFocalX: input.uiFocalX,
    uiFocalY: input.uiFocalY,
  });

  return {
    productName,
    locale,
    classification,
    durationWindowSec: { minSec: 18, maxSec: 26 },
    muteFirstCaptionsRequired: false,
    primaryVerticalExport: consumerVertical9x16,
    paidSquare1x1Export: null,
    exportCount: 1,
    consumerPlgWorkflow: {
      strategyName: 'cal_ai_3step_organic_to_paid',
      steps: [
        '1_organic_9x16_hook_validation',
        '2_comment_buyer_intent_capture',
        '3_paid_winner_boost',
      ],
      primaryPlatforms: ['tiktok', 'instagram_reels', 'youtube_shorts'],
    },
    b2bLinkedInWorkflow: null,
  };
}
