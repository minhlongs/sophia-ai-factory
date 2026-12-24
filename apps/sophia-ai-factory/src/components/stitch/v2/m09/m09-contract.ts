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
      provider: 'fal.ai (1-Key $10 All-in-One)',
      role: pick(
        isVi,
        'Mở trọn 8 Node: LLM (openrouter/router), ElevenLabs/MiniMax Speech-02 Turbo, KOL Kling Avatar v2 ($0.0562/s) & OmniHuman v2 ($0.105/s), Flux Dev 5400K, Veo 3.1 & Compose 30fps',
        'Unlocks all 8 Nodes: LLM (openrouter/router), ElevenLabs/MiniMax Speech-02 Turbo, Kling Avatar v2 ($0.0562/s) & OmniHuman v2 ($0.105/s), 5400K Flux Dev, Veo 3.1 & 30fps Compose',
      ),
      envHint: 'key_id:key_secret',
      required: true,
    },
    {
      provider: 'OpenRouter / Anthropic',
      role: pick(
        isVi,
        'Tùy chọn nâng cao: Override kịch bản UGC nói tự nhiên & Miếu Toán 90 ngày',
        'Optional override: Direct Spoken Creator UGC Script & 90-Day Miếu Toán',
      ),
      envHint: 'sk-or-v1-••••',
      required: false,
    },
    {
      provider: 'ElevenLabs v3',
      role: pick(
        isVi,
        'Tùy chọn nâng cao: Override voice clone riêng & phụ đề Karaoke 0ms',
        'Optional override: Custom Voice Clone & 0ms Karaoke wordTimings',
      ),
      envHint: 'sk_••••••••',
      required: false,
    },
    {
      provider: 'HeyGen Avatar IV',
      role: pick(
        isVi,
        'Tùy chọn nâng cao: Override nếu đã có sẵn gói HeyGen Avatar IV / Hyperframes',
        'Optional override: Only if you already hold a HeyGen Avatar IV / Hyperframes plan',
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
      'Chỉ cần 1 khóa FAL_KEY duy nhất ($10 Pay-As-You-Go, tắt Auto-Topup — $0 phí tháng) để mở trọn 4-Tab Video Studio + Thang Vốn Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat Split-Screen 60/40 → ~$0.65 Motion Pro & V_BE), ZAi Radar v2 (6 hạ tầng Direct-Brand SaaS, không cần Shopify), 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38%..-55%), 12 ngôn ngữ bản địa, Edge Coupon-Lock <4KB (/api/track/[id]) & 5-Gate Viral — 0% markup, Zero-Payout đối soát $ trực tiếp (bản quyền SaaS qua Apache-2.0 BYOC + ZAi MCP Key).',
      'Just 1 single FAL_KEY ($10 Pay-As-You-Go, Auto-Topup OFF — $0/mo subscription) unlocks the full 4-Tab Video Studio + Auto-Tier Capital Ladder ($0.00 Flow GPU Probe → ~$0.28 4-Beat Split-Screen 60/40 → ~$0.65 Motion Pro & V_BE), ZAi Radar v2 (6 Direct-Brand SaaS stacks, Zero Shopify Required), 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38%..-55%), 12 native languages, <4KB Edge Coupon-Lock (/api/track/[id]) & 5-Gate Viral — 0% markup, Zero-Payout Direct $ Reconciliation (SaaS billing via Apache-2.0 BYOC + ZAi MCP Key).',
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
      'Dán 1 Khóa FAL_KEY ($10) + Tùy Chọn Override',
      'Paste 1 FAL_KEY ($10) + Optional Overrides',
    ),
    step1Body: pick(
      isVi,
      'Nạp đúng $10 tại fal.ai/dashboard/billing (tắt Auto-Topup), tạo 1 khóa API tại fal.ai/dashboard/keys và dán vào Setup Wizard (mã hóa AES-256-GCM, 0 byte lưu trên Sophia R2). 1 khóa duy nhất mở trọn 8 Node (Kling Avatar v2, OmniHuman v2, MiniMax Speech-02 Turbo, Seedance Pro, Hailuo-02, Veo 3.1) — tiết kiệm 82% vốn nạp ban đầu so với mua lẻ gói tháng HeyGen/TopView/ElevenLabs ($54+ → $10). Các khóa rời OpenRouter/Anthropic, ElevenLabs, HeyGen chỉ là tùy chọn nâng cao.',
      'Load $10 once at fal.ai/dashboard/billing (turn OFF Auto-Topup), create 1 API key at fal.ai/dashboard/keys, and paste into Setup Wizard (AES-256-GCM encrypted, 0 bytes on Sophia R2). One key unlocks all 8 Nodes (Kling Avatar v2, OmniHuman v2, MiniMax Speech-02 Turbo, Seedance Pro, Hailuo-02, Veo 3.1) — saving 82% upfront deposit vs monthly HeyGen/TopView/ElevenLabs plans ($54+ → $10). Dedicated OpenRouter/Anthropic, ElevenLabs, and HeyGen keys remain optional overrides.',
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
        title: pick(isVi, '1 Khóa FAL_KEY ($10) & Auto-Tier Đã Xác Thực', '1 Single FAL_KEY ($10) & Auto-Tier Verified'),
        detail: pick(
          isVi,
          '1 khóa fal.ai ($10, tắt Auto-Topup) mã hóa AES-256-GCM trong Setup Wizard mở trọn Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) và 3-in-1 Matrix (-38%..-55%) — 0 byte lưu trên Sophia R2.',
          '1 fal.ai key ($10, Auto-Topup OFF) AES-256-GCM verified in Setup Wizard unlocks Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE) and 3-in-1 Matrix (-38%..-55%) — 0 bytes on Sophia R2.',
        ),
      },
      {
        id: 'bot',
        title: pick(isVi, 'Đã Liên Kết ZAi Radar v2, 4-Tab Studio & @Sophia_Bbot', 'ZAi Radar v2, 4-Tab Studio & @Sophia_Bbot Linked'),
        detail: pick(
          isVi,
          'Sẵn sàng chọn deal từ ZAi Radar v2 (6 hạ tầng Direct-Brand SaaS), dựng Split-Screen 60/40 / 16:9→9:16 Clipper trên 12 ngôn ngữ, xuất 5-Gate Viral (is_aigc / FTC #ad / +32m/+64m), giữ mã tại /api/track/[id] (<4KB) và duyệt /status qua @Sophia_Bbot.',
          'Ready to load deals from ZAi Radar v2 (6 Direct-Brand SaaS stacks), render Split-Screen 60/40 / 16:9→9:16 Clipper across 12 languages, ship 5-Gate Viral (is_aigc / FTC #ad / +32m/+64m), lock coupons at <4KB /api/track/[id], and approve /status via @Sophia_Bbot.',
        ),
      },
      {
        id: 'billing',
        title: pick(isVi, 'Gói dịch vụ & hạn mức sẵn sàng', 'Plan & Quota Active'),
        detail: pick(
          isVi,
          'Gói dịch vụ đang hoạt động (Apache-2.0 BYOC + ZAi MCP Key) với hạn mức MCU khả dụng và 0% markup trên chi phí AI.',
          'Active subscription tier (Apache-2.0 BYOC + ZAi MCP Key) with available MCU quota and 0% markup on AI provider spend.',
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
