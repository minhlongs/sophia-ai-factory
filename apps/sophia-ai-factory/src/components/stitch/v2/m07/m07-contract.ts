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

export function buildM07Content(locale: M07Locale): M07Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: isVi ? 'Tạp Chí Sản Xuất' : 'Editorial Dispatch',
    eyebrowPrimary: isVi ? 'TẠP CHÍ & HƯỚNG DẪN' : 'EDITORIAL & PLAYBOOKS',
    eyebrowSecondary: isVi ? 'CẬP NHẬT SẢN PHẨM' : 'PRODUCT DISPATCHES',
    heroTitleLead: isVi ? 'Blog & Cẩm Nang — ' : 'Blog & Field Guides — ',
    heroTitleAccent: isVi
      ? 'Chiến Lược Video AI Thực Chiến'
      : 'Practical AI Video Playbooks',
    heroSubtitle: isVi
      ? 'Tin tức, hướng dẫn từng bước và mẹo tạo video AI hiệu quả dành cho chủ doanh nghiệp không chuyên kỹ thuật.'
      : 'News, step-by-step guides, and practical tips for building faceless AI video workflows without technical overhead.',
    ctaPrimary: isVi ? 'Đọc Bài Viết Mới Nhất' : 'Browse All Articles',
    ctaSecondary: isVi ? 'Đăng Ký RSS Feed' : 'Subscribe via RSS',
    studioLoginLabel: isVi ? 'Đăng nhập Studio' : 'Studio Login',
    studioLoginHref: '/login',
    rssHref: '/blog/feed.xml',
    navLinks: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', href: '/' },
      { id: 'features', label: isVi ? 'Tính năng' : 'Features', href: '/features' },
      { id: 'benchmarks', label: isVi ? 'Hiệu suất' : 'Benchmarks', href: '/benchmarks' },
      { id: 'blog', label: 'Blog', href: '/blog', active: true },
      { id: 'guide', label: isVi ? 'Tài liệu' : 'Docs', href: '/guide' },
    ],
    featuredEyebrow: isVi ? 'BÀI VIẾT NỔI BẬT' : 'FEATURED DISPATCH',
    featuredReadCta: isVi ? 'Đọc hướng dẫn đầy đủ' : 'Read full guide',
    topicsEyebrow: isVi ? 'CHỦ ĐỀ TRỌNG TÂM' : 'CORE TOPICS',
    topicsHeading: isVi ? '4 Nhóm Kiến Thức Cốt Lõi' : '4 Core Knowledge Tracks',
    topics: [
      {
        id: 'onboarding',
        icon: 'rocket_launch',
        tag: isVi ? 'KHỞI ĐỘNG' : 'ONBOARDING',
        title: isVi ? 'Quy Trình Tạo Video AI' : 'AI Video Workflow',
        description: isVi
          ? 'Thiết lập khóa BYOK và xuất bản video đầu tiên chỉ trong vài phút.'
          : 'Configure BYOK keys and publish your first AI video in minutes.',
        href: '/guide#byok-keys',
      },
      {
        id: 'telegram',
        icon: 'send',
        tag: 'TELEGRAM',
        title: isVi ? 'Điều Khiển Qua Telegram' : 'Telegram Operations',
        description: isVi
          ? 'Tạo chiến dịch, kiểm tra tiến độ và nhận kết quả ngay trên điện thoại.'
          : 'Launch campaigns, check progress, and receive outputs from mobile.',
        href: '/guide#telegram',
      },
      {
        id: 'affiliate',
        icon: 'hub',
        tag: 'AFFILIATE',
        title: isVi ? 'Chiến Lược Doanh Thu Affiliate' : 'Affiliate Revenue Playbooks',
        description: isVi
          ? 'Kết hợp nội dung YouTube faceless với các mạng lưới affiliate toàn cầu.'
          : 'Pair faceless YouTube channels with global affiliate networks.',
        href: '/affiliate',
      },
      {
        id: 'billing',
        icon: 'payments',
        tag: 'USDT & FAQ',
        title: isVi ? 'Thanh Toán & Câu Hỏi Thường Gặp' : 'Payments & FAQ',
        description: isVi
          ? 'Hướng dẫn thanh toán USDT đơn giản và giải đáp thắc mắc cho chủ doanh nghiệp.'
          : 'Simple USDT payment walkthroughs and answers for business owners.',
        href: '/pricing#faq',
      },
    ],
    articlesEyebrow: isVi ? 'THƯ VIỆN BÀI VIẾT' : 'ARTICLE ARCHIVE',
    articlesHeading: isVi ? 'Tất Cả Bài Viết & Hướng Dẫn' : 'All Articles & Field Guides',
    articlesSubheading: isVi
      ? 'Chọn một bài viết bên dưới để mở hướng dẫn chi tiết tương ứng.'
      : 'Select any dispatch below to open its full walkthrough.',
    readArticleLabel: isVi ? 'Đọc bài viết' : 'Read article',
    rssBandEyebrow: isVi ? 'THEO DÕI CẬP NHẬT' : 'STAY UPDATED',
    rssBandHeading: isVi
      ? 'Theo Dõi Bài Viết Mới Qua RSS Hoặc Bắt Đầu Ngay Trong Studio'
      : 'Follow New Dispatches via RSS or Start Building in Studio',
    rssBandBody: isVi
      ? 'Kết nối RSS feed vào trình đọc tin của bạn để nhận hướng dẫn mới, hoặc đăng nhập Studio để áp dụng ngay vào chiến dịch video.'
      : 'Add our RSS feed to your reader for new playbooks, or open Sophia Studio to apply these workflows to your next campaign.',
    rssBandPrimary: isVi ? 'Mở RSS Feed' : 'Open RSS Feed',
    rssBandSecondary: isVi ? 'Xem Tài Liệu Hướng Dẫn' : 'Explore Documentation',
  };
}
