/**
 * ZAi Multi-Tenant BYOK SaaS Deal Radar — Core Types
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar/zai-radar-types
 */

export type ZaiFingerprintState =
  | 'confirmed_active_integration'
  | 'currently_detected'
  | 'detected_historically'
  | 'unknown';

export const DIRECT_BRAND_SAAS_NETWORKS = [
  'direct',
  'firstpromoter',
  'rewardful',
  'tolt',
  'promotekit',
] as const;

export type ZaiDirectBrandNetworkSlug = (typeof DIRECT_BRAND_SAAS_NETWORKS)[number];

export const BLOCKED_INTERMEDIARY_NETWORKS = [
  'partnerstack',
  'impact',
  'dub',
  'cj',
  'shareasale',
  'awin',
  'clickbank',
  'rakuten',
  'digistore24',
  'jvzoo',
  'warriorplus',
  'accesstrade',
  'partnerize',
] as const;

export type ZaiBlockedIntermediaryNetworkSlug = (typeof BLOCKED_INTERMEDIARY_NETWORKS)[number];

export type ZaiNetworkSlug = ZaiDirectBrandNetworkSlug | ZaiBlockedIntermediaryNetworkSlug;

const DIRECT_BRAND_SET: ReadonlySet<string> = new Set(DIRECT_BRAND_SAAS_NETWORKS);
const BLOCKED_INTERMEDIARY_SET: ReadonlySet<string> = new Set(BLOCKED_INTERMEDIARY_NETWORKS);

export function isDirectBrandSaasSettlement(network: ZaiNetworkSlug): boolean {
  return DIRECT_BRAND_SET.has(network);
}

export function isBlockedIntermediaryMarketplace(network: ZaiNetworkSlug): boolean {
  return BLOCKED_INTERMEDIARY_SET.has(network);
}

export type ZaiSettlementModel =
  | 'brand_direct_to_creator'
  | 'intermediary_marketplace_blocked';

export type ZaiPayoutCustodyMode = 'reconciliation_only_self_withdraw_on_saas';

export type ZaiDecisionBand = 'PRIORITY' | 'TEST' | 'RESEARCH' | 'REJECT';

export type ZaiRecommendedProbeTier =
  | 'tier0_browser_flow_free'
  | 'tier1_fal_4beat'
  | 'tier2_motion_pro_after_proof';

export interface ZaiEvidenceHookPack {
  readonly priceSwitchVi: string;
  readonly priceSwitchEn: string;
  readonly workflowProofVi: string;
  readonly workflowProofEn: string;
  readonly zeroRiskTrialVi: string;
  readonly zeroRiskTrialEn: string;
}

export const ZAI_SAFETY_SHIELD_CEILING_PCT = 95.5 as const;

export interface ZaiSafetyShieldReport {
  readonly shieldCeilingPct: 95.5;
  readonly shieldScorePct: number;
  readonly signupUrlProbed: string | null;
  readonly signupTrackingIntact: boolean;
  readonly firstPartyRootCookieDetected: boolean;
  readonly effectiveIosCookieDays: number;
  readonly oauthReferralDropRisk: boolean;
  readonly partnerBoundCouponProtected: boolean;
  readonly predatoryClausesDetected: readonly string[];
  readonly vendorLivenessVerified: boolean;
  readonly tosBehindAuthWall: boolean;
}

export interface ZaiEmpiricalStats {
  readonly clicks: number;
  readonly conversions: number;
  readonly revenueUsd: number;
  readonly epcUsd: number;
  readonly autoPauseRecommended: boolean;
}

export interface ZaiRadarDeal {
  readonly slug: string;
  readonly brandName: string;
  readonly domain: string;
  readonly productUrl: string;
  readonly programUrl: string;
  readonly network: ZaiNetworkSlug;
  readonly fingerprintState: ZaiFingerprintState;
  readonly commissionTerms: string;
  readonly commissionRatePct: number;
  readonly recurringMonths: number;
  readonly productPriceUsd: number;
  readonly estimatedCommissionUsd: number;
  readonly cookieDays: number;
  readonly freeTrialDays: number;
  readonly evBearUsd: number;
  readonly evBaseUsd: number;
  readonly evBullUsd: number;
  readonly weightedScore: number;
  readonly decision: ZaiDecisionBand;
  readonly hardRejectReason: string | null;
  readonly evidenceUrl: string;
  readonly evidenceCapturedAtIso: string;
  readonly recommendedVanityCoupon: string;
  readonly hookAngleVi: string;
  readonly hookAngleEn: string;
  readonly termsEstimated?: boolean;
  readonly hasVerifiedRate?: boolean;
  readonly hasVerifiedCookie?: boolean;
  readonly recommendedLandingPath?: string;
  readonly matchedSignatures?: readonly string[];
  readonly breakEvenViews4Beat?: number;
  readonly recommendedProbeTier?: ZaiRecommendedProbeTier;
  readonly hookPack?: ZaiEvidenceHookPack;
  readonly empiricalStats?: ZaiEmpiricalStats;
  readonly settlementModel?: ZaiSettlementModel;
  readonly payoutCustodyMode?: ZaiPayoutCustodyMode;
  readonly directWithdrawalPortalUrl?: string;
  readonly safetyShield?: ZaiSafetyShieldReport;
}

export type ZaiTenantCrmStatus = 'saved' | 'approved_for_campaign';

export interface ZaiTenantCrmEntry {
  readonly deal: ZaiRadarDeal;
  readonly status: ZaiTenantCrmStatus;
  readonly savedAtIso: string;
  readonly humanApprovedAtIso?: string;
  readonly humanApprovedByUserId?: string;
}

export type ZaiProbeStopCode =
  | 'ZAI_INVALID_URL'
  | 'ZAI_SSRF_BLOCKED'
  | 'ZAI_ROBOTS_DISALLOWED'
  | 'ZAI_PASSIVE_ANTIBOT_STOP'
  | 'ZAI_FETCH_FAILED';

export type ZaiDomainProbeResult =
  | {
      readonly ok: true;
      readonly deal: ZaiRadarDeal;
      readonly excerpt: string;
      readonly cacheHit?: boolean;
      readonly usedByokLlm?: boolean;
    }
  | {
      readonly ok: false;
      readonly code: ZaiProbeStopCode;
      readonly message: string;
    };
