/**
 * Tác Chiến Capital Ladder — 3-Tier Capital Allocation State Machine
 * Enforces disciplined BYOK video spend progression:
 *   TIER_0_SCOUT ($0.005) -> TIER_1_PROBE ($0.03-$0.12, max 3 videos/72h) -> TIER_2_HEYGEN
 *
 * Layer: tree (pure domain logic) | LOC: < 200 | Zero :any
 * @module tree/strategy/capital-ladder
 */

export type CapitalTier =
  | 'TIER_0_SCOUT'
  | 'TIER_1_PROBE'
  | 'TIER_1_5_HYBRID_20_80'
  | 'TIER_2_HEYGEN';

export const TIER_0_SCOUT_COST_USD = 0.005;
export const TIER_1_PROBE_MIN_COST_USD = 0.03;
export const TIER_1_PROBE_MAX_COST_USD = 0.12;
export const TIER_1_5_HYBRID_MIN_COST_USD = 0.35;
export const TIER_1_5_HYBRID_MAX_COST_USD = 0.55;
export const TIER_1_MAX_PROBE_VIDEOS_72H = 3;
export const TIER_2_MIN_CLICKS_72H = 15;
export const TIER_2_MIN_TRIAL_LEADS = 2;
export const TIER_2_MIN_CONVERSIONS = 1;
export const DEFAULT_TIER_2_VIDEO_COST_USD = 2.2;

export interface CapitalTierInput {
  currentTier?: CapitalTier;
  scoutPassed?: boolean;
  probeVideosIn72h?: number;
  clicks72h?: number;
  /** SaaS Free-Trial leads (pending conversions) observed before first paid invoice. */
  trialLeads?: number;
  conversions?: number;
  estimatedEpmvUsd?: number;
  tier2VideoCostUsd?: number;
  /** When true, unverified SaaS KOL probes use TIER_1_5_HYBRID_20_80 ($0.35-$0.55) instead of TIER_1_PROBE. */
  preferHybrid?: boolean;
  forceTier2Override?: boolean;
}

export interface CapitalTierDecision {
  recommendedTier: CapitalTier;
  canProduce: boolean;
  estimatedCostUsdRange: { min: number; max: number };
  maxProbeVideosIn72h: number;
  remainingProbeQuota72h: number;
  promoted: boolean;
  overrideAudited: boolean;
  reason: string;
}

function sanitizeNonNegative(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return value;
}

function getTier2QualificationReason(
  clicks72h: number,
  trialLeads: number,
  conversions: number,
  estimatedEpmvUsd: number,
  tier2VideoCostUsd: number,
): string | null {
  if (conversions >= TIER_2_MIN_CONVERSIONS) {
    return 'TIER_2_QUALIFIED_CONVERSIONS';
  }
  if (trialLeads >= TIER_2_MIN_TRIAL_LEADS) {
    return 'TIER_2_QUALIFIED_TRIAL_LEADS';
  }
  if (clicks72h >= TIER_2_MIN_CLICKS_72H) {
    return 'TIER_2_QUALIFIED_CLICKS_72H';
  }
  const epmvThreshold = 2 * (tier2VideoCostUsd / 1000);
  if (tier2VideoCostUsd > 0 && estimatedEpmvUsd >= epmvThreshold) {
    return 'TIER_2_QUALIFIED_EPMV';
  }
  return null;
}

/**
 * Evaluate the permitted capital tier and production allowance for a campaign.
 * Pure deterministic state machine:
 * - Starts at TIER_0_SCOUT ($0.005).
 * - Advances to TIER_1_PROBE ($0.03-$0.12) or TIER_1_5_HYBRID_20_80 ($0.35-$0.55)
 *   (max 3 probe videos in 72h) once scout passes.
 * - Promotes to TIER_2_HEYGEN ONLY when clicks72h >= 15, trialLeads >= 2, conversions >= 1,
 *   estimatedEpmvUsd >= 2 * (tier2VideoCostUsd / 1000), or explicit forceTier2Override === true.
 */
export function evaluateCapitalTier(input: CapitalTierInput): CapitalTierDecision {
  const currentTier: CapitalTier = input.currentTier ?? 'TIER_0_SCOUT';
  const probeVideosIn72h = Math.floor(sanitizeNonNegative(input.probeVideosIn72h));
  const clicks72h = sanitizeNonNegative(input.clicks72h);
  const trialLeads = sanitizeNonNegative(input.trialLeads);
  const conversions = sanitizeNonNegative(input.conversions);
  const estimatedEpmvUsd = sanitizeNonNegative(input.estimatedEpmvUsd);
  const tier2VideoCostUsd = sanitizeNonNegative(
    input.tier2VideoCostUsd,
    DEFAULT_TIER_2_VIDEO_COST_USD,
  );
  const remainingProbeQuota72h = Math.max(0, TIER_1_MAX_PROBE_VIDEOS_72H - probeVideosIn72h);

  if (input.forceTier2Override === true) {
    return {
      recommendedTier: 'TIER_2_HEYGEN',
      canProduce: true,
      estimatedCostUsdRange: { min: tier2VideoCostUsd, max: tier2VideoCostUsd },
      maxProbeVideosIn72h: TIER_1_MAX_PROBE_VIDEOS_72H,
      remainingProbeQuota72h,
      promoted: currentTier !== 'TIER_2_HEYGEN',
      overrideAudited: true,
      reason: 'EXPLICIT_TIER_2_OVERRIDE',
    };
  }

  const tier2Reason = getTier2QualificationReason(
    clicks72h,
    trialLeads,
    conversions,
    estimatedEpmvUsd,
    tier2VideoCostUsd,
  );
  if (tier2Reason !== null) {
    return {
      recommendedTier: 'TIER_2_HEYGEN',
      canProduce: true,
      estimatedCostUsdRange: { min: tier2VideoCostUsd, max: tier2VideoCostUsd },
      maxProbeVideosIn72h: TIER_1_MAX_PROBE_VIDEOS_72H,
      remainingProbeQuota72h,
      promoted: currentTier !== 'TIER_2_HEYGEN',
      overrideAudited: false,
      reason: tier2Reason,
    };
  }

  if (currentTier === 'TIER_0_SCOUT' && input.scoutPassed !== true) {
    return {
      recommendedTier: 'TIER_0_SCOUT',
      canProduce: true,
      estimatedCostUsdRange: { min: TIER_0_SCOUT_COST_USD, max: TIER_0_SCOUT_COST_USD },
      maxProbeVideosIn72h: TIER_1_MAX_PROBE_VIDEOS_72H,
      remainingProbeQuota72h,
      promoted: false,
      overrideAudited: false,
      reason: 'SCOUT_VALIDATION_REQUIRED',
    };
  }

  const canProduce = remainingProbeQuota72h > 0;
  const useHybridProbe = input.preferHybrid === true || currentTier === 'TIER_1_5_HYBRID_20_80';
  if (useHybridProbe) {
    return {
      recommendedTier: 'TIER_1_5_HYBRID_20_80',
      canProduce,
      estimatedCostUsdRange: {
        min: TIER_1_5_HYBRID_MIN_COST_USD,
        max: TIER_1_5_HYBRID_MAX_COST_USD,
      },
      maxProbeVideosIn72h: TIER_1_MAX_PROBE_VIDEOS_72H,
      remainingProbeQuota72h,
      promoted: currentTier === 'TIER_0_SCOUT' && input.scoutPassed === true,
      overrideAudited: false,
      reason: canProduce ? 'TIER_1_5_HYBRID_ACTIVE' : 'TIER_1_5_HYBRID_72H_CAP_REACHED',
    };
  }

  return {
    recommendedTier: 'TIER_1_PROBE',
    canProduce,
    estimatedCostUsdRange: {
      min: TIER_1_PROBE_MIN_COST_USD,
      max: TIER_1_PROBE_MAX_COST_USD,
    },
    maxProbeVideosIn72h: TIER_1_MAX_PROBE_VIDEOS_72H,
    remainingProbeQuota72h,
    promoted: currentTier === 'TIER_0_SCOUT' && input.scoutPassed === true,
    overrideAudited: false,
    reason: canProduce ? 'TIER_1_PROBE_ACTIVE' : 'TIER_1_PROBE_72H_CAP_REACHED',
  };
}
