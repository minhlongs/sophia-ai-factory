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
      'Sophia AI Factory cam kết độ tin cậy và hiệu suất cao. Dưới đây là các chỉ số benchmark hiện tại của nền tảng, bảng so sánh đa nhà cung cấp AI video và ghi chú kiến trúc.',
      'Sophia AI Factory is committed to high reliability and performance. Below are the current platform benchmarks, multi-provider AI video comparisons, and architecture notes.',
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
    metricsEyebrow: t('CHỈ SỐ NỀN TẢNG HIỆN TẠI', 'CURRENT PLATFORM BENCHMARKS'),
    metricsHeading: t('6 Chỉ Số Vận Hành Cốt Lõi', '6 Core Operational Benchmarks'),
    metricsSubheading: t(
      'Dữ liệu benchmark được kiểm chứng trên quy trình tạo video đa nhà cung cấp và bộ kiểm thử tự động.',
      'Verified benchmark indicators across our multi-provider video pipeline and automated test suite.',
    ),
    providersEyebrow: t('SO SÁNH ĐA NHÀ CUNG CẤP', 'MULTI-PROVIDER ROUTING'),
    providersHeading: t(
      'So Sánh Các Nhà Cung Cấp AI Video',
      'Multi-Provider AI Video Comparison',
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
