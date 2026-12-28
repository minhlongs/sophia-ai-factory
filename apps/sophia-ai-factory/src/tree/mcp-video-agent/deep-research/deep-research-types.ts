/**
 * Wave 109 — 25-Point Deep-Research Dossier (`DeepResearchDossierV1`) Types & Zod Input Schema
 *
 * Pure `tree`-layer module (zero `@/forest` or `@/land` imports).
 * Covers all 20 operator points (#1..#20) + Kongming's 5 profit/compliance safeguards (#21..#25).
 *
 * @module tree/mcp-video-agent/deep-research/deep-research-types
 */

import { z } from 'zod';
import type { MergedPtsAutopsySegment } from './pts-temporal-chunk-autopsy';

export const DEEP_RESEARCH_DOSSIER_SCHEMA = 'zai.deep_research_dossier.v1' as const;

export const DeepResearchInputSchema = z.object({
  enabled: z.boolean().default(false),
  targetUrl: z
    .string()
    .trim()
    .url()
    .refine((v) => v.startsWith('https://'), { message: 'targetUrl must use https://' })
    .optional(),
  brandName: z.string().trim().min(1).max(120).optional(),
  targetCountry: z.string().trim().min(2).max(8).optional(),
  competitors: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
  nicheTags: z.array(z.string().trim().min(1).max(40)).max(8).optional(),
  maxMonidSpendCents: z.number().int().min(0).max(500).optional().default(25),
  maxMonidPerCallUsd: z.number().min(0).max(5).optional().default(0.15),
  forceRefresh: z.boolean().optional().default(false),
  enableZeroKeyWebFallback: z.boolean().optional().default(true),
});

export type DeepResearchRequestV1 = z.infer<typeof DeepResearchInputSchema>;

export interface ProductTruthSection {
  readonly brandName: string;
  readonly targetUrl: string;
  readonly summary: string;
  readonly pricingTiers: readonly string[];
  readonly differentiatorsVsCompetitors: readonly string[];
}

export type DealSafetyVerdict =
  | 'SAFE_TO_PROMOTE'
  | 'COOKIE_SHORTER_THAN_TRIAL_TRAP'
  | 'UNVERIFIED_TOS';

export interface AffiliateEconomicsAndTosSection {
  readonly commissionRateLabel: string;
  readonly commissionModel: string;
  readonly cookieDays: number | null;
  readonly freeTrialDays: number | null;
  readonly cookieVsTrialTrapDetected: boolean;
  readonly brandBiddingAllowed: boolean | null;
  readonly payoutMethods: readonly string[];
  readonly minPayoutUsd: number | null;
  readonly dealSafetyVerdict: DealSafetyVerdict;
}

export interface LiveTrialFlowSection {
  readonly verifiedInteractiveUrls: readonly string[];
  readonly recommendedScreencastSteps: readonly string[];
}

export interface VerbatimWebSourceItem {
  readonly title: string;
  readonly url: string;
  readonly verbatimExcerpt: string;
  readonly sourceType: 'landing' | 'pricing' | 'affiliate_tos' | 'docs' | 'market_intel';
  readonly provider:
    | 'firecrawl'
    | 'scrapecreators'
    | 'monid'
    | 'catalog'
    | 'direct_web_fallback'
    | 'public_reddit_fallback';
}

export interface VisualFramingReferencesSection {
  readonly framingLessons: readonly string[];
  readonly referenceOnlyNeverEmbed: true;
}

export interface GeoCountryScoreItem {
  readonly countryCode: string;
  readonly countryName: string;
  readonly languageCode: string;
  readonly nativeDemandScore: number;
  readonly b2bCardPurchasingPowerScore: number;
  readonly checkoutLocaleCurrencyFitScore: number;
  readonly competitionSaturationScore: number;
  readonly compositeGeoScore: number;
  readonly rationale: string;
}

export interface NativeSearchQueryItem {
  readonly countryCode: string;
  readonly languageCode: string;
  readonly nativeQuery: string;
  readonly intentType: 'problem_pain' | 'comparison' | 'pricing_review' | 'tutorial';
  readonly machineTranslatedFromEnglish: false;
}

export interface NativeCreatorVideoRef {
  readonly platform: 'tiktok' | 'youtube';
  readonly url: string;
  readonly title: string;
  readonly creatorHandle: string;
  readonly views: number | null;
}

export interface CulturalPlaybookSection {
  readonly countryCode: string;
  readonly speakingStyle: string;
  readonly humorStyle: string;
  readonly pricePerceptionFraming: string;
  readonly seasonalMoments: readonly string[];
  readonly taboosToAvoid: readonly string[];
}

export interface OutlierViralAutopsyItem {
  readonly platform: 'tiktok' | 'youtube';
  readonly url: string;
  readonly views: number;
  readonly channelBaselineViews: number;
  readonly outlierMultiplier: number;
  readonly whyItPopped: string;
  readonly structureToBorrow: string;
  readonly borrowStructureNeverCopyText: true;
  readonly ptsTimelineSegments?: readonly MergedPtsAutopsySegment[];
}

export interface RawBuyerPainItem {
  readonly platform: 'reddit' | 'tiktok';
  readonly url: string;
  readonly sentiment: 'pain' | 'praise';
  readonly sanitizedQuote: string;
}

export interface CompetitorLongRunningAdItem {
  readonly advertiser: string;
  readonly platform: 'tiktok' | 'meta' | 'google' | 'linkedin';
  readonly url: string;
  readonly first3SecondsBreakdown: string;
  readonly longevitySignal: string;
  readonly ptsTimelineSegments?: readonly MergedPtsAutopsySegment[];
}

export interface TargetBuyerAndKeywordsSection {
  readonly roleTitle: string;
  readonly whyTheyBuy: string;
  readonly nativeKeywords: readonly string[];
  readonly antiPersonas: readonly string[];
}

export interface FourHookVariantsSection {
  readonly resultFirst: string;
  readonly switchFromExpensive: string;
  readonly rapidStepByStep: string;
  readonly contrarian: string;
}

export interface TruthfulnessGuardSection {
  readonly forbidFirstPersonFakeExperience: true;
  readonly bannedFakeExperiencePatterns: readonly string[];
  readonly allClaimsRequireCitation: true;
}

export interface ChannelDensityRankItem {
  readonly channel: 'tiktok' | 'youtube_shorts' | 'instagram_reels';
  readonly score: number;
  readonly rationale: string;
}

export interface VideoFormatDecisionSection {
  readonly presentationMode: 'kol_and_screen' | 'screen_only';
  readonly rationale: string;
}

export interface ExecutionAndReviewScheduleSection {
  readonly direction: string;
  readonly postingCadence: string;
  readonly nextReviewCheckpointIso: string;
  readonly reviewDecisionRule: 'continue_or_pivot_or_stop';
}

export interface ConversionBridgeStrategySection {
  readonly shortFormBridgeMode: 'vanity_coupon_plus_bio_bridge' | 'owned_bio_micro_bridge';
  readonly vanityCouponSupported: boolean;
  readonly bridgeRationale: string;
}

export interface AssignedKolProfileSection {
  readonly kolId: string;
  readonly displayName: string;
  readonly portraitPath: string | null;
  readonly bio: string;
  readonly nicheTags: readonly string[];
  readonly targetCountry: string;
  readonly reusableAcrossSameNiche: true;
}

export interface NativeTrioScriptVerdictSection {
  readonly nativeReader1: { readonly passed: boolean; readonly note: string };
  readonly nativeReader2: { readonly passed: boolean; readonly note: string };
  readonly coldTiktokScroller: { readonly passed: boolean; readonly note: string };
  readonly passed: boolean;
  readonly humanNativeReviewed: false;
  readonly transparencyNote: string;
}

export interface DisclosureAndCleanPixelPolicySection {
  readonly cleanVideoPixelsNoAiOrCommissionBanner: true;
  readonly offVideoTextDisclosureNote: string;
  readonly platformNativeSyntheticToggleRecommended: true;
}

export interface FinalAlignmentChecklistSection {
  readonly speechCaptionScreenAligned: boolean;
  readonly voiceNaturalnessChecked: boolean;
  readonly endingCtaComplete: boolean;
  readonly remuxOnFailure: true;
}

export interface MonidBudgetGuardSummary {
  readonly maxSpendCents: number;
  readonly maxPerCallUsd: number;
  readonly spentCents: number;
  readonly discoverCalled: boolean;
  readonly inspectCalled: boolean;
  readonly runCalled: boolean;
  readonly blockedByPriceCap: boolean;
  readonly reason: string;
}

export interface DeepResearchCitationItem {
  readonly claim: string;
  readonly url: string | null;
  readonly provenance: 'sourced_fact' | 'cross_checked_conflict' | 'unresolved_gap';
}

export interface DeepResearchDossierV1 {
  readonly schema: typeof DEEP_RESEARCH_DOSSIER_SCHEMA;
  readonly generatedAtIso: string;
  readonly productTruth: ProductTruthSection;
  readonly affiliateEconomicsAndTos: AffiliateEconomicsAndTosSection;
  readonly liveTrialFlow: LiveTrialFlowSection;
  readonly verbatimWebSources: readonly VerbatimWebSourceItem[];
  readonly visualFramingReferences: VisualFramingReferencesSection;
  readonly geoScorecard10Countries: readonly GeoCountryScoreItem[];
  readonly recommendedTargetCountry: string;
  readonly nativeSearchQueries: readonly NativeSearchQueryItem[];
  readonly nativeCreatorVideoRefs: readonly NativeCreatorVideoRef[];
  readonly culturalPlaybook: CulturalPlaybookSection;
  readonly outlierViralAutopsy5: readonly OutlierViralAutopsyItem[];
  readonly rawBuyerPains: readonly RawBuyerPainItem[];
  readonly competitorLongRunningAds5: readonly CompetitorLongRunningAdItem[];
  readonly targetBuyerAndKeywords: TargetBuyerAndKeywordsSection;
  readonly fourHookVariants: FourHookVariantsSection;
  readonly truthfulnessGuard: TruthfulnessGuardSection;
  readonly channelDensityRank: readonly ChannelDensityRankItem[];
  readonly videoFormatDecision: VideoFormatDecisionSection;
  readonly executionAndReviewSchedule: ExecutionAndReviewScheduleSection;
  readonly conversionBridgeStrategy: ConversionBridgeStrategySection;
  readonly assignedKolProfile: AssignedKolProfileSection;
  readonly nativeTrioScriptVerdict: NativeTrioScriptVerdictSection;
  readonly disclosureAndCleanPixelPolicy: DisclosureAndCleanPixelPolicySection;
  readonly finalAlignmentChecklist: FinalAlignmentChecklistSection;
  readonly providersUsed: readonly ('firecrawl' | 'scrapecreators' | 'monid')[];
  readonly twoPassSummary: {
    readonly macroPassCalls: number;
    readonly microPassCalls: number;
    readonly monidBudgetGuard: MonidBudgetGuardSummary;
  };
  readonly citations: readonly DeepResearchCitationItem[];
  readonly extensions: Readonly<Record<string, unknown>>;
}
