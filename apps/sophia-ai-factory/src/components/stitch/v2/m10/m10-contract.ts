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
    policyVersion: '2026-11-pilot-v2',
    eyebrowPrimary: pick(
      isVi,
      'CHÍNH SÁCH BẢO MẬT & XỬ LÝ DỮ LIỆU',
      'PRIVACY POLICY & DATA PROCESSING NOTICE',
    ),
    heroTitle: pick(
      isVi,
      'Chính Sách Bảo Mật & Xử Lý Dữ Liệu — Sophia AI Factory',
      'Privacy Policy & Data Processing Notice — Sophia AI Factory',
    ),
    heroSubtitle: pick(
      isVi,
      'Áp dụng cho Sophia AI Factory (vận hành bởi MekongMind), bao gồm môi trường Private Beta biệt lập.',
      'Applies to Sophia AI Factory (operated by MekongMind), including the isolated Private Beta environment.',
    ),
    backToSophiaLabel: pick(isVi, 'Quay lại Sophia', 'Back to Sophia'),
    backToSophiaHref: '/dashboard/first-value',
    supportDeletionHref: '/dashboard/first-value#support-deletion',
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
        value: 'MekongMind',
      },
      {
        id: 'cipher',
        label: pick(isVi, 'Mã hóa BYOK', 'BYOK Cipher'),
        value: 'AES-256-GCM',
      },
      {
        id: 'db',
        label: pick(isVi, 'CSDL Private Beta', 'Pilot Database'),
        value: 'sophia-pilot-db (D1)',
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
      'MekongMind (đội ngũ vận hành Sophia AI Factory) xử lý dữ liệu tối thiểu cần thiết để cung cấp dịch vụ: địa chỉ email đăng ký được cấp quyền, phiên xác thực Better Auth, khóa API OpenRouter do bạn tự cung cấp (BYOK — lưu mã hóa AES-256-GCM), nội dung mô tả kinh doanh (brief), kịch bản nháp do AI tạo, đánh giá phản hồi và yêu cầu hỗ trợ/xóa dữ liệu trong ứng dụng.',
      'MekongMind (operating Sophia AI Factory) processes only the minimum data needed to deliver the service: your invited account email, Better Auth session state, your self-supplied OpenRouter API key (BYOK — stored encrypted with AES-256-GCM), business briefs, private AI script drafts, product feedback, and in-app support or deletion requests.',
    ),
    section1Tags: pick(
      isVi,
      ['Email được mời', 'Better Auth', 'OpenRouter BYOK (AES-256-GCM)', 'Brief & kịch bản nháp'],
      ['Invited Email', 'Better Auth Session', 'OpenRouter BYOK (AES-256-GCM)', 'Private Briefs & Drafts'],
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
        name: 'Cloudflare (Access, Workers, D1)',
        role: pick(isVi, 'Xác thực vành đai, biên & lưu trữ', 'Perimeter Auth, Edge Compute & Storage'),
        detail: pick(
          isVi,
          'Xác thực vành đai theo đúng địa chỉ email được mời, thực thi ứng dụng ở tầng biên và lưu trữ dữ liệu Private Beta trong cơ sở dữ liệu biệt lập sophia-pilot-db (tách biệt hoàn toàn khỏi cơ sở dữ liệu sản phẩm chính).',
          'Enforces single-email perimeter authentication, edge compute execution, and isolated storage in sophia-pilot-db (strictly separated from production databases).',
        ),
        icon: 'cloud_done',
      },
      {
        id: 'openrouter',
        name: 'OpenRouter (Model: openai/gpt-4o-mini — Customer BYOK)',
        role: pick(isVi, 'Suy luận AI theo khóa tự cấp', 'Customer-Owned AI Inference'),
        detail: pick(
          isVi,
          'Khi bạn bấm kiểm tra khóa hoặc tạo kịch bản, hệ thống giải mã khóa OpenRouter BYOK của bạn trong bộ nhớ tạm để gửi yêu cầu tạo kịch bản tới OpenRouter (hạ tầng AI tại Mỹ/toàn cầu). Hệ thống không ghi plaintext khóa API, nội dung brief hay kịch bản vào nhật ký telemetry ứng dụng.',
          'When you verify your key or generate a script, your OpenRouter BYOK key is decrypted in memory solely to send the prompt to OpenRouter (US/global AI inference). Plaintext API keys, briefs, and generated scripts are never written to application telemetry logs.',
        ),
        icon: 'key',
      },
    ],
    section3Number: '03',
    section3Heading: pick(
      isVi,
      '3. Cam Kết An Toàn Trong Đợt Private Beta',
      '3. Private Beta Safeguards',
    ),
    safeguards: [
      {
        id: 'drafts',
        icon: 'edit_note',
        text: pick(
          isVi,
          'Kịch bản tạo ra là bản nháp riêng tư của bạn — không bao giờ tự động đăng công khai.',
          'Generated scripts are private drafts — never auto-published to social channels.',
        ),
      },
      {
        id: 'zero-fee',
        icon: 'money_off',
        text: pick(
          isVi,
          'Không thu phí nền tảng ($0) và không bật cổng thanh toán trong đợt thử nghiệm.',
          'Zero platform fee ($0) and all payment gateways remain disabled during the beta.',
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
      'Dữ liệu thử nghiệm được lưu trong suốt đợt Private Beta 7 ngày và tối đa 7 ngày sau khi kết thúc để bạn kịp xuất kịch bản. Bạn có thể xóa khóa OpenRouter BYOK ngay lập tức trong ứng dụng bất kỳ lúc nào, và gửi yêu cầu Hỗ trợ hoặc Xóa toàn bộ dữ liệu trực tiếp tại mục "Hỗ trợ & Xóa dữ liệu" ngay trong màn hình làm việc Sophia (/dashboard/first-value#support-deletion). Mỗi yêu cầu trả về ngay mã biên nhận định danh (psr_...) vào hàng đợi trực tiếp của Nhà sáng lập và được xử lý hoàn tất trong vòng tối đa 72 giờ.',
      'Pilot workspace data is retained for the 7-day Private Beta window and up to 7 days afterward so you can export your work. You may remove your OpenRouter BYOK key immediately in-app at any time, and submit a Support or Full Data Deletion request directly in the "Support & Data Deletion" panel inside your Sophia workspace (/dashboard/first-value#support-deletion). Every submission immediately returns a verifiable receipt ID (psr_...) into the Founder operator queue and is fulfilled within 72 hours.',
    ),
    retentionWindowLabel: pick(isVi, 'Cửa sổ lưu trữ', 'Retention Window'),
    retentionWindowValue: pick(isVi, '7 ngày Beta + 7 ngày xuất', '7d Beta + 7d Export'),
    slaLabel: pick(isVi, 'Cam kết xử lý', 'Fulfillment SLA'),
    slaValue: pick(isVi, 'Tối đa 72 giờ', 'Within 72 Hours'),
    receiptFormatLabel: pick(isVi, 'Biên nhận xác thực', 'Verifiable Receipt'),
    receiptFormatValue: 'psr_...',
    footerCopyright: pick(
      isVi,
      '© 2026 Sophia AI Factory (MekongMind). Chính sách bảo mật 2026-11-pilot-v2.',
      '© 2026 Sophia AI Factory (MekongMind). Privacy notice 2026-11-pilot-v2.',
    ),
    footerLinks: [
      { id: 'f-home', label: pick(isVi, 'Trang chủ', 'Home'), href: '/' },
      { id: 'f-guide', label: pick(isVi, 'Tài liệu', 'Docs'), href: '/guide' },
      { id: 'f-pricing', label: pick(isVi, 'Bảng giá', 'Pricing'), href: '/pricing' },
      { id: 'f-terms', label: pick(isVi, 'Điều khoản', 'Terms'), href: '/terms' },
    ],
  };
}
