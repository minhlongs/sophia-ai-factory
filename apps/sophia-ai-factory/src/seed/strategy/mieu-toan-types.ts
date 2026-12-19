/**
 * Sun Tzu Miếu Toán (Temple Calculation) ROI Gate — Pure Types & Constants.
 *
 * Layer: seed (foundational primitives — 0 imports from tree/forest/land).
 *
 * @module seed/strategy/mieu-toan-types
 */

import type { SaasRenderMode } from '@/seed/finance/saas-payback-math';

export type ChannelIntentType =
  | 'SEARCH_HIGH_INTENT'
  | 'PROBLEM_AWARE'
  | 'FEED_COLD_FYP';

export type TrendDirection = 'EVERGREEN' | 'RISING' | 'DECLINING';

export type FunnelFriction = 'LOW' | 'HIGH';

export type VideoRenderTier = 'TIER_1_FREE' | 'TIER_2_HEYGEN';

export type WarRoomVerdict =
  | 'GREEN_GO'
  | 'YELLOW_PROBE_ONLY'
  | 'RED_VETO'
  | 'INSUFFICIENT_DATA';

export interface NguSuBreakdown {
  /** Đạo (0–25): Channel buyer intent alignment. */
  readonly dao: number;
  /** Thiên (0–15): Demand timing & trend trajectory. */
  readonly thien: number;
  /** Địa (0–20): Funnel & conversion friction. */
  readonly dia: number;
  /** Tướng (0–30): Unit-economics break-even views (V_BE). */
  readonly tuong: number;
  /** Pháp (0–10): Verified non-mock offer & BYOK spend cap discipline. */
  readonly phap: number;
}

export interface BreakEvenInput {
  readonly estimatedVideoCostUsd: number;
  readonly commissionUsd: number;
  /** Optional 90-day churn-discounted recurring SaaS commission (USD). Overrides month-1 commissionUsd in V_BE when positive. */
  readonly payback90dCommissionUsd?: number;
  /** Optional render mode to derive BYOK video cost dynamically ($0.06 / $0.45 / $2.20). */
  readonly renderMode?: SaasRenderMode;
  /** Click-through rate from views to affiliate link (0 < ctr <= 1). */
  readonly ctr?: number;
  /** Conversion rate from click to paid sale (0 < cr <= 1). */
  readonly conversionRate?: number;
  /** Refund/chargeback rate (0 <= refundRate < 1). */
  readonly refundRate?: number;
}

export interface BreakEvenMetrics {
  /** Earnings per click (USD). */
  readonly epc: number;
  /** Earnings per 1,000 views (USD). */
  readonly epmv: number;
  /** Minimum views needed to recover estimatedVideoCostUsd (Infinity if unrecoverable). */
  readonly breakEvenViews: number;
}

export interface MieuToanInput extends BreakEvenInput {
  readonly offerId?: string;
  readonly isMockOffer?: boolean;
  readonly channelIntent: ChannelIntentType;
  readonly trendDirection?: TrendDirection;
  readonly funnelFriction?: FunnelFriction;
  readonly renderTier?: VideoRenderTier;
  readonly hasByokCap?: boolean;
}

export interface MieuToanEvaluation {
  readonly verdict: WarRoomVerdict;
  readonly score: number;
  readonly breakdown: NguSuBreakdown;
  readonly metrics: BreakEvenMetrics;
  readonly vetoReasons: readonly string[];
  readonly maxAllowedTier: VideoRenderTier | 'NONE';
  readonly summaryVi: string;
  readonly summaryEn: string;
}

export const DEFAULT_MIEU_TOAN_CTR = 0.015;
export const DEFAULT_MIEU_TOAN_CONVERSION_RATE = 0.03;
export const DEFAULT_MIEU_TOAN_REFUND_RATE = 0.05;

export const MIEU_TOAN_V_BE_THRESHOLDS = {
  EXCELLENT: 300,
  GOOD: 1500,
  MARGINAL: 5000,
} as const;

export const MIEU_TOAN_SCORE_THRESHOLDS = {
  GREEN_MIN: 75,
  YELLOW_MIN: 55,
} as const;

export const MOCK_OFFER_ID_PATTERN = /(?:^|[-_:.])mock(?:[-_:.]|$)|^B0AMZOCK/i;
