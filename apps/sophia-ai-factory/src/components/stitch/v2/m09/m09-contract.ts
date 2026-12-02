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

export function buildM09Content(
  locale: M09Locale,
  eyebrowOverride?: string,
): M09Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: isVi ? 'Tài liệu BYOK' : 'BYOK Docs',
    eyebrowPrimary:
      eyebrowOverride ??
      (isVi ? 'HƯỚNG DẪN KHỞI ĐỘNG NHANH' : 'BYOK QUICKSTART GUIDE'),
    eyebrowSecondary: isVi ? 'TỰ CHỦ KHÔNG CẦN CODE' : 'NO-CODE SOVEREIGN SETUP',
    heroTitleLead: isVi ? 'Bắt Đầu Với Sophia — ' : 'Sophia Setup Wizard & ',
    heroTitleAccent: isVi
      ? 'Hướng Dẫn BYOK Tự Chủ'
      : 'BYOK Quickstart Guide',
    heroSubtitle: isVi
      ? 'Kết nối khóa API AI của riêng bạn (OpenRouter, ElevenLabs, D-ID/HeyGen), điều khiển qua Telegram @Sophia_Bbot và xác thực sức khỏe hệ thống chỉ trong vài phút.'
      : 'Connect your own AI API keys (OpenRouter, ElevenLabs, D-ID/HeyGen), command campaigns via Telegram @Sophia_Bbot, and verify edge health in minutes.',
    backToDashboardLabel: isVi ? 'Về bảng điều khiển' : 'Back to Dashboard',
    ctaPrimary: isVi ? 'Mở Trình Thiết Lập' : 'Open Setup Wizard',
    ctaSecondary: isVi ? 'Đăng nhập Studio' : 'Studio Login',
    studioLoginHref: '/login',
    setupWizardHref: '/setup',
    navLinks: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', href: '/' },
      { id: 'features', label: isVi ? 'Tính năng' : 'Features', href: '/features' },
      { id: 'benchmarks', label: isVi ? 'Hiệu suất' : 'Benchmarks', href: '/benchmarks' },
      { id: 'pricing', label: isVi ? 'Bảng giá' : 'Pricing', href: '/pricing' },
      {
        id: 'guide',
        label: isVi ? 'Tài liệu' : 'Docs',
        href: '/guide',
        active: true,
      },
    ],
    tocHeading: isVi ? 'Lộ Trình Thiết Lập' : 'Onboarding Path',
    tocItems: [
      {
        id: 'byok-keys',
        step: '01',
        label: isVi ? 'Cấu hình khóa BYOK' : 'Provision BYOK Keys',
        href: '#byok-keys',
      },
      {
        id: 'telegram',
        step: '02',
        label: isVi ? 'Kết nối Telegram' : 'Connect Telegram',
        href: '#telegram',
      },
      {
        id: 'edge-health',
        step: '03',
        label: isVi ? 'Xác thực Edge Health' : 'Verify Edge Health',
        href: '#edge-health',
      },
      {
        id: 'launch-checklist',
        step: '04',
        label: isVi ? 'Danh sách kiểm tra' : 'Launch Checklist',
        href: '#launch-checklist',
      },
      {
        id: 'interactive-workbench',
        step: '05',
        label: isVi ? 'Bàn làm việc tương tác' : 'Interactive Workbench',
        href: '#interactive-workbench',
      },
    ],
    step1Eyebrow: isVi ? 'BƯỚC 01 · BẢO MẬT BYOK' : 'STEP 01 · BYOK CREDENTIALS',
    step1Heading: isVi
      ? 'Cấu Hình Khóa Nhà Cung Cấp BYOK'
      : 'Provision BYOK Provider Keys',
    step1Body: isVi
      ? 'Mọi khóa API của bạn được mã hóa trước khi lưu trữ trong không gian làm việc riêng. Bạn toàn quyền kiểm soát chi phí trực tiếp với nhà cung cấp AI.'
      : 'Your API keys are encrypted before storage in your isolated workspace. You retain direct billing and quota control with each AI provider.',
    providerKeys: [
      {
        provider: 'OpenRouter',
        role: isVi ? 'Kịch bản & Điều phối LLM' : 'Script & LLM Orchestration',
        envHint: 'sk-or-v1-••••',
        required: true,
      },
      {
        provider: 'ElevenLabs',
        role: isVi ? 'Giọng đọc AI đa ngôn ngữ' : 'Multilingual AI Voiceover',
        envHint: 'sk_••••••••',
        required: true,
      },
      {
        provider: 'D-ID / HeyGen',
        role: isVi ? 'Kết xuất video & Avatar' : 'Video & Avatar Rendering',
        envHint: 'key_••••••••',
        required: true,
      },
    ],
    step2Eyebrow: isVi ? 'BƯỚC 02 · ĐIỀU KHIỂN TELEGRAM' : 'STEP 02 · TELEGRAM COMMANDS',
    step2Heading: isVi
      ? 'Kết Nối & Điều Khiển Qua Telegram (@Sophia_Bbot)'
      : 'Connect & Command via Telegram (@Sophia_Bbot)',
    step2Body: isVi
      ? 'Khởi tạo chiến dịch video mới, theo dõi tiến độ kết xuất và nhận liên kết kết quả trực tiếp từ điện thoại qua bot Telegram.'
      : 'Launch new video campaigns, monitor render progress, and receive finished outputs directly on mobile through the Telegram bot.',
    telegramCommands: [
      {
        command: '/campaign',
        description: isVi
          ? 'Tạo mới một chiến dịch video theo chủ đề và giọng đọc đã chọn.'
          : 'Start a new video campaign with your selected topic and voice.',
      },
      {
        command: '/status',
        description: isVi
          ? 'Kiểm tra trạng thái các công việc đang chạy trong hàng đợi.'
          : 'Inspect real-time status of active pipeline jobs.',
      },
      {
        command: '/results',
        description: isVi
          ? 'Lấy danh sách video đã hoàn tất cùng liên kết tải xuống.'
          : 'Retrieve completed video outputs and download links.',
      },
    ],
    step3Eyebrow: isVi ? 'BƯỚC 03 · KIỂM CHỨNG HỆ THỐNG' : 'STEP 03 · EDGE VERIFICATION',
    step3Heading: isVi
      ? 'Xác Thực Sức Khỏe Edge & Toàn Vẹn Bản Dựng'
      : 'Verify Edge Health & Cryptographic Integrity',
    step3Body: isVi
      ? 'Kiểm tra trực tiếp các điểm cuối công khai trên Cloudflare Workers để xác nhận phiên bản đang chạy và trạng thái sẵn sàng của hệ thống.'
      : 'Inspect public Cloudflare Workers endpoints to confirm live build parity and service readiness at any time.',
    verificationRoutes: [
      {
        method: 'GET',
        path: '/api/health',
        description: isVi
          ? 'Xác nhận dịch vụ nền tảng và định tuyến biên đang phản hồi HTTP 200.'
          : 'Confirms platform availability and edge worker routing respond HTTP 200.',
      },
      {
        method: 'GET',
        path: '/api/version',
        description: isVi
          ? 'Đối chiếu mã commit SHA đang chạy thực tế trên Production.'
          : 'Verifies the exact live commit SHA deployed on Production.',
      },
    ],
    step4Eyebrow: isVi ? 'BƯỚC 04 · SẴN SÀNG VẬN HÀNH' : 'STEP 04 · LAUNCH READINESS',
    step4Heading: isVi
      ? 'Xác Nhận & Danh Sách Kiểm Tra Vận Hành'
      : 'Attestation & Production Launch Checklist',
    step4Body: isVi
      ? 'Hoàn tất 3 bước kiểm tra ngắn gọn dưới đây trước khi chạy chiến dịch đầu tiên.'
      : 'Complete these three quick checks before launching your first production campaign.',
    checklistItems: [
      {
        id: 'keys',
        title: isVi ? 'Khóa BYOK đã lưu & kiểm tra' : 'BYOK Keys Saved & Tested',
        detail: isVi
          ? 'OpenRouter, ElevenLabs và nhà cung cấp video đã xác thực thành công trong Setup Wizard.'
          : 'OpenRouter, ElevenLabs, and video provider credentials verified inside Setup Wizard.',
      },
      {
        id: 'bot',
        title: isVi ? 'Đã liên kết @Sophia_Bbot' : '@Sophia_Bbot Linked',
        detail: isVi
          ? 'Tài khoản Telegram đã kết nối với không gian làm việc và phản hồi lệnh /status.'
          : 'Telegram account paired to your workspace and responding to /status.',
      },
      {
        id: 'billing',
        title: isVi ? 'Gói dịch vụ & hạn mức sẵn sàng' : 'Plan & Quota Active',
        detail: isVi
          ? 'Gói dịch vụ đang hoạt động (NOWPayments hoặc PayOS) với hạn mức MCU khả dụng.'
          : 'Active subscription tier (NOWPayments or PayOS) with available MCU quota.',
      },
    ],
    workbenchEyebrow: isVi ? 'THỰC HÀNH TƯƠNG TÁC' : 'INTERACTIVE WORKBENCH',
    workbenchHeading: isVi
      ? 'Khám Phá Quy Trình & Chi Tiết Hướng Dẫn'
      : 'Explore the Pipeline & Detailed Reference',
    ctaBannerHeading: isVi
      ? 'Sẵn Sàng Cấu Hình Không Gian Làm Việc?'
      : 'Ready to Configure Your Workspace?',
    ctaBannerBody: isVi
      ? 'Mở Trình Thiết Lập để nhập khóa BYOK của bạn hoặc quay lại Studio để khởi chạy chiến dịch đầu tiên.'
      : 'Open the Setup Wizard to enter your BYOK keys or return to Studio to launch your first campaign.',
    ctaBannerPrimary: isVi ? 'Mở Trình Thiết Lập' : 'Open Setup Wizard',
    ctaBannerSecondary: isVi ? 'Xem Bảng Giá' : 'View Pricing',
  };
}
