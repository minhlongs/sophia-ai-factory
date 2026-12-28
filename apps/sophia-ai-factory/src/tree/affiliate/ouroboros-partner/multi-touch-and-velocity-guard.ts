/**
 * Ouroboros Multi-Touch Attribution & Click-Velocity Fraud-Review Replay Engine
 *
 * Pure integer-cent attribution splitter supporting 4 models (`first_touch`,
 * `last_touch`, `linear_50_50`, `position_40_20_40`) with zero cent leakage,
 * paired with a non-destructive click-velocity anomaly gate that quarantines
 * suspicious conversions into `ESCROW_FRAUD_REVIEW` for deterministic operator
 * replay into `ESCROW_HOLD_30D`.
 *
 * MIT Architectural Attribution:
 * Inspired by `getcoherence/openpartner` (MIT License) multi-touch attribution
 * & non-destructive fraud-review queue patterns; 100% clean-room TypeScript
 * for Cloudflare Workers Edge runtime.
 *
 * Layer: tree (pure domain logic, zero I/O, zero forest/land imports)
 * @module tree/affiliate/ouroboros-partner/multi-touch-and-velocity-guard
 */

export type AttributionModel =
  | 'first_touch'
  | 'last_touch'
  | 'linear_50_50'
  | 'position_40_20_40';

export interface PartnerTouchpoint {
  readonly partnerCode: string;
  readonly touchedAtMs: number;
  readonly channel?: string;
}

export interface MultiTouchCommissionSplit {
  readonly partnerCode: string;
  readonly amountCents: number;
  readonly shareBps: number;
}

export interface ComputeMultiTouchSplitsInput {
  readonly totalCommissionCents: number;
  readonly touchpoints: readonly PartnerTouchpoint[];
  readonly model: AttributionModel;
}

export interface ClickVelocityFraudGateInput {
  readonly partnerCode: string;
  readonly ipSubnetHash: string;
  readonly recentClicksInWindow: number;
  readonly maxClicksPerMinute?: number;
  readonly totalCommissionCents: number;
  readonly touchpoints: readonly PartnerTouchpoint[];
  readonly model?: AttributionModel;
}

export interface FrozenFraudReviewPayload {
  readonly partnerCode: string;
  readonly ipSubnetHash: string;
  readonly recentClicksInWindow: number;
  readonly thresholdClicksPerMinute: number;
  readonly model: AttributionModel;
  readonly totalCommissionCents: number;
}

export type ClickVelocityFraudGateResult =
  | {
      readonly disposition: 'ESCROW_HOLD_30D';
      readonly reason: 'VELOCITY_NORMAL';
      readonly splits: readonly MultiTouchCommissionSplit[];
    }
  | {
      readonly disposition: 'ESCROW_FRAUD_REVIEW';
      readonly reason: 'CLICK_VELOCITY_SPIKE';
      readonly frozenSplits: readonly MultiTouchCommissionSplit[];
      readonly replayTokenPayload: FrozenFraudReviewPayload;
    };

export interface ReplayedFraudReviewResult {
  readonly disposition: 'ESCROW_HOLD_30D';
  readonly reason: 'OPERATOR_APPROVED_REPLAY';
  readonly releasedSplits: readonly MultiTouchCommissionSplit[];
  readonly replayedFrom: FrozenFraudReviewPayload;
}

const DEFAULT_MAX_CLICKS_PER_MINUTE = 25;
const TOTAL_BPS = 10_000;

function sanitizeTouchpoints(
  touchpoints: readonly PartnerTouchpoint[],
): readonly PartnerTouchpoint[] {
  return touchpoints
    .map((tp) => ({
      ...tp,
      partnerCode: tp.partnerCode.trim().toUpperCase(),
    }))
    .filter((tp) => tp.partnerCode.length > 0 && Number.isFinite(tp.touchedAtMs))
    .sort((a, b) => a.touchedAtMs - b.touchedAtMs);
}

function computePositionWeightsBps(count: number): readonly number[] {
  if (count === 1) return [TOTAL_BPS];
  if (count === 2) return [5000, 5000];
  const middleCount = count - 2;
  const middleBase = Math.trunc(2000 / middleCount);
  const middleRemainder = 2000 - middleBase * middleCount;
  const weights: number[] = [4000];
  for (let i = 0; i < middleCount; i += 1) {
    weights.push(middleBase + (i === middleCount - 1 ? middleRemainder : 0));
  }
  weights.push(4000);
  return weights;
}

function computeRawWeightsBps(
  count: number,
  model: AttributionModel,
): readonly number[] {
  if (model === 'first_touch') {
    return Array.from({ length: count }, (_, idx) => (idx === 0 ? TOTAL_BPS : 0));
  }
  if (model === 'last_touch') {
    return Array.from({ length: count }, (_, idx) =>
      idx === count - 1 ? TOTAL_BPS : 0,
    );
  }
  if (model === 'linear_50_50') {
    const base = Math.trunc(TOTAL_BPS / count);
    const rem = TOTAL_BPS - base * count;
    return Array.from({ length: count }, (_, idx) =>
      idx === count - 1 ? base + rem : base,
    );
  }
  return computePositionWeightsBps(count);
}

/**
 * Splits `totalCommissionCents` across ordered partner touchpoints using strict
 * integer-cent math with zero cent leakage and deterministic consolidation of
 * duplicate partner codes.
 */
export function computeMultiTouchCommissionSplits(
  params: ComputeMultiTouchSplitsInput,
): readonly MultiTouchCommissionSplit[] {
  const safeTotalCents = Number.isFinite(params.totalCommissionCents)
    ? Math.max(0, Math.trunc(params.totalCommissionCents))
    : 0;
  const ordered = sanitizeTouchpoints(params.touchpoints);
  if (ordered.length === 0) return [];

  const weightsBps = computeRawWeightsBps(ordered.length, params.model);
  const rawCents = weightsBps.map((bps) => Math.trunc((safeTotalCents * bps) / TOTAL_BPS));
  const allocated = rawCents.reduce((sum, c) => sum + c, 0);
  const remainderCents = safeTotalCents - allocated;

  // Deterministically assign remainder cents to the closing active touchpoint
  let remainderTarget = ordered.length - 1;
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    if (weightsBps[i] > 0) {
      remainderTarget = i;
      break;
    }
  }
  rawCents[remainderTarget] += remainderCents;

  const consolidated = new Map<string, { amountCents: number; shareBps: number }>();
  for (let i = 0; i < ordered.length; i += 1) {
    if (weightsBps[i] === 0 && rawCents[i] === 0) continue;
    const code = ordered[i].partnerCode;
    const prev = consolidated.get(code) ?? { amountCents: 0, shareBps: 0 };
    consolidated.set(code, {
      amountCents: prev.amountCents + rawCents[i],
      shareBps: prev.shareBps + weightsBps[i],
    });
  }

  return Array.from(consolidated.entries()).map(([partnerCode, entry]) => ({
    partnerCode,
    amountCents: entry.amountCents,
    shareBps: entry.shareBps,
  }));
}

/**
 * Evaluates click velocity for a conversion. When `recentClicksInWindow` exceeds
 * the threshold, quarantines computed splits in `ESCROW_FRAUD_REVIEW` instead of
 * silently dropping the conversion.
 */
export function evaluateClickVelocityFraudGate(
  params: ClickVelocityFraudGateInput,
): ClickVelocityFraudGateResult {
  const rawThreshold = params.maxClicksPerMinute ?? DEFAULT_MAX_CLICKS_PER_MINUTE;
  const threshold = Number.isFinite(rawThreshold)
    ? Math.max(1, Math.trunc(rawThreshold))
    : DEFAULT_MAX_CLICKS_PER_MINUTE;
  const safeTotalCents = Number.isFinite(params.totalCommissionCents)
    ? Math.max(0, Math.trunc(params.totalCommissionCents))
    : 0;
  const model: AttributionModel = params.model ?? 'last_touch';
  const splits = computeMultiTouchCommissionSplits({
    totalCommissionCents: safeTotalCents,
    touchpoints: params.touchpoints,
    model,
  });

  // Fail closed when click count is non-finite or exceeds the velocity threshold
  const velocityExceeded =
    !Number.isFinite(params.recentClicksInWindow) ||
    params.recentClicksInWindow > threshold;
  if (velocityExceeded) {
    return {
      disposition: 'ESCROW_FRAUD_REVIEW',
      reason: 'CLICK_VELOCITY_SPIKE',
      frozenSplits: splits,
      replayTokenPayload: {
        partnerCode: params.partnerCode.trim().toUpperCase(),
        ipSubnetHash: params.ipSubnetHash.trim(),
        recentClicksInWindow: Number.isFinite(params.recentClicksInWindow)
          ? Math.trunc(params.recentClicksInWindow)
          : threshold + 1,
        thresholdClicksPerMinute: threshold,
        model,
        totalCommissionCents: safeTotalCents,
      },
    };
  }

  return {
    disposition: 'ESCROW_HOLD_30D',
    reason: 'VELOCITY_NORMAL',
    splits,
  };
}

/**
 * Deterministically restores a quarantined `ESCROW_FRAUD_REVIEW` item into
 * `ESCROW_HOLD_30D` after operator approval.
 */
export function replayApprovedFraudReviewItem(
  frozenItem: Extract<ClickVelocityFraudGateResult, { readonly disposition: 'ESCROW_FRAUD_REVIEW' }>,
): ReplayedFraudReviewResult {
  return {
    disposition: 'ESCROW_HOLD_30D',
    reason: 'OPERATOR_APPROVED_REPLAY',
    releasedSplits: frozenItem.frozenSplits,
    replayedFrom: frozenItem.replayTokenPayload,
  };
}
