/**
 * Canonical Affiliate & Niche Video Campaign Budget Defaults (Cents).
 *
 * - DEFAULT_MAX_RENDER_COST_CENTS: 1000 ($10.00 per campaign default)
 * - PROPOSED_GATE1_VERTICAL_CAP_CENTS: 100_000 ($1,000.00 per vertical workspace ceiling)
 * - PROPOSED_GATE1_TOTAL_CAP_CENTS: 200_000 ($2,000.00 total across verticals workspace ceiling)
 *
 * Layer: seed/config
 * @module seed/config/affiliate-budget-defaults
 */

/** Default maximum render cost per campaign in cents ($10.00 USD). */
export const DEFAULT_MAX_RENDER_COST_CENTS = 1000;

/** Default TTS voiceover reservation slice per campaign in cents ($0.50 USD). */
export const DEFAULT_TTS_RESERVE_CENTS = 50;

/** Workspace cumulative ceiling per vertical in cents ($1,000.00 USD). */
export const PROPOSED_GATE1_VERTICAL_CAP_CENTS = 100_000;

/** Workspace cumulative combined ceiling across verticals in cents ($2,000.00 USD). */
export const PROPOSED_GATE1_TOTAL_CAP_CENTS = 200_000;

