/**
 * Ouroboros Double-Sided Advocate + Buyer Incentive, OPC Milestone Loyalty &
 * Clean-Room 1-Click Sandbox Referral Simulator
 *
 * MIT Architectural Attribution:
 * Inspired by `offerkit/offerkit` (MIT License) double-sided referral reward
 * modeling and clean-room 1-click sandbox referral dry-run tracing (`simulationOnly: true`,
 * zero D1 balance mutation, `NO_FAKE_REVENUE = TRUE`).
 *
 * Layer: tree (pure domain logic, zero I/O, zero forest/land imports)
 * @module tree/affiliate/ouroboros-partner/double-sided-and-loyalty-engine
 */

import { detectSelfReferral } from '@/tree/affiliate/fraud/affiliate-escrow-guard';
import {
  computeMultiTouchCommissionSplits,
  type AttributionModel,
  type MultiTouchCommissionSplit,
} from './multi-touch-and-velocity-guard';

export type OpcPartnerLoyaltyTier = 'STANDARD' | 'PRO' | 'SOVEREIGN';
export type SophiaLicenseTierCode = 'BASIC' | 'PREMIUM' | 'ENTERPRISE' | 'MASTER';

export const BUYER_FIRST_INVOICE_DISCOUNT_PCT = 10;
export const BUYER_FIRST_INVOICE_DISCOUNT_CAP_CENTS = 25_000; // $250.00
export const MASTER_STANDARD_FLAT_COMMISSION_CENTS = 29_990; // $299.90
export const MASTER_PRO_FLAT_COMMISSION_CENTS = 39_990; // $399.90
export const MASTER_SOVEREIGN_FLAT_COMMISSION_CENTS = 49_990; // $499.90

export interface BilingualText {
  readonly vi: string;
  readonly en: string;
}

export interface DoubleSidedPartnerOfferInput {
  readonly partnerCode: string;
  readonly partnerTier: OpcPartnerLoyaltyTier;
  readonly licenseTierCode: SophiaLicenseTierCode;
  readonly grossInvoiceCents: number;
}

export interface DoubleSidedPartnerOfferResult {
  readonly partnerCode: string;
  readonly partnerTier: OpcPartnerLoyaltyTier;
  readonly licenseTierCode: SophiaLicenseTierCode;
  readonly grossInvoiceCents: number;
  readonly buyerDiscountPct: number;
  readonly buyerDiscountCents: number;
  readonly netInvoiceCents: number;
  readonly buyerBonusAsset: string;
  readonly buyerBonusBadge: BilingualText;
  readonly partnerCommissionRatePct: 20 | 25 | 30;
  readonly partnerCommissionCents: number;
}

export interface OpcLoyaltyEvaluationInput {
  readonly published4kPacksCount: number;
  readonly verifiedB2bLeadsCount: number;
  readonly approvedReferralsCount: number;
  readonly meanBrierScore?: number | null;
  readonly holdsMasterLicense?: boolean;
}

export interface OpcLoyaltyEvaluationResult {
  readonly tier: OpcPartnerLoyaltyTier;
  readonly commissionRatePct: 20 | 25 | 30;
  readonly unlockedPerks: readonly string[];
  readonly nextMilestoneHint: BilingualText;
}

export interface SandboxReferralTraceStep {
  readonly step: number;
  readonly code: string;
  readonly label: BilingualText;
  readonly detail: string;
  readonly status: 'PASS' | 'SIMULATED';
}

export interface SandboxPartnerReferralInput {
  readonly partnerCode: string;
  readonly partnerTier?: OpcPartnerLoyaltyTier;
  readonly licenseTierCode?: SophiaLicenseTierCode;
  readonly grossInvoiceCents?: number;
  readonly attributionModel?: AttributionModel;
  readonly partnerCountry?: string;
}

export interface SandboxPartnerReferralResult {
  readonly simulationOnly: true;
  readonly badge: 'SANDBOX_SIMULATION';
  readonly touchesD1Balance: false;
  readonly partnerCode: string;
  readonly offer: DoubleSidedPartnerOfferResult;
  readonly splits: readonly MultiTouchCommissionSplit[];
  readonly steps: readonly SandboxReferralTraceStep[];
}

function resolveCommissionRatePct(tier: OpcPartnerLoyaltyTier): 20 | 25 | 30 {
  if (tier === 'SOVEREIGN') return 30;
  if (tier === 'PRO') return 25;
  return 20;
}

function resolveMasterBountyCents(tier: OpcPartnerLoyaltyTier): number {
  if (tier === 'SOVEREIGN') return MASTER_SOVEREIGN_FLAT_COMMISSION_CENTS;
  if (tier === 'PRO') return MASTER_PRO_FLAT_COMMISSION_CENTS;
  return MASTER_STANDARD_FLAT_COMMISSION_CENTS;
}

function toNonNegativeInt(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

/**
 * Computes both the referred B2B buyer's first-invoice discount (`10%`, capped
 * at `$250.00` + Fast-Start 4K Pack Blueprint) and the referring partner's
 * commission (monotonic flat MASTER bounty capped by net invoice, or
 * `20%/25%/30%` on recurring net invoices).
 */
export function computeDoubleSidedPartnerOffer(
  params: DoubleSidedPartnerOfferInput,
): DoubleSidedPartnerOfferResult {
  const grossInvoiceCents = toNonNegativeInt(params.grossInvoiceCents);
  const rawDiscountCents = Math.trunc(
    (grossInvoiceCents * BUYER_FIRST_INVOICE_DISCOUNT_PCT) / 100,
  );
  const buyerDiscountCents = Math.min(
    grossInvoiceCents,
    BUYER_FIRST_INVOICE_DISCOUNT_CAP_CENTS,
    rawDiscountCents,
  );
  const netInvoiceCents = grossInvoiceCents - buyerDiscountCents;
  const partnerCommissionRatePct = resolveCommissionRatePct(params.partnerTier);
  const partnerCommissionCents =
    netInvoiceCents <= 0
      ? 0
      : params.licenseTierCode === 'MASTER'
        ? Math.min(netInvoiceCents, resolveMasterBountyCents(params.partnerTier))
        : Math.trunc((netInvoiceCents * partnerCommissionRatePct) / 100);

  return {
    partnerCode: params.partnerCode.trim().toUpperCase(),
    partnerTier: params.partnerTier,
    licenseTierCode: params.licenseTierCode,
    grossInvoiceCents,
    buyerDiscountPct: BUYER_FIRST_INVOICE_DISCOUNT_PCT,
    buyerDiscountCents,
    netInvoiceCents,
    buyerBonusAsset: 'Fast-Start 4K Pack Blueprint',
    buyerBonusBadge: {
      vi: 'Ưu đãi Đối tác: Giảm 10% Hóa đơn B2B USD đầu tiên (tối đa $250) + Fast-Start 4K Pack Blueprint',
      en: 'Partner Invite Unlocked: 10% Off First B2B USD License (Up to $250) + Fast-Start 4K Pack Blueprint',
    },
    partnerCommissionRatePct,
    partnerCommissionCents,
  };
}

/**
 * Evaluates `$0-Cash-Burn` OPC Milestone Loyalty tier (`STANDARD` 20% ->
 * `PRO` 25% -> `SOVEREIGN` 30%) purely from verified output milestones.
 */
export function evaluateOpcPartnerLoyaltyTier(
  input: OpcLoyaltyEvaluationInput,
): OpcLoyaltyEvaluationResult {
  const packs = Math.max(0, Math.trunc(input.published4kPacksCount));
  const leads = Math.max(0, Math.trunc(input.verifiedB2bLeadsCount));
  const refs = Math.max(0, Math.trunc(input.approvedReferralsCount));
  const brierOk =
    input.meanBrierScore === undefined ||
    input.meanBrierScore === null ||
    input.meanBrierScore <= 0.25;

  const isSovereign =
    input.holdsMasterLicense === true ||
    (packs >= 3 && (leads >= 15 || refs >= 3) && brierOk);
  if (isSovereign) {
    return {
      tier: 'SOVEREIGN',
      commissionRatePct: 30,
      unlockedPerks: [
        '30% Recurring B2B Partner Commission',
        '$499.90 Flat MASTER License Bounty',
        'Double-Sided Buyer 10% ($250 Cap) Invite Link',
        'Priority Sovereign Oracle & Open-Exit CSV/JSON Ledger',
      ],
      nextMilestoneHint: {
        vi: 'Đã mở khóa hạng cao nhất SOVEREIGN (30% định kỳ + $499.90 MASTER).',
        en: 'Highest SOVEREIGN tier unlocked (30% recurring + $499.90 MASTER bounty).',
      },
    };
  }

  if (packs >= 1 && (leads >= 5 || refs >= 1)) {
    return {
      tier: 'PRO',
      commissionRatePct: 25,
      unlockedPerks: [
        '25% Recurring B2B Partner Commission',
        'Double-Sided Buyer 10% ($250 Cap) Invite Link',
        'Open-Exit CSV/JSON Partner Ledger',
      ],
      nextMilestoneHint: {
        vi: 'Đạt 3 bộ video 4K + (15 tệp B2B hoặc 3 đơn đối tác, Brier <= 0.25) để lên SOVEREIGN 30%.',
        en: 'Reach 3 published 4K packs + (15 verified B2B leads or 3 approved referrals, Brier <= 0.25) for SOVEREIGN 30%.',
      },
    };
  }

  return {
    tier: 'STANDARD',
    commissionRatePct: 20,
    unlockedPerks: [
      '20% Recurring B2B Partner Commission',
      'Double-Sided Buyer 10% ($250 Cap) Invite Link',
    ],
    nextMilestoneHint: {
      vi: 'Xuất bản 1 bộ video 4K + (5 tệp B2B xác minh hoặc 1 đơn đối tác) để lên PRO 25%.',
      en: 'Publish 1 4K pack + (5 verified B2B leads or 1 approved referral) to unlock PRO 25%.',
    },
  };
}

/**
 * Clean-room 1-Click Sandbox Test Referral Simulator. Executes the full
 * 6-step money-path trace strictly in memory (`simulationOnly: true`, zero
 * D1 balance mutation).
 */
export function simulateSandboxPartnerReferral(
  params: SandboxPartnerReferralInput,
): SandboxPartnerReferralResult {
  const code = params.partnerCode.trim().toUpperCase() || 'SANDBOX88';
  const tier: OpcPartnerLoyaltyTier = params.partnerTier ?? 'SOVEREIGN';
  const licenseTierCode: SophiaLicenseTierCode = params.licenseTierCode ?? 'MASTER';
  const grossInvoiceCents = Math.max(100, Math.trunc(params.grossInvoiceCents ?? 499_900));
  const model: AttributionModel = params.attributionModel ?? 'last_touch';
  const country = (params.partnerCountry ?? 'SG').trim().toUpperCase() || 'SG';

  const offer = computeDoubleSidedPartnerOffer({
    partnerCode: code,
    partnerTier: tier,
    licenseTierCode,
    grossInvoiceCents,
  });

  const selfRef = detectSelfReferral({
    affiliateUserId: 'sandbox-partner-usr',
    buyerUserId: 'sandbox-buyer-usr',
    affiliateEmail: 'partner@sandbox.example',
    buyerEmail: 'cfo@acme-buyer.example',
  });

  const splits = computeMultiTouchCommissionSplits({
    totalCommissionCents: offer.partnerCommissionCents,
    touchpoints: [{ partnerCode: code, touchedAtMs: 1_760_000_000_000, channel: 'youtube_4k' }],
    model,
  });

  const taxFormLabel = country === 'US' ? 'W-9' : country === 'VN' ? 'VN_SELF_DECLARATION' : 'W-8BEN';
  const buyerSaveUsd = (offer.buyerDiscountCents / 100).toFixed(2);
  const netUsd = (offer.netInvoiceCents / 100).toFixed(2);
  const commUsd = (offer.partnerCommissionCents / 100).toFixed(2);

  return {
    simulationOnly: true,
    badge: 'SANDBOX_SIMULATION',
    touchesD1Balance: false,
    partnerCode: code,
    offer,
    splits,
    steps: [
      {
        step: 1,
        code: 'CLICK_REF_LINK',
        label: { vi: '1. Nhấp link đối tác & gắn cookie 90 ngày', en: '1. Click /ref link & set 90d first-party cookie' },
        detail: `GET /ref/${code} -> Set-Cookie: sophia_ref=${code} (Max-Age=7776000, HttpOnly, Secure, SameSite=Lax)`,
        status: 'PASS',
      },
      {
        step: 2,
        code: 'DOUBLE_SIDED_OFFER',
        label: { vi: '2. Áp dụng Ưu đãi 2 Chiều cho Khách B2B', en: '2. Apply Double-Sided B2B Buyer Discount' },
        detail: `${licenseTierCode} -$${buyerSaveUsd} (-${offer.buyerDiscountPct}%, $250 cap) -> Net $${netUsd} + ${offer.buyerBonusAsset}`,
        status: 'PASS',
      },
      {
        step: 3,
        code: 'SEC07_SELF_REFERRAL_GUARD',
        label: { vi: '3. Kiểm tra chống tự giới thiệu (SEC-07)', en: '3. SEC-07 Self-Referral Fraud Check' },
        detail: `isSelfReferral=${String(selfRef.isSelfReferral)} (partner@sandbox.example != cfo@acme-buyer.example)`,
        status: 'PASS',
      },
      {
        step: 4,
        code: 'MULTI_TOUCH_SPLIT',
        label: { vi: '4. Chia hoa hồng đa điểm chạm (Integer-Cent)', en: '4. Multi-Touch Integer-Cent Split' },
        detail: `model=${model} -> ${code}: $${commUsd} (${offer.partnerCommissionRatePct}% / ${tier})`,
        status: 'PASS',
      },
      {
        step: 5,
        code: 'ESCROW_HOLD_30D',
        label: { vi: '5. Ký quỹ an toàn 30 ngày (ESCROW_HOLD)', en: '5. 30-Day Refund-Safe Escrow Hold' },
        detail: `status=ESCROW_HOLD_30D (release after 30d zero-refund window)`,
        status: 'SIMULATED',
      },
      {
        step: 6,
        code: 'PAYDAY_TAX_GATE',
        label: { vi: '6. Cổng Thuế W-8BEN / W-9 & Chi trả USD', en: '6. W-8BEN / W-9 Tax Gate & Payable USD' },
        detail: `country=${country} -> requires ${taxFormLabel} -> Payable $${commUsd} USD (SANDBOX_SIMULATION, $0 D1 write)`,
        status: 'SIMULATED',
      },
    ],
  };
}
