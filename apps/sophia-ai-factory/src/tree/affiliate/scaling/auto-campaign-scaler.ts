/**
 * Auto Campaign Scaler & Video Frequency Manager
 *
 * Automatically monitors CTR, Conversion Rate (CVR), and Earnings Per Click (EPC)
 * to intelligently adjust publishing frequency or prune non-performing video hooks.
 *
 * Layer: tree/affiliate/scaling (Domain Logic)
 * @module tree/affiliate/scaling/auto-campaign-scaler
 */

export const SCALE_BREAK_EVEN_EPC_MULTIPLIER = 1.5;
export const DEFAULT_SAAS_TRIAL_WINDOW_DAYS = 14;
export const TRIAL_WINDOW_GRACE_DAYS = 2;
export const TRIAL_BAKING_MIN_CLICKS = 15;
export const EARLY_HOOK_DEATH_MIN_IMPRESSIONS = 500;

export interface CampaignPerformanceMetrics {
  campaignId: string;
  hookName: string;
  niche: 'saas_global' | 'crypto_global' | 'ecommerce_tiktok';
  impressions: number;
  clicks: number;
  conversions: number;
  totalEarningsCents: number;
  publishedVideosCount: number;
  /** Observed media/traffic cost for the same cohort+window as earnings. */
  totalCostCents?: number;
  /** Explicit break-even EPC in cents; defaults to totalCostCents / clicks when omitted. */
  breakEvenEpcCents?: number;
  /** Explicit net contribution in cents; defaults to totalEarningsCents - totalCostCents when omitted. */
  contributionCents?: number;
  /** Age of the observation window in hours; immature samples are not winners. */
  observedWindowHours?: number;
  /** Explicit workspace permission to increase spend. */
  scalingPermissionGranted?: boolean;
  /** SaaS Free Trial window in days (0 | 7 | 14 | 30). Defaults to 14 for saas_global, 0 otherwise. */
  trialWindowDays?: number;
  /** Pending trial signups / unapproved conversions inside the trial window. */
  pendingTrialsCount?: number;
}

export type ScalingAction =
  | 'SCALE_AGGRESSIVE'
  | 'MAINTAIN_STEADY'
  | 'HOLD_TRIAL_BAKING'
  | 'KILL_PRUNE';

export interface ScalingDecision {
  campaignId: string;
  hookName: string;
  niche?: 'saas_global' | 'crypto_global' | 'ecommerce_tiktok' | string;
  ctrPercent: number;
  cvrPercent: number;
  epcCents: number;
  /** Break-even EPC in cents used for relative unit-economics scaling; null when unknown. */
  breakEvenEpcCents?: number | null;
  recommendedDailyVideos: number;
  action: ScalingAction;
  reason: string;
  /** earnings - cost for the same cohort/window; null when cost is unknown. */
  contributionCents: number | null;
  costKnown: boolean;
}

function resolveContribution(metrics: CampaignPerformanceMetrics): {
  costKnown: boolean;
  contributionCents: number | null;
} {
  if (typeof metrics.contributionCents === 'number' && Number.isFinite(metrics.contributionCents)) {
    return { costKnown: true, contributionCents: metrics.contributionCents };
  }
  if (typeof metrics.totalCostCents === 'number' && Number.isFinite(metrics.totalCostCents)) {
    return { costKnown: true, contributionCents: metrics.totalEarningsCents - metrics.totalCostCents };
  }
  return { costKnown: false, contributionCents: null };
}

function resolveBreakEvenEpc(metrics: CampaignPerformanceMetrics): number | null {
  if (
    typeof metrics.breakEvenEpcCents === 'number' &&
    Number.isFinite(metrics.breakEvenEpcCents) &&
    metrics.breakEvenEpcCents >= 0
  ) {
    return metrics.breakEvenEpcCents;
  }
  if (
    typeof metrics.totalCostCents === 'number' &&
    Number.isFinite(metrics.totalCostCents) &&
    metrics.totalCostCents >= 0 &&
    metrics.clicks > 0
  ) {
    return metrics.totalCostCents / metrics.clicks;
  }
  return null;
}

function buildHoldReason(
  costKnown: boolean,
  contributionCents: number | null,
  epcMeetsBreakEvenMultiple: boolean,
): string {
  if (!costKnown) {
    return 'Chưa có số liệu chi phí cùng cohort/window — không tự động tăng quy mô.';
  }
  if (contributionCents !== null && contributionCents <= 0) {
    return 'Đóng góp không dương — không tự động tăng quy mô.';
  }
  if (!epcMeetsBreakEvenMultiple) {
    return 'EPC chưa đạt ngưỡng 1.5x hòa vốn — duy trì nhịp độ hiện tại.';
  }
  return 'Chưa đủ điều kiện chín/phép tăng chi tiêu — duy trì nhịp độ hiện tại.';
}

export function evaluateCampaignScaling(
  metrics: CampaignPerformanceMetrics,
  minImpressionsThreshold = 100
): ScalingDecision {
  const { campaignId, hookName, niche, impressions, clicks, conversions, totalEarningsCents } = metrics;

  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cvr = clicks > 0 ? (conversions / clicks) * 100 : 0;
  const epc = clicks > 0 ? totalEarningsCents / clicks : 0;
  const { costKnown, contributionCents } = resolveContribution(metrics);
  const breakEvenEpc = resolveBreakEvenEpc(metrics);
  const breakEvenEpcCents = breakEvenEpc !== null ? Number(breakEvenEpc.toFixed(2)) : null;

  const base = {
    campaignId,
    hookName,
    niche,
    ctrPercent: Number(ctr.toFixed(2)),
    cvrPercent: Number(cvr.toFixed(2)),
    epcCents: Math.round(epc),
    breakEvenEpcCents,
    contributionCents,
    costKnown,
  };

  // Maturity must be SUPPLIED, not assumed. An unknown observation window is
  // not evidence that a cohort is old enough to scale.
  const maturityOk =
    typeof metrics.observedWindowHours === 'number' &&
    Number.isFinite(metrics.observedWindowHours) &&
    metrics.observedWindowHours >= 24;

  // If under sample size threshold, maintain testing phase
  if (impressions < minImpressionsThreshold) {
    return {
      ...base,
      recommendedDailyVideos: 1,
      action: 'MAINTAIN_STEADY',
      reason: 'Đang thu thập dữ liệu (Sample size < 100 impressions)',
    };
  }

  const epcMeetsBreakEvenMultiple =
    clicks > 0 &&
    breakEvenEpc !== null &&
    epc > 0 &&
    epc >= SCALE_BREAK_EVEN_EPC_MULTIPLIER * breakEvenEpc;

  // Relative unit-economics scaling: positive contribution AND EPC >= 1.5x break-even EPC
  if (
    costKnown &&
    contributionCents !== null &&
    contributionCents > 0 &&
    epcMeetsBreakEvenMultiple &&
    maturityOk &&
    metrics.scalingPermissionGranted === true
  ) {
    return {
      ...base,
      recommendedDailyVideos: 4, // Maximize viral frequency
      action: 'SCALE_AGGRESSIVE',
      reason: 'Dữ liệu đủ chín, đóng góp dương, EPC >= 1.5x hòa vốn và có quyền tăng chi tiêu.',
    };
  }

  // Prune / Trial-Aware Stop-Loss evaluation
  const effectiveTrialDays =
    typeof metrics.trialWindowDays === 'number' &&
    Number.isFinite(metrics.trialWindowDays) &&
    metrics.trialWindowDays >= 0
      ? metrics.trialWindowDays
      : niche === 'saas_global'
        ? DEFAULT_SAAS_TRIAL_WINDOW_DAYS
        : 0;
  const pendingTrials =
    typeof metrics.pendingTrialsCount === 'number' &&
    Number.isFinite(metrics.pendingTrialsCount) &&
    metrics.pendingTrialsCount > 0
      ? Math.floor(metrics.pendingTrialsCount)
      : 0;
  const trialBakingCutoffHours = (effectiveTrialDays + TRIAL_WINDOW_GRACE_DAYS) * 24;
  const insideTrialWindow =
    effectiveTrialDays > 0 &&
    typeof metrics.observedWindowHours === 'number' &&
    Number.isFinite(metrics.observedWindowHours) &&
    metrics.observedWindowHours < trialBakingCutoffHours;

  // Inside SaaS Free Trial window with 0 paid conversions yet: only prune on confirmed Hook/Distribution death;
  // protect campaigns already generating clicks (>= 15) or pending trial signups.
  if (insideTrialWindow && conversions === 0) {
    if (impressions >= EARLY_HOOK_DEATH_MIN_IMPRESSIONS && ctr < 0.8 && pendingTrials === 0) {
      return {
        ...base,
        recommendedDailyVideos: 0,
        action: 'KILL_PRUNE',
        reason: 'Hook/phân phối chết sớm trong cửa sổ trial (CTR < 0.8%, >= 500 impressions).',
      };
    }
    if (clicks >= TRIAL_BAKING_MIN_CLICKS || pendingTrials >= 1) {
      return {
        ...base,
        recommendedDailyVideos: 1,
        action: 'HOLD_TRIAL_BAKING',
        reason: `Đang trong cửa sổ Free Trial (${effectiveTrialDays}d + ${TRIAL_WINDOW_GRACE_DAYS}d grace) — giữ nguyên để chờ chuyển đổi trả phí.`,
      };
    }
    return {
      ...base,
      recommendedDailyVideos: 1,
      action: 'MAINTAIN_STEADY',
      reason: `Đang trong cửa sổ Free Trial (${effectiveTrialDays}d) và chưa đủ ${EARLY_HOOK_DEATH_MIN_IMPRESSIONS} impressions để kết luận chết Hook.`,
    };
  }

  // Post-trial or non-trial prune condition: near zero CTR (< 0.8%) or zero conversions after 50 clicks
  if (ctr < 0.8 || (clicks >= 50 && conversions === 0)) {
    return {
      ...base,
      recommendedDailyVideos: 0,
      action: 'KILL_PRUNE',
      reason: 'Hiệu quả kém, không tạo ra chuyển đổi. Cắt giảm để tối ưu chi phí phân phối.',
    };
  }

  return {
    ...base,
    recommendedDailyVideos: 2,
    action: 'MAINTAIN_STEADY',
    reason: buildHoldReason(costKnown, contributionCents, epcMeetsBreakEvenMultiple),
  };
}
