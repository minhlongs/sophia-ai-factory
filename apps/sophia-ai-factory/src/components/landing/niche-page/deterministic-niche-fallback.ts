import { NICHE_LABELS, type NicheSlug } from '@/seed/config/niche-list';
import type { PageContent } from './types';

/**
 * Deterministic Zero-COGS ($0.00) Bilingual Niche Landing Fallback.
 *
 * Guarantees all 102 `/[locale]/ai-video/[niche]` pages (51 niches x 2 locales)
 * render authentic, product-accurate copy even when D1 and KV caches miss —
 * without ever invoking OpenRouter on unauthenticated traffic.
 *
 * @module components/landing/niche-page/deterministic-niche-fallback
 */
export function buildDeterministicNicheFallback(
  niche: NicheSlug,
  isVi: boolean,
): PageContent {
  const label = NICHE_LABELS[niche];
  const displayName = isVi ? label.vi : label.en;
  const nicheLabel = `${label.en} / ${label.vi}`;

  if (isVi) {
    return {
      heroTitle: `AI Video Affiliate cho ${displayName} — Chỉ 1 Key FAL_KEY ($0/tháng)`,
      heroSub: `Tự động hóa video ngắn YouTube Shorts, TikTok & Instagram Reels cho ngách ${displayName} với kiến trúc 1-Key FAL_KEY ($10 Pay-As-You-Go), KOL AI 20/80 (~$0.33/video), ZAi Deal Radar và đối soát hoa hồng S2S USDT.`,
      features: [
        {
          icon: 'zap',
          title: '1-Key FAL_KEY · $0 Phí Cố Định Hàng Tháng',
          desc: `Nạp $10 Pay-As-You-Go trực tiếp trên fal.ai (BYOK AES-256-GCM) để sản xuất video affiliate ngách ${displayName} không lo phí SaaS $100+/tháng.`,
        },
        {
          icon: 'film',
          title: 'Công Thức KOL AI 20/80 (~$0.33/Video)',
          desc: `Kết hợp Kling Avatar v2 / OmniHuman v2 ở đoạn mở đầu 20% và B-Roll sắc nét 80% giúp giữ chân người xem ngách ${displayName} trên Shorts, TikTok và Reels.`,
        },
        {
          icon: 'chart',
          title: 'ZAi Deal Radar & Đối Soát S2S USDT',
          desc: `Tự động quét kèo affiliate hoa hồng cao cho ${displayName}, tạo bình luận ghim chuyển đổi cao và ghi nhận hoa hồng S2S thanh toán qua NOWPayments USDT.`,
        },
      ],
      faq: [
        {
          question: `Cần bao nhiêu vốn để chạy AI Video Affiliate ngách ${displayName}?`,
          answer: `Bạn chỉ cần 1 key FAL_KEY với $10 nạp Pay-As-You-Go ($0/tháng cố định). Mỗi video KOL AI 20/80 chỉ tốn khoảng $0.33 — đủ sản xuất ~30 video ngắn chất lượng cao cho ngách ${displayName}.`,
        },
        {
          question: 'Sophia AI Factory có cần kỹ năng lập trình hoặc quay dựng không?',
          answer: 'Không. Toàn bộ quy trình từ quét kèo ZAi Deal Radar, viết kịch bản, tạo video 20/80 đến duyệt bài qua @Sophia_Bbot đều không cần code và hoàn tất trong 1 màn hình Video Studio.',
        },
        {
          question: 'Hoa hồng affiliate được theo dõi và thanh toán như thế nào?',
          answer: 'Hệ thống gắn link đối soát S2S vào bình luận ghim cho từng video và tổng hợp hoa hồng minh bạch trên Dashboard, hỗ trợ thanh toán quốc tế tự động bằng USDT qua NOWPayments.',
        },
      ],
      nicheLabel,
    };
  }

  return {
    heroTitle: `AI Affiliate Video for ${displayName} — 1-Key FAL_KEY ($0/mo)`,
    heroSub: `Automate YouTube Shorts, TikTok, and Instagram Reels for ${displayName} with a single $10 Pay-As-You-Go FAL_KEY, 20/80 Chinese KOL AI renders (~$0.33/video), ZAi Deal Radar, and S2S USDT attribution.`,
    features: [
      {
        icon: 'zap',
        title: '1-Key FAL_KEY · $0 Monthly Subscription',
        desc: `Start with a single $10 Pay-As-You-Go fal.ai BYOK key (AES-256-GCM encrypted) to produce ${displayName} affiliate videos without bloated $100+/mo SaaS seats.`,
      },
      {
        icon: 'film',
        title: '20/80 Chinese KOL Pipeline (~$0.33/Video)',
        desc: `Blend Kling Avatar v2 / OmniHuman v2 hooks (20%) with high-retention B-Roll (80%) tailored for ${displayName} audiences across Shorts, TikTok, and Reels.`,
      },
      {
        icon: 'chart',
        title: 'ZAi Deal Radar & S2S USDT Attribution',
        desc: `Discover high-margin ${displayName} affiliate offers, generate pinned-comment CTAs, and track S2S conversions settled via NOWPayments USDT.`,
      },
    ],
    faq: [
      {
        question: `How much does it cost to launch AI affiliate videos for ${displayName}?`,
        answer: `You only need one $10 Pay-As-You-Go FAL_KEY ($0/mo platform lock-in). Each 20/80 KOL AI video costs roughly $0.33 — enough for ~30 short-form ${displayName} videos out of the gate.`,
      },
      {
        question: 'Do I need editing skills or multiple AI subscriptions?',
        answer: 'No. One FAL_KEY powers the end-to-end no-code workflow — from ZAi Deal Radar offer selection and scripting to 20/80 video rendering and @Sophia_Bbot approvals.',
      },
      {
        question: 'How are affiliate clicks and payouts tracked?',
        answer: 'Every video ships with S2S attribution links for pinned comments, synced to your Sophia Dashboard with automated USDT settlement via NOWPayments.',
      },
    ],
    nicheLabel,
  };
}
