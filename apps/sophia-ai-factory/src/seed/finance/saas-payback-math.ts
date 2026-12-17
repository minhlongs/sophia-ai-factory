/**
 * SaaS Recurring Payback & LTV Math Primitives
 *
 * Pure deterministic unit-economics helpers shared across `tree/` (Miếu Toán,
 * commission parser, Hư Thực router) and `land/` (SaaS MRR LTV scout scoring).
 *
 * Layer: seed/finance (0 imports from tree/forest/land)
 * @module seed/finance/saas-payback-math
 */

export type SaasCustomerSegment = 'b2b' | 'b2c';

export type SaasRenderMode =
  | 'TIER_1_WEBCODECS'
  | 'TIER_1_5_HYBRID_20_80'
  | 'TIER_2_FULL_AVATAR';

export const DEFAULT_B2B_MONTHLY_CHURN = 0.03;
export const DEFAULT_B2C_MONTHLY_CHURN = 0.06;
export const PAYBACK_WINDOW_MONTHS = 3;

export const RENDER_MODE_ESTIMATED_COST_USD: Readonly<Record<SaasRenderMode, number>> = {
  TIER_1_WEBCODECS: 0.06,
  TIER_1_5_HYBRID_20_80: 0.45,
  TIER_2_FULL_AVATAR: 2.2,
};

export interface Payback90dInput {
  readonly month1CommissionUsd: number;
  /** Recurring commission duration in months (1 = one-time, 12 = 12 months, etc.). */
  readonly recurringMonths?: number;
  /** Monthly churn rate in [0, 1]. Defaults to 0.03 (B2B) or 0.06 (B2C). */
  readonly monthlyChurnRate?: number;
  readonly segment?: SaasCustomerSegment;
}

export interface SaasRecurringLtvInput {
  readonly monthlyArpuUsd: number;
  readonly commissionRatePct: number;
  readonly commissionDurationMonths: number;
  readonly monthlyChurnRate: number;
}

export interface SaasRecurringLtvResult {
  readonly expectedActiveMonths: number;
  readonly monthlyCommissionUsd: number;
  readonly affiliateLtvUsd: number;
  readonly payback90dCommissionUsd: number;
}

function roundUsdCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function resolveDefaultMonthlyChurn(segment: SaasCustomerSegment = 'b2b'): number {
  return segment === 'b2c' ? DEFAULT_B2C_MONTHLY_CHURN : DEFAULT_B2B_MONTHLY_CHURN;
}

/**
 * 90-day Payback Commission:
 *   P_payback90d = P_month1 * sum_{t=0}^{min(3, M)-1} (1 - c)^t
 *
 * Keeps BYOK cash-flow discipline capped at 1 quarter while avoiding false
 * rejections of strong recurring SaaS offers on month-1 commission alone.
 */
export function calculatePayback90dCommissionUsd(input: Payback90dInput): number {
  if (!Number.isFinite(input.month1CommissionUsd) || input.month1CommissionUsd <= 0) {
    return 0;
  }

  const rawMonths = input.recurringMonths ?? 1;
  const effectiveMonths = Number.isFinite(rawMonths) && rawMonths > 1
    ? Math.min(PAYBACK_WINDOW_MONTHS, Math.floor(rawMonths))
    : 1;

  if (effectiveMonths <= 1) {
    return roundUsdCents(input.month1CommissionUsd);
  }

  const defaultChurn = resolveDefaultMonthlyChurn(input.segment);
  const churn =
    typeof input.monthlyChurnRate === 'number' &&
    Number.isFinite(input.monthlyChurnRate) &&
    input.monthlyChurnRate >= 0 &&
    input.monthlyChurnRate <= 1
      ? input.monthlyChurnRate
      : defaultChurn;

  let multiplier = 0;
  for (let t = 0; t < effectiveMonths; t++) {
    multiplier += (1 - churn) ** t;
  }

  return roundUsdCents(input.month1CommissionUsd * multiplier);
}

/**
 * Computes expected active months, monthly commission, full LTV, and 90-day
 * payback commission for a recurring SaaS affiliate offer.
 */
export function calculateSaasRecurringLtv(input: SaasRecurringLtvInput): SaasRecurringLtvResult {
  const rawChurn = Number.isFinite(input.monthlyChurnRate) ? input.monthlyChurnRate : DEFAULT_B2B_MONTHLY_CHURN;
  const safeChurn = Math.max(0.01, Math.min(rawChurn, 1));
  const retentionCeilingMonths = 1 / safeChurn;
  const rawDuration = Number.isFinite(input.commissionDurationMonths) ? input.commissionDurationMonths : 1;
  const durationMonths = Math.max(1, rawDuration);
  const expectedActiveMonths = Math.min(durationMonths, retentionCeilingMonths);

  const safeArpu = Number.isFinite(input.monthlyArpuUsd) ? Math.max(0, input.monthlyArpuUsd) : 0;
  const safeRatePct = Number.isFinite(input.commissionRatePct) ? Math.max(0, input.commissionRatePct) : 0;
  const monthlyCommissionUsd = safeArpu * (safeRatePct / 100);
  const affiliateLtvUsd = roundUsdCents(monthlyCommissionUsd * expectedActiveMonths);
  const payback90dCommissionUsd = calculatePayback90dCommissionUsd({
    month1CommissionUsd: monthlyCommissionUsd,
    recurringMonths: durationMonths,
    monthlyChurnRate: safeChurn,
  });

  return {
    expectedActiveMonths: Math.round(expectedActiveMonths * 10) / 10,
    monthlyCommissionUsd: roundUsdCents(monthlyCommissionUsd),
    affiliateLtvUsd,
    payback90dCommissionUsd,
  };
}

/**
 * Resolves estimated BYOK video render cost from explicit render mode, falling
 * back cleanly to the caller-provided cost when renderMode is omitted.
 */
export function resolveEstimatedVideoCostUsd(
  renderMode: SaasRenderMode | undefined,
  fallbackCostUsd: number,
): number {
  if (renderMode && renderMode in RENDER_MODE_ESTIMATED_COST_USD) {
    return RENDER_MODE_ESTIMATED_COST_USD[renderMode];
  }
  return fallbackCostUsd;
}
