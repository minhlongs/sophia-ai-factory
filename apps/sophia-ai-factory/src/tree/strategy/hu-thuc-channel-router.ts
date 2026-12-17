/**
 * Hư Thực Channel Router — High-Intent Search (Hư) vs Cold FYP Feed (Thực)
 * Protects low-commission affiliate offers from cold-feed burn by steering
 * campaigns with commissionUsd < $25 to high-intent search templates.
 *
 * Layer: tree (pure domain logic) | LOC: < 200 | Zero :any
 * @module tree/strategy/hu-thuc-channel-router
 */

export type ChannelStrategy = 'SEARCH_HIGH_INTENT' | 'FEED_COLD_FYP';
export type ChannelWarningLevel = 'NONE' | 'RED';

export const MIN_COLD_FYP_COMMISSION_USD = 25;
export const DEFAULT_TEMPLATE_YEAR = 2026;

export interface ChannelRouterInput {
  targetStrategy: ChannelStrategy;
  commissionUsd: number;
  /** Optional 90-day churn-discounted recurring SaaS commission (USD). Takes precedence over month-1 commissionUsd. */
  payback90dCommissionUsd?: number;
  /** Optional 12-month SaaS affiliate LTV (USD). Uses 0.5 * ltv12mCommissionUsd when payback90dCommissionUsd is omitted. */
  ltv12mCommissionUsd?: number;
  productName?: string;
  alternativeName?: string;
  year?: number;
}

export interface ChannelRouterDecision {
  targetStrategy: ChannelStrategy;
  recommendedStrategy: ChannelStrategy;
  shouldSwitch: boolean;
  warningLevel: ChannelWarningLevel;
  reason: string;
  searchIntentTitleTemplates: string[];
}

/**
 * Build high-intent search title templates for affiliate comparison/review queries.
 */
export function buildSearchIntentTitleTemplates(
  productName?: string,
  alternativeName?: string,
  year: number = DEFAULT_TEMPLATE_YEAR,
): string[] {
  const product = productName?.trim() || '[Product]';
  const alt = alternativeName?.trim() || '[Alt]';
  const safeYear = Number.isInteger(year) && year >= 2020 ? year : DEFAULT_TEMPLATE_YEAR;

  return [
    `${product} vs ${alt} ${safeYear}`,
    `Honest ${product} Review`,
    `${product} Pricing & Worth It?`,
  ];
}

/**
 * Classify the default channel strategy based on unit economics.
 */
export function classifyChannelStrategy(commissionUsd: number): ChannelStrategy {
  const safeCommission = Number.isFinite(commissionUsd) && commissionUsd > 0 ? commissionUsd : 0;
  return safeCommission < MIN_COLD_FYP_COMMISSION_USD
    ? 'SEARCH_HIGH_INTENT'
    : 'FEED_COLD_FYP';
}

function resolveEffectiveCommissionUsd(input: ChannelRouterInput): number {
  if (
    typeof input.payback90dCommissionUsd === 'number' &&
    Number.isFinite(input.payback90dCommissionUsd) &&
    input.payback90dCommissionUsd > 0
  ) {
    return input.payback90dCommissionUsd;
  }
  if (
    typeof input.ltv12mCommissionUsd === 'number' &&
    Number.isFinite(input.ltv12mCommissionUsd) &&
    input.ltv12mCommissionUsd > 0
  ) {
    return input.ltv12mCommissionUsd * 0.5;
  }
  return Number.isFinite(input.commissionUsd) && input.commissionUsd > 0 ? input.commissionUsd : 0;
}

/**
 * Evaluate a user's target channel strategy against offer commission economics.
 * Compares MIN_COLD_FYP_COMMISSION_USD ($25) against 90-day Payback (or 0.5 * LTV_12m)
 * for recurring SaaS offers, falling back to month-1 commissionUsd for one-time offers.
 */
export function routeChannelStrategy(input: ChannelRouterInput): ChannelRouterDecision {
  const safeCommission = resolveEffectiveCommissionUsd(input);
  const templates = buildSearchIntentTitleTemplates(
    input.productName,
    input.alternativeName,
    input.year,
  );

  if (
    input.targetStrategy === 'FEED_COLD_FYP' &&
    safeCommission < MIN_COLD_FYP_COMMISSION_USD
  ) {
    return {
      targetStrategy: input.targetStrategy,
      recommendedStrategy: 'SEARCH_HIGH_INTENT',
      shouldSwitch: true,
      warningLevel: 'RED',
      reason: 'LOW_COMMISSION_COLD_FYP_RISK',
      searchIntentTitleTemplates: templates,
    };
  }

  if (input.targetStrategy === 'SEARCH_HIGH_INTENT') {
    return {
      targetStrategy: input.targetStrategy,
      recommendedStrategy: 'SEARCH_HIGH_INTENT',
      shouldSwitch: false,
      warningLevel: 'NONE',
      reason: 'SEARCH_HIGH_INTENT_ALIGNED',
      searchIntentTitleTemplates: templates,
    };
  }

  return {
    targetStrategy: input.targetStrategy,
    recommendedStrategy: 'FEED_COLD_FYP',
    shouldSwitch: false,
    warningLevel: 'NONE',
    reason: 'COLD_FYP_COMMISSION_VIABLE',
    searchIntentTitleTemplates: [],
  };
}
