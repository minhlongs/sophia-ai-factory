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
      id: 'interactive-workbench',
      step: '01',
      label: pick(isVi, 'Bảng Điều Khiển Lái Nhanh', 'Quick-Drive Cockpit'),
      href: '#interactive-workbench',
    },
    {
      id: 'byok-keys',
      step: '02',
      label: pick(isVi, 'Cấu hình khóa BYOK', 'Provision BYOK Keys'),
      href: '#byok-keys',
    },
    {
      id: 'telegram',
      step: '03',
      label: pick(isVi, 'Kết nối Telegram', 'Connect Telegram'),
      href: '#telegram',
    },
    {
      id: 'edge-health',
      step: '04',
      label: pick(isVi, 'Sức khỏe hệ thống', 'System Health'),
      href: '#edge-health',
    },
    {
      id: 'launch-checklist',
      step: '05',
      label: pick(isVi, 'Kiểm tra trước khi chạy', 'Pre-Flight Checklist'),
      href: '#launch-checklist',
    },
  ];
}

function buildM09ProviderKeys(isVi: boolean): M09Content['providerKeys'] {
  return [
    {
      provider: 'fal.ai (1-Key $10 All-in-One)',
      role: pick(
        isVi,
        'Chìa khóa chính duy nhất: tự lo toàn bộ lời thoại, giọng đọc tự nhiên, MC ảo, hình ảnh sản phẩm và xuất gói 4K (1 Video Dài + 3 Video Ngắn)',
        'Single master key: powers spoken scripts, natural voiceovers, virtual host, product visuals, and 4K bundle rendering (1 Long + 3 Shorts)',
      ),
      envHint: 'key_id:key_secret',
      required: true,
    },
    {
      provider: 'OpenRouter / Anthropic',
      role: pick(
        isVi,
        'Tùy chọn nâng cao: dùng tài khoản viết kịch bản riêng nếu bạn đã có sẵn',
        'Optional override: connect your own scriptwriting model account if desired',
      ),
      envHint: 'sk-or-v1-••••',
      required: false,
    },
    {
      provider: 'ElevenLabs',
      role: pick(
        isVi,
        'Tùy chọn nâng cao: gắn giọng đọc nhân bản riêng (Voice Clone) của kênh bạn',
        'Optional override: attach your own custom channel voice clone',
      ),
      envHint: 'sk_••••••••',
      required: false,
    },
    {
      provider: 'HeyGen',
      role: pick(
        isVi,
        'Tùy chọn nâng cao: chỉ cần dán nếu bạn đã mua sẵn gói MC ảo HeyGen riêng',
        'Optional override: only needed if you already hold a dedicated HeyGen avatar plan',
      ),
      envHint: 'key_••••••••',
      required: false,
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
      'Chỉ 1 khóa FAL_KEY $10 trả theo lượt (0% phụ phí Sophia) → Lên kịch bản & chụp giao diện thật $0.00 → Xuất trọn gói 4K (1 Video Dài 16:9 + 3 Video Ngắn 9:16) ~$2.17 chỉ khi chính bạn bấm duyệt → 100% hoa hồng SaaS USD về thẳng tài khoản hãng của bạn.',
      '1 single $10 Pay-As-You-Go FAL_KEY (0% Sophia markup) → Draft scripts & live product UI proof at $0.00 → Render a full 4K bundle (1 Long 16:9 + 3 Shorts 9:16) for ~$2.17 only when you approve → Keep 100% of direct-brand SaaS USD commissions.',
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
    step1Eyebrow: pick(isVi, 'BƯỚC 02 · CHÌA KHÓA BYOK', 'STEP 02 · BYOK CREDENTIALS'),
    step1Heading: pick(
      isVi,
      'Dán 1 Khóa FAL_KEY ($10) + Tùy Chọn Nâng Cao',
      'Paste 1 FAL_KEY ($10) + Optional Overrides',
    ),
    step1Body: pick(
      isVi,
      'Nạp đúng $10 trả theo lượt tại fal.ai/dashboard/billing (tắt Auto-Topup), tạo 1 khóa API và dán vào Setup Wizard (mã hóa AES-256-GCM, 0% phụ phí Sophia). Lên kịch bản & chụp giao diện thật luôn $0.00; xuất trọn gói 4K (1 Video Dài 16:9 + 3 Video Ngắn 9:16) ~$2.17 chỉ khi chính bạn bấm duyệt. Các khóa OpenRouter, ElevenLabs, HeyGen chỉ là tùy chọn nâng cao.',
      'Load $10 Pay-As-You-Go at fal.ai/dashboard/billing (turn OFF Auto-Topup), create 1 API key, and paste into Setup Wizard (AES-256-GCM encrypted, 0% Sophia markup). Scripting and real UI capture always stay $0.00; rendering a full 4K bundle (1 Long 16:9 + 3 Shorts 9:16) costs ~$2.17 only when you personally approve. OpenRouter, ElevenLabs, and HeyGen keys remain optional overrides.',
    ),
    providerKeys: buildM09ProviderKeys(isVi),
    step2Eyebrow: pick(isVi, 'BƯỚC 03 · ĐIỀU KHIỂN TELEGRAM', 'STEP 03 · TELEGRAM COMMANDS'),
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
    step3Eyebrow: pick(isVi, 'BƯỚC 04 · SỨC KHỎE HỆ THỐNG', 'STEP 04 · SYSTEM HEALTH'),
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
    step4Eyebrow: pick(isVi, 'BƯỚC 05 · KIỂM TRA TRƯỚC KHI CHẠY', 'STEP 05 · PRE-FLIGHT CHECKLIST'),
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
        title: pick(isVi, '1 Khóa FAL_KEY ($10) Đã Sẵn Sàng', '1 Single FAL_KEY ($10) Ready'),
        detail: pick(
          isVi,
          '1 khóa fal.ai ($10 trả theo lượt, tắt Auto-Topup) mã hóa AES-256-GCM trong Setup Wizard — lên kịch bản & chụp màn hình $0.00, xuất trọn gói 4K (1 Video Dài + 3 Video Ngắn) ~$2.17 chỉ khi bạn duyệt.',
          '1 fal.ai key ($10 Pay-As-You-Go, Auto-Topup OFF) AES-256-GCM encrypted in Setup Wizard — scripting & live UI capture stay $0.00, and rendering a full 4K pack (1 Long + 3 Shorts) costs ~$2.17 only when you approve.',
        ),
      },
      {
        id: 'bot',
        title: pick(isVi, '5-Tab Video Studio & @Sophia_Bbot Đã Kết Nối', '5-Tab Video Studio & @Sophia_Bbot Connected'),
        detail: pick(
          isVi,
          'Sẵn sàng chọn kèo từ 347 hãng phần mềm SaaS trả hoa hồng trực tiếp, duyệt kịch bản trước khi chi tiền, xem thành phẩm 4K trên 5-Tab Video Studio và nhận báo cáo qua @Sophia_Bbot.',
          'Ready to pick from 347 direct-brand SaaS programs, approve scripts before spending credits, review 4K outputs inside 5-Tab Video Studio, and receive mobile updates via @Sophia_Bbot.',
        ),
      },
      {
        id: 'billing',
        title: pick(isVi, 'Gói dịch vụ & 100% hoa hồng về thẳng ví hãng', 'Active Plan & 100% Direct Brand Commissions'),
        detail: pick(
          isVi,
          'Gói dịch vụ đang hoạt động với 0% phụ phí trên chi phí AI — 100% hoa hồng SaaS USD chảy thẳng về tài khoản đối tác hãng phần mềm của bạn.',
          'Active workspace plan with 0% Sophia markup on AI spend — 100% of direct-brand SaaS USD commissions go straight to your own partner portals.',
        ),
      },
    ],
    workbenchEyebrow: pick(isVi, 'BƯỚC 01 · BẢNG ĐIỀU KHIỂN LÁI NHANH', 'STEP 01 · QUICK-DRIVE COCKPIT'),
    workbenchHeading: pick(
      isVi,
      'Bảng Điều Khiển Lái Nhanh (4 Số Tự Động P · D · S · R)',
      'Quick-Drive Cockpit (4 Automatic Gears P · D · S · R)',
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
