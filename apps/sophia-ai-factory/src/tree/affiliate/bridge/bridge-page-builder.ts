/**
 * Bridge Page Builder
 *
 * Constructs high-converting, localized landing page metadata and copy
 * for TikTok, Reels, and YouTube Shorts bio-links.
 *
 * Layer: tree/affiliate/bridge (Domain Logic)
 * @module tree/affiliate/bridge/bridge-page-builder
 */

import type { BridgePageData, BuildBridgePageInput, BridgeNiche } from './bridge-page-types';
import {
  ZAI_MASTER_347_CATALOG,
  ZAI_VERIFIED_DEALS,
  toZaiRadarDealFromMasterItem,
  type ZaiRadarDeal,
} from '@/tree/affiliate/zai-radar';

const CREATOR_REF_CODE_RE = /^[A-Za-z0-9_-]{2,64}$/;
const RESERVED_PLATFORM_REF_CODES: ReadonlySet<string> = new Set([
  'sophia',
  'sophia_partner',
]);

function normalizeCatalogKey(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? ''
  );
}

function toBrandSlug(brandName: string): string {
  return brandName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Resolves a productId / geoSlug against ZAI_VERIFIED_DEALS first, then
 * ZAI_MASTER_347_CATALOG, matching slug, domain, base domain label, or brand slug.
 */
export function resolveZaiCatalogDeal(productId: string): ZaiRadarDeal | null {
  const key = normalizeCatalogKey(productId);
  if (!key) return null;

  const verifiedMatch = ZAI_VERIFIED_DEALS.find((deal) => {
    const cleanDomain = deal.domain.toLowerCase().replace(/^www\./, '');
    const domainBase = cleanDomain.split('.')[0] ?? '';
    return (
      deal.slug.toLowerCase() === key ||
      cleanDomain === key ||
      domainBase === key ||
      toBrandSlug(deal.brandName) === key
    );
  });
  if (verifiedMatch) return verifiedMatch;

  const masterMatch = ZAI_MASTER_347_CATALOG.find((item) => {
    const cleanDomain = item.domain.toLowerCase().replace(/^www\./, '');
    const domainBase = cleanDomain.split('.')[0] ?? '';
    return (
      item.slug.toLowerCase() === key ||
      cleanDomain === key ||
      domainBase === key ||
      toBrandSlug(item.brandName) === key
    );
  });
  return masterMatch ? toZaiRadarDealFromMasterItem(masterMatch) : null;
}

/**
 * Sanitizes an optional creator-owned affiliate ref/code query parameter.
 * Rejects reserved platform codes (`sophia`, `sophia_partner`) so Sophia
 * never hijacks creator attribution.
 */
export function sanitizeCreatorRefCode(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!CREATOR_REF_CODE_RE.test(trimmed)) return null;
  if (RESERVED_PLATFORM_REF_CODES.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

/**
 * Builds the outbound bridge destination URL using creator-owned attribution only.
 * Never injects `ref=sophia` when no valid creator ref/code is provided.
 */
export function buildBridgeDestinationUrl(
  destinationBase: string,
  clickId: string,
  rawCreatorRef?: string | null,
): string {
  const separator = destinationBase.includes('?') ? '&' : '?';
  const creatorRef = sanitizeCreatorRefCode(rawCreatorRef);
  if (creatorRef) {
    return `${destinationBase}${separator}ref=${encodeURIComponent(creatorRef)}&sub_id=${encodeURIComponent(clickId)}`;
  }
  return `${destinationBase}${separator}sub_id=${encodeURIComponent(clickId)}`;
}

const SAAS_TEMPLATES = {
  vi: {
    title: 'Công Cụ Tự Động Hóa AI Đột Phá - Ưu Đãi Độc Quyền',
    headline: 'Tự Động Hóa 80% Quy Trình Với Trợ Lý AI Chuyên Sâu',
    subheadline: 'Tiết kiệm 15+ giờ mỗi tuần. Dùng thử miễn phí & nhận ưu đãi giảm 20% khi đăng ký hôm nay.',
    bulletPoints: [
      'Tích hợp tức thì với workflow chỉ trong 2 phút',
      'Xử lý hàng nghìn tác vụ lặp lại mà không cần biết code',
      'Hỗ trợ kỹ thuật 24/7 và cam kết hoàn tiền trong 30 ngày',
    ],
    couponText: 'Giảm 20% cho gói thường niên',
    ctaLabel: 'Nhận Ưu Đãi & Dùng Thử Ngay',
  },
  en: {
    title: 'Breakthrough AI Automation Tool - Exclusive Partner Offer',
    headline: 'Automate 80% of Daily Operations with Next-Gen AI',
    subheadline: 'Save 15+ hours every week. Try free today with an exclusive 20% off annual plan discount.',
    bulletPoints: [
      'Instant plug-and-play setup in under 2 minutes',
      'Scale repetitive content & operations with zero coding',
      '24/7 dedicated support with a 30-day money-back guarantee',
    ],
    couponText: '20% OFF Annual Subscription',
    ctaLabel: 'Claim Exclusive Offer & Start Free',
  },
};

const CRYPTO_TEMPLATES = {
  vi: {
    title: 'Cổng Giao Dịch Thế Hệ Mới - Ưu Đãi Giảm 100% Phí',
    headline: 'Tối Ưu Hóa Lợi Nhuận Giao Dịch Với Khớp Lệnh Cực Nhanh',
    subheadline: 'Khám phá nền tảng chuẩn tổ chức. Nhận mã giảm 30% phí giao dịch trọn đời khi đăng ký.',
    bulletPoints: [
      'Khớp lệnh micro-giây với thanh khoản sâu hàng đầu thị trường',
      'Bảo chứng an toàn quỹ tài sản với bảo mật đa chữ ký MPC',
      'Đặc quyền tham gia các đợt phát hành token sớm',
    ],
    couponText: 'Hoàn 30% phí giao dịch trọn đời',
    ctaLabel: 'Mở Tài Khoản & Nhận Ưu Đãi',
  },
  en: {
    title: 'Institutional Grade Trading Venue - VIP Zero Fee Access',
    headline: 'Maximize Trading Yield with Sub-Millisecond Execution',
    subheadline: 'Experience institutional liquidity with lifetime 30% fee rebate for early partner signups.',
    bulletPoints: [
      'Sub-millisecond order matching engine with top-tier depth',
      'MPC institutional-grade cold storage asset protection',
      'Exclusive allocation to early ecosystem launches',
    ],
    couponText: '30% Lifetime Trading Fee Rebate',
    ctaLabel: 'Claim VIP Pass & Register Now',
  },
};

export interface BuildBridgePageCatalogOverrides {
  brandName?: string;
  recommendedVanityCoupon?: string;
}

export function buildBridgePageData(
  input: BuildBridgePageInput & BuildBridgePageCatalogOverrides,
): BridgePageData {
  const matchedDeal =
    input.brandName || input.recommendedVanityCoupon
      ? null
      : resolveZaiCatalogDeal(input.productId);
  const brandName = input.brandName ?? matchedDeal?.brandName ?? null;
  const dealCoupon =
    input.recommendedVanityCoupon ?? matchedDeal?.recommendedVanityCoupon ?? null;

  const isCrypto = !brandName && input.productId.toLowerCase().startsWith('crypto');
  const niche: BridgeNiche = isCrypto ? 'crypto' : 'saas';
  const locale = input.locale === 'en' ? 'en' : 'vi';
  const country = (input.country || 'VN').toUpperCase();
  const template = niche === 'crypto' ? CRYPTO_TEMPLATES[locale] : SAAS_TEMPLATES[locale];
  const couponCode = dealCoupon || (niche === 'crypto' ? 'SOPHIAVIP' : 'SOPHIA20');
  const title = brandName ? `${brandName} — ${template.title}` : template.title;

  return {
    productId: input.productId,
    niche,
    title,
    headline: template.headline,
    subheadline: template.subheadline,
    teaserVideoUrl: `/assets/videos/teaser-${niche}.mp4`,
    thumbnailUrl: `/assets/images/poster-${niche}.webp`,
    bulletPoints: template.bulletPoints,
    vanityCoupon: {
      code: couponCode,
      discountText: template.couponText,
      expiresInSeconds: 900,
    },
    destinationUrl: input.destinationUrl,
    ctaLabel: template.ctaLabel,
    locale,
    country,
  };
}
