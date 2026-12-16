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

export interface CommissionEstimateOptions {
  /** Creator-declared estimated commission per conversion in USD. */
  estimatedCommissionUsd?: number | null;
  /** Creator-declared product price in USD used to compute `%` terms honestly. */
  productPriceUsd?: number | null;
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
