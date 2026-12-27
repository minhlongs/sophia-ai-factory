/**
 * ZAi Verified Global Direct-Brand SaaS Affiliate Index (24 Deals)
 *
 * Compact, zero-crawl-cost (<15ms) curated catalog of 24 verified 100% Direct-Brand
 * Global SaaS affiliate programs (`0` intermediary marketplaces) with rigorous
 * Bear/Base/Bull EV (churn + refund + attribution loss), 4-state tracking fingerprints,
 * Cookie-vs-Trial safety checks, break-even views, direct SaaS withdrawal portal URLs,
 * and bilingual 3-Angle Evidence Hook Packs.
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar/zai-verified-index
 */

import type {
  ZaiDirectBrandNetworkSlug,
  ZaiFingerprintState,
  ZaiRadarDeal,
} from './zai-radar-types';
import { buildEvidenceHookPack, computeRigorousDealEconomics } from './zai-economics-engine';

type DealTuple = readonly [
  slug: string,
  brandName: string,
  domain: string,
  programPath: string,
  recommendedLandingPath: string,
  network: ZaiDirectBrandNetworkSlug,
  fingerprintState: ZaiFingerprintState,
  commissionTerms: string,
  commissionRatePct: number,
  recurringMonths: number,
  productPriceUsd: number,
  cookieDays: number,
  freeTrialDays: number,
  recommendedVanityCoupon: string,
  hookAngleVi: string,
  hookAngleEn: string,
];

const SNAPSHOT_ISO = '2026-12-23T00:00:00.000Z';

const RAW_DEALS: readonly DealTuple[] = [
  ['sophia-ai-factory', 'Sophia AI Factory', 'aff.mekongmind.com', '/en/affiliate', '/en/pricing', 'direct', 'confirmed_active_integration', '30% recurring (12 months) + $499.90 MASTER USD', 30, 12, 199, 90, 0, 'SOPHIA30', 'Dựng trọn bộ 1 Video Dài 4K + 3 Shorts 4K có quay UI thật & kiểm định AI chỉ tốn ~$2.17 BYOK.', 'Ship a 4K 16:9 walkthrough + 3 awareness-locked 9:16 Shorts with live UI cursor proof for ~$2.17 BYOK.'],
  ['heygen', 'HeyGen', 'heygen.com', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '20% recurring (12 months)', 20, 12, 89, 60, 0, 'AVATAR20', 'Quay 30 video bán hàng không cần lộ mặt hay bật đèn studio.', 'Ship 30 multilingual talking-head videos a week without touching a camera.'],
  ['framer', 'Framer', 'framer.com', '/partners', '/templates', 'firstpromoter', 'confirmed_active_integration', '50% recurring (12 months)', 50, 12, 30, 90, 0, 'SITE50', 'Biến file Figma thành landing page tốc độ 100 điểm trong 10 phút.', 'Turn your design canvas into a live, high-converting SaaS site in 10 minutes.'],
  ['surferseo', 'Surfer SEO', 'surferseo.com', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '25% recurring (12 months)', 25, 12, 89, 60, 0, 'RANK25', 'Viết bài chuẩn SEO lên top Google mà không cần đoán mật độ từ khóa.', 'Optimize content for page-one rankings with real-time SERP scoring.'],
  ['jasper', 'Jasper', 'jasper.ai', '/partners', '/pricing', 'firstpromoter', 'confirmed_active_integration', '25% recurring (12 months)', 25, 12, 69, 45, 7, 'COPY25', 'Giữ đúng giọng thương hiệu cho 100 chiến dịch quảng cáo cùng lúc.', 'Keep every campaign on-brand across ads, emails, and landing pages.'],
  ['tella', 'Tella', 'tella.com', '/affiliate-program', '/pricing', 'rewardful', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 19, 60, 7, 'DEMO30', 'Quay demo sản phẩm đẹp như Apple keynote ngay trên trình duyệt.', 'Record crisp product demos with auto-zoom and clean layouts in your browser.'],
  ['tolt', 'Tolt', 'tolt.io', '/affiliates', '/pricing', 'tolt', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 49, 60, 14, 'TOLT30', 'Mở chương trình affiliate SaaS kết nối Stripe chỉ trong 15 phút.', 'Launch a Stripe-native SaaS affiliate program in 15 minutes flat.'],
  ['rewardful', 'Rewardful', 'rewardful.com', '/affiliates', '/pricing', 'rewardful', 'confirmed_active_integration', '25% recurring (12 months)', 25, 12, 49, 60, 14, 'REV25', 'Tự động tính hoa hồng recurring Stripe trực tiếp cho hàng trăm đối tác.', 'Automate Stripe recurring commissions directly without middleman networks.'],
  ['carrd', 'Carrd', 'carrd.co', '/docs', '/pricing', 'direct', 'currently_detected', '30% recurring (12 months)', 30, 12, 19, 60, 0, 'ONEPAGE30', 'Dựng trang bio-link bán hàng sạch đẹp chỉ tốn $19 mỗi năm.', 'Launch a fast single-page affiliate hub in minutes for $19 a year.'],
  ['submagic', 'Submagic', 'submagic.co', '/affiliates', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 39, 60, 0, 'SUB30', 'Tạo phụ đề động chuẩn viral TikTok và YouTube Shorts chỉ trong 2 phút.', 'Add dynamic retention captions and B-roll to short-form clips in 2 minutes.'],
  ['customgpt', 'CustomGPT.ai', 'customgpt.ai', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '20% recurring (24 months)', 20, 24, 99, 60, 0, 'CGPT20', 'Biến toàn bộ tài liệu doanh nghiệp thành trợ lý AI trả lời không bịa đặt.', 'Turn private company docs into a citation-backed AI assistant in minutes.'],
  ['writesonic', 'Writesonic', 'writesonic.com', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 49, 60, 0, 'SONIC30', 'Viết bài SEO và kịch bản quảng cáo dựa trên dữ liệu tìm kiếm thời gian thực.', 'Draft SEO articles and ad copy grounded in live search data in minutes.'],
  ['taplio', 'Taplio', 'taplio.com', '/affiliate', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 65, 60, 7, 'TAPLIO30', 'Xây thương hiệu cá nhân LinkedIn kéo khách B2B tự động mỗi tuần.', 'Grow a B2B LinkedIn pipeline with AI carousel scheduling and lead CRM.'],
  ['tweethunter', 'Tweet Hunter', 'tweethunter.io', '/affiliate', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 49, 60, 7, 'TWEET30', 'Tăng trưởng tài khoản X đều đặn với thư viện 2 triệu thread viral đã kiểm chứng.', 'Scale X growth with a library of 2M+ proven viral threads and auto-DMs.'],
  ['lemlist', 'lemlist', 'lemlist.com', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '25% recurring (12 months)', 25, 12, 69, 60, 14, 'LEM25', 'Gửi chuỗi cold email cá nhân hóa có tỷ lệ phản hồi gấp 3 lần cách cũ.', 'Book more B2B demos with personalized multichannel cold email sequences.'],
  ['senja', 'Senja', 'senja.io', '/affiliates', '/pricing', 'rewardful', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 29, 60, 0, 'SENJA30', 'Thu thập và nhúng Wall of Love đánh giá khách hàng tăng tỷ lệ chốt đơn ngay.', 'Collect and embed high-converting customer testimonial walls in 5 minutes.'],
  ['testimonial', 'Testimonial.to', 'testimonial.to', '/affiliates', '/pricing', 'rewardful', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 50, 60, 7, 'TESTI30', 'Xin video feedback khách hàng chỉ bằng 1 đường link không cần cài app.', 'Collect customer video testimonials with one shareable link and zero friction.'],
  ['koala', 'Koala AI', 'koala.sh', '/affiliates', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 49, 60, 0, 'KOALA30', 'Xuất bản bài blog chuẩn SEO dài 2.500 từ có trích dẫn thật chỉ trong 1 click.', 'Publish 2,500-word SERP-aware SEO articles in one click with live citations.'],
  ['pictory', 'Pictory', 'pictory.ai', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '50% recurring (12 months)', 50, 12, 47, 90, 14, 'PIC50', 'Biến bài blog và kịch bản chữ thành video ngắn hoàn chỉnh không cần biết dựng.', 'Turn blog posts and scripts into polished short-form videos automatically.'],
  ['castmagic', 'Castmagic', 'castmagic.io', '/affiliate-program', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 39, 60, 7, 'MAGIC30', 'Cắt 1 tập podcast thành 20 bài đăng, newsletter và kịch bản Shorts tức thì.', 'Repurpose one podcast episode into 20 clips, show notes, and social posts.'],
  ['sitegpt', 'SiteGPT', 'sitegpt.ai', '/affiliates', '/pricing', 'rewardful', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 49, 60, 0, 'SITEGPT30', 'Gắn chatbot AI học trực tiếp từ website hỗ trợ khách hàng 24/7 không tốn nhân sự.', 'Train a 24/7 AI support chatbot directly on your website pages in minutes.'],
  ['fliki', 'Fliki', 'fliki.ai', '/affiliate', '/pricing', 'rewardful', 'confirmed_active_integration', '30% recurring (12 months)', 30, 12, 28, 60, 0, 'FLIKI30', 'Biến kịch bản thành video có giọng đọc AI tự nhiên hơn 75 ngôn ngữ trong 3 phút.', 'Convert text scripts into narrated videos in 75+ languages in 3 minutes.'],
  ['ghost', 'Ghost', 'ghost.org', '/partners', '/pricing', 'direct', 'currently_detected', '30% recurring (12 months)', 30, 12, 31, 60, 14, 'GHOST30', 'Xây blog và bản tin trả phí độc lập không mất phí hoa hồng nền tảng.', 'Run an independent paid newsletter and publishing business with 0% platform cut.'],
  ['kinsta', 'Kinsta', 'kinsta.com', '/affiliates', '/pricing', 'direct', 'confirmed_active_integration', '10% recurring (24 months) + signup bonus', 10, 24, 70, 60, 0, 'KINSTA10', 'Hosting WordPress chạy trên Google Cloud giúp tải trang dưới 1 giây.', 'Managed cloud hosting on Google Cloud C2 machines with sub-second TTFB.'],
  ['headshotpro', 'HeadshotPro', 'headshotpro.com', '/affiliate', '/pricing', 'firstpromoter', 'confirmed_active_integration', '30% direct commission', 30, 1, 59, 60, 0, 'HEAD30', 'Chụp 100 ảnh chân dung doanh nhân chuẩn studio bằng AI không cần ra tiệm.', 'Generate 100 studio-quality corporate headshots from selfies in 2 hours.'],
];

function buildVerifiedDeal(tuple: DealTuple): ZaiRadarDeal {
  const [
    slug,
    brandName,
    domain,
    programPath,
    recommendedLandingPath,
    network,
    fingerprintState,
    commissionTerms,
    commissionRatePct,
    recurringMonths,
    productPriceUsd,
    cookieDays,
    freeTrialDays,
    recommendedVanityCoupon,
    hookAngleVi,
    hookAngleEn,
  ] = tuple;

  const economics = computeRigorousDealEconomics({
    network,
    fingerprintState,
    commissionRatePct,
    recurringMonths,
    isRecurring: recurringMonths > 1,
    productPriceUsd,
    cookieDays,
    freeTrialDays,
    termsEstimated: false,
  });

  const hookPack = buildEvidenceHookPack({
    brandName,
    productPriceUsd,
    commissionRatePct,
    freeTrialDays,
    recommendedVanityCoupon,
  });

  const productUrl = `https://${domain}`;
  const programUrl = programPath === '/' ? productUrl : `https://${domain}${programPath}`;

  return {
    slug,
    brandName,
    domain,
    productUrl,
    programUrl,
    network,
    fingerprintState,
    commissionTerms,
    commissionRatePct,
    recurringMonths,
    productPriceUsd,
    estimatedCommissionUsd: economics.estimatedCommissionUsd,
    cookieDays,
    freeTrialDays,
    evBearUsd: economics.evBearUsd,
    evBaseUsd: economics.evBaseUsd,
    evBullUsd: economics.evBullUsd,
    weightedScore: economics.weightedScore,
    decision: economics.decision,
    hardRejectReason: economics.hardRejectReason,
    evidenceUrl: programUrl,
    evidenceCapturedAtIso: SNAPSHOT_ISO,
    recommendedVanityCoupon,
    hookAngleVi,
    hookAngleEn,
    termsEstimated: false,
    recommendedLandingPath,
    breakEvenViews4Beat: economics.breakEvenViews4Beat,
    recommendedProbeTier: economics.recommendedProbeTier,
    hookPack,
    settlementModel: 'brand_direct_to_creator',
    payoutCustodyMode: 'reconciliation_only_self_withdraw_on_saas',
    directWithdrawalPortalUrl: programUrl,
  };
}

export const ZAI_VERIFIED_DEALS: readonly ZaiRadarDeal[] = RAW_DEALS.map(buildVerifiedDeal);

export function findVerifiedZaiDeal(slugOrDomain: string): ZaiRadarDeal | undefined {
  const needle = slugOrDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] ?? '';
  if (!needle) return undefined;
  return ZAI_VERIFIED_DEALS.find(
    (deal) => deal.slug === needle || deal.domain.replace(/^www\./, '') === needle,
  );
}
