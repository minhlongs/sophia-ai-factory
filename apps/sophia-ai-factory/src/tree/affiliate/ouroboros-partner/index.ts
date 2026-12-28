/**
 * Ouroboros Partner, Double-Sided Referral & OPC Milestone Loyalty — Barrel Export
 *
 * Layer: tree/affiliate/ouroboros-partner
 * @module tree/affiliate/ouroboros-partner
 */

export {
  computeMultiTouchCommissionSplits,
  evaluateClickVelocityFraudGate,
  replayApprovedFraudReviewItem,
  type AttributionModel,
  type ClickVelocityFraudGateInput,
  type ClickVelocityFraudGateResult,
  type ComputeMultiTouchSplitsInput,
  type FrozenFraudReviewPayload,
  type MultiTouchCommissionSplit,
  type PartnerTouchpoint,
  type ReplayedFraudReviewResult,
} from './multi-touch-and-velocity-guard';

export {
  BUYER_FIRST_INVOICE_DISCOUNT_CAP_CENTS,
  BUYER_FIRST_INVOICE_DISCOUNT_PCT,
  MASTER_SOVEREIGN_FLAT_COMMISSION_CENTS,
  computeDoubleSidedPartnerOffer,
  evaluateOpcPartnerLoyaltyTier,
  simulateSandboxPartnerReferral,
  type BilingualText,
  type DoubleSidedPartnerOfferInput,
  type DoubleSidedPartnerOfferResult,
  type OpcLoyaltyEvaluationInput,
  type OpcLoyaltyEvaluationResult,
  type OpcPartnerLoyaltyTier,
  type SandboxPartnerReferralInput,
  type SandboxPartnerReferralResult,
  type SandboxReferralTraceStep,
  type SophiaLicenseTierCode,
} from './double-sided-and-loyalty-engine';
