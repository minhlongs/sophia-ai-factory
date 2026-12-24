/**
 * Pre-Dispatch Margin Guard — Zero-Cost Miếu Toán Pre-Gate & Auto-Tier Probe Pinning
 *
 * Runs deterministic ROI & margin checks BEFORE any ProofCard network fetch or
 * paid BYOK LLM script synthesis so unprofitable offers fail closed at $0.00
 * and cold unproven hooks stay pinned to the Probe Tier (`standard_4beat`).
 *
 * Layer: forest (actions orchestration helper; imports seed + tree only)
 * @module forest/actions/niche-video-margin-guard
 */

import type { SaasRenderMode } from '@/seed/finance/saas-payback-math';
import {
  MOCK_OFFER_ID_PATTERN,
  type ChannelIntentType,
  type MieuToanEvaluation,
  type WarRoomVerdict,
} from '@/seed/strategy/mieu-toan-types';
import { evaluateMieuToan } from '@/tree/strategy/mieu-toan-evaluator';
import type { NextHookDirective } from '@/tree/strategy/persona-hook-selector';

export type BrollModeTier = 'standard_4beat' | 'motion_pro_i2v';

/** Minimum render budget cap in cents ($1.20) required to auto-unlock Motion Pro I2V. */
export const MOTION_PRO_MIN_BUDGET_CENTS = 120;

export interface PreDispatchMieuToanInput {
  readonly offerId?: string;
  readonly commissionUsd?: number;
  readonly payback90dCommissionUsd?: number;
  readonly estimatedVideoCostUsd: number;
  readonly renderMode?: SaasRenderMode;
  readonly channelIntent: ChannelIntentType;
  readonly hasByokCap: boolean;
}

export type PreDispatchMieuToanResult =
  | { readonly ok: true; readonly skipped: true }
  | { readonly ok: true; readonly skipped: false; readonly evaluation: MieuToanEvaluation }
  | {
      readonly ok: false;
      readonly code: 'MIEU_TOAN_RED_NO_GO';
      readonly error: string;
      readonly evaluation: MieuToanEvaluation;
    };

/**
 * Runs deterministic Miếu Toán evaluation before any network or paid LLM calls.
 * Skips gracefully when neither `payback90dCommissionUsd` nor `commissionUsd`
 * is known so legacy calls without explicit commission terms keep working.
 */
export function evaluatePreDispatchMieuToanGuard(
  input: PreDispatchMieuToanInput,
): PreDispatchMieuToanResult {
  const isMockOffer =
    typeof input.offerId === 'string' && MOCK_OFFER_ID_PATTERN.test(input.offerId);
  const effectiveCommission = input.payback90dCommissionUsd ?? input.commissionUsd;
  if (!isMockOffer && effectiveCommission === undefined) {
    return { ok: true, skipped: true };
  }

  const evaluation = evaluateMieuToan({
    offerId: input.offerId,
    isMockOffer,
    commissionUsd: input.commissionUsd ?? effectiveCommission ?? 0,
    payback90dCommissionUsd: input.payback90dCommissionUsd,
    estimatedVideoCostUsd: input.estimatedVideoCostUsd,
    renderMode: input.renderMode,
    channelIntent: input.channelIntent,
    hasByokCap: input.hasByokCap,
  });

  if (evaluation.verdict === 'RED_VETO') {
    return {
      ok: false,
      code: 'MIEU_TOAN_RED_NO_GO',
      error: evaluation.summaryEn,
      evaluation,
    };
  }

  return { ok: true, skipped: false, evaluation };
}

export interface AutoTierBrollModeInput {
  readonly explicitBrollMode?: BrollModeTier;
  readonly niche: 'saas_global' | 'crypto_global';
  readonly hookDirective: NextHookDirective | null;
  readonly maxRenderCostCents?: number;
  readonly estimatedVideoCostUsd: number;
  readonly mieuToanVerdict?: WarRoomVerdict;
}

/**
 * Auto-Tier Margin Guard for B-Roll rendering (Max-Viral 2026 Default):
 * - Always respects an explicit caller-provided `brollMode`.
 * - For `saas_global` and `crypto_global` without explicit `brollMode`:
 *   * `RED_VETO` verdict -> `'standard_4beat'` (fail-safe).
 *   * Budget >= $1.20 (`MOTION_PRO_MIN_BUDGET_CENTS`) -> `'motion_pro_i2v'` by default
 *     (including cold/new offers and `YELLOW_PROBE_ONLY` so every viral launch ships full motion!).
 *   * Budget < $1.20 -> `'standard_4beat'`.
 */
export function resolveAutoTierBrollMode(
  input: AutoTierBrollModeInput,
): BrollModeTier | undefined {
  if (input.explicitBrollMode !== undefined) {
    return input.explicitBrollMode;
  }
  if (input.niche !== 'saas_global' && input.niche !== 'crypto_global') {
    return undefined;
  }
  if (input.mieuToanVerdict === 'RED_VETO') {
    return 'standard_4beat';
  }

  const budgetCents =
    input.maxRenderCostCents !== undefined
      ? input.maxRenderCostCents
      : Math.round(input.estimatedVideoCostUsd * 100);

  if (budgetCents >= MOTION_PRO_MIN_BUDGET_CENTS) {
    return 'motion_pro_i2v';
  }
  return 'standard_4beat';
}

export type CapitalLadderStage =
  | 'pause_or_pivot'
  | 'tier0_flow_free'
  | 'tier1_fal_4beat_auto';

export interface DealCapitalLadderAdviceInput {
  readonly weightedScore: number;
  readonly decision: 'PRIORITY' | 'TEST' | 'RESEARCH' | 'REJECT';
  readonly evBaseUsd: number;
  readonly termsEstimated?: boolean;
  readonly autoPauseRecommended?: boolean;
}

export interface DealCapitalLadderAdvice {
  readonly breakEvenViews4Beat: number;
  readonly recommendedStage: CapitalLadderStage;
}

const FOUR_BEAT_PROBE_COST_USD = 0.3;
const CONSERVATIVE_CTR = 0.008;
const CONSERVATIVE_CR = 0.025;
const MIN_BREAK_EVEN_VIEWS = 50;
const FALLBACK_BREAK_EVEN_VIEWS = 99999;
const TIER0_MAX_BREAK_EVEN_VIEWS = 2500;

/**
 * Computes conservative 4-Beat Break-Even Views (`V_BE`) and recommends the
 * matching stage on Sophia's 3-Tier Capital Validation Ladder:
 * - `pause_or_pivot`: REJECT deals or empirical auto-pause triggers
 * - `tier0_flow_free`: $0.00 Browser Flow NLE 60fps probe for RESEARCH, estimated terms, or V_BE > 2,500
 * - `tier1_fal_4beat_auto`: ~$0.28 1-Key 4-Beat probe with automatic Motion Pro unlock on winners
 */
export function computeDealCapitalLadderAdvice(
  params: DealCapitalLadderAdviceInput,
): DealCapitalLadderAdvice {
  const rawBreakEvenViews =
    Number.isFinite(params.evBaseUsd) && params.evBaseUsd > 0
      ? FOUR_BEAT_PROBE_COST_USD / (params.evBaseUsd * CONSERVATIVE_CTR * CONSERVATIVE_CR)
      : Number.NaN;
  const breakEvenViews4Beat = Number.isFinite(rawBreakEvenViews)
    ? Math.max(MIN_BREAK_EVEN_VIEWS, Math.ceil(rawBreakEvenViews))
    : FALLBACK_BREAK_EVEN_VIEWS;

  if (params.decision === 'REJECT' || params.autoPauseRecommended === true) {
    return { breakEvenViews4Beat, recommendedStage: 'pause_or_pivot' };
  }

  if (
    params.decision === 'RESEARCH' ||
    params.termsEstimated === true ||
    breakEvenViews4Beat > TIER0_MAX_BREAK_EVEN_VIEWS
  ) {
    return { breakEvenViews4Beat, recommendedStage: 'tier0_flow_free' };
  }

  return { breakEvenViews4Beat, recommendedStage: 'tier1_fal_4beat_auto' };
}
