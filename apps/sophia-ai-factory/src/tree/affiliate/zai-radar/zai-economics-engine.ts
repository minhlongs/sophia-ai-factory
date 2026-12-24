/**
 * ZAi Deep Economics Engine & 30-Signature Direct-Brand vs. Intermediary Fingerprinting
 *
 * Pure `tree` module implementing:
 * - Granular multi-network affiliate fingerprinting (live_script, portal_link, query_param, cookie_header)
 * - 4-state fingerprint classification (`confirmed_active_integration` | `currently_detected` | `detected_historically` | `unknown`)
 * - Rigorous Bear/Base/Bull net EV with SaaS churn, refund/clawback, and attribution-loss discounts
 * - Strict Estimated-Terms Ceiling (`termsEstimated === true` -> score <= 82, never PRIORITY, tier0_browser_flow_free)
 * - Break-even 4-Beat views (`$0.30` render @ `0.8%` CTR x `2.5%` trial-to-paid CR) & probe tier routing
 * - Deterministic 3-Angle Evidence Hook Pack (VI + EN)
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar/zai-economics-engine
 */

import {
  ZAI_SAFETY_SHIELD_CEILING_PCT,
  isBlockedIntermediaryMarketplace,
  type ZaiDecisionBand,
  type ZaiEvidenceHookPack,
  type ZaiFingerprintState,
  type ZaiNetworkSlug,
  type ZaiRecommendedProbeTier,
  type ZaiSafetyShieldReport,
} from './zai-radar-types';

export type ZaiSignatureKind = 'live_script' | 'portal_link' | 'query_param' | 'cookie_header';

export interface ZaiNetworkSignature {
  readonly network: ZaiNetworkSlug;
  readonly id: string;
  readonly kind: ZaiSignatureKind;
  readonly pattern: RegExp;
}

export const ZAI_NETWORK_SIGNATURES: readonly ZaiNetworkSignature[] = [
  // Allowed direct-brand white-label Stripe tracking tools (brand pays creator 100% directly)
  { network: 'firstpromoter', id: 'firstpromoter:fpr_js', kind: 'live_script', pattern: /cdn\.firstpromoter\.com\/fpr\.js/i },
  { network: 'firstpromoter', id: 'firstpromoter:fpr_init', kind: 'live_script', pattern: /\bfpr\s*\(\s*['"]init['"]/i },
  { network: 'firstpromoter', id: 'firstpromoter:portal', kind: 'portal_link', pattern: /https:\/\/[a-z0-9-]+\.firstpromoter\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'firstpromoter', id: 'firstpromoter:param', kind: 'query_param', pattern: /[?&](?:fpr|fp_ref)=[a-z0-9_-]+/i },
  { network: 'firstpromoter', id: 'firstpromoter:cookie', kind: 'cookie_header', pattern: /(?:x-firstpromoter|_fprom_tid)/i },

  { network: 'rewardful', id: 'rewardful:rw_js', kind: 'live_script', pattern: /r\.wdfl\.co\/rw\.js/i },
  { network: 'rewardful', id: 'rewardful:portal', kind: 'portal_link', pattern: /https:\/\/[a-z0-9-]+\.getrewardful\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'rewardful', id: 'rewardful:via', kind: 'query_param', pattern: /[?&]via=[a-z0-9_-]+/i },

  { network: 'tolt', id: 'tolt:tolt_js', kind: 'live_script', pattern: /cdn\.tolt\.io\/tolt\.js/i },
  { network: 'tolt', id: 'tolt:portal', kind: 'portal_link', pattern: /https:\/\/[a-z0-9-]+\.tolt\.io(?:\/[^\s"'<>]*)?/i },

  { network: 'promotekit', id: 'promotekit:js', kind: 'live_script', pattern: /cdn\.promotekit\.com/i },
  { network: 'promotekit', id: 'promotekit:portal', kind: 'portal_link', pattern: /https:\/\/(?:[a-z0-9-]+\.)?promotekit\.com(?:\/[^\s"'<>]*)?/i },

  // Blocked intermediary affiliate marketplaces / payout middlemen (HARD-REJECTED)
  { network: 'partnerstack', id: 'partnerstack:gs_js', kind: 'live_script', pattern: /gs\.partnerstack\.com/i },
  { network: 'partnerstack', id: 'partnerstack:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:(?:[a-z0-9-]+\.)?partnerstack\.com|[a-z0-9-]*\.?(?:grsm\.io|psck\.so|pscr\.pt))(?:\/[^\s"'<>]*)?/i },

  { network: 'impact', id: 'impact:utt_js', kind: 'live_script', pattern: /utt\.impactcdn\.com/i },
  { network: 'impact', id: 'impact:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.(?:pxf|sjv)\.io|[a-z0-9-]+\.(?:7eer|evyy)\.net|(?:app\.)?impact\.com\/[^\s"'<>]*)/i },

  { network: 'dub', id: 'dub:analytics_js', kind: 'live_script', pattern: /dubcdn\.com\/analytics/i },
  { network: 'dub', id: 'dub:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:partners\.dub\.co|dub\.co\/partners)(?:\/[^\s"'<>]*)?/i },

  { network: 'cj', id: 'cj:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?(?:cj\.com|anrdoezrs\.net|dpbolvw\.net|jdoqocy\.com|tkqlhce\.com)(?:\/[^\s"'<>]*)?/i },
  { network: 'shareasale', id: 'shareasale:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?shareasale\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'awin', id: 'awin:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?awin1\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'clickbank', id: 'clickbank:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?(?:hop\.)?clickbank\.net(?:\/[^\s"'<>]*)?/i },
  { network: 'rakuten', id: 'rakuten:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?linksynergy\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'digistore24', id: 'digistore24:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?digistore24\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'jvzoo', id: 'jvzoo:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?jvzoo\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'warriorplus', id: 'warriorplus:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?warriorplus\.com(?:\/[^\s"'<>]*)?/i },
  { network: 'accesstrade', id: 'accesstrade:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?accesstrade\.vn(?:\/[^\s"'<>]*)?/i },
  { network: 'partnerize', id: 'partnerize:portal', kind: 'portal_link', pattern: /(?:https?:)?\/\/(?:[a-z0-9-]+\.)?(?:prf\.hn|partnerize\.com|flexoffers\.com|avangate\.com)(?:\/[^\s"'<>]*)?/i },

  // Direct in-house SaaS partner portals
  { network: 'direct', id: 'direct:ref_param', kind: 'query_param', pattern: /[?&]ref=[a-z0-9_-]+/i },
  { network: 'direct', id: 'direct:portal_path', kind: 'portal_link', pattern: /href=["']([^"']*\/(?:affiliates?|partners?|affiliate-program|partner-program|refer)(?:\/|["'?]))/i },
];

const HISTORICAL_ARCHIVE_PATTERNS: readonly RegExp[] = [
  /web\.archive\.org\/web\//i,
  /\bwayback\b[\s\S]{0,80}\b(?:affiliate|partner)/i,
  /<meta\b[^>]+(?:affiliate|firstpromoter|partnerstack|rewardful|tolt|promotekit|impact)[^>]*>/i,
  /\b(?:formerly|previously|historically|archived)\b[\s\S]{0,60}\b(?:affiliate|partner\s+program|firstpromoter|partnerstack|rewardful|promotekit)\b/i,
];

const S2S_SIGNUP_LOCK_NETWORKS: ReadonlySet<ZaiNetworkSlug> = new Set([
  'firstpromoter',
  'rewardful',
  'tolt',
  'promotekit',
]);

export function isS2sSignupLockNetwork(network: ZaiNetworkSlug): boolean {
  return S2S_SIGNUP_LOCK_NETWORKS.has(network);
}

const SAFARI_ITP_JS_COOKIE_CAP_DAYS = 7;
const SAFARI_ITP_SCORE_PENALTY = 18;
const SAFARI_ITP_EV_MULTIPLIER = 0.8;
const BROKEN_SIGNUP_SCORE_PENALTY = 22;
const BROKEN_SIGNUP_EV_MULTIPLIER = 0.72;
const BROKEN_SIGNUP_SCORE_CAP = 68;
const OAUTH_DROP_SCORE_PENALTY = 10;
const UNVERIFIED_LIVENESS_SCORE_PENALTY = 8;
const PARTNER_COUPON_SCORE_BONUS = 5;
const ROOT_COOKIE_SCORE_BONUS = 4;

const RENDER_COST_4BEAT_USD = 0.30;
const CONSERVATIVE_CTR = 0.008;
const CONSERVATIVE_TRIAL_TO_PAID_CR = 0.025;
const MAX_BREAK_EVEN_VIEWS = 999_999;
const ESTIMATED_TERMS_SCORE_CAP = 82;
const BREAK_EVEN_VIEWS_TIER0_THRESHOLD = 2500;
const LIFETIME_MONTHS_CAP = 36;

export interface ZaiFingerprintDetection {
  readonly network: ZaiNetworkSlug;
  readonly fingerprintState: ZaiFingerprintState;
  readonly matchedSignatures: readonly string[];
  readonly detectedAffiliateHref: string | null;
}

function serializeHeaders(headers?: Readonly<Record<string, string>>): string {
  if (!headers) return '';
  return Object.entries(headers)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
}

function extractAffiliateHref(match: RegExpExecArray): string | null {
  const candidate = (match[1] ?? match[0]).replace(/["'<>]/g, '').trim();
  return candidate || null;
}

function classifyFingerprintState(
  signals: {
    hasLiveScript: boolean;
    hasPortalLink: boolean;
    hasQueryOrCookie: boolean;
    hasVerifiedNetworkPair: boolean;
  },
  combined: string,
): ZaiFingerprintState {
  if (signals.hasLiveScript || signals.hasVerifiedNetworkPair) {
    return 'confirmed_active_integration';
  }
  if (signals.hasPortalLink || signals.hasQueryOrCookie) {
    return 'currently_detected';
  }
  if (HISTORICAL_ARCHIVE_PATTERNS.some((pattern) => pattern.test(combined))) {
    return 'detected_historically';
  }
  return 'unknown';
}

interface FingerprintAccumulator {
  matchedSignatures: string[];
  primaryNetwork: ZaiNetworkSlug;
  hasLiveScript: boolean;
  hasPortalLink: boolean;
  hasQueryOrCookie: boolean;
  hasNonDirectPortal: boolean;
  hasNonDirectQueryOrCookie: boolean;
  detectedAffiliateHref: string | null;
}

function applySignatureMatch(
  acc: FingerprintAccumulator,
  sig: ZaiNetworkSignature,
  match: RegExpExecArray,
): void {
  acc.matchedSignatures.push(sig.id);
  const isNonDirect = sig.network !== 'direct';
  if (isBlockedIntermediaryMarketplace(sig.network) && !isBlockedIntermediaryMarketplace(acc.primaryNetwork)) {
    acc.primaryNetwork = sig.network;
  } else if (acc.primaryNetwork === 'direct' && isNonDirect) {
    acc.primaryNetwork = sig.network;
  }
  if (sig.kind === 'live_script') {
    acc.hasLiveScript = true;
  } else if (sig.kind === 'portal_link') {
    acc.hasPortalLink = true;
    acc.hasNonDirectPortal = acc.hasNonDirectPortal || isNonDirect;
    acc.detectedAffiliateHref ??= extractAffiliateHref(match);
  } else {
    acc.hasQueryOrCookie = true;
    acc.hasNonDirectQueryOrCookie = acc.hasNonDirectQueryOrCookie || isNonDirect;
  }
}

export function detectNetworkAndFingerprint(
  html: string,
  headers?: Readonly<Record<string, string>>,
): ZaiFingerprintDetection {
  const headerBlob = serializeHeaders(headers);
  const combined = headerBlob ? `${html}\n${headerBlob}` : html;

  const acc: FingerprintAccumulator = {
    matchedSignatures: [],
    primaryNetwork: 'direct',
    hasLiveScript: false,
    hasPortalLink: false,
    hasQueryOrCookie: false,
    hasNonDirectPortal: false,
    hasNonDirectQueryOrCookie: false,
    detectedAffiliateHref: null,
  };

  for (const sig of ZAI_NETWORK_SIGNATURES) {
    const match = sig.pattern.exec(combined);
    if (match) applySignatureMatch(acc, sig, match);
  }

  return {
    network: acc.primaryNetwork,
    fingerprintState: classifyFingerprintState(
      {
        hasLiveScript: acc.hasLiveScript,
        hasPortalLink: acc.hasPortalLink,
        hasQueryOrCookie: acc.hasQueryOrCookie,
        hasVerifiedNetworkPair: acc.hasNonDirectPortal && acc.hasNonDirectQueryOrCookie,
      },
      combined,
    ),
    matchedSignatures: acc.matchedSignatures,
    detectedAffiliateHref: acc.detectedAffiliateHref,
  };
}

export interface ZaiSafetyShieldSignals {
  readonly signupUrlProbed: string | null;
  readonly signupTrackingIntact: boolean;
  readonly firstPartyRootCookieDetected: boolean;
  readonly oauthReferralDropRisk: boolean;
  readonly partnerBoundCouponProtected: boolean;
  readonly predatoryClausesDetected: readonly string[];
  readonly vendorLivenessVerified: boolean;
  readonly tosBehindAuthWall: boolean;
}

export interface ZaiEconomicsInput {
  readonly network: ZaiNetworkSlug;
  readonly fingerprintState: ZaiFingerprintState;
  readonly commissionRatePct: number;
  readonly recurringMonths: number;
  readonly isRecurring: boolean;
  readonly productPriceUsd: number;
  readonly cookieDays: number;
  readonly freeTrialDays: number;
  readonly termsEstimated: boolean;
  readonly existingHardRejectReason?: string | null;
  readonly signupLockedS2sTracking?: boolean;
  readonly safetySignals?: ZaiSafetyShieldSignals;
}

export interface ZaiEconomicsOutput {
  readonly estimatedCommissionUsd: number;
  readonly evBearUsd: number;
  readonly evBaseUsd: number;
  readonly evBullUsd: number;
  readonly weightedScore: number;
  readonly decision: ZaiDecisionBand;
  readonly hardRejectReason: string | null;
  readonly breakEvenViews4Beat: number;
  readonly recommendedProbeTier: ZaiRecommendedProbeTier;
  readonly safetyShield?: ZaiSafetyShieldReport;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeExpectedPayments(isRecurring: boolean, recurringMonths: number, monthlyChurn: number): number {
  if (!isRecurring || recurringMonths <= 1) return 1;
  const capMonths = Math.min(LIFETIME_MONTHS_CAP, Math.max(2, recurringMonths));
  // Geometric retention sum: sum_{t=0}^{N-1} (1 - churn)^t = (1 - (1 - churn)^N) / churn
  return (1 - Math.pow(1 - monthlyChurn, capMonths)) / monthlyChurn;
}

function computeScenarioNetEv(params: {
  readonly monthlyCommissionUsd: number;
  readonly isRecurring: boolean;
  readonly recurringMonths: number;
  readonly churn: number;
  readonly refundRate: number;
  readonly attrLoss: number;
}): number {
  if (params.monthlyCommissionUsd <= 0) return 0;
  const expectedPayments = computeExpectedPayments(params.isRecurring, params.recurringMonths, params.churn);
  const net = params.monthlyCommissionUsd * expectedPayments * (1 - params.refundRate) * (1 - params.attrLoss);
  return round2(Math.max(0, net));
}

export function computeBreakEvenViews4Beat(evBaseUsd: number): number {
  if (!Number.isFinite(evBaseUsd) || evBaseUsd <= 0) return MAX_BREAK_EVEN_VIEWS;
  const expectedRevenuePerView = evBaseUsd * CONSERVATIVE_CTR * CONSERVATIVE_TRIAL_TO_PAID_CR;
  if (expectedRevenuePerView <= 0) return MAX_BREAK_EVEN_VIEWS;
  return Math.min(MAX_BREAK_EVEN_VIEWS, Math.max(1, Math.ceil(RENDER_COST_4BEAT_USD / expectedRevenuePerView)));
}

const FINGERPRINT_SCORE_MAP: Readonly<Record<ZaiFingerprintState, number>> = {
  confirmed_active_integration: 15,
  currently_detected: 11,
  detected_historically: 8,
  unknown: 5,
};

function resolveHardRejectReason(
  input: ZaiEconomicsInput,
  cookieShorterThanTrial: boolean,
  safeRate: number,
): string | null {
  if (isBlockedIntermediaryMarketplace(input.network)) {
    return `INTERMEDIARY_MARKETPLACE_BLOCKED:${input.network}`;
  }
  if (input.existingHardRejectReason) return input.existingHardRejectReason;
  const firstPredatoryClause = input.safetySignals?.predatoryClausesDetected[0];
  if (firstPredatoryClause) return firstPredatoryClause;
  if (cookieShorterThanTrial) return 'COOKIE_SHORTER_THAN_TRIAL';
  if (safeRate <= 0) return 'ZERO_COMMISSION';
  return null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeEffectiveIosCookieDays(
  cookieDays: number,
  network: ZaiNetworkSlug,
  firstPartyRootCookieDetected: boolean,
): number {
  if (firstPartyRootCookieDetected || S2S_SIGNUP_LOCK_NETWORKS.has(network)) {
    return cookieDays;
  }
  return Math.min(cookieDays, SAFARI_ITP_JS_COOKIE_CAP_DAYS);
}

function computeShieldScorePct(params: {
  readonly signals: ZaiSafetyShieldSignals;
  readonly hasSafariItpPenalty: boolean;
  readonly termsEstimated: boolean;
  readonly fingerprintState: ZaiFingerprintState;
  readonly hardRejectReason: string | null;
}): number {
  let score: number = ZAI_SAFETY_SHIELD_CEILING_PCT;
  if (params.signals.signupUrlProbed === null) score -= 4.0;
  if (!params.signals.signupTrackingIntact) score -= 25.0;
  if (params.hasSafariItpPenalty) score -= 15.0;
  if (params.signals.oauthReferralDropRisk) score -= 12.0;
  if (!params.signals.vendorLivenessVerified) score -= 10.0;
  if (params.signals.tosBehindAuthWall) score -= 8.0;
  if (params.termsEstimated) score -= 5.0;
  if (params.fingerprintState === 'unknown' || params.fingerprintState === 'detected_historically') {
    score -= 6.0;
  }
  if (params.signals.predatoryClausesDetected.length > 0) {
    score -= 45.0 * params.signals.predatoryClausesDetected.length;
  } else if (params.hardRejectReason !== null) {
    score -= 40.0;
  }
  return Math.min(ZAI_SAFETY_SHIELD_CEILING_PCT, Math.max(0, round1(score)));
}

function buildSafetyShieldReport(params: {
  readonly signals: ZaiSafetyShieldSignals;
  readonly effectiveIosCookieDays: number;
  readonly hasSafariItpPenalty: boolean;
  readonly termsEstimated: boolean;
  readonly fingerprintState: ZaiFingerprintState;
  readonly hardRejectReason: string | null;
}): ZaiSafetyShieldReport {
  return {
    shieldCeilingPct: ZAI_SAFETY_SHIELD_CEILING_PCT,
    shieldScorePct: computeShieldScorePct({
      signals: params.signals,
      hasSafariItpPenalty: params.hasSafariItpPenalty,
      termsEstimated: params.termsEstimated,
      fingerprintState: params.fingerprintState,
      hardRejectReason: params.hardRejectReason,
    }),
    signupUrlProbed: params.signals.signupUrlProbed,
    signupTrackingIntact: params.signals.signupTrackingIntact,
    firstPartyRootCookieDetected: params.signals.firstPartyRootCookieDetected,
    effectiveIosCookieDays: params.effectiveIosCookieDays,
    oauthReferralDropRisk: params.signals.oauthReferralDropRisk,
    partnerBoundCouponProtected: params.signals.partnerBoundCouponProtected,
    predatoryClausesDetected: [...params.signals.predatoryClausesDetected],
    vendorLivenessVerified: params.signals.vendorLivenessVerified,
    tosBehindAuthWall: params.signals.tosBehindAuthWall,
  };
}

function applySafetyShieldScoring(params: {
  readonly signals: ZaiSafetyShieldSignals;
  readonly baseScore: number;
  readonly evBearUsd: number;
  readonly evBaseUsd: number;
  readonly evBullUsd: number;
  readonly hasSafariItpPenalty: boolean;
  readonly termsEstimated: boolean;
}): {
  readonly evBearUsd: number;
  readonly evBaseUsd: number;
  readonly evBullUsd: number;
  readonly weightedScore: number;
} {
  let evMultiplier = 1.0;
  let delta = 0;

  if (params.hasSafariItpPenalty) {
    delta -= SAFARI_ITP_SCORE_PENALTY;
    evMultiplier *= SAFARI_ITP_EV_MULTIPLIER;
  }
  if (!params.signals.signupTrackingIntact) {
    delta -= BROKEN_SIGNUP_SCORE_PENALTY;
    evMultiplier *= BROKEN_SIGNUP_EV_MULTIPLIER;
  }
  if (params.signals.oauthReferralDropRisk) {
    delta -= OAUTH_DROP_SCORE_PENALTY;
  }
  if (!params.signals.vendorLivenessVerified) {
    delta -= UNVERIFIED_LIVENESS_SCORE_PENALTY;
  }
  if (params.signals.partnerBoundCouponProtected) {
    delta += PARTNER_COUPON_SCORE_BONUS;
  }
  if (params.signals.firstPartyRootCookieDetected) {
    delta += ROOT_COOKIE_SCORE_BONUS;
  }

  let score = Math.min(100, Math.max(0, params.baseScore + delta));
  if (params.termsEstimated) {
    score = Math.min(ESTIMATED_TERMS_SCORE_CAP, score);
  }
  if (!params.signals.signupTrackingIntact) {
    score = Math.min(BROKEN_SIGNUP_SCORE_CAP, score);
  }

  const evBearUsd = round2(params.evBearUsd * evMultiplier);
  const evBaseUsd = Math.max(evBearUsd, round2(params.evBaseUsd * evMultiplier));
  const evBullUsd = Math.max(evBaseUsd, round2(params.evBullUsd * evMultiplier));

  return { evBearUsd, evBaseUsd, evBullUsd, weightedScore: score };
}

function computeThreeScenarioEvs(params: {
  readonly estimatedCommissionUsd: number;
  readonly isRecurring: boolean;
  readonly recurringMonths: number;
  readonly network: ZaiNetworkSlug;
  readonly cookieShorterThanTrial: boolean;
}): { evBearUsd: number; evBaseUsd: number; evBullUsd: number } {
  const attrMultiplier = S2S_SIGNUP_LOCK_NETWORKS.has(params.network) ? 0.5 : 1.0;
  const bearAttrLoss = params.cookieShorterThanTrial ? 0.75 : 0.22 * attrMultiplier;
  const baseAttrLoss = params.cookieShorterThanTrial ? 0.55 : 0.10 * attrMultiplier;
  const bullAttrLoss = params.cookieShorterThanTrial ? 0.35 : 0.05 * attrMultiplier;

  const evBearUsd = computeScenarioNetEv({
    monthlyCommissionUsd: params.estimatedCommissionUsd,
    isRecurring: params.isRecurring,
    recurringMonths: params.recurringMonths,
    churn: 0.14,
    refundRate: 0.14,
    attrLoss: bearAttrLoss,
  });

  const evBaseUsd = Math.max(
    evBearUsd,
    computeScenarioNetEv({
      monthlyCommissionUsd: params.estimatedCommissionUsd,
      isRecurring: params.isRecurring,
      recurringMonths: params.recurringMonths,
      churn: 0.08,
      refundRate: 0.07,
      attrLoss: baseAttrLoss,
    }),
  );

  const evBullUsd = Math.max(
    evBaseUsd,
    computeScenarioNetEv({
      monthlyCommissionUsd: params.estimatedCommissionUsd,
      isRecurring: params.isRecurring,
      recurringMonths: params.recurringMonths,
      churn: 0.045,
      refundRate: 0.04,
      attrLoss: bullAttrLoss,
    }),
  );

  return { evBearUsd, evBaseUsd, evBullUsd };
}

function computeWeightedDimensionScore(
  input: ZaiEconomicsInput,
  evBaseUsd: number,
  safePrice: number,
): number {
  const econScore = Math.min(25, Math.round((evBaseUsd / 80) * 25));
  const recurScore = input.isRecurring && input.recurringMonths > 1 ? 20 : 10;
  const fpScore = FINGERPRINT_SCORE_MAP[input.fingerprintState];
  const cookieScore = input.cookieDays >= 60 ? 15 : input.cookieDays >= 30 ? 11 : 6;
  const priceScore = safePrice >= 49 ? 15 : safePrice >= 20 ? 12 : 9;
  const evidenceScore = input.termsEstimated ? 5 : 10;

  const rawScore = Math.min(100, econScore + recurScore + fpScore + cookieScore + priceScore + evidenceScore);
  return input.termsEstimated ? Math.min(ESTIMATED_TERMS_SCORE_CAP, rawScore) : rawScore;
}

function classifyDecisionAndTier(
  weightedScore: number,
  termsEstimated: boolean,
  breakEvenViews4Beat: number,
): { decision: ZaiDecisionBand; recommendedProbeTier: ZaiRecommendedProbeTier } {
  const decision: ZaiDecisionBand =
    !termsEstimated && weightedScore >= 85
      ? 'PRIORITY'
      : weightedScore >= 70
        ? 'TEST'
        : 'RESEARCH';

  const useFreeTier =
    decision === 'RESEARCH' || termsEstimated || breakEvenViews4Beat > BREAK_EVEN_VIEWS_TIER0_THRESHOLD;
  return {
    decision,
    recommendedProbeTier: useFreeTier ? 'tier0_browser_flow_free' : 'tier1_fal_4beat',
  };
}

function clampPositive(value: number, fallback: number, max?: number): number {
  if (!Number.isFinite(value) || value <= 0) return fallback;
  return max !== undefined ? Math.min(max, value) : value;
}

function clampNonNegative(value: number): number {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function normalizeEconomicsInput(input: ZaiEconomicsInput): ZaiEconomicsInput {
  return {
    ...input,
    productPriceUsd: clampPositive(input.productPriceUsd, 0),
    commissionRatePct: clampPositive(input.commissionRatePct, 0, 100),
    recurringMonths: clampPositive(input.recurringMonths, 1),
    cookieDays: clampNonNegative(input.cookieDays),
    freeTrialDays: clampNonNegative(input.freeTrialDays),
  };
}

function evaluateSafetyShieldState(
  normalizedInput: ZaiEconomicsInput,
  hardRejectReason: string | null,
): { readonly hasSafariItpPenalty: boolean; readonly safetyShield?: ZaiSafetyShieldReport } {
  const signals = normalizedInput.safetySignals;
  if (!signals) return { hasSafariItpPenalty: false };
  const effectiveIosCookieDays = computeEffectiveIosCookieDays(
    normalizedInput.cookieDays,
    normalizedInput.network,
    signals.firstPartyRootCookieDetected,
  );
  const hasSafariItpPenalty =
    normalizedInput.freeTrialDays > 0 &&
    effectiveIosCookieDays < normalizedInput.freeTrialDays &&
    !signals.partnerBoundCouponProtected;
  return {
    hasSafariItpPenalty,
    safetyShield: buildSafetyShieldReport({
      signals,
      effectiveIosCookieDays,
      hasSafariItpPenalty,
      termsEstimated: normalizedInput.termsEstimated,
      fingerprintState: normalizedInput.fingerprintState,
      hardRejectReason,
    }),
  };
}

export function computeRigorousDealEconomics(input: ZaiEconomicsInput): ZaiEconomicsOutput {
  const normalizedInput = normalizeEconomicsInput(input);
  const { productPriceUsd: safePrice, commissionRatePct: safeRate, recurringMonths: safeRecurringMonths } =
    normalizedInput;
  const estimatedCommissionUsd = round2(safePrice * (safeRate / 100));

  const cookieShorterThanTrial =
    normalizedInput.freeTrialDays > 0 &&
    normalizedInput.cookieDays < normalizedInput.freeTrialDays &&
    !input.signupLockedS2sTracking;
  const hardRejectReason = resolveHardRejectReason(normalizedInput, cookieShorterThanTrial, safeRate);

  const baseEvs = computeThreeScenarioEvs({
    estimatedCommissionUsd,
    isRecurring: input.isRecurring,
    recurringMonths: safeRecurringMonths,
    network: input.network,
    cookieShorterThanTrial,
  });

  const { hasSafariItpPenalty, safetyShield } = evaluateSafetyShieldState(normalizedInput, hardRejectReason);

  if (hardRejectReason) {
    const breakEvenViews4Beat = computeBreakEvenViews4Beat(baseEvs.evBaseUsd);
    const isIntermediaryBlocked = hardRejectReason.startsWith('INTERMEDIARY_MARKETPLACE_BLOCKED:');
    return {
      estimatedCommissionUsd,
      ...baseEvs,
      weightedScore: isIntermediaryBlocked ? 15 : 20,
      decision: 'REJECT',
      hardRejectReason,
      breakEvenViews4Beat,
      recommendedProbeTier: 'tier0_browser_flow_free',
      ...(safetyShield ? { safetyShield } : {}),
    };
  }

  const baseScore = computeWeightedDimensionScore(normalizedInput, baseEvs.evBaseUsd, safePrice);
  const adjusted = normalizedInput.safetySignals
    ? applySafetyShieldScoring({
        signals: normalizedInput.safetySignals,
        baseScore,
        ...baseEvs,
        hasSafariItpPenalty,
        termsEstimated: input.termsEstimated,
      })
    : { ...baseEvs, weightedScore: baseScore };

  const breakEvenViews4Beat = computeBreakEvenViews4Beat(adjusted.evBaseUsd);
  const { decision, recommendedProbeTier } = classifyDecisionAndTier(
    adjusted.weightedScore,
    input.termsEstimated,
    breakEvenViews4Beat,
  );

  return {
    estimatedCommissionUsd,
    ...adjusted,
    decision,
    hardRejectReason: null,
    breakEvenViews4Beat,
    recommendedProbeTier,
    ...(safetyShield ? { safetyShield } : {}),
  };
}

export interface ZaiHookPackInput {
  readonly brandName: string;
  readonly productPriceUsd: number;
  readonly commissionRatePct: number;
  readonly freeTrialDays: number;
  readonly recommendedVanityCoupon: string;
}

export function buildEvidenceHookPack(input: ZaiHookPackInput): ZaiEvidenceHookPack {
  const brand = input.brandName.trim() || 'SaaS Tool';
  const price = Math.max(1, Math.round(input.productPriceUsd));
  const rate = Math.max(1, Math.round(input.commissionRatePct));
  const coupon = input.recommendedVanityCoupon.trim() || 'SAVE20';
  const hasTrial = input.freeTrialDays > 0;

  const priceSwitchVi = `Đừng trả $300/tháng cho bộ tool cũ: đổi sang ${brand} ($${price}/tháng, mã ${coupon}) cắt ngay 70% chi phí vận hành.`;
  const priceSwitchEn = `Stop paying $300/mo for bloated legacy stacks: switch to ${brand} at $${price}/mo (code ${coupon}) and cut ops spend fast.`;

  const workflowProofVi = `Mở màn hình thật với ${brand}: tự động hóa toàn bộ quy trình trong 60 giây — đối tác nhận ${rate}% hoa hồng trực tiếp từ hãng SaaS khi giới thiệu chuẩn nhu cầu.`;
  const workflowProofEn = `Live screen proof inside ${brand}: replace 3 manual steps in 60 seconds — backed by a direct ${rate}% SaaS brand partner program.`;

  const zeroRiskTrialVi = hasTrial
    ? `Test ${brand} miễn phí ${input.freeTrialDays} ngày không cần cam kết — nhập mã ${coupon} trước khi gói $${price}/tháng tự gia hạn.`
    : `Chạy thử workflow thật trên ${brand} chỉ từ $${price}/tháng với mã ${coupon} — thấy kết quả đo được rồi mới nâng gói.`;
  const zeroRiskTrialEn = hasTrial
    ? `Try ${brand} free for ${input.freeTrialDays} days with zero lock-in — apply code ${coupon} before the $${price}/mo plan bills.`
    : `Test a real production workflow on ${brand} starting at $${price}/mo with code ${coupon} — upgrade only after you see measurable output.`;

  return {
    priceSwitchVi,
    priceSwitchEn,
    workflowProofVi,
    workflowProofEn,
    zeroRiskTrialVi,
    zeroRiskTrialEn,
  };
}
