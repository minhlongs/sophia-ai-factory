import type { BlogPost } from '@/app/[locale]/blog/blog-posts-data';

export type M07Locale = 'vi' | 'en';

export interface M07NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M07TopicCluster {
  id: string;
  icon: string;
  tag: string;
  title: string;
  description: string;
  href: string;
}

export interface M07Content {
  locale: M07Locale;
  brandTitle: string;
  brandSubtitle: string;
  eyebrowPrimary: string;
  eyebrowSecondary: string;
  heroTitleLead: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  studioLoginLabel: string;
  studioLoginHref: string;
  rssHref: string;
  navLinks: M07NavLink[];
  featuredEyebrow: string;
  featuredReadCta: string;
  topicsEyebrow: string;
  topicsHeading: string;
  topics: M07TopicCluster[];
  articlesEyebrow: string;
  articlesHeading: string;
  articlesSubheading: string;
  readArticleLabel: string;
  rssBandEyebrow: string;
  rssBandHeading: string;
  rssBandBody: string;
  rssBandPrimary: string;
  rssBandSecondary: string;
}

export interface M07GoldenViewProps {
  content: M07Content;
  posts: BlogPost[];
  onSwitchLocale: (next: M07Locale) => void;
  onToggleTheme: () => void;
}

export function formatBlogDate(dateStr: string, locale: M07Locale): string {
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return dateStr;
  }
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    dateStyle: 'medium',
  }).format(parsed);
}

function pickLocale<T>(locale: M07Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

export function buildM07Content(locale: M07Locale): M07Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: t('Tạp Chí Sản Xuất', 'Editorial Dispatch'),
    eyebrowPrimary: t('TẠP CHÍ & HƯỚNG DẪN', 'EDITORIAL & PLAYBOOKS'),
    eyebrowSecondary: t('CẬP NHẬT SẢN PHẨM', 'PRODUCT DISPATCHES'),
    heroTitleLead: t('Blog & Cẩm Nang — ', 'Blog & Field Guides — '),
    heroTitleAccent: t(
      'Chiến Lược Video AI Thực Chiến',
      'Practical AI Video Playbooks',
    ),
    heroSubtitle: t(
      'Phân tích kinh tế 1 Khóa $10 FAL_KEY + Thang Vốn Auto-Tier ($0.00→~$0.28→~$0.65 & V_BE), 9:16 Split-Screen 60/40, 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38% đến -55%), 12 ngôn ngữ bản địa, ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 hạ tầng Direct-Brand SaaS, không cần Shopify), Edge Coupon-Lock <4KB, 5-Gate Viral & Zero-Payout đối soát $ trực tiếp.',
      'Deep-dive dispatches on 1-Key $10 FAL_KEY + Auto-Tier Capital Ladder ($0.00→~$0.28→~$0.65 & V_BE), 9:16 Split-Screen 60/40, 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38% to -55%), 12 native languages, ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 Direct-Brand SaaS stacks, Zero Shopify Required), <4KB Edge Coupon-Lock, 5-Gate Viral & Zero-Payout Direct $ Reconciliation.',
    ),
    ctaPrimary: t('Đọc Bài Viết Mới Nhất', 'Browse All Articles'),
    ctaSecondary: t('Đăng Ký RSS Feed', 'Subscribe via RSS'),
    studioLoginLabel: t('Đăng nhập Studio', 'Studio Login'),
    studioLoginHref: '/login',
    rssHref: '/blog/feed.xml',
    navLinks: [
      { id: 'overview', label: t('Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: t('Tính năng', 'Features'), href: '/features' },
      { id: 'benchmarks', label: t('Hiệu suất', 'Benchmarks'), href: '/benchmarks' },
      { id: 'blog', label: 'Blog', href: '/blog', active: true },
      { id: 'guide', label: t('Tài liệu', 'Docs'), href: '/guide' },
    ],
    featuredEyebrow: t('BÀI VIẾT NỔI BẬT', 'FEATURED DISPATCH'),
    featuredReadCta: t('Đọc hướng dẫn đầy đủ', 'Read full guide'),
    topicsEyebrow: t('CHỦ ĐỀ TRỌNG TÂM', 'CORE TOPICS'),
    topicsHeading: t('4 Nhóm Kiến Thức Cốt Lõi', '4 Core Knowledge Tracks'),
    topics: [
      {
        id: 'onboarding',
        icon: 'radar',
        tag: '1-KEY $10 · ZAI SHIELD V3',
        title: t('1 Khóa $10 FAL_KEY, Auto-Tier & ZAi Safety Shield v3', '1-Key $10 FAL_KEY, Auto-Tier & ZAi Safety Shield v3'),
        description: t(
          'Thang Vốn $0.00→~$0.28→~$0.65 & V_BE + ZAi Safety Shield v3 quét 6 hạ tầng Direct-Brand SaaS (Bear/Base/Bull EV chống churn/refund/cookie, Brand Logo & Dismiss/Undo).',
          '$0.00→~$0.28→~$0.65 Auto-Tier & V_BE + ZAi Safety Shield v3 across 6 Direct-Brand SaaS stacks (Bear/Base/Bull EV churn/refund/cookie guard, Brand Logos & Dismiss/Undo).',
        ),
        href: '/guide#byok-keys',
      },
      {
        id: 'telegram',
        icon: 'movie',
        tag: '60/40 · 3-IN-1 MATRIX',
        title: t('Split-Screen 60/40, 16:9→9:16 Clipper & 12 Ngôn Ngữ', 'Split-Screen 60/40, 16:9→9:16 Clipper & 12 Languages'),
        description: t(
          'Demo 1.65x + Click Zoom 1.85x + Seam-Safe 4 từ + 5 khung chuyển đổi + 3-in-1 Matrix (-38%..-55%) & Geo-Traffic Radar 12 ngôn ngữ.',
          '1.65x Demo + 1.85x Click Zoom + Seam-Safe 4-Word Captions + 5 Archetypes + 3-in-1 Matrix (-38%..-55%) & 12-Language Geo-Traffic Radar.',
        ),
        href: '/guide#interactive-workbench',
      },
      {
        id: 'affiliate',
        icon: 'hub',
        tag: '5-GATE VIRAL · <4KB',
        title: t('5-Gate Viral, Edge Coupon-Lock & Dead-Hook', '5-Gate Viral, Edge Coupon-Lock & Dead-Hook'),
        description: t(
          'TikTok is_aigc, YouTube SyntheticMedia, IG share_to_feed, FTC #ad, +32m/+64m, Micro-Bridge <4KB (/api/track/[id]) & tự hạ Dead-Hook (≥30/0).',
          'TikTok is_aigc, YouTube SyntheticMedia, IG share_to_feed, Hook-First FTC #ad, +32m/+64m, <4KB /api/track/[id] & Dead-Hook (≥30/0).',
        ),
        href: '/affiliate',
      },
      {
        id: 'billing',
        icon: 'payments',
        tag: 'USD Billing & FAQ',
        title: t('Thanh Toán Apache-2.0 BYOC + ZAi MCP Key & FAQ', 'Apache-2.0 BYOC + ZAi MCP Key & Billing FAQ'),
        description: t(
          'Hướng dẫn thanh toán Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key toàn cầu tự động kích hoạt IPN và giải đáp kiến trúc 1-Key BYOK $0 phụ thu.',
          'Global Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key checkout with automated IPN activation and $0-markup 1-Key BYOK FAQ.',
        ),
        href: '/pricing#faq',
      },
    ],
    articlesEyebrow: t('THƯ VIỆN BÀI VIẾT', 'ARTICLE ARCHIVE'),
    articlesHeading: t('Tất Cả Bài Viết & Hướng Dẫn', 'All Articles & Field Guides'),
    articlesSubheading: t(
      'Chọn một bài viết bên dưới để mở hướng dẫn chi tiết tương ứng.',
      'Select any dispatch below to open its full walkthrough.',
    ),
    readArticleLabel: t('Đọc bài viết', 'Read article'),
    rssBandEyebrow: t('THEO DÕI CẬP NHẬT', 'STAY UPDATED'),
    rssBandHeading: t(
      'Theo Dõi Bài Viết Mới Qua RSS Hoặc Bắt Đầu Ngay Trong Studio',
      'Follow New Dispatches via RSS or Start Building in Studio',
    ),
    rssBandBody: t(
      'Kết nối RSS feed vào trình đọc tin của bạn để nhận hướng dẫn mới, hoặc đăng nhập Studio để áp dụng ngay vào chiến dịch video.',
      'Add our RSS feed to your reader for new playbooks, or open Sophia Studio to apply these workflows to your next campaign.',
    ),
    rssBandPrimary: t('Mở RSS Feed', 'Open RSS Feed'),
    rssBandSecondary: t('Xem Tài Liệu Hướng Dẫn', 'Explore Documentation'),
  };
}
