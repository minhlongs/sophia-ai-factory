import {
  NON_VN_USDT_JURISDICTION_NOTICE,
  SOPHIA_LEGAL_OPERATOR_NAME,
  SOPHIA_PRIVACY_VERSION,
} from '@/seed/config/legal-brand-firewall';

export type M10Locale = 'vi' | 'en';

export interface M10NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M10PostureBadge {
  id: string;
  icon: string;
  label: string;
}

export interface M10TelemetryItem {
  id: string;
  label: string;
  value: string;
}

export interface M10SubProcessor {
  id: string;
  name: string;
  role: string;
  detail: string;
  icon: string;
}

export interface M10Safeguard {
  id: string;
  icon: string;
  text: string;
}

export interface M10Content {
  locale: M10Locale;
  brandTitle: string;
  brandSubtitle: string;
  policyVersion: string;
  eyebrowPrimary: string;
  heroTitle: string;
  heroSubtitle: string;
  backToSophiaLabel: string;
  backToSophiaHref: string;
  supportDeletionHref: string;
  supportDeletionLabel: string;
  studioLoginHref: string;
  studioLoginLabel: string;
  setupWizardHref: string;
  setupWizardLabel: string;
  navLinks: M10NavLink[];
  postureBadges: M10PostureBadge[];
  telemetryItems: M10TelemetryItem[];
  section1Number: string;
  section1Heading: string;
  section1Body: string;
  section1Tags: string[];
  section2Number: string;
  section2Heading: string;
  subProcessors: M10SubProcessor[];
  section3Number: string;
  section3Heading: string;
  safeguards: M10Safeguard[];
  section4Number: string;
  section4Heading: string;
  section4Body: string;
  retentionWindowLabel: string;
  retentionWindowValue: string;
  slaLabel: string;
  slaValue: string;
  receiptFormatLabel: string;
  receiptFormatValue: string;
  footerCopyright: string;
  footerLinks: M10NavLink[];
}

export interface M10GoldenViewProps {
  content: M10Content;
  onSwitchLocale: (next: M10Locale) => void;
  onToggleTheme: () => void;
}

function pick<T>(isVi: boolean, vi: T, en: T): T {
  return isVi ? vi : en;
}

function buildM10PostureBadges(isVi: boolean): M10Content['postureBadges'] {
  return [
    {
      id: 'aes',
      icon: 'lock',
      label: pick(isVi, 'Mã hóa khóa BYOK AES-256-GCM', 'AES-256-GCM BYOK Key Encryption'),
    },
    {
      id: 'cf',
      icon: 'shield_lock',
      label: pick(isVi, 'Vành đai Cloudflare Access + D1 biệt lập', 'Cloudflare Access + Isolated D1'),
    },
    {
      id: 'telemetry',
      icon: 'visibility_off',
      label: pick(isVi, 'Không ghi khóa plaintext vào telemetry', 'Zero Plaintext Key Telemetry'),
    },
    {
      id: 'sla',
      icon: 'schedule',
      label: pick(isVi, 'Xóa dữ liệu trong 72 giờ (psr_...)', '72-Hour Deletion SLA (psr_...)'),
    },
  ];
}

export function buildM10Content(locale: M10Locale): M10Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: pick(isVi, 'Bảo mật & Dữ liệu', 'Privacy & Data'),
    policyVersion: SOPHIA_PRIVACY_VERSION,
    eyebrowPrimary: pick(
      isVi,
      'CHÍNH SÁCH BẢO MẬT & XỬ LÝ DỮ LIỆU',
      'PRIVACY POLICY & DATA PROCESSING NOTICE',
    ),
    heroTitle: pick(
      isVi,
      `Chính Sách Bảo Mật & Xử Lý Dữ Liệu — ${SOPHIA_LEGAL_OPERATOR_NAME}`,
      `Privacy Policy & Data Processing Notice — ${SOPHIA_LEGAL_OPERATOR_NAME}`,
    ),
    heroSubtitle: pick(
      isVi,
      `Áp dụng cho nền tảng ${SOPHIA_LEGAL_OPERATOR_NAME}, bao gồm kho khóa 1-Key FAL_KEY, 4-Tab Video Studio và hạ tầng Cloudflare D1 cô lập theo workspace.`,
      `Applies to ${SOPHIA_LEGAL_OPERATOR_NAME}, covering the 1-Key FAL_KEY vault, 4-Tab Video Studio, and workspace-isolated Cloudflare D1 infrastructure.`,
    ),
    backToSophiaLabel: pick(isVi, 'Quay lại Sophia', 'Back to Sophia'),
    backToSophiaHref: '/dashboard',
    supportDeletionHref: '/dashboard/settings?tab=account',
    supportDeletionLabel: pick(
      isVi,
      'Hỗ trợ & Xóa dữ liệu (SLA 72 giờ)',
      'Support & Data Deletion (72-Hour SLA)',
    ),
    studioLoginHref: '/login',
    studioLoginLabel: pick(isVi, 'Đăng nhập', 'Sign In'),
    setupWizardHref: '/setup',
    setupWizardLabel: pick(isVi, 'Thiết lập BYOK', 'Start Setup'),
    navLinks: [
      { id: 'overview', label: pick(isVi, 'Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: pick(isVi, 'Tính năng', 'Features'), href: '/features' },
      { id: 'pricing', label: pick(isVi, 'Bảng giá', 'Pricing'), href: '/pricing' },
      { id: 'guide', label: pick(isVi, 'Tài liệu', 'Docs'), href: '/guide' },
      {
        id: 'privacy',
        label: pick(isVi, 'Bảo mật', 'Privacy'),
        href: '/privacy',
        active: true,
      },
    ],
    postureBadges: buildM10PostureBadges(isVi),
    telemetryItems: [
      {
        id: 'controller',
        label: pick(isVi, 'Đơn vị vận hành', 'Data Controller'),
        value: SOPHIA_LEGAL_OPERATOR_NAME,
      },
      {
        id: 'cipher',
        label: pick(isVi, 'Mã hóa BYOK', 'BYOK Cipher'),
        value: 'AES-256-GCM',
      },
      {
        id: 'db',
        label: pick(isVi, 'CSDL Biên Cô Lập', 'Isolated Edge DB'),
        value: 'Cloudflare D1 (Workspace-Isolated)',
      },
      {
        id: 'sla',
        label: pick(isVi, 'Cam kết xóa', 'Deletion SLA'),
        value: pick(isVi, 'Tối đa 72 giờ', 'Within 72 hours'),
      },
    ],
    section1Number: '01',
    section1Heading: pick(
      isVi,
      '1. Đơn Vị Kiểm Soát Dữ Liệu & Phạm Vi Thu Thập',
      '1. Data Controller & Data Collected',
    ),
    section1Body: pick(
      isVi,
      `${SOPHIA_LEGAL_OPERATOR_NAME} xử lý dữ liệu tối thiểu cần thiết để cung cấp dịch vụ: địa chỉ email tài khoản, phiên xác thực Better Auth, khóa 1-Key FAL_KEY và các khóa BYOK tùy chọn (OpenRouter, ElevenLabs, HeyGen — lưu mã hóa AES-256-GCM), brief chiến dịch 4-Tab Video Studio, cấu hình 12 ngôn ngữ, nhật ký phân phối 5-Gate Viral và yêu cầu hỗ trợ/xóa dữ liệu. Edge Coupon-Lock Micro-Bridge (<4KB, /api/track/[id]) không lưu PII người xem.`,
      `${SOPHIA_LEGAL_OPERATOR_NAME} processes only the minimum data needed to deliver the service: your account email, Better Auth session state, your self-supplied 1-Key FAL_KEY and optional BYOK overrides (OpenRouter, ElevenLabs, HeyGen — stored encrypted with AES-256-GCM), 4-Tab Video Studio briefs, 12-language settings, 5-Gate Viral audit metadata, and in-app support or deletion requests. The <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]) stores zero viewer PII.`,
    ),
    section1Tags: pick(
      isVi,
      ['Email tài khoản', 'Better Auth', '1-Key FAL_KEY (AES-256-GCM)', 'Zero-PII /api/track/[id]'],
      ['Account Email', 'Better Auth Session', '1-Key FAL_KEY (AES-256-GCM)', 'Zero-PII /api/track/[id]'],
    ),
    section2Number: '02',
    section2Heading: pick(
      isVi,
      '2. Hạ Tầng & Nhà Cung Cấp Xử Lý Phụ (Sub-processors)',
      '2. Infrastructure & Sub-processors',
    ),
    subProcessors: [
      {
        id: 'cloudflare',
        name: 'Cloudflare (Access, Workers, D1, BYOS R2)',
        role: pick(isVi, 'Xác thực vành đai, biên & lưu trữ', 'Perimeter Auth, Edge Compute & Storage'),
        detail: pick(
          isVi,
          'Thực thi 4-Tab Studio, Edge Coupon-Lock Micro-Bridge (<4KB) và sổ cái D1 cô lập theo workspace; lưu trữ media theo mô hình BYOS R2 thuộc quyền khách hàng (0 byte media trên R2 Sophia).',
          'Executes the 4-Tab Studio, <4KB Edge Coupon-Lock Micro-Bridge, and workspace-isolated D1 ledgers; media persists exclusively on customer-owned BYOS R2 (0 media bytes stored on Sophia R2).',
        ),
        icon: 'cloud_done',
      },
      {
        id: 'openrouter',
        name: 'fal.ai (1-Key FAL_KEY) & Optional BYOK (OpenRouter / ElevenLabs / HeyGen)',
        role: pick(isVi, 'Suy luận AI & Video theo khóa tự cấp', 'Customer-Owned AI & Video Inference'),
        detail: pick(
          isVi,
          'Khi bạn kiểm tra khóa hoặc chạy 4-Tab Video Studio, khóa FAL_KEY (hoặc khóa override tùy chọn) chỉ được giải mã trong bộ nhớ tạm để gọi nhà cung cấp AI. Hệ thống không ghi plaintext khóa API hay nội dung brief vào nhật ký telemetry ứng dụng.',
          'When you verify your key or run the 4-Tab Video Studio, your FAL_KEY (or optional override key) is decrypted in memory solely to dispatch the provider request. Plaintext API keys and briefs are never written to application telemetry logs.',
        ),
        icon: 'key',
      },
    ],
    section3Number: '03',
    section3Heading: pick(
      isVi,
      '3. Cam Kết An Toàn, Tuân Thủ 5-Gate & Bản Quyền Pure USD',
      '3. Security, 5-Gate Compliance & Pure-USD Licensing Safeguards',
    ),
    safeguards: [
      {
        id: 'drafts',
        icon: 'edit_note',
        text: pick(
          isVi,
          'Kịch bản và bản dựng là tài sản riêng tư của workspace; phát hành 5-Gate Viral luôn gắn cờ is_aigc / containsSyntheticMedia / FTC #ad rõ ràng.',
          'Generated scripts and renders remain private to your workspace; 5-Gate Viral publishing enforces explicit is_aigc / containsSyntheticMedia / Hook-First FTC #ad disclosures.',
        ),
      },
      {
        id: 'zero-fee',
        icon: 'money_off',
        text: pick(
          isVi,
          `0% phụ thu token BYOK và thanh toán nền tảng minh bạch duy nhất qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key. ${NON_VN_USDT_JURISDICTION_NOTICE.vi}`,
          `Zero BYOK token markup with transparent platform billing settled exclusively via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key. ${NON_VN_USDT_JURISDICTION_NOTICE.en}`,
        ),
      },
      {
        id: 'no-pii',
        icon: 'gpp_maybe',
        text: pick(
          isVi,
          'Vui lòng không nhập mật khẩu cá nhân, dữ liệu thẻ thanh toán hoặc thông tin cá nhân nhạy cảm vào ô brief.',
          'Please do not enter passwords, payment card details, or sensitive personal data into brief fields.',
        ),
      },
    ],
    section4Number: '04',
    section4Heading: pick(
      isVi,
      '4. Thời Hạn Lưu Trữ, Hỗ Trợ & Quyền Yêu Cầu Xóa Dữ Liệu (72 Giờ)',
      '4. Retention, Support & Right to Data Deletion (72-Hour SLA)',
    ),
    section4Body: pick(
      isVi,
      'Bạn có thể thu hồi hoặc xóa khóa 1-Key FAL_KEY và các khóa BYOK tùy chọn ngay lập tức trong ứng dụng bất kỳ lúc nào, và gửi yêu cầu Hỗ trợ hoặc Xóa toàn bộ dữ liệu trực tiếp tại mục "Hỗ trợ & Xóa dữ liệu" trong màn hình làm việc Sophia (/dashboard/settings?tab=account). Mỗi yêu cầu trả về ngay mã biên nhận định danh (psr_...) vào hàng đợi vận hành và được xử lý hoàn tất trong vòng tối đa 72 giờ.',
      'You may revoke or delete your 1-Key FAL_KEY and optional BYOK keys immediately in-app at any time, and submit a Support or Full Data Deletion request directly in the "Support & Data Deletion" panel inside your Sophia workspace (/dashboard/settings?tab=account). Every submission immediately returns a verifiable receipt ID (psr_...) into the operator queue and is fulfilled within 72 hours.',
    ),
    retentionWindowLabel: pick(isVi, 'Lưu trữ media', 'Media Retention'),
    retentionWindowValue: pick(isVi, '0 byte trên Sophia R2 (BYOS R2)', '0 Bytes on Sophia R2 (BYOS R2)'),
    slaLabel: pick(isVi, 'Cam kết xử lý', 'Fulfillment SLA'),
    slaValue: pick(isVi, 'Tối đa 72 giờ', 'Within 72 Hours'),
    receiptFormatLabel: pick(isVi, 'Biên nhận xác thực', 'Verifiable Receipt'),
    receiptFormatValue: 'psr_...',
    footerCopyright: pick(
      isVi,
      `© 2026 ${SOPHIA_LEGAL_OPERATOR_NAME}. Chính sách bảo mật ${SOPHIA_PRIVACY_VERSION}.`,
      `© 2026 ${SOPHIA_LEGAL_OPERATOR_NAME}. Privacy notice ${SOPHIA_PRIVACY_VERSION}.`,
    ),
    footerLinks: [
      { id: 'f-home', label: pick(isVi, 'Trang chủ', 'Home'), href: '/' },
      { id: 'f-guide', label: pick(isVi, 'Tài liệu', 'Docs'), href: '/guide' },
      { id: 'f-pricing', label: pick(isVi, 'Bảng giá', 'Pricing'), href: '/pricing' },
      { id: 'f-terms', label: pick(isVi, 'Điều khoản', 'Terms'), href: '/terms' },
    ],
  };
}
