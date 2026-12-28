/**
 * Sophia Cloud Marketing Execution — Closed-Loop Telemetry & UCB1 Engine
 *
 * Computes deterministic UCB1 multi-armed bandit scores for hook variants,
 * culls dead hooks, computes funnel stage conversion rates, audits direct-brand
 * portal reconciliation variance, and returns localized (vi/en) bottleneck
 * diagnosis ready for ZAi `zai mkt analytics`.
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/marketing-execution/pull-marketing-telemetry
 */

import type { McpToolCallContext } from '../mcp-protocol-types';
import type { ToolExecutionResult } from '../mcp-tool-handlers';
import {
  evaluateCloudClickToSignupShaving,
  type CloudShavingEvaluationResult,
} from '@/tree/affiliate/optimization/lanczos-binomial-shaving-guard';
import {
  computeWilsonLowerBound,
  rankHookVariantsByWilsonScore,
} from '@/tree/affiliate/wilson-ranker';
import {
  evaluatePostPublishMultiPlatformFlywheel,
  type PostPublishFlywheelEvaluation,
} from '@/tree/publishing/viral-distribution/post-publish-flywheel-evaluator';
import {
  PullMarketingTelemetryInputSchema,
  validateDirectBrandNetwork,
} from './marketing-execution-schemas';

const UCB1_EXPLORATION_CONSTANT = 1.414;
const DEAD_HOOK_MIN_IMPRESSIONS = 200;
const DEAD_HOOK_RETENTION_THRESHOLD_PCT = 35;

export type BottleneckDiagnosisCode =
  | 'STAGE_0_INSUFFICIENT_DATA'
  | 'STAGE_1_DEAD_HOOK_3S'
  | 'STAGE_2_LOW_BRIDGE_CTR'
  | 'STAGE_3_COUPON_BRIDGE_DROPOFF'
  | 'STAGE_4_ATTRIBUTION_RECONCILIATION_GAP'
  | 'FUNNEL_HEALTHY_SCALE_WINNER';

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function round4(value: number): number {
  return Number(value.toFixed(4));
}

interface BottleneckInputs {
  readonly totalImpressions: number;
  readonly totalBridgeClicks: number;
  readonly hookRetention3sPct: number;
  readonly bridgeCtrPct: number;
  readonly vendorClickThroughPct: number;
  readonly expectedUsd: number;
  readonly varianceUsd: number;
  readonly variancePct: number;
  readonly isVi: boolean;
}

function pickLocale(isVi: boolean, vi: string, en: string): string {
  return isVi ? vi : en;
}

function resolveBottleneckCode(params: BottleneckInputs): BottleneckDiagnosisCode {
  if (params.totalImpressions === 0) return 'STAGE_0_INSUFFICIENT_DATA';
  if (params.hookRetention3sPct < DEAD_HOOK_RETENTION_THRESHOLD_PCT) return 'STAGE_1_DEAD_HOOK_3S';
  if (params.bridgeCtrPct < 1.5) return 'STAGE_2_LOW_BRIDGE_CTR';
  if (params.totalBridgeClicks > 0 && params.vendorClickThroughPct < 30) {
    return 'STAGE_3_COUPON_BRIDGE_DROPOFF';
  }
  if (params.expectedUsd > 0 && params.varianceUsd < -0.5 && params.variancePct < -10) {
    return 'STAGE_4_ATTRIBUTION_RECONCILIATION_GAP';
  }
  return 'FUNNEL_HEALTHY_SCALE_WINNER';
}

function buildBottleneckDiagnosis(params: BottleneckInputs): {
  readonly code: BottleneckDiagnosisCode;
  readonly summary: string;
  readonly recommendedAction: string;
} {
  const { hookRetention3sPct, bridgeCtrPct, vendorClickThroughPct, varianceUsd, variancePct, isVi } = params;
  const code = resolveBottleneckCode(params);

  const copyMap: Record<
    BottleneckDiagnosisCode,
    { readonly summary: string; readonly recommendedAction: string }
  > = {
    STAGE_0_INSUFFICIENT_DATA: {
      summary: pickLocale(
        isVi,
        'Chưa có lượt hiển thị 3 giây nào để chấm điểm UCB1.',
        'No 3-second impressions recorded yet for UCB1 scoring.',
      ),
      recommendedAction: pickLocale(
        isVi,
        'Phân phối các biến thể hook đang gắn nhãn EXPLORE_PRIORITY trước khi cắt giảm.',
        'Distribute EXPLORE_PRIORITY hook arms first before evaluating winners.',
      ),
    },
    STAGE_1_DEAD_HOOK_3S: {
      summary: pickLocale(
        isVi,
        `Tỷ lệ giữ chân 3 giây đầu chỉ đạt ${hookRetention3sPct}% (< 35%).`,
        `3-second hook retention is ${hookRetention3sPct}% (below 35% threshold).`,
      ),
      recommendedAction: pickLocale(
        isVi,
        'Cắt các hook yếu và thay bằng cảnh quay màn hình UI thật ngay 3 giây đầu.',
        'Cull dead hooks and open with live product UI screen proof in the first 3 seconds.',
      ),
    },
    STAGE_2_LOW_BRIDGE_CTR: {
      summary: pickLocale(
        isVi,
        `Tỷ lệ click vào Micro-Bridge đạt ${bridgeCtrPct}% (< 1.5%).`,
        `Micro-Bridge click-through rate is ${bridgeCtrPct}% (below 1.5% target).`,
      ),
      recommendedAction: pickLocale(
        isVi,
        'Tăng độ rõ lời thoại CTA chỉ dẫn bình luận ghim và nhắc lại mã ưu đãi ở giây cuối.',
        'Sharpen the spoken pinned-comment CTA and repeat the vanity coupon in the final 5 seconds.',
      ),
    },
    STAGE_3_COUPON_BRIDGE_DROPOFF: {
      summary: pickLocale(
        isVi,
        `Tỷ lệ chuyển tiếp từ Bridge sang hãng SaaS đạt ${vendorClickThroughPct}% (< 30%).`,
        `Outbound click-through from Micro-Bridge to vendor is ${vendorClickThroughPct}% (below 30%).`,
      ),
      recommendedAction: pickLocale(
        isVi,
        'Giữ trang Coupon-Lock Bridge gọn <4KB và kiểm tra nút sao chép mã mở thẳng trang hãng.',
        'Keep the Coupon-Lock Micro-Bridge under 4KB and verify one-tap coupon copy + vendor redirect.',
      ),
    },
    STAGE_4_ATTRIBUTION_RECONCILIATION_GAP: {
      summary: pickLocale(
        isVi,
        `Chênh lệch đối soát cổng hãng SaaS là -$${Math.abs(varianceUsd)} (${variancePct}%).`,
        `Direct SaaS portal reconciliation shortfall of -$${Math.abs(varianceUsd)} (${variancePct}%).`,
      ),
      recommendedAction: pickLocale(
        isVi,
        'Kiểm tra tham số sub_id, thời hạn cookie dùng thử và đơn nhập mã giảm giá trên cổng đối tác trực tiếp.',
        'Audit sub_id passthrough, trial-to-paid cookie expiry, and vanity coupon credit on the direct partner portal.',
      ),
    },
    FUNNEL_HEALTHY_SCALE_WINNER: {
      summary: pickLocale(
        isVi,
        `Phễu vận hành ổn định (giữ chân 3s ${hookRetention3sPct}%, CTR ${bridgeCtrPct}%, chuyển tiếp hãng ${vendorClickThroughPct}%).`,
        `Funnel healthy (3s retention ${hookRetention3sPct}%, bridge CTR ${bridgeCtrPct}%, vendor click-through ${vendorClickThroughPct}%).`,
      ),
      recommendedAction: pickLocale(
        isVi,
        'Dồn ngân sách sản xuất và lịch đăng khung giờ vàng cho biến thể hook thắng cuộc.',
        'Scale prime-time distribution and localized variants around the winning UCB1 hook arm.',
      ),
    },
  };

  return { code, ...copyMap[code] };
}

function validateVariantInvariants(
  hookVariants: readonly {
    readonly variantId: string;
    readonly impressions3s: number;
    readonly retainedAt3s: number;
    readonly bridgeClicks: number;
    readonly couponCopies: number;
    readonly outboundVendorClicks: number;
  }[],
): string | null {
  const seenIds = new Set<string>();
  for (const variant of hookVariants) {
    if (seenIds.has(variant.variantId)) {
      return `Duplicate variantId "${variant.variantId}" is not allowed in hookVariants.`;
    }
    seenIds.add(variant.variantId);
    if (variant.retainedAt3s > variant.impressions3s) {
      return `Variant "${variant.variantId}" violates invariant retainedAt3s (${variant.retainedAt3s}) <= impressions3s (${variant.impressions3s}).`;
    }
    if (variant.bridgeClicks > variant.impressions3s) {
      return `Variant "${variant.variantId}" violates invariant bridgeClicks (${variant.bridgeClicks}) <= impressions3s (${variant.impressions3s}).`;
    }
    if (variant.couponCopies > variant.bridgeClicks) {
      return `Variant "${variant.variantId}" violates invariant couponCopies (${variant.couponCopies}) <= bridgeClicks (${variant.bridgeClicks}).`;
    }
    if (variant.outboundVendorClicks > variant.bridgeClicks) {
      return `Variant "${variant.variantId}" violates invariant outboundVendorClicks (${variant.outboundVendorClicks}) <= bridgeClicks (${variant.bridgeClicks}).`;
    }
  }
  return null;
}

function selectWinningVariantId(
  scoredVariants: readonly {
    readonly variantId: string;
    readonly ucb1Score: number | 'EXPLORE_PRIORITY';
    readonly isDeadHook: boolean;
    readonly attributedRevenueUsd: number;
    readonly retention3sPct: number;
  }[],
): string | null {
  const numericCandidates = scoredVariants.filter(
    (v): v is (typeof scoredVariants)[number] & { readonly ucb1Score: number } =>
      !v.isDeadHook && typeof v.ucb1Score === 'number',
  );
  if (numericCandidates.length > 0) {
    const sorted = [...numericCandidates].sort((a, b) => {
      if (b.ucb1Score !== a.ucb1Score) return b.ucb1Score - a.ucb1Score;
      if (b.attributedRevenueUsd !== a.attributedRevenueUsd) {
        return b.attributedRevenueUsd - a.attributedRevenueUsd;
      }
      return b.retention3sPct - a.retention3sPct;
    });
    return sorted[0].variantId;
  }
  const exploreCandidate = scoredVariants.find((v) => v.ucb1Score === 'EXPLORE_PRIORITY');
  return exploreCandidate ? exploreCandidate.variantId : null;
}

function safeRatePct(numerator: number, denominator: number): number {
  return denominator > 0 ? round2((numerator / denominator) * 100) : 0;
}

function computeVariancePct(expectedUsd: number, reportedPortalUsd: number, varianceUsd: number): number {
  if (expectedUsd > 0) return round2((varianceUsd / expectedUsd) * 100);
  return reportedPortalUsd > 0 ? 100 : 0;
}

function buildWilsonRankedVariants(
  hookVariants: ReadonlyArray<{
    readonly variantId: string;
    readonly subId: string;
    readonly impressions3s: number;
    readonly bridgeClicks: number;
  }>,
) {
  const wilsonInputs = hookVariants.map((v) => ({
    variantId: v.variantId,
    subId: v.subId,
    clicks: v.impressions3s,
    conversions: v.bridgeClicks,
  }));
  return rankHookVariantsByWilsonScore(wilsonInputs).map((entry, idx) => ({
    rank: idx + 1,
    variantId: entry.variant.variantId,
    subId: entry.variant.subId,
    impressions3s: entry.variant.clicks,
    bridgeClicks: entry.variant.conversions,
    conversionRate: round4(entry.conversionRate),
    wilsonLowerBound: round4(
      computeWilsonLowerBound(entry.variant.conversions, entry.variant.clicks),
    ),
  }));
}

export function handlePullMarketingTelemetry(
  rawArgs: unknown,
  ctx: McpToolCallContext,
): ToolExecutionResult {
  const parsed = PullMarketingTelemetryInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid marketing telemetry parameters',
    };
  }

  const {
    campaignId,
    brandName,
    network,
    hookVariants,
    expectedUsd,
    reportedPortalUsd,
    observedTrialSignups,
    observedPaidConversions,
    matureTrialsPastWindow,
    expectedClickToTrialRate,
    postPublishSnapshots,
    locale,
  } = parsed.data;

  const networkCheck = validateDirectBrandNetwork(network);
  if (!networkCheck.ok) {
    return { ok: false, code: 'INVALID_PARAMS', message: networkCheck.message };
  }

  const invariantError = validateVariantInvariants(hookVariants);
  if (invariantError) {
    return { ok: false, code: 'INVALID_PARAMS', message: invariantError };
  }

  const totalImpressions = hookVariants.reduce((acc, v) => acc + v.impressions3s, 0);
  const totalRetainedAt3s = hookVariants.reduce((acc, v) => acc + v.retainedAt3s, 0);
  const totalBridgeClicks = hookVariants.reduce((acc, v) => acc + v.bridgeClicks, 0);
  const totalCouponCopies = hookVariants.reduce((acc, v) => acc + v.couponCopies, 0);
  const totalOutboundVendorClicks = hookVariants.reduce((acc, v) => acc + v.outboundVendorClicks, 0);
  const totalAttributedRevenueUsd = round2(
    hookVariants.reduce((acc, v) => acc + v.attributedRevenueUsd, 0),
  );

  const ucbTotalN = Math.max(1, totalImpressions);

  const scoredVariants = hookVariants.map((v) => {
    const retention3sPct = safeRatePct(v.retainedAt3s, v.impressions3s);
    const bridgeCtrPct = safeRatePct(v.bridgeClicks, v.impressions3s);
    const couponCopyRatePct = safeRatePct(v.couponCopies, v.bridgeClicks);
    const vendorClickThroughPct = safeRatePct(v.outboundVendorClicks, v.bridgeClicks);
    const epcUsd =
      v.outboundVendorClicks > 0 ? round4(v.attributedRevenueUsd / v.outboundVendorClicks) : 0;

    const ucb1Score: number | 'EXPLORE_PRIORITY' =
      v.impressions3s === 0
        ? 'EXPLORE_PRIORITY'
        : round4(
            epcUsd +
              UCB1_EXPLORATION_CONSTANT * Math.sqrt(Math.log(ucbTotalN) / v.impressions3s),
          );

    const isDeadHook =
      v.impressions3s >= DEAD_HOOK_MIN_IMPRESSIONS &&
      (retention3sPct < DEAD_HOOK_RETENTION_THRESHOLD_PCT || v.outboundVendorClicks === 0);

    return {
      variantId: v.variantId,
      subId: v.subId,
      impressions3s: v.impressions3s,
      retainedAt3s: v.retainedAt3s,
      bridgeClicks: v.bridgeClicks,
      couponCopies: v.couponCopies,
      outboundVendorClicks: v.outboundVendorClicks,
      attributedRevenueUsd: round2(v.attributedRevenueUsd),
      retention3sPct,
      bridgeCtrPct,
      couponCopyRatePct,
      vendorClickThroughPct,
      epcUsd,
      ucb1Score,
      isDeadHook,
    };
  });

  const culledDeadHookIds = scoredVariants.filter((v) => v.isDeadHook).map((v) => v.variantId);
  const winningVariantId = selectWinningVariantId(scoredVariants);
  const wilsonRankedVariants = buildWilsonRankedVariants(hookVariants);

  const hookRetention3sPct = safeRatePct(totalRetainedAt3s, totalImpressions);
  const bridgeCtrPct = safeRatePct(totalBridgeClicks, totalImpressions);
  const couponCopyRatePct = safeRatePct(totalCouponCopies, totalBridgeClicks);
  const vendorClickThroughPct = safeRatePct(totalOutboundVendorClicks, totalBridgeClicks);
  const epcUsd =
    totalOutboundVendorClicks > 0
      ? round4(totalAttributedRevenueUsd / totalOutboundVendorClicks)
      : 0;

  const varianceUsd = round2(reportedPortalUsd - expectedUsd);
  const variancePct = computeVariancePct(expectedUsd, reportedPortalUsd, varianceUsd);

  const shavingGuard: CloudShavingEvaluationResult | undefined =
    observedTrialSignups !== undefined
      ? evaluateCloudClickToSignupShaving({
          highIntentClicks: totalOutboundVendorClicks,
          observedTrialSignups,
          observedPaidConversions,
          matureTrialsPastWindow,
          expectedClickToTrialRate,
        })
      : undefined;

  let bottleneckDiagnosis = buildBottleneckDiagnosis({
    totalImpressions,
    totalBridgeClicks,
    hookRetention3sPct,
    bridgeCtrPct,
    vendorClickThroughPct,
    expectedUsd,
    varianceUsd,
    variancePct,
    isVi: locale === 'vi',
  });

  if (
    shavingGuard?.isCritical &&
    bottleneckDiagnosis.code === 'FUNNEL_HEALTHY_SCALE_WINNER'
  ) {
    bottleneckDiagnosis = {
      code: 'STAGE_4_ATTRIBUTION_RECONCILIATION_GAP',
      summary: shavingGuard.summary,
      recommendedAction: pickLocale(
        locale === 'vi',
        'Cảnh báo shaving/gãy tracking click-to-signup nghiêm trọng: kiểm tra sub_id, cookie dùng thử và cổng đối tác trực tiếp trước khi scale.',
        'Critical click-to-signup tracking/shaving anomaly detected: audit sub_id passthrough, trial cookie retention, and partner portal logs before scaling.',
      ),
    };
  }

  const postPublishPatrol: PostPublishFlywheelEvaluation | undefined =
    postPublishSnapshots && postPublishSnapshots.length > 0
      ? evaluatePostPublishMultiPlatformFlywheel({
          brandName,
          snapshots: postPublishSnapshots,
        })
      : undefined;

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      campaignId,
      brandName,
      network: networkCheck.network,
      settlementModel: 'brand_direct_to_creator' as const,
      payoutHandledBySophia: false as const,
      locale,
      winningVariantId,
      culledDeadHookIds,
      funnelMetrics: {
        totalImpressions,
        totalRetainedAt3s,
        totalBridgeClicks,
        totalCouponCopies,
        totalOutboundVendorClicks,
        totalAttributedRevenueUsd,
        hookRetention3sPct,
        bridgeCtrPct,
        couponCopyRatePct,
        vendorClickThroughPct,
        epcUsd,
      },
      reconciliation: {
        expectedUsd,
        reportedPortalUsd,
        varianceUsd,
        variancePct,
      },
      ...(shavingGuard ? { shavingGuard } : {}),
      ...(postPublishPatrol ? { postPublishPatrol } : {}),
      variants: scoredVariants,
      wilsonRankedVariants,
      bottleneckDiagnosis,
    },
  };
}
