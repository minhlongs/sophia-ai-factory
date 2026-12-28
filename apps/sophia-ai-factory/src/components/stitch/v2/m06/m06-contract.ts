import type {
  BenchmarkItem,
  ProviderComparison,
} from '@/app/[locale]/benchmarks/components/types';

export type M06Locale = 'vi' | 'en';

export interface M06NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M06EndpointCard {
  method: string;
  path: string;
  title: string;
  description: string;
  href: string;
}

export interface M06Content {
  locale: M06Locale;
  brandTitle: string;
  brandSubtitle: string;
  eyebrowPrimary: string;
  eyebrowSecondary: string;
  heroTitleLead: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  ctaPrimary: string;
  ctaSecondary: string;
  studioLoginHref: string;
  githubDemoUrl: string;
  navLinks: M06NavLink[];
  metricsEyebrow: string;
  metricsHeading: string;
  metricsSubheading: string;
  providersEyebrow: string;
  providersHeading: string;
  architectureEyebrow: string;
  architectureHeading: string;
  endpointsEyebrow: string;
  endpointsHeading: string;
  endpoints: M06EndpointCard[];
  auditCtaHeading: string;
  auditCtaBody: string;
  auditCtaPrimary: string;
  auditCtaSecondary: string;
}

export interface M06GoldenViewProps {
  content: M06Content;
  benchmarks: BenchmarkItem[];
  providers: ProviderComparison[];
  onSwitchLocale: (next: M06Locale) => void;
  onToggleTheme: () => void;
}

const GITHUB_DEMO_URL =
  'https://github.com/minhlongs/sophia-github-webhook-security-demo';

function pickLocale<T>(locale: M06Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

export function buildM06Content(locale: M06Locale): M06Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: t('BYOK Tự chủ', 'Governed BYOK'),
    eyebrowPrimary: t('BẰNG CHỨNG KỸ THUẬT', 'VERIFIABLE BENCHMARKS'),
    eyebrowSecondary: t('CHỈ SỐ NỀN TẢNG', 'PLATFORM METRICS'),
    heroTitleLead: t('Benchmark Hiệu Suất — ', 'Performance Benchmarks — '),
    heroTitleAccent: t(
      'Đo Lường Thực Tế & Minh Bạch',
      'Measured Reliability & Transparency',
    ),
    heroSubtitle: t(
      'Đo lường minh bạch cho kiến trúc 1 Khóa $10 FAL_KEY + Thang Vốn Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) + ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 hạ tầng Direct-Brand SaaS) (NO_FAKE_REVENUE = TRUE): ma trận 3-in-1 Shared-Body giảm -38% đến -55% BYOK, Edge Coupon-Lock <4KB (/api/track/[id]), 60fps WebCodecs ($0 GPU) & 0 byte media trên Sophia.',
      'Transparent, engineering-verified metrics for 1-Key $10 FAL_KEY + Auto-Tier Capital Ladder ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) + ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 Direct-Brand SaaS stacks) (NO_FAKE_REVENUE = TRUE): 3-in-1 Shared-Body Matrix (-38% to -55% BYOK), <4KB Edge Coupon-Lock (/api/track/[id]), 60fps WebCodecs ($0 GPU) & 0 bytes Sophia media proxy COGS.',
    ),
    ctaPrimary: t('Xem Kho Mã Bảo Mật GitHub', 'View GitHub Security Demo'),
    ctaSecondary: t('Đăng nhập Studio', 'Studio Login'),
    studioLoginHref: '/login',
    githubDemoUrl: GITHUB_DEMO_URL,
    navLinks: [
      { id: 'overview', label: t('Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: t('Tính năng', 'Features'), href: '/features' },
      {
        id: 'benchmarks',
        label: t('Hiệu suất', 'Benchmarks'),
        href: '/benchmarks',
        active: true,
      },
      { id: 'pricing', label: t('Bảng giá', 'Pricing'), href: '/pricing' },
      { id: 'guide', label: t('Tài liệu', 'Docs'), href: '/guide' },
    ],
    metricsEyebrow: t('ĐƠN GIÁ AUTO-TIER & 3-IN-1 MATRIX', 'AUTO-TIER & 3-IN-1 MATRIX UNIT ECONOMICS'),
    metricsHeading: t('6 Chỉ Số Đơn Giá & Hiệu Suất Cốt Lõi', '6 Core Unit-Cost & Architecture Benchmarks'),
    metricsSubheading: t(
      'Phương pháp đo minh bạch (NO_FAKE_REVENUE = TRUE): công bố đơn giá gốc Auto-Tier ($0.00→~$0.28→~$0.65 & V_BE), độ trễ Edge Coupon-Lock <4KB, 12 ngôn ngữ bản địa và kết quả kiểm thử tự động.',
      'Honest methodology (NO_FAKE_REVENUE = TRUE): publishes wholesale Auto-Tier rates ($0.00→~$0.28→~$0.65 & V_BE), <4KB Edge Coupon-Lock latency, 12-locale pipeline throughput, and automated test-suite health.',
    ),
    providersEyebrow: t('CHẠY CHUNG 1 KHÓA FAL_KEY', 'UNIFIED 1-KEY FAL_KEY ROUTING'),
    providersHeading: t(
      'So Sánh Model Video, Giọng 12 Ngôn Ngữ & Motion Pro Trên 1 Khóa FAL',
      'Video, 12-Language Voice & Motion Pro Models on 1 FAL_KEY',
    ),
    architectureEyebrow: t('KIẾN TRÚC & BẢO ĐẢM', 'ARCHITECTURE & RELIABILITY'),
    architectureHeading: t(
      'Kiến Trúc Đảm Bảo Hiệu Suất',
      'Architecture Ensuring Performance',
    ),
    endpointsEyebrow: t('HỢP ĐỒNG CÔNG KHAI', 'PUBLIC VERIFICATION ROUTES'),
    endpointsHeading: t(
      'Kiểm Chứng Trực Tiếp Trên Production',
      'Inspect Public Production Endpoints',
    ),
    endpoints: [
      {
        method: 'GET',
        path: '/api/version',
        title: t('Xác thực SHA Bản Dựng', 'Build SHA Verification'),
        description: t(
          'Trả về mã commit đang chạy thực tế trên Cloudflare Workers để đối chiếu trực tiếp với kho mã nguồn.',
          'Returns the live commit SHA running on Cloudflare Workers for direct repository parity checks.',
        ),
        href: '/api/version',
      },
      {
        method: 'GET',
        path: '/api/health',
        title: t('Kiểm Tra Sức Khỏe Dịch Vụ', 'Service Health Probe'),
        description: t(
          'Điểm kiểm tra trạng thái sẵn sàng của hệ thống nền tảng và lớp định tuyến biên.',
          'Public readiness probe for platform availability and edge worker routing status.',
        ),
        href: '/api/health',
      },
      {
        method: 'GET',
        path: '/api/openapi.json',
        title: t('Đặc Tả OpenAPI Công Khai', 'Public OpenAPI Specification'),
        description: t(
          'Tài liệu đặc tả hợp đồng API giúp kiểm tra cấu trúc đầu vào và đầu ra một cách minh bạch.',
          'Machine-readable API contract specification for inspecting request and response schemas.',
        ),
        href: '/api/openapi.json',
      },
    ],
    auditCtaHeading: t(
      'Sẵn Sàng Kiểm Chứng Kiến Trúc Thực Tế?',
      'Ready to Inspect the Production Architecture?',
    ),
    auditCtaBody: t(
      'Khám phá kho mã nguồn kiểm chứng chữ ký webhook công khai hoặc bắt đầu thiết lập khóa BYOK của riêng bạn trong Studio.',
      'Inspect our public webhook signature verification repository or configure your own BYOK keys inside Sophia Studio.',
    ),
    auditCtaPrimary: t('Mở Kho GitHub Demo', 'Open GitHub Repository'),
    auditCtaSecondary: t('Xem Tài Liệu Hướng Dẫn', 'Read Documentation'),
  };
}
