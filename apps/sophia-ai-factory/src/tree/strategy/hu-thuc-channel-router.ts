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

/**
 * Evaluate a user's target channel strategy against offer commission economics.
 * If targeting FEED_COLD_FYP with commissionUsd < $25, returns warningLevel: 'RED'
 * and recommends switching to SEARCH_HIGH_INTENT with proven search title templates.
 */
export function routeChannelStrategy(input: ChannelRouterInput): ChannelRouterDecision {
  const safeCommission =
    Number.isFinite(input.commissionUsd) && input.commissionUsd > 0 ? input.commissionUsd : 0;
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
