/**
 * Types for Sophia's Zero-Touch Programmatic GEO Affiliate Landing Hub.
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-affiliate-types
 */

import type { DirectBrandPlatform } from '../offers/curated-saas-directory';

export type GeoLocale = 'vi' | 'en';

export type CreatorCtaMode = 'creator_direct_bypass' | 'creator_tracked' | 'public_preview';

export interface CreatorOutboundCta {
  readonly href: string;
  readonly rel: string;
  readonly mode: CreatorCtaMode;
  readonly trackingLinkId: string | null;
  readonly directBypassActive: boolean;
  readonly label: string;
  readonly badgeText: string;
  readonly creatorBindingHint: string | null;
}

export interface GeoCompilerOptions {
  readonly locale?: string;
  readonly trackCode?: string | null;
  readonly d1TrackingLinkId?: string | null;
  readonly highIntentDirect?: boolean;
  readonly creatorAffiliateCodeBound?: boolean;
}

export interface GeoFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface ModeledCommissionScenario {
  readonly label: 'Bear' | 'Base' | 'Bull';
  readonly activeReferrals: number;
  readonly avgPlanUsd: number;
  readonly estimatedMonthlyUsd: number;
  readonly modeledEstimate: true;
}

export interface GeoReviewPageModel {
  readonly kind: 'review';
  readonly locale: GeoLocale;
  readonly slug: string;
  readonly canonicalPath: string;
  readonly mdPath: string;
  readonly brandName: string;
  readonly brandDomain: string;
  readonly officialUrl: string;
  readonly directPlatform: DirectBrandPlatform;
  readonly heading: string;
  readonly subtitle: string;
  readonly summary: string;
  readonly startingPriceUsd: number;
  readonly pricingSummary: string;
  readonly recurringPct: number;
  readonly cookieDays: number;
  readonly directHighIntentAllowed: boolean;
  readonly vanityCouponCode: string | null;
  readonly pros: readonly string[];
  readonly cons: readonly string[];
  readonly bestFor: string;
  readonly modeledScenarios: readonly ModeledCommissionScenario[];
  readonly modeledDisclaimer: string;
  readonly faqs: readonly GeoFaqItem[];
  readonly cta: CreatorOutboundCta;
  readonly evidenceDigestSha256: string;
  readonly verifiedAtIso: string;
  readonly disclosureTag: '#ad';
  readonly disclosureText: string;
  readonly relatedCompareSlug: string;
  readonly relatedCategorySlug: string;
  readonly relatedDealsSlug: string;
}

export interface ComparisonSide {
  readonly slug: string;
  readonly name: string;
  readonly brandDomain: string;
  readonly officialUrl: string;
  readonly directPlatform: DirectBrandPlatform;
  readonly startingPriceUsd: number;
  readonly pricingSummary: string;
  readonly recurringPct: number;
  readonly cookieDays: number;
  readonly bestFor: string;
  readonly directHighIntentAllowed: boolean;
  readonly cta: CreatorOutboundCta;
}

export interface GeoComparisonPageModel {
  readonly kind: 'compare';
  readonly locale: GeoLocale;
  readonly slug: string;
  readonly canonicalPath: string;
  readonly mdPath: string;
  readonly isCurated: boolean;
  readonly eyebrow: string;
  readonly heading: string;
  readonly subtitle: string;
  readonly tldr: readonly string[] | null;
  readonly left: ComparisonSide | null;
  readonly right: ComparisonSide | null;
  readonly faqs: readonly GeoFaqItem[];
  readonly evidenceDigestSha256: string;
  readonly verifiedAtIso: string;
  readonly disclosureTag: '#ad';
  readonly disclosureText: string;
  readonly relatedCategorySlug: string;
  readonly relatedDealsSlug: string;
}

export interface GeoRankedToolEntry {
  readonly rank: number;
  readonly slug: string;
  readonly name: string;
  readonly brandDomain: string;
  readonly directPlatform: DirectBrandPlatform;
  readonly startingPriceUsd: number;
  readonly pricingSummary: string;
  readonly recurringPct: number;
  readonly cookieDays: number;
  readonly bestFor: string;
  readonly directHighIntentAllowed: boolean;
  readonly vanityCouponCode: string | null;
  readonly reviewPath: string;
  readonly cta: CreatorOutboundCta;
}

export interface GeoBestCategoryPageModel {
  readonly kind: 'best';
  readonly locale: GeoLocale;
  readonly category: string;
  readonly canonicalPath: string;
  readonly mdPath: string;
  readonly heading: string;
  readonly subtitle: string;
  readonly entries: readonly GeoRankedToolEntry[];
  readonly faqs: readonly GeoFaqItem[];
  readonly evidenceDigestSha256: string;
  readonly verifiedAtIso: string;
  readonly disclosureTag: '#ad';
  readonly disclosureText: string;
  readonly relatedCompareSlug: string;
  readonly relatedDealsSlug: string;
}

export interface GeoDealEntry {
  readonly slug: string;
  readonly name: string;
  readonly brandDomain: string;
  readonly directPlatform: DirectBrandPlatform;
  readonly startingPriceUsd: number;
  readonly recurringPct: number;
  readonly cookieDays: number;
  readonly vanityCouponCode: string | null;
  readonly offerSummary: string;
  readonly directHighIntentAllowed: boolean;
  readonly reviewPath: string;
  readonly cta: CreatorOutboundCta;
}

export interface GeoDealsNichePageModel {
  readonly kind: 'deals';
  readonly locale: GeoLocale;
  readonly niche: string;
  readonly canonicalPath: string;
  readonly mdPath: string;
  readonly heading: string;
  readonly subtitle: string;
  readonly deals: readonly GeoDealEntry[];
  readonly faqs: readonly GeoFaqItem[];
  readonly evidenceDigestSha256: string;
  readonly verifiedAtIso: string;
  readonly disclosureTag: '#ad';
  readonly disclosureText: string;
  readonly relatedCategorySlug: string;
  readonly relatedCompareSlug: string;
}
