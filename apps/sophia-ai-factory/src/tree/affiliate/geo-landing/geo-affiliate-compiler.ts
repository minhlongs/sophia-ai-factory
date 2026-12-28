/**
 * Pure Domain Programmatic GEO Affiliate Hub Compiler.
 *
 * Compiles verified Direct-Brand SaaS metadata into structured bilingual (VI/EN)
 * page models for `/review/[slug]`, `/compare/[slug]`, `/best/[category]`, and
 * `/deals/[niche]`, plus companion `/md` Markdown and Schema.org JSON-LD.
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-affiliate-compiler
 */

import {
  CURATED_SAAS_DIRECTORY,
  filterCuratedSaasDirectory,
  getCuratedSaasProgramBySlug,
  type CuratedSaasNiche,
  type CuratedSaasProgram,
} from '../offers/curated-saas-directory';
import { resolveCreatorOutboundCta } from './geo-affiliate-attribution';
import { CURATED_COMPARISONS } from './geo-affiliate-curated-comparisons';
import type {
  ComparisonSide,
  GeoBestCategoryPageModel,
  GeoComparisonPageModel,
  GeoCompilerOptions,
  GeoDealEntry,
  GeoDealsNichePageModel,
  GeoLocale,
  GeoRankedToolEntry,
  GeoReviewPageModel,
  ModeledCommissionScenario,
} from './geo-affiliate-types';

const VERIFIED_AT_ISO = '2026-12-24T00:00:00.000Z';

function normalizeLocale(locale?: string): GeoLocale {
  return locale === 'en' ? 'en' : 'vi';
}

export function sanitizeGeoSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 63);
}

function titleCaseSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function disclosureTextFor(locale: GeoLocale): string {
  return locale === 'vi'
    ? '#ad Công bố Affiliate (FTC): Trang này có thể chứa liên kết đối tác trực tiếp từ thương hiệu SaaS. Khi bạn đăng ký qua liên kết của creator, creator có thể nhận hoa hồng định kỳ mà bạn không phải trả thêm bất kỳ chi phí nào.'
    : '#ad Affiliate Disclosure (FTC): This page may contain direct-brand SaaS partner links. If you subscribe through a creator link, the creator may earn a recurring commission at zero extra cost to you.';
}

function buildModeledScenarios(
  startingPriceUsd: number,
  recurringPct: number,
): readonly ModeledCommissionScenario[] {
  const avgPlanUsd = Math.max(startingPriceUsd, 15);
  const rate = recurringPct / 100;
  return [
    {
      label: 'Bear',
      activeReferrals: 5,
      avgPlanUsd,
      estimatedMonthlyUsd: Math.round(5 * avgPlanUsd * rate),
      modeledEstimate: true,
    },
    {
      label: 'Base',
      activeReferrals: 20,
      avgPlanUsd,
      estimatedMonthlyUsd: Math.round(20 * avgPlanUsd * rate),
      modeledEstimate: true,
    },
    {
      label: 'Bull',
      activeReferrals: 50,
      avgPlanUsd,
      estimatedMonthlyUsd: Math.round(50 * avgPlanUsd * rate),
      modeledEstimate: true,
    },
  ];
}

function categorySlugForNiche(niche: CuratedSaasNiche): string {
  switch (niche) {
    case 'ai_video':
      return 'ai-video-tools';
    case 'automation':
      return 'automation-tools';
    case 'crm_sales':
      return 'crm-sales-tools';
    case 'dev_tools':
      return 'dev-tools';
    case 'marketing_seo':
      return 'marketing-seo-tools';
    case 'analytics_data':
      return 'analytics-tools';
    default:
      return 'creator-tools';
  }
}

function dealsSlugForNiche(niche: CuratedSaasNiche): string {
  switch (niche) {
    case 'ai_video':
      return 'ai-video';
    case 'automation':
    case 'crm_sales':
    case 'dev_tools':
    case 'analytics_data':
      return 'b2b-saas';
    default:
      return 'creator-tools';
  }
}

function buildSyntheticProgram(slug: string): CuratedSaasProgram {
  const clean = sanitizeGeoSlug(slug) || 'opusclip';
  const name = titleCaseSlug(clean);
  return {
    id: `unverified-${clean}`,
    slug: clean,
    name,
    brandDomain: 'unverified-pending-audit',
    officialUrl: '/best/ai-video-tools',
    network: 'direct',
    directPlatform: 'direct',
    niche: 'ai_video',
    recurringPct: 0,
    cookieDays: 0,
    partnerSignupUrl: '/best/ai-video-tools',
    settlementModel: 'creator_direct',
    verifiedStartingPriceUsd: 0,
    pricingSummaryVi: `${name} chưa nằm trong danh mục SaaS đã xác minh — hãy xem các thương hiệu đã kiểm duyệt trong danh mục chính thức.`,
    pricingSummaryEn: `${name} is not yet in the verified Direct-Brand catalog — browse verified SaaS programs in the directory.`,
    prosVi: ['Đang chờ kiểm duyệt điều khoản đối tác trực tiếp trước khi gắn liên kết ngoài'],
    prosEn: ['Pending direct-brand partner verification before external outbound linking'],
    consVi: ['Chưa có dữ liệu bảng giá và hoa hồng được xác minh độc lập'],
    consEn: ['No independently verified pricing or recurring partner terms yet'],
    bestForVi: `Đang chờ đánh giá xác minh cho ${name}.`,
    bestForEn: `Pending independent verification for ${name}.`,
    directHighIntentAllowed: false,
    evidenceDigestSha256: 'unverified-pending-audit',
    verifiedAtIso: VERIFIED_AT_ISO,
    summary: `Unverified SaaS catalog placeholder for ${name}.`,
    demoHookIdeas: [],
  };
}

export function resolveGeoReviewPage(
  rawSlug: string,
  opts: GeoCompilerOptions = {},
): GeoReviewPageModel {
  const locale = normalizeLocale(opts.locale);
  const isVi = locale === 'vi';
  const cleanSlug = sanitizeGeoSlug(rawSlug) || 'opusclip';
  const program = getCuratedSaasProgramBySlug(cleanSlug) ?? buildSyntheticProgram(cleanSlug);

  const peer =
    filterCuratedSaasDirectory({ niche: program.niche }).find((p) => p.slug !== program.slug) ??
    CURATED_SAAS_DIRECTORY[0];
  const relatedCompareSlug = `${program.slug}-vs-${peer.slug}`;

  const cta = resolveCreatorOutboundCta({
    brandName: program.name,
    officialUrl: program.officialUrl,
    locale,
    directHighIntentAllowed: program.directHighIntentAllowed,
    trackCode: opts.trackCode,
    d1TrackingLinkId: opts.d1TrackingLinkId,
    highIntentDirect: opts.highIntentDirect,
    creatorAffiliateCodeBound: opts.creatorAffiliateCodeBound,
  });

  return {
    kind: 'review',
    locale,
    slug: program.slug,
    canonicalPath: `/${locale}/review/${program.slug}`,
    mdPath: `/${locale}/review/${program.slug}/md`,
    brandName: program.name,
    brandDomain: program.brandDomain,
    officialUrl: program.officialUrl,
    directPlatform: program.directPlatform,
    heading: isVi
      ? `Đánh Giá ${program.name} (2026): Giá, Ưu Nhược Điểm & Chương Trình Đối Tác Trực Tiếp`
      : `${program.name} Review (2026): Pricing, Pros, Cons & Direct-Brand Partner Terms`,
    subtitle: isVi ? program.pricingSummaryVi : program.pricingSummaryEn,
    summary: program.summary,
    startingPriceUsd: program.verifiedStartingPriceUsd,
    pricingSummary: isVi ? program.pricingSummaryVi : program.pricingSummaryEn,
    recurringPct: program.recurringPct,
    cookieDays: program.cookieDays,
    directHighIntentAllowed: program.directHighIntentAllowed,
    vanityCouponCode: program.vanityCouponCode ?? null,
    pros: isVi ? program.prosVi : program.prosEn,
    cons: isVi ? program.consVi : program.consEn,
    bestFor: isVi ? program.bestForVi : program.bestForEn,
    modeledScenarios: buildModeledScenarios(program.verifiedStartingPriceUsd, program.recurringPct),
    modeledDisclaimer: isVi
      ? 'Lưu ý minh bạch: Các kịch bản Bear/Base/Bull chỉ là ước tính mô hình toán học (modeled estimates) dựa trên tỷ lệ hoa hồng công bố — không phải cam kết doanh thu thực tế.'
      : 'Transparency notice: Bear/Base/Bull figures are modeled estimates derived from published recurring rates — never guaranteed earnings.',
    faqs: [
      {
        question: isVi
          ? `${program.name} có giá khởi điểm bao nhiêu trong năm 2026?`
          : `How much does ${program.name} start at in 2026?`,
        answer: isVi ? program.pricingSummaryVi : program.pricingSummaryEn,
      },
      {
        question: isVi
          ? `Chương trình đối tác của ${program.name} thanh toán qua nền tảng nào?`
          : `How does ${program.name}'s direct partner program track attribution?`,
        answer: isVi
          ? `${program.name} vận hành theo mô hình thương hiệu trực tiếp (${program.directPlatform}), tỷ lệ hoa hồng định kỳ tham khảo ${program.recurringPct}% với cookie ${program.cookieDays} ngày và thanh toán trực tiếp cho creator.`
          : `${program.name} runs on direct-brand attribution (${program.directPlatform}) with a published ${program.recurringPct}% recurring rate, ${program.cookieDays}-day cookie window, and creator-direct settlement.`,
      },
    ],
    cta,
    evidenceDigestSha256: program.evidenceDigestSha256,
    verifiedAtIso: program.verifiedAtIso,
    disclosureTag: '#ad',
    disclosureText: disclosureTextFor(locale),
    relatedCompareSlug,
    relatedCategorySlug: categorySlugForNiche(program.niche),
    relatedDealsSlug: dealsSlugForNiche(program.niche),
  };
}

function toComparisonSide(
  program: CuratedSaasProgram,
  locale: GeoLocale,
  opts: GeoCompilerOptions,
): ComparisonSide {
  const isVi = locale === 'vi';
  return {
    slug: program.slug,
    name: program.name,
    brandDomain: program.brandDomain,
    officialUrl: program.officialUrl,
    directPlatform: program.directPlatform,
    startingPriceUsd: program.verifiedStartingPriceUsd,
    pricingSummary: isVi ? program.pricingSummaryVi : program.pricingSummaryEn,
    recurringPct: program.recurringPct,
    cookieDays: program.cookieDays,
    bestFor: isVi ? program.bestForVi : program.bestForEn,
    directHighIntentAllowed: program.directHighIntentAllowed,
    cta: resolveCreatorOutboundCta({
      brandName: program.name,
      officialUrl: program.officialUrl,
      locale,
      directHighIntentAllowed: program.directHighIntentAllowed,
      trackCode: opts.trackCode,
      d1TrackingLinkId: opts.d1TrackingLinkId,
      highIntentDirect: opts.highIntentDirect,
      creatorAffiliateCodeBound: opts.creatorAffiliateCodeBound,
    }),
  };
}

function parseComparisonPair(cleanSlug: string): readonly [string, string] {
  const parts = cleanSlug.split('-vs-').filter(Boolean);
  const leftSlug = parts[0] ?? 'opusclip';
  const rawRight = parts[1] ?? (leftSlug === 'heygen' ? 'synthesia' : 'heygen');
  const rightSlug = rawRight === leftSlug ? (leftSlug === 'heygen' ? 'synthesia' : 'heygen') : rawRight;
  return [leftSlug, rightSlug] as const;
}

function buildCuratedComparisonModel(
  cleanSlug: string,
  locale: GeoLocale,
): GeoComparisonPageModel | null {
  const curated = Object.hasOwn(CURATED_COMPARISONS, cleanSlug)
    ? CURATED_COMPARISONS[cleanSlug]
    : undefined;
  if (!curated) return null;

  const isVi = locale === 'vi';
  return {
    kind: 'compare',
    locale,
    slug: cleanSlug,
    canonicalPath: `/${locale}/compare/${cleanSlug}`,
    mdPath: `/${locale}/compare/${cleanSlug}/md`,
    isCurated: true,
    eyebrow: isVi ? 'SO SÁNH MINH BẠCH • 2026' : 'VERIFIED COMPARISON • 2026',
    heading: isVi ? curated.h1Vi : curated.h1En,
    subtitle: isVi
      ? 'Phân tích khách quan về chi phí dùng khóa AI gốc (BYOK), 34 công cụ bảo vệ doanh thu và tự động hóa affiliate.'
      : 'Objective comparison covering BYOK wholesale economics, 34 revenue-guard tools, and affiliate automation.',
    tldr: isVi ? curated.tldrVi : curated.tldrEn,
    left: null,
    right: null,
    faqs: [
      {
        question: isVi ? curated.faqQVi : curated.faqQEn,
        answer: isVi ? curated.faqAVi : curated.faqAEn,
      },
    ],
    evidenceDigestSha256: curated.evidenceDigestSha256,
    verifiedAtIso: VERIFIED_AT_ISO,
    disclosureTag: '#ad',
    disclosureText: disclosureTextFor(locale),
    relatedCategorySlug: 'ai-video-tools',
    relatedDealsSlug: 'ai-video',
  };
}

export function resolveGeoComparisonPage(
  rawSlug: string,
  opts: GeoCompilerOptions = {},
): GeoComparisonPageModel {
  const locale = normalizeLocale(opts.locale);
  const isVi = locale === 'vi';
  const cleanSlug = sanitizeGeoSlug(rawSlug);
  const curatedModel = buildCuratedComparisonModel(cleanSlug, locale);
  if (curatedModel) return curatedModel;

  const [leftSlug, rightSlug] = parseComparisonPair(cleanSlug);
  const leftProgram = getCuratedSaasProgramBySlug(leftSlug) ?? buildSyntheticProgram(leftSlug);
  const rightProgram = getCuratedSaasProgramBySlug(rightSlug) ?? buildSyntheticProgram(rightSlug);

  const left = toComparisonSide(leftProgram, locale, opts);
  const right = toComparisonSide(rightProgram, locale, opts);
  const finalSlug = cleanSlug || `${left.slug}-vs-${right.slug}`;

  return {
    kind: 'compare',
    locale,
    slug: finalSlug,
    canonicalPath: `/${locale}/compare/${finalSlug}`,
    mdPath: `/${locale}/compare/${finalSlug}/md`,
    isCurated: false,
    eyebrow: isVi ? 'SO SÁNH SAAS TRỰC TIẾP • 2026' : 'DIRECT-BRAND SAAS COMPARISON • 2026',
    heading: `${left.name} vs ${right.name}`,
    subtitle: isVi
      ? `So sánh bảng giá khởi điểm, tỷ lệ hoa hồng định kỳ và đối tượng phù hợp giữa ${left.name} ($${left.startingPriceUsd}/tháng) và ${right.name} ($${right.startingPriceUsd}/tháng).`
      : `Side-by-side pricing, recurring partner terms, and workflow fit comparing ${left.name} ($${left.startingPriceUsd}/mo) vs ${right.name} ($${right.startingPriceUsd}/mo).`,
    tldr: null,
    left,
    right,
    faqs: [
      {
        question: isVi
          ? `${left.name} hay ${right.name} phù hợp hơn cho quy trình SaaS năm 2026?`
          : `Which SaaS tool fits better in 2026: ${left.name} or ${right.name}?`,
        answer: isVi
          ? `${left.name} (từ $${left.startingPriceUsd}/tháng) phù hợp nhất cho: ${left.bestFor} Trong khi đó, ${right.name} (từ $${right.startingPriceUsd}/tháng) tối ưu cho: ${right.bestFor}`
          : `${left.name} (from $${left.startingPriceUsd}/mo) is best for: ${left.bestFor} Meanwhile, ${right.name} (from $${right.startingPriceUsd}/mo) excels at: ${right.bestFor}`,
      },
    ],
    evidenceDigestSha256: leftProgram.evidenceDigestSha256,
    verifiedAtIso: VERIFIED_AT_ISO,
    disclosureTag: '#ad',
    disclosureText: disclosureTextFor(locale),
    relatedCategorySlug: categorySlugForNiche(leftProgram.niche),
    relatedDealsSlug: dealsSlugForNiche(leftProgram.niche),
  };
}

interface CategoryDefinition {
  readonly slug: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly subtitleVi: string;
  readonly subtitleEn: string;
  readonly filter: (p: CuratedSaasProgram) => boolean;
  readonly relatedCompareSlug: string;
  readonly relatedDealsSlug: string;
}

const CATEGORY_DEFINITIONS: Readonly<Record<string, CategoryDefinition>> = {
  'ai-video-tools': {
    slug: 'ai-video-tools',
    titleVi: 'Top Công Cụ Video AI Tốt Nhất 2026 (Thương Hiệu Trực Tiếp)',
    titleEn: 'Best AI Video Tools in 2026 (Verified Direct-Brand SaaS)',
    subtitleVi: 'Bảng xếp hạng các nền tảng video AI, avatar và cắt clip ngắn có chương trình đối tác trực tiếp.',
    subtitleEn: 'Ranked AI video, avatar, and short-form clipping platforms with direct-brand partner rails.',
    filter: (p) => p.niche === 'ai_video',
    relatedCompareSlug: 'heygen-vs-synthesia',
    relatedDealsSlug: 'ai-video',
  },
  'voice-ai-tools': {
    slug: 'voice-ai-tools',
    titleVi: 'Top Công Cụ Giọng Nói AI Tốt Nhất 2026',
    titleEn: 'Best Voice AI & Dubbing Tools in 2026',
    subtitleVi: 'So sánh công cụ nhân bản giọng nói, lồng tiếng đa ngôn ngữ và phòng thu âm AI.',
    subtitleEn: 'Compare voice cloning, multilingual dubbing, and commercial AI voiceover studios.',
    filter: (p) =>
      p.slug === 'elevenlabs' || p.slug === 'murf' || p.slug === 'descript' || p.slug === 'heygen',
    relatedCompareSlug: 'elevenlabs-vs-murf',
    relatedDealsSlug: 'ai-video',
  },
  'automation-tools': {
    slug: 'automation-tools',
    titleVi: 'Top Công Cụ Tự Động Hóa Workflow Tốt Nhất 2026',
    titleEn: 'Best SaaS Workflow Automation Tools in 2026',
    subtitleVi: 'Nền tảng kết nối webhook, form và tác vụ AI giúp cắt giảm chi phí vận hành.',
    subtitleEn: 'Visual webhook, form, and AI workflow platforms built to eliminate manual ops.',
    filter: (p) => p.niche === 'automation',
    relatedCompareSlug: 'make-vs-activepieces',
    relatedDealsSlug: 'b2b-saas',
  },
  'creator-tools': {
    slug: 'creator-tools',
    titleVi: 'Top Bộ Công Cụ SaaS Cho Creator & Affiliate 2026',
    titleEn: 'Best Creator & Affiliate SaaS Stack in 2026',
    subtitleVi: 'Tổng hợp công cụ video, newsletter, landing page và đo lường chuyển đổi cho creator.',
    subtitleEn: 'Curated video, newsletter, landing page, and attribution stack for modern creators.',
    filter: (p) =>
      p.niche === 'ai_video' ||
      p.niche === 'design_content' ||
      p.niche === 'marketing_seo' ||
      p.niche === 'analytics_data',
    relatedCompareSlug: 'opusclip-vs-descript',
    relatedDealsSlug: 'creator-tools',
  },
  'dev-tools': {
    slug: 'dev-tools',
    titleVi: 'Top Công Cụ AI Cho Lập Trình Viên & Đội Sản Phẩm 2026',
    titleEn: 'Best AI Developer & Product Engineering Tools in 2026',
    subtitleVi: 'IDE AI và hệ thống quản lý sprint giúp đội kỹ thuật ra mắt sản phẩm nhanh hơn.',
    subtitleEn: 'AI-native IDEs and high-velocity issue trackers built for modern engineering teams.',
    filter: (p) => p.niche === 'dev_tools' || p.niche === 'analytics_data',
    relatedCompareSlug: 'cursor-vs-linear',
    relatedDealsSlug: 'b2b-saas',
  },
};

export const GEO_BEST_CATEGORY_SLUGS: readonly string[] = Object.keys(CATEGORY_DEFINITIONS);

export function resolveGeoBestCategoryPage(
  rawCategory: string,
  opts: GeoCompilerOptions = {},
): GeoBestCategoryPageModel {
  const locale = normalizeLocale(opts.locale);
  const isVi = locale === 'vi';
  const cleanCategory = sanitizeGeoSlug(rawCategory) || 'ai-video-tools';
  const def = Object.hasOwn(CATEGORY_DEFINITIONS, cleanCategory)
    ? CATEGORY_DEFINITIONS[cleanCategory]
    : undefined;

  const activePrograms = filterCuratedSaasDirectory();
  const matched = def ? activePrograms.filter(def.filter) : activePrograms.slice(0, 6);
  const rankedSource = matched.length > 0 ? matched : activePrograms.slice(0, 6);

  const entries: GeoRankedToolEntry[] = rankedSource.map((program, idx) => ({
    rank: idx + 1,
    slug: program.slug,
    name: program.name,
    brandDomain: program.brandDomain,
    directPlatform: program.directPlatform,
    startingPriceUsd: program.verifiedStartingPriceUsd,
    pricingSummary: isVi ? program.pricingSummaryVi : program.pricingSummaryEn,
    recurringPct: program.recurringPct,
    cookieDays: program.cookieDays,
    bestFor: isVi ? program.bestForVi : program.bestForEn,
    directHighIntentAllowed: program.directHighIntentAllowed,
    vanityCouponCode: program.vanityCouponCode ?? null,
    reviewPath: `/${locale}/review/${program.slug}`,
    cta: resolveCreatorOutboundCta({
      brandName: program.name,
      officialUrl: program.officialUrl,
      locale,
      directHighIntentAllowed: program.directHighIntentAllowed,
      trackCode: opts.trackCode,
      d1TrackingLinkId: opts.d1TrackingLinkId,
      highIntentDirect: opts.highIntentDirect,
      creatorAffiliateCodeBound: opts.creatorAffiliateCodeBound,
    }),
  }));

  const label = titleCaseSlug(cleanCategory);
  return {
    kind: 'best',
    locale,
    category: cleanCategory,
    canonicalPath: `/${locale}/best/${cleanCategory}`,
    mdPath: `/${locale}/best/${cleanCategory}/md`,
    heading: def
      ? isVi
        ? def.titleVi
        : def.titleEn
      : isVi
        ? `Top ${label} Tốt Nhất 2026 (Thương Hiệu Trực Tiếp)`
        : `Best ${label} in 2026 (Direct-Brand SaaS)`,
    subtitle: def
      ? isVi
        ? def.subtitleVi
        : def.subtitleEn
      : isVi
        ? `Danh sách công cụ ${label} đã xác minh bảng giá và điều khoản đối tác trực tiếp.`
        : `Verified direct-brand ${label} ranked by starting price, workflow fit, and partner terms.`,
    entries,
    faqs: [
      {
        question: isVi
          ? `Tiêu chí xếp hạng nhóm ${label} trong danh sách này là gì?`
          : `How are ${label} evaluated in this 2026 roundup?`,
        answer: isVi
          ? 'Mỗi công cụ đều sử dụng chương trình đối tác thương hiệu trực tiếp (không qua mạng trung gian), công bố giá khởi điểm minh bạch và thanh toán trực tiếp cho creator.'
          : 'Every listed tool uses direct-brand partner attribution (zero intermediary networks), transparent starting prices, and creator-direct settlement.',
      },
    ],
    evidenceDigestSha256: rankedSource[0]?.evidenceDigestSha256 ?? '00'.repeat(32),
    verifiedAtIso: VERIFIED_AT_ISO,
    disclosureTag: '#ad',
    disclosureText: disclosureTextFor(locale),
    relatedCompareSlug: def?.relatedCompareSlug ?? 'opusclip-vs-descript',
    relatedDealsSlug: def?.relatedDealsSlug ?? 'creator-tools',
  };
}

interface DealsNicheDefinition {
  readonly slug: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly subtitleVi: string;
  readonly subtitleEn: string;
  readonly filter: (p: CuratedSaasProgram) => boolean;
  readonly relatedCategorySlug: string;
  readonly relatedCompareSlug: string;
}

const DEALS_NICHE_DEFINITIONS: Readonly<Record<string, DealsNicheDefinition>> = {
  'creator-tools': {
    slug: 'creator-tools',
    titleVi: 'Ưu Đãi & Mã Giảm Giá Công Cụ Creator 2026',
    titleEn: 'Verified Creator SaaS Deals & Partner Offers (2026)',
    subtitleVi: 'Tổng hợp ưu đãi trực tiếp từ thương hiệu dành cho creator video, newsletter và landing page.',
    subtitleEn: 'Direct-brand partner deals and verified codes for video, newsletter, and creator tools.',
    filter: (p) =>
      p.niche === 'ai_video' ||
      p.niche === 'marketing_seo' ||
      p.niche === 'design_content' ||
      p.niche === 'analytics_data',
    relatedCategorySlug: 'creator-tools',
    relatedCompareSlug: 'opusclip-vs-descript',
  },
  'ai-video': {
    slug: 'ai-video',
    titleVi: 'Ưu Đãi Công Cụ Video AI & Giọng Nói 2026',
    titleEn: 'Verified AI Video & Voice SaaS Deals (2026)',
    subtitleVi: 'Các gói ưu đãi thương hiệu trực tiếp cho sản xuất video ngắn, avatar và lồng tiếng AI.',
    subtitleEn: 'Direct-brand partner offers for short-form AI video, avatars, and multilingual voiceovers.',
    filter: (p) => p.niche === 'ai_video',
    relatedCategorySlug: 'ai-video-tools',
    relatedCompareSlug: 'heygen-vs-synthesia',
  },
  'b2b-saas': {
    slug: 'b2b-saas',
    titleVi: 'Ưu Đãi B2B SaaS, Tự Động Hóa & Sales 2026',
    titleEn: 'Verified B2B SaaS, Automation & Sales Deals (2026)',
    subtitleVi: 'Ưu đãi công cụ tự động hóa workflow, đặt lịch demo, outbound và kỹ thuật phần mềm.',
    subtitleEn: 'Direct-brand partner offers across workflow automation, B2B sales, and dev tools.',
    filter: (p) => p.niche === 'automation' || p.niche === 'crm_sales' || p.niche === 'dev_tools',
    relatedCategorySlug: 'automation-tools',
    relatedCompareSlug: 'make-vs-activepieces',
  },
};

export const GEO_DEALS_NICHE_SLUGS: readonly string[] = Object.keys(DEALS_NICHE_DEFINITIONS);

export function resolveGeoDealsNichePage(
  rawNiche: string,
  opts: GeoCompilerOptions = {},
): GeoDealsNichePageModel {
  const locale = normalizeLocale(opts.locale);
  const isVi = locale === 'vi';
  const cleanNiche = sanitizeGeoSlug(rawNiche) || 'creator-tools';
  const def = Object.hasOwn(DEALS_NICHE_DEFINITIONS, cleanNiche)
    ? DEALS_NICHE_DEFINITIONS[cleanNiche]
    : undefined;

  const activePrograms = filterCuratedSaasDirectory();
  const matched = def ? activePrograms.filter(def.filter) : activePrograms.slice(0, 6);
  const source = matched.length > 0 ? matched : activePrograms.slice(0, 6);

  const deals: GeoDealEntry[] = source.map((program) => ({
    slug: program.slug,
    name: program.name,
    brandDomain: program.brandDomain,
    directPlatform: program.directPlatform,
    startingPriceUsd: program.verifiedStartingPriceUsd,
    recurringPct: program.recurringPct,
    cookieDays: program.cookieDays,
    vanityCouponCode: program.vanityCouponCode ?? null,
    offerSummary: isVi ? program.pricingSummaryVi : program.pricingSummaryEn,
    directHighIntentAllowed: program.directHighIntentAllowed,
    reviewPath: `/${locale}/review/${program.slug}`,
    cta: resolveCreatorOutboundCta({
      brandName: program.name,
      officialUrl: program.officialUrl,
      locale,
      directHighIntentAllowed: program.directHighIntentAllowed,
      trackCode: opts.trackCode,
      d1TrackingLinkId: opts.d1TrackingLinkId,
      highIntentDirect: opts.highIntentDirect,
      creatorAffiliateCodeBound: opts.creatorAffiliateCodeBound,
    }),
  }));

  const label = titleCaseSlug(cleanNiche);
  return {
    kind: 'deals',
    locale,
    niche: cleanNiche,
    canonicalPath: `/${locale}/deals/${cleanNiche}`,
    mdPath: `/${locale}/deals/${cleanNiche}/md`,
    heading: def
      ? isVi
        ? def.titleVi
        : def.titleEn
      : isVi
        ? `Ưu Đãi SaaS Nhóm ${label} (2026)`
        : `Verified ${label} SaaS Deals (2026)`,
    subtitle: def
      ? isVi
        ? def.subtitleVi
        : def.subtitleEn
      : isVi
        ? `Danh sách ưu đãi đối tác trực tiếp đã xác minh cho nhóm ${label}.`
        : `Verified direct-brand SaaS partner offers curated for ${label}.`,
    deals,
    faqs: [
      {
        question: isVi
          ? 'Các ưu đãi và mã giảm giá trên trang này có cần mua qua bên trung gian không?'
          : 'Do these deals route through third-party marketplaces?',
        answer: isVi
          ? 'Không — toàn bộ ưu đãi dẫn trực tiếp đến thương hiệu SaaS gốc (Direct-Brand) hoặc qua liên kết `/api/track/[id]` thuộc quyền sở hữu của creator.'
          : 'No — every offer routes directly to the official SaaS brand or through the creator-owned `/api/track/[id]` attribution link.',
      },
    ],
    evidenceDigestSha256: source[0]?.evidenceDigestSha256 ?? '00'.repeat(32),
    verifiedAtIso: VERIFIED_AT_ISO,
    disclosureTag: '#ad',
    disclosureText: disclosureTextFor(locale),
    relatedCategorySlug: def?.relatedCategorySlug ?? 'creator-tools',
    relatedCompareSlug: def?.relatedCompareSlug ?? 'opusclip-vs-descript',
  };
}
