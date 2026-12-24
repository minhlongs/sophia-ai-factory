/**
 * Sophia Cloud Marketing Execution — Dual-Read GEO SEO Pack Compiler
 *
 * Compiles Direct-Brand SaaS metadata and verified evidence hashes into
 * 4 Dual-Read GEO hub routes (HTML + /md), deterministic Schema.org JSON-LD
 * (SoftwareApplication, FAQPage, BreadcrumbList — omitting price when unknown),
 * above-the-fold FTC disclosure, and <4KB Coupon-Lock Bridge CTA contract.
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/marketing-execution/compile-geo-seo-pack
 */

import { SOPHIA_BASE_URL } from '@/seed/aeo/ground-truth-catalog';
import {
  resolveGeoReviewPage,
  sanitizeGeoSlug,
  serializeJsonLdSafe,
} from '@/tree/affiliate/geo-landing';
import type { McpToolCallContext } from '../mcp-protocol-types';
import type { ToolExecutionResult } from '../mcp-tool-handlers';
import {
  CompileGeoSeoPackInputSchema,
  detectBannedHypePhrase,
  validateDirectBrandNetwork,
} from './marketing-execution-schemas';

function defaultDisclosureText(locale: 'vi' | 'en', brandName: string): string {
  if (locale === 'vi') {
    return `#ad Công bố Affiliate (FTC): Trang đánh giá ${brandName} chứa liên kết đối tác trực tiếp từ thương hiệu SaaS. Bạn không trả thêm chi phí nào khi đăng ký qua liên kết này.`;
  }
  return `#ad Affiliate Disclosure (FTC): This ${brandName} review page contains direct-brand SaaS partner links. You pay zero extra cost when subscribing through these links.`;
}

function pickCopy(isVi: boolean, vi: string, en: string): string {
  return isVi ? vi : en;
}

function buildTrialFaqAnswer(brandName: string, freeTrialDays: number, isVi: boolean): string {
  if (freeTrialDays > 0) {
    return pickCopy(
      isVi,
      `${brandName} hỗ trợ dùng thử miễn phí ${freeTrialDays} ngày theo tài liệu đã xác thực.`,
      `${brandName} provides a verified ${freeTrialDays}-day free trial.`,
    );
  }
  return pickCopy(
    isVi,
    `Theo tài liệu đã xác thực hiện tại, ${brandName} không áp dụng gói dùng thử miễn phí theo ngày.`,
    `Based on verified documentation, ${brandName} does not currently list a day-based free trial.`,
  );
}

function buildFaqEntries(params: {
  readonly brandName: string;
  readonly locale: 'vi' | 'en';
  readonly evidenceSha256: string;
  readonly vanityCoupon?: string;
  readonly freeTrialDays?: number;
  readonly commissionTerms?: string;
}): readonly { readonly question: string; readonly answer: string }[] {
  const { brandName, locale, evidenceSha256, vanityCoupon, freeTrialDays, commissionTerms } = params;
  const shortHash = evidenceSha256.slice(0, 12);
  const isVi = locale === 'vi';

  const faqs: { readonly question: string; readonly answer: string }[] = [
    {
      question: pickCopy(
        isVi,
        `${brandName} có phải chương trình đối tác trực tiếp từ thương hiệu không?`,
        `Is ${brandName} a direct-brand SaaS partner program?`,
      ),
      answer: pickCopy(
        isVi,
        `Có. Thông tin đánh giá ${brandName} được xác thực từ nguồn chính thức (bằng chứng SHA-256: ${shortHash}) với mô hình đối soát trực tiếp, không qua sàn trung gian.`,
        `Yes. This ${brandName} profile is grounded in verified official documentation (evidence SHA-256: ${shortHash}) under a direct-brand partner model without intermediary marketplaces.`,
      ),
    },
  ];

  if (freeTrialDays !== undefined) {
    faqs.push({
      question: pickCopy(
        isVi,
        `${brandName} có gói dùng thử miễn phí không?`,
        `Does ${brandName} offer a free trial?`,
      ),
      answer: buildTrialFaqAnswer(brandName, freeTrialDays, isVi),
    });
  }

  if (vanityCoupon) {
    faqs.push({
      question: pickCopy(
        isVi,
        `Làm sao áp dụng mã ưu đãi ${vanityCoupon} cho ${brandName}?`,
        `How do I apply partner code ${vanityCoupon} for ${brandName}?`,
      ),
      answer: pickCopy(
        isVi,
        `Sao chép mã ${vanityCoupon} tại thẻ Coupon-Lock Bridge (<4KB) và nhập trực tiếp trên trang thanh toán chính thức của ${brandName}.`,
        `Copy partner code ${vanityCoupon} from the <4KB Coupon-Lock Bridge card and enter it on ${brandName}'s official checkout page.`,
      ),
    });
  }

  if (commissionTerms) {
    faqs.push({
      question: pickCopy(
        isVi,
        `Điều khoản đối tác của ${brandName} là gì?`,
        `What are ${brandName}'s verified partner terms?`,
      ),
      answer: pickCopy(
        isVi,
        `Điều khoản đối tác đã xác thực: ${commissionTerms}. Creator tự rút 100% hoa hồng trực tiếp tại cổng đối tác của ${brandName}.`,
        `Verified partner terms: ${commissionTerms}. Creators self-withdraw 100% of commissions directly from ${brandName}'s partner portal.`,
      ),
    });
  }

  return faqs;
}

function validateGeoPackHypeGuards(params: {
  readonly brandName: string;
  readonly commissionTerms?: string;
  readonly disclosureText?: string;
}): string | null {
  for (const [field, value] of [
    ['brandName', params.brandName],
    ['commissionTerms', params.commissionTerms],
    ['disclosureText', params.disclosureText],
  ] as const) {
    if (!value) continue;
    const hype = detectBannedHypePhrase(value);
    if (hype) {
      return `Rejected manipulative hype phrase "${hype}" inside ${field}.`;
    }
  }
  return null;
}

export function handleCompileGeoSeoPack(
  rawArgs: unknown,
  ctx: McpToolCallContext,
): ToolExecutionResult {
  const parsed = CompileGeoSeoPackInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid GEO SEO pack parameters',
    };
  }

  const {
    brandName,
    dealSlug,
    productUrl,
    network,
    locale,
    vanityCoupon,
    entryMonthlyPriceUsd,
    freeTrialDays,
    commissionTerms,
    evidenceSha256,
    disclosureText,
  } = parsed.data;

  const networkCheck = validateDirectBrandNetwork(network);
  if (!networkCheck.ok) {
    return { ok: false, code: 'INVALID_PARAMS', message: networkCheck.message };
  }

  const hypeError = validateGeoPackHypeGuards({ brandName, commissionTerms, disclosureText });
  if (hypeError) {
    return { ok: false, code: 'INVALID_PARAMS', message: hypeError };
  }

  const geoSlug = sanitizeGeoSlug(dealSlug ?? '') || sanitizeGeoSlug(brandName) || 'saas-offer';
  const reviewPage = resolveGeoReviewPage(geoSlug, { locale });
  const compareSlug = reviewPage.relatedCompareSlug;
  const bestCategorySlug = reviewPage.relatedCategorySlug;
  const dealsNicheSlug = reviewPage.relatedDealsSlug;

  const dualReadRoutes = [
    {
      routeType: 'review' as const,
      canonicalPath: `/${locale}/review/${geoSlug}`,
      markdownPath: `/${locale}/review/${geoSlug}/md`,
      htmlUrl: `${SOPHIA_BASE_URL}/${locale}/review/${geoSlug}`,
      markdownUrl: `${SOPHIA_BASE_URL}/${locale}/review/${geoSlug}/md`,
    },
    {
      routeType: 'compare' as const,
      canonicalPath: `/${locale}/compare/${compareSlug}`,
      markdownPath: `/${locale}/compare/${compareSlug}/md`,
      htmlUrl: `${SOPHIA_BASE_URL}/${locale}/compare/${compareSlug}`,
      markdownUrl: `${SOPHIA_BASE_URL}/${locale}/compare/${compareSlug}/md`,
    },
    {
      routeType: 'best' as const,
      canonicalPath: `/${locale}/best/${bestCategorySlug}`,
      markdownPath: `/${locale}/best/${bestCategorySlug}/md`,
      htmlUrl: `${SOPHIA_BASE_URL}/${locale}/best/${bestCategorySlug}`,
      markdownUrl: `${SOPHIA_BASE_URL}/${locale}/best/${bestCategorySlug}/md`,
    },
    {
      routeType: 'deals' as const,
      canonicalPath: `/${locale}/deals/${dealsNicheSlug}`,
      markdownPath: `/${locale}/deals/${dealsNicheSlug}/md`,
      htmlUrl: `${SOPHIA_BASE_URL}/${locale}/deals/${dealsNicheSlug}`,
      markdownUrl: `${SOPHIA_BASE_URL}/${locale}/deals/${dealsNicheSlug}/md`,
    },
  ];

  const reviewHtmlUrl = dualReadRoutes[0].htmlUrl;
  const softwareApplicationNode: Record<string, unknown> = {
    '@type': 'SoftwareApplication',
    name: brandName,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: reviewHtmlUrl,
    sameAs: productUrl,
  };

  if (entryMonthlyPriceUsd !== undefined) {
    softwareApplicationNode.offers = {
      '@type': 'Offer',
      price: entryMonthlyPriceUsd,
      priceCurrency: 'USD',
      url: productUrl,
    };
  }

  const faqs = buildFaqEntries({
    brandName,
    locale,
    evidenceSha256,
    vanityCoupon,
    freeTrialDays,
    commissionTerms,
  });

  const faqPageNode: Record<string, unknown> = {
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  const breadcrumbListNode: Record<string, unknown> = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: locale === 'vi' ? 'Trang chủ' : 'Home',
        item: `${SOPHIA_BASE_URL}/${locale}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: locale === 'vi' ? 'Đánh giá SaaS' : 'SaaS Reviews',
        item: `${SOPHIA_BASE_URL}/${locale}/best/${bestCategorySlug}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: brandName,
        item: reviewHtmlUrl,
      },
    ],
  };

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@graph': [softwareApplicationNode, faqPageNode, breadcrumbListNode],
  };

  const resolvedDisclosure = disclosureText ?? defaultDisclosureText(locale, brandName);
  const couponQuery = vanityCoupon ? `?coupon=${encodeURIComponent(vanityCoupon)}` : '';

  return {
    ok: true,
    data: {
      ownerId: ctx.ownerId,
      brandName,
      brandSlug: geoSlug,
      productUrl,
      network: networkCheck.network,
      locale,
      evidenceSha256,
      settlementModel: 'brand_direct_to_creator' as const,
      payoutHandledBySophia: false as const,
      zeroShopifyDependency: true as const,
      dualReadRoutes,
      jsonLd,
      serializedJsonLd: serializeJsonLdSafe(jsonLd),
      disclosure: {
        position: 'above_the_fold' as const,
        ftcCompliant: true as const,
        text: resolvedDisclosure,
      },
      couponBridgeCta: {
        maxPayloadBytes: 4096 as const,
        zeroShopifyDependency: true as const,
        vanityCoupon: vanityCoupon ?? null,
        bridgeUrl: `${SOPHIA_BASE_URL}/api/track/${geoSlug}${couponQuery}`,
        ctaLabel:
          locale === 'vi'
            ? vanityCoupon
              ? `Sao chép mã ${vanityCoupon} & mở ${brandName}`
              : `Mở trang đối tác chính thức ${brandName}`
            : vanityCoupon
              ? `Copy code ${vanityCoupon} & open ${brandName}`
              : `Open official ${brandName} partner offer`,
      },
    },
  };
}
