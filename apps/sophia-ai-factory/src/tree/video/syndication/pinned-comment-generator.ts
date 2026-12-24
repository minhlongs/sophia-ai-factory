/**
 * Pinned Comment Generator
 *
 * Generates conversion-focused pinned comments for YouTube Shorts, TikTok,
 * and Instagram Reels with built-in affiliate disclosures and vanity coupons.
 *
 * Layer: tree/video/syndication (Domain Reusable Logic)
 * @module tree/video/syndication/pinned-comment-generator
 */

import type { PinnedCommentSpec } from './niche-syndication-types';

export interface GeneratePinnedCommentInput {
  productName: string;
  trackedUrl: string;
  niche: 'saas_global' | 'crypto_global';
  vanityCoupon?: string | null;
  locale?: 'en' | 'vi';
}

const PINNED_COMMENT_TEMPLATES = {
  crypto_global: {
    en: {
      cta: (name: string) => `🎁 Claim exclusive bonus & fee discount on ${name}`,
      codeLabel: 'Promo Code',
      linkLabel: 'Access link',
      disclaimer: '\n⚠️ Disclaimer: Crypto trading involves risk. Not financial advice (FTC/MiCA).',
    },
    vi: {
      cta: (name: string) => `🎁 Nhận thưởng nạp và giảm phí độc quyền trên ${name}`,
      codeLabel: 'Mã giới thiệu',
      linkLabel: 'Link đăng ký',
      disclaimer: '\n⚠️ Lưu ý: Giao dịch Crypto có rủi ro. Không phải lời khuyên tài chính.',
    },
  },
  saas_global: {
    en: {
      cta: (name: string) => `🚀 Unlock ${name} exclusive free trial & discount`,
      codeLabel: 'Discount Code',
      linkLabel: 'Link here',
      disclaimer: '\nℹ️ Ad disclosure: We may earn a commission if you sign up via this link.',
    },
    vi: {
      cta: (name: string) => `🚀 Trải nghiệm ${name} với ưu đãi giảm giá độc quyền`,
      codeLabel: 'Mã giảm giá',
      linkLabel: 'Bấm vào đây',
      disclaimer: '\nℹ️ Minh bạch: Kênh có thể nhận hoa hồng nếu bạn đăng ký qua link này.',
    },
  },
} as const;

export function generatePinnedComment(input: GeneratePinnedCommentInput): PinnedCommentSpec {
  const { productName, trackedUrl, niche, vanityCoupon, locale = 'en' } = input;
  const nicheKey = niche === 'crypto_global' ? 'crypto_global' : 'saas_global';
  const localeKey = locale === 'en' ? 'en' : 'vi';
  const tpl = PINNED_COMMENT_TEMPLATES[nicheKey][localeKey];
  const cta = tpl.cta(productName);
  const codePart = vanityCoupon ? `\n🔑 ${tpl.codeLabel}: ${vanityCoupon}` : '';
  const linkPart = `👉 ${tpl.linkLabel}: ${trackedUrl}`;
  const text = `${cta}${codePart}\n${linkPart}${tpl.disclaimer}`;

  return {
    text,
    trackedUrl,
    hasDisclaimer: true,
    couponCode: vanityCoupon || undefined,
    callToAction: cta,
  };
}
