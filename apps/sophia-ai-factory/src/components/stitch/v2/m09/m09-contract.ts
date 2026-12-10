import type { ReactNode } from 'react';

export type M09Locale = 'vi' | 'en';

export interface M09NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M09TocItem {
  id: string;
  step: string;
  label: string;
  href: string;
}

export interface M09ProviderKeyItem {
  provider: string;
  role: string;
  envHint: string;
  required: boolean;
}

export interface M09TelegramCommand {
  command: string;
  description: string;
}

export interface M09VerificationRoute {
  method: string;
  path: string;
  description: string;
}

export interface M09ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

export interface M09Content {
  locale: M09Locale;
  brandTitle: string;
  brandSubtitle: string;
  eyebrowPrimary: string;
  eyebrowSecondary: string;
  heroTitleLead: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  backToDashboardLabel: string;
  ctaPrimary: string;
  ctaSecondary: string;
  studioLoginHref: string;
  setupWizardHref: string;
  navLinks: M09NavLink[];
  tocHeading: string;
  tocItems: M09TocItem[];
  step1Eyebrow: string;
  step1Heading: string;
  step1Body: string;
  providerKeys: M09ProviderKeyItem[];
  step2Eyebrow: string;
  step2Heading: string;
  step2Body: string;
  telegramCommands: M09TelegramCommand[];
  step3Eyebrow: string;
  step3Heading: string;
  step3Body: string;
  verificationRoutes: M09VerificationRoute[];
  step4Eyebrow: string;
  step4Heading: string;
  step4Body: string;
  checklistItems: M09ChecklistItem[];
  workbenchEyebrow: string;
  workbenchHeading: string;
  ctaBannerHeading: string;
  ctaBannerBody: string;
  ctaBannerPrimary: string;
  ctaBannerSecondary: string;
}

export interface M09GoldenViewProps {
  content: M09Content;
  interactiveGuideSlot: ReactNode;
  aeoSlot: ReactNode;
  onSwitchLocale: (next: M09Locale) => void;
  onToggleTheme: () => void;
}

function pick<T>(isVi: boolean, vi: T, en: T): T {
  return isVi ? vi : en;
}

function buildM09TocItems(isVi: boolean): M09Content['tocItems'] {
  return [
    {
      id: 'byok-keys',
      step: '01',
      label: pick(isVi, 'Cấu hình khóa BYOK', 'Provision BYOK Keys'),
      href: '#byok-keys',
    },
    {
      id: 'telegram',
      step: '02',
      label: pick(isVi, 'Kết nối Telegram', 'Connect Telegram'),
      href: '#telegram',
    },
    {
      id: 'edge-health',
      step: '03',
      label: pick(isVi, 'Xác thực Edge Health', 'Verify Edge Health'),
      href: '#edge-health',
    },
    {
      id: 'launch-checklist',
      step: '04',
      label: pick(isVi, 'Danh sách kiểm tra', 'Launch Checklist'),
      href: '#launch-checklist',
    },
    {
      id: 'interactive-workbench',
      step: '05',
      label: pick(isVi, 'Bàn làm việc tương tác', 'Interactive Workbench'),
      href: '#interactive-workbench',
    },
  ];
}

function buildM09ProviderKeys(isVi: boolean): M09Content['providerKeys'] {
  return [
    {
      provider: 'OpenRouter',
      role: pick(isVi, 'Kịch bản & Điều phối LLM', 'Script & LLM Orchestration'),
      envHint: 'sk-or-v1-••••',
      required: true,
    },
    {
      provider: 'ElevenLabs',
      role: pick(isVi, 'Giọng đọc AI đa ngôn ngữ', 'Multilingual AI Voiceover'),
      envHint: 'sk_••••••••',
      required: true,
    },
    {
      provider: 'D-ID / HeyGen',
      role: pick(isVi, 'Kết xuất video & Avatar', 'Video & Avatar Rendering'),
      envHint: 'key_••••••••',
      required: true,
    },
  ];
}

export function buildM09Content(
  locale: M09Locale,
  eyebrowOverride?: string,
): M09Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: pick(isVi, 'Tài liệu BYOK', 'BYOK Docs'),
    eyebrowPrimary:
      eyebrowOverride ??
      pick(isVi, 'HƯỚNG DẪN KHỞI ĐỘNG NHANH', 'BYOK QUICKSTART GUIDE'),
    eyebrowSecondary: pick(isVi, 'TỰ CHỦ KHÔNG CẦN CODE', 'NO-CODE SOVEREIGN SETUP'),
    heroTitleLead: pick(isVi, 'Bắt Đầu Với Sophia — ', 'Sophia Setup Wizard & '),
    heroTitleAccent: pick(
      isVi,
      'Hướng Dẫn BYOK Tự Chủ',
      'BYOK Quickstart Guide',
    ),
    heroSubtitle: pick(
      isVi,
      'Kết nối khóa API AI của riêng bạn (OpenRouter, ElevenLabs, D-ID/HeyGen), điều khiển qua Telegram @Sophia_Bbot và xác thực sức khỏe hệ thống chỉ trong vài phút.',
      'Connect your own AI API keys (OpenRouter, ElevenLabs, D-ID/HeyGen), command campaigns via Telegram @Sophia_Bbot, and verify edge health in minutes.',
    ),
    backToDashboardLabel: pick(isVi, 'Về bảng điều khiển', 'Back to Dashboard'),
    ctaPrimary: pick(isVi, 'Mở Trình Thiết Lập', 'Open Setup Wizard'),
    ctaSecondary: pick(isVi, 'Đăng nhập Studio', 'Studio Login'),
    studioLoginHref: '/login',
    setupWizardHref: '/setup',
    navLinks: [
      { id: 'overview', label: pick(isVi, 'Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: pick(isVi, 'Tính năng', 'Features'), href: '/features' },
      { id: 'benchmarks', label: pick(isVi, 'Hiệu suất', 'Benchmarks'), href: '/benchmarks' },
      { id: 'pricing', label: pick(isVi, 'Bảng giá', 'Pricing'), href: '/pricing' },
      {
        id: 'guide',
        label: pick(isVi, 'Tài liệu', 'Docs'),
        href: '/guide',
        active: true,
      },
    ],
    tocHeading: pick(isVi, 'Lộ Trình Thiết Lập', 'Onboarding Path'),
    tocItems: buildM09TocItems(isVi),
    step1Eyebrow: pick(isVi, 'BƯỚC 01 · BẢO MẬT BYOK', 'STEP 01 · BYOK CREDENTIALS'),
    step1Heading: pick(
      isVi,
      'Cấu Hình Khóa Nhà Cung Cấp BYOK',
      'Provision BYOK Provider Keys',
    ),
    step1Body: pick(
      isVi,
      'Mọi khóa API của bạn được mã hóa trước khi lưu trữ trong không gian làm việc riêng. Bạn toàn quyền kiểm soát chi phí trực tiếp với nhà cung cấp AI.',
      'Your API keys are encrypted before storage in your isolated workspace. You retain direct billing and quota control with each AI provider.',
    ),
    providerKeys: buildM09ProviderKeys(isVi),
    step2Eyebrow: pick(isVi, 'BƯỚC 02 · ĐIỀU KHIỂN TELEGRAM', 'STEP 02 · TELEGRAM COMMANDS'),
    step2Heading: pick(
      isVi,
      'Kết Nối & Điều Khiển Qua Telegram (@Sophia_Bbot)',
      'Connect & Command via Telegram (@Sophia_Bbot)',
    ),
    step2Body: pick(
      isVi,
      'Khởi tạo chiến dịch video mới, theo dõi tiến độ kết xuất và nhận liên kết kết quả trực tiếp từ điện thoại qua bot Telegram.',
      'Launch new video campaigns, monitor render progress, and receive finished outputs directly on mobile through the Telegram bot.',
    ),
    telegramCommands: [
      {
        command: '/campaign',
        description: pick(
          isVi,
          'Tạo mới một chiến dịch video theo chủ đề và giọng đọc đã chọn.',
          'Start a new video campaign with your selected topic and voice.',
        ),
      },
      {
        command: '/status',
        description: pick(
          isVi,
          'Kiểm tra trạng thái các công việc đang chạy trong hàng đợi.',
          'Inspect real-time status of active pipeline jobs.',
        ),
      },
      {
        command: '/results',
        description: pick(
          isVi,
          'Lấy danh sách video đã hoàn tất cùng liên kết tải xuống.',
          'Retrieve completed video outputs and download links.',
        ),
      },
    ],
    step3Eyebrow: pick(isVi, 'BƯỚC 03 · KIỂM CHỨNG HỆ THỐNG', 'STEP 03 · EDGE VERIFICATION'),
    step3Heading: pick(
      isVi,
      'Xác Thực Sức Khỏe Edge & Toàn Vẹn Bản Dựng',
      'Verify Edge Health & Cryptographic Integrity',
    ),
    step3Body: pick(
      isVi,
      'Kiểm tra trực tiếp các điểm cuối công khai trên Cloudflare Workers để xác nhận phiên bản đang chạy và trạng thái sẵn sàng của hệ thống.',
      'Inspect public Cloudflare Workers endpoints to confirm live build parity and service readiness at any time.',
    ),
    verificationRoutes: [
      {
        method: 'GET',
        path: '/api/health',
        description: pick(
          isVi,
          'Xác nhận dịch vụ nền tảng và định tuyến biên đang phản hồi HTTP 200.',
          'Confirms platform availability and edge worker routing respond HTTP 200.',
        ),
      },
      {
        method: 'GET',
        path: '/api/version',
        description: pick(
          isVi,
          'Đối chiếu mã commit SHA đang chạy thực tế trên Production.',
          'Verifies the exact live commit SHA deployed on Production.',
        ),
      },
    ],
    step4Eyebrow: pick(isVi, 'BƯỚC 04 · SẴN SÀNG VẬN HÀNH', 'STEP 04 · LAUNCH READINESS'),
    step4Heading: pick(
      isVi,
      'Xác Nhận & Danh Sách Kiểm Tra Vận Hành',
      'Attestation & Production Launch Checklist',
    ),
    step4Body: pick(
      isVi,
      'Hoàn tất 3 bước kiểm tra ngắn gọn dưới đây trước khi chạy chiến dịch đầu tiên.',
      'Complete these three quick checks before launching your first production campaign.',
    ),
    checklistItems: [
      {
        id: 'keys',
        title: pick(isVi, 'Khóa BYOK đã lưu & kiểm tra', 'BYOK Keys Saved & Tested'),
        detail: pick(
          isVi,
          'OpenRouter, ElevenLabs và nhà cung cấp video đã xác thực thành công trong Setup Wizard.',
          'OpenRouter, ElevenLabs, and video provider credentials verified inside Setup Wizard.',
        ),
      },
      {
        id: 'bot',
        title: pick(isVi, 'Đã liên kết @Sophia_Bbot', '@Sophia_Bbot Linked'),
        detail: pick(
          isVi,
          'Tài khoản Telegram đã kết nối với không gian làm việc và phản hồi lệnh /status.',
          'Telegram account paired to your workspace and responding to /status.',
        ),
      },
      {
        id: 'billing',
        title: pick(isVi, 'Gói dịch vụ & hạn mức sẵn sàng', 'Plan & Quota Active'),
        detail: pick(
          isVi,
          'Gói dịch vụ đang hoạt động (NOWPayments hoặc PayOS) với hạn mức MCU khả dụng.',
          'Active subscription tier (NOWPayments or PayOS) with available MCU quota.',
        ),
      },
    ],
    workbenchEyebrow: pick(isVi, 'THỰC HÀNH TƯƠNG TÁC', 'INTERACTIVE WORKBENCH'),
    workbenchHeading: pick(
      isVi,
      'Khám Phá Quy Trình & Chi Tiết Hướng Dẫn',
      'Explore the Pipeline & Detailed Reference',
    ),
    ctaBannerHeading: pick(
      isVi,
      'Sẵn Sàng Cấu Hình Không Gian Làm Việc?',
      'Ready to Configure Your Workspace?',
    ),
    ctaBannerBody: pick(
      isVi,
      'Mở Trình Thiết Lập để nhập khóa BYOK của bạn hoặc quay lại Studio để khởi chạy chiến dịch đầu tiên.',
      'Open the Setup Wizard to enter your BYOK keys or return to Studio to launch your first campaign.',
    ),
    ctaBannerPrimary: pick(isVi, 'Mở Trình Thiết Lập', 'Open Setup Wizard'),
    ctaBannerSecondary: pick(isVi, 'Xem Bảng Giá', 'View Pricing'),
  };
}
