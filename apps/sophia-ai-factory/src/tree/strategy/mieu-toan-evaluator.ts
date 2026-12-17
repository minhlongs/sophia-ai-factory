/**
 * Sun Tzu Miếu Toán (Temple Calculation) ROI Gate Evaluator.
 *
 * Computes break-even views (V_BE) and Ngũ Sự (Đạo, Thiên, Địa, Tướng, Pháp)
 * score before spending paid AI video render credits.
 *
 * Layer: tree (reusable domain logic — imports seed only).
 *
 * @module tree/strategy/mieu-toan-evaluator
 */

import { resolveEstimatedVideoCostUsd } from '@/seed/finance/saas-payback-math';
import {
  DEFAULT_MIEU_TOAN_CONVERSION_RATE,
  DEFAULT_MIEU_TOAN_CTR,
  DEFAULT_MIEU_TOAN_REFUND_RATE,
  MIEU_TOAN_SCORE_THRESHOLDS,
  MIEU_TOAN_V_BE_THRESHOLDS,
  MOCK_OFFER_ID_PATTERN,
  type BreakEvenInput,
  type BreakEvenMetrics,
  type ChannelIntentType,
  type FunnelFriction,
  type MieuToanEvaluation,
  type MieuToanInput,
  type NguSuBreakdown,
  type TrendDirection,
  type VideoRenderTier,
  type WarRoomVerdict,
} from '@/seed/strategy/mieu-toan-types';

const ZERO_METRICS: BreakEvenMetrics = {
  epc: 0,
  epmv: 0,
  breakEvenViews: Number.POSITIVE_INFINITY,
};

function hasValidBreakEvenInputs(
  cost: number,
  commission: number,
  ctr: number,
  cr: number,
  refundRate: number,
): boolean {
  return (
    Number.isFinite(cost) &&
    cost >= 0 &&
    Number.isFinite(commission) &&
    commission > 0 &&
    Number.isFinite(ctr) &&
    ctr > 0 &&
    ctr <= 1 &&
    Number.isFinite(cr) &&
    cr > 0 &&
    cr <= 1 &&
    Number.isFinite(refundRate) &&
    refundRate >= 0 &&
    refundRate < 1
  );
}

/**
 * Computes EPC, EPMV, and Break-Even Views:
 * V_BE = C_video / (CTR * CR * P_comm * (1 - R_refund))
 */
export function calculateBreakEvenViews(input: BreakEvenInput): BreakEvenMetrics {
  const ctr = input.ctr ?? DEFAULT_MIEU_TOAN_CTR;
  const cr = input.conversionRate ?? DEFAULT_MIEU_TOAN_CONVERSION_RATE;
  const refundRate = input.refundRate ?? DEFAULT_MIEU_TOAN_REFUND_RATE;
  const effectiveCostUsd = resolveEstimatedVideoCostUsd(
    input.renderMode,
    input.estimatedVideoCostUsd,
  );
  const effectiveCommissionUsd =
    typeof input.payback90dCommissionUsd === 'number' &&
    Number.isFinite(input.payback90dCommissionUsd) &&
    input.payback90dCommissionUsd > 0
      ? input.payback90dCommissionUsd
      : input.commissionUsd;

  if (!hasValidBreakEvenInputs(effectiveCostUsd, effectiveCommissionUsd, ctr, cr, refundRate)) {
    return ZERO_METRICS;
  }

  const netCommission = effectiveCommissionUsd * (1 - refundRate);
  const epc = cr * netCommission;
  const revenuePerView = ctr * epc;
  if (revenuePerView <= 0 || !Number.isFinite(revenuePerView)) {
    return ZERO_METRICS;
  }

  const epmv = revenuePerView * 1000;
  const breakEvenViews = effectiveCostUsd / revenuePerView;
  return { epc, epmv, breakEvenViews };
}

function scoreDao(intent: ChannelIntentType): number {
  if (intent === 'SEARCH_HIGH_INTENT') return 25;
  if (intent === 'PROBLEM_AWARE') return 18;
  return 5;
}

function scoreThien(trend: TrendDirection | undefined): number {
  if (trend === 'RISING') return 15;
  if (trend === 'DECLINING') return 3;
  return 12;
}

function scoreDia(friction: FunnelFriction | undefined): number {
  return friction === 'HIGH' ? 8 : 20;
}

function scoreTuong(breakEvenViews: number): number {
  if (!Number.isFinite(breakEvenViews) || breakEvenViews > MIEU_TOAN_V_BE_THRESHOLDS.MARGINAL) {
    return 0;
  }
  if (breakEvenViews <= MIEU_TOAN_V_BE_THRESHOLDS.EXCELLENT) return 30;
  if (breakEvenViews <= MIEU_TOAN_V_BE_THRESHOLDS.GOOD) return 20;
  return 10;
}

function isMockOfferInput(input: MieuToanInput): boolean {
  return input.isMockOffer === true || (typeof input.offerId === 'string' && MOCK_OFFER_ID_PATTERN.test(input.offerId));
}

function collectVetoReasons(
  input: MieuToanInput,
  isMock: boolean,
  breakEvenViews: number,
  score: number,
): string[] {
  const reasons: string[] = [];
  if (isMock) reasons.push('MOCK_OFFER_FORBIDDEN');
  if (!Number.isFinite(breakEvenViews)) {
    reasons.push('INVALID_BREAK_EVEN_ECONOMICS');
  } else if (
    input.renderTier !== 'TIER_1_FREE' &&
    breakEvenViews > MIEU_TOAN_V_BE_THRESHOLDS.MARGINAL
  ) {
    reasons.push('BREAK_EVEN_VIEWS_EXCEEDS_5000');
  }
  if (score < MIEU_TOAN_SCORE_THRESHOLDS.YELLOW_MIN) {
    reasons.push('SCORE_BELOW_MINIMUM_55');
  }
  return reasons;
}

function resolveVerdict(
  score: number,
  vetoReasons: readonly string[],
): { verdict: WarRoomVerdict; maxAllowedTier: VideoRenderTier | 'NONE' } {
  if (vetoReasons.length > 0 || score < MIEU_TOAN_SCORE_THRESHOLDS.YELLOW_MIN) {
    return { verdict: 'RED_VETO', maxAllowedTier: 'NONE' };
  }
  if (score < MIEU_TOAN_SCORE_THRESHOLDS.GREEN_MIN) {
    return { verdict: 'YELLOW_PROBE_ONLY', maxAllowedTier: 'TIER_1_FREE' };
  }
  return { verdict: 'GREEN_GO', maxAllowedTier: 'TIER_2_HEYGEN' };
}

function buildBilingualSummary(
  verdict: WarRoomVerdict,
  score: number,
  breakEvenViews: number,
): { summaryVi: string; summaryEn: string } {
  const viewsText = Number.isFinite(breakEvenViews)
    ? `${Math.ceil(breakEvenViews).toLocaleString('en-US')}`
    : '∞';

  if (verdict === 'GREEN_GO') {
    return {
      summaryVi: `ĐẠT CHUẨN (${score}/100): Cần khoảng ${viewsText} lượt xem để hòa vốn — được phép render video trả phí.`,
      summaryEn: `APPROVED (${score}/100): Needs ~${viewsText} views to break even — cleared for paid video render.`,
    };
  }
  if (verdict === 'YELLOW_PROBE_ONLY') {
    return {
      summaryVi: `THỬ NGHIỆM (${score}/100): Cần khoảng ${viewsText} lượt xem để hòa vốn — chỉ nên chạy Tier 1 miễn phí trước.`,
      summaryEn: `PROBE ONLY (${score}/100): Needs ~${viewsText} views to break even — restrict to Tier 1 probe first.`,
    };
  }
  return {
    summaryVi: `CHẶN RENDER (${score}/100): Cần ${viewsText} lượt xem để hòa vốn hoặc offer không hợp lệ — dừng để tránh lỗ vốn.`,
    summaryEn: `RENDER BLOCKED (${score}/100): Needs ${viewsText} views to break even or invalid offer — stopped to prevent loss.`,
  };
}

export function evaluateMieuToan(input: MieuToanInput): MieuToanEvaluation {
  const metrics = calculateBreakEvenViews(input);
  const isMock = isMockOfferInput(input);

  const breakdown: NguSuBreakdown = {
    dao: scoreDao(input.channelIntent),
    thien: scoreThien(input.trendDirection),
    dia: scoreDia(input.funnelFriction),
    tuong: scoreTuong(metrics.breakEvenViews),
    phap: !isMock && input.hasByokCap === true ? 10 : 0,
  };

  const score =
    breakdown.dao + breakdown.thien + breakdown.dia + breakdown.tuong + breakdown.phap;
  const vetoReasons = collectVetoReasons(input, isMock, metrics.breakEvenViews, score);
  const { verdict, maxAllowedTier } = resolveVerdict(score, vetoReasons);
  const { summaryVi, summaryEn } = buildBilingualSummary(verdict, score, metrics.breakEvenViews);

  return {
    verdict,
    score,
    breakdown,
    metrics,
    vetoReasons,
    maxAllowedTier,
    summaryVi,
    summaryEn,
  };
}
