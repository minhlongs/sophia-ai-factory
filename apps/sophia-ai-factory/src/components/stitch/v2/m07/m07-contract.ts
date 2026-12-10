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
      'Tin tức, hướng dẫn từng bước và mẹo tạo video AI hiệu quả dành cho chủ doanh nghiệp không chuyên kỹ thuật.',
      'News, step-by-step guides, and practical tips for building faceless AI video workflows without technical overhead.',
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
        icon: 'rocket_launch',
        tag: t('KHỞI ĐỘNG', 'ONBOARDING'),
        title: t('Quy Trình Tạo Video AI', 'AI Video Workflow'),
        description: t(
          'Thiết lập khóa BYOK và xuất bản video đầu tiên chỉ trong vài phút.',
          'Configure BYOK keys and publish your first AI video in minutes.',
        ),
        href: '/guide#byok-keys',
      },
      {
        id: 'telegram',
        icon: 'send',
        tag: 'TELEGRAM',
        title: t('Điều Khiển Qua Telegram', 'Telegram Operations'),
        description: t(
          'Tạo chiến dịch, kiểm tra tiến độ và nhận kết quả ngay trên điện thoại.',
          'Launch campaigns, check progress, and receive outputs from mobile.',
        ),
        href: '/guide#telegram',
      },
      {
        id: 'affiliate',
        icon: 'hub',
        tag: 'AFFILIATE',
        title: t('Chiến Lược Doanh Thu Affiliate', 'Affiliate Revenue Playbooks'),
        description: t(
          'Kết hợp nội dung YouTube faceless với các mạng lưới affiliate toàn cầu.',
          'Pair faceless YouTube channels with global affiliate networks.',
        ),
        href: '/affiliate',
      },
      {
        id: 'billing',
        icon: 'payments',
        tag: 'USDT & FAQ',
        title: t('Thanh Toán & Câu Hỏi Thường Gặp', 'Payments & FAQ'),
        description: t(
          'Hướng dẫn thanh toán USDT đơn giản và giải đáp thắc mắc cho chủ doanh nghiệp.',
          'Simple USDT payment walkthroughs and answers for business owners.',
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
