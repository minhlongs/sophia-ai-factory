/**
 * Shared Affiliate Commission Terms Parser
 *
 * Single source of truth for resolving per-conversion USD commission from
 * offer terms and optional creator-supplied product price or explicit USD
 * estimate. Used by both campaign dispatch (forest) and post-approval
 * continuation (tree) so Miếu Toán never sees divergent economics.
 *
 * Fail-closed: percentage-only terms without a creator-supplied product price
 * or explicit USD estimate return `undefined` (never fabricates a price).
 *
 * Layer: tree/affiliate/offers
 * @module tree/affiliate/offers/commission-terms-parser
 */

import {
  calculatePayback90dCommissionUsd,
  type SaasCustomerSegment,
} from '@/seed/finance/saas-payback-math';

export interface CommissionEstimateOptions {
  /** Creator-declared estimated commission per conversion in USD. */
  estimatedCommissionUsd?: number | null;
  /** Creator-declared product price in USD used to compute `%` terms honestly. */
  productPriceUsd?: number | null;
  /** Explicit recurring commission duration in months (overrides terms text parsing). */
  recurringMonths?: number | null;
  /** Optional monthly churn rate in [0, 1) for 90-day payback discounting. */
  monthlyChurnRate?: number | null;
  /** Customer segment for default churn rate ('b2b' = 3%, 'b2c' = 6%). */
  segment?: SaasCustomerSegment;
}

function positiveFinite(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function roundUsdCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function parsePercentageCommissionUsd(terms: string, productPriceUsd: number): number | undefined {
  const rawPct = terms.match(/(\d+(?:\.\d+)?)\s*%/)?.[1];
  if (!rawPct) return undefined;
  const pct = Number.parseFloat(rawPct);
  if (!Number.isFinite(pct) || pct <= 0 || pct > 100) return undefined;
  const computed = roundUsdCents((productPriceUsd * pct) / 100);
  return computed > 0 ? computed : undefined;
}

function parseFixedUsdFromTerms(terms: string): number | undefined {
  const usdMatch = terms.match(/\$\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*USD/i);
  const rawUsd = usdMatch?.[1] ?? usdMatch?.[2];
  if (!rawUsd) return undefined;
  const parsed = Number.parseFloat(rawUsd);
  return Number.isFinite(parsed) && parsed > 0 ? roundUsdCents(parsed) : undefined;
}

/**
 * Resolve honest per-conversion commission in USD.
 *
 * Precedence:
 * 1. Explicit creator-supplied `estimatedCommissionUsd` (> 0).
 * 2. Percentage in `terms` (e.g. `30%`) multiplied by explicit `productPriceUsd` (> 0).
 * 3. Fixed dollar amount in `terms` (`$X` or `X USD`).
 * 4. `undefined` (fail-closed — Miếu Toán restricts to Tier 1 probe).
 */
export function parseCommissionUsdFromTerms(
  terms?: string | null,
  options?: CommissionEstimateOptions,
): number | undefined {
  const explicitEstimate = positiveFinite(options?.estimatedCommissionUsd);
  if (explicitEstimate !== undefined) return roundUsdCents(explicitEstimate);
  if (!terms) return undefined;

  const productPrice = positiveFinite(options?.productPriceUsd);
  if (productPrice !== undefined) {
    const pctUsd = parsePercentageCommissionUsd(terms, productPrice);
    if (pctUsd !== undefined) return pctUsd;
  }

  return parseFixedUsdFromTerms(terms);
}

/**
 * Parse recurring duration (in months) from commission terms text.
 * Examples:
 * - "30% recurring 12 months" / "30% recurring for 12 mo" -> 12
 * - "30% lifetime recurring" / "30% recurring" -> 12 (conservative default cap)
 * - "25% first sale" / "$50 CPA" -> 1
 */
const ONE_TIME_TERMS_PATTERN =
  /\b(?:non[\s-]?recurring|one[\s-]?time|first[\s-]?sale|first[\s-]?payment|cpa)\b/;
const RECURRING_TERMS_PATTERN =
  /\b(?:recurring|lifetime|mrr|subscription|monthly|rebill)\b/;

export function parseRecurringMonthsFromTerms(terms?: string | null): number {
  if (!terms) return 1;
  const normalized = terms.toLowerCase();
  if (ONE_TIME_TERMS_PATTERN.test(normalized)) return 1;
  if (!RECURRING_TERMS_PATTERN.test(normalized)) return 1;

  const explicitMonths = normalized.match(/(\d+)\s*(?:months?|mos?|mo\b|tháng)/);
  if (explicitMonths?.[1]) {
    const parsed = Number.parseInt(explicitMonths[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1) return Math.min(parsed, 60);
  }
  return 12;
}

/**
 * Resolve 90-day Payback Commission (USD) for SaaS recurring offers.
 * Returns `undefined` when month-1 commission cannot be honestly determined.
 */
export function parsePayback90dCommissionUsdFromTerms(
  terms?: string | null,
  options?: CommissionEstimateOptions,
): number | undefined {
  const month1Usd = parseCommissionUsdFromTerms(terms, options);
  if (month1Usd === undefined) return undefined;

  const explicitMonths = positiveFinite(options?.recurringMonths);
  const recurringMonths = explicitMonths !== undefined
    ? Math.floor(explicitMonths)
    : parseRecurringMonthsFromTerms(terms);

  const payback = calculatePayback90dCommissionUsd({
    month1CommissionUsd: month1Usd,
    recurringMonths,
    monthlyChurnRate: options?.monthlyChurnRate ?? undefined,
    segment: options?.segment,
  });
  return payback > 0 ? payback : undefined;
}

