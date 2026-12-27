import {
  NON_VN_USDT_JURISDICTION_NOTICE,
  SOPHIA_LEGAL_OPERATOR_NAME,
} from '@/seed/config/legal-brand-firewall';

export type M12Locale = 'vi' | 'en';

export interface M12NavLink {
  id: string;
  label: string;
  href: string;
  active?: boolean;
}

export interface M12CommitmentCard {
  id: string;
  icon: string;
  badge: string;
  title: string;
  summary: string;
}

export interface M12TermsClause {
  id: string;
  sectionCode: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface M12LegalContractData {
  priceVnd: string;
  durationDays: number;
  includedMcu: number;
  guaranteedVideos: number;
  supportEmail: string;
  termsVersion: string;
  standardSubscriptionWindowDays: number;
  masterWindowDays: number;
  optionAScopeCopy: string;
  optionARefundCopy: string;
}

export interface M12Content {
  locale: M12Locale;
  brandTitle: string;
  brandSubtitle: string;
  navLinks: M12NavLink[];
  loginLabel: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  versionBadge: string;
  commitmentsHeading: string;
  commitments: M12CommitmentCard[];
  masterTermsHeading: string;
  tocHeading: string;
  clauses: M12TermsClause[];
  governanceCtaTitle: string;
  governanceCtaBody: string;
  privacyLinkLabel: string;
  pricingLinkLabel: string;
  loginCtaLabel: string;
  supportEmail: string;
}

export interface M12GoldenViewProps {
  content: M12Content;
  onSwitchLocale: (next: M12Locale) => void;
  onToggleTheme: () => void;
}

function pick<T>(isVi: boolean, vi: T, en: T): T {
  return isVi ? vi : en;
}

function buildM12Commitments(
  isVi: boolean,
  data: M12LegalContractData,
): M12Content['commitments'] {
  return [
    {
      id: 'byok',
      icon: 'key',
      badge: 'AES-256-GCM',
      title: pick(
        isVi,
        'Chủ Quyền BYOK & Không Phụ Thu Token',
        'BYOK Sovereignty & Zero Markup Guarantee',
      ),
      summary: pick(
        isVi,
        'Khóa 1-Key FAL_KEY và các khóa BYOK tùy chọn (OpenRouter, ElevenLabs, HeyGen) được mã hóa AES-256-GCM trong kho khóa workspace. Chi phí AI tính trực tiếp trên tài khoản nhà cung cấp của bạn với 0% phụ thu.',
        'Your 1-Key FAL_KEY and optional BYOK keys (OpenRouter, ElevenLabs, HeyGen) stay encrypted with AES-256-GCM in your workspace vault. AI provider usage bills directly to your own accounts with 0% Sophia markup.',
      ),
    },
    {
      id: 'billing',
      icon: 'account_balance',
      badge: 'Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key',
      title: pick(
        isVi,
        'Cơ Chế Thanh Toán & Kích Hoạt Minh Bạch',
        'Apache-2.0 BYOC + ZAi MCP Key Billing Mechanics',
      ),
      summary: pick(
        isVi,
        'Tất cả các gói thanh toán qua Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key với IPN webhook xác nhận tự động, minh bạch không phí ẩn.',
        'All tiers settle via Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key with automated IPN webhook activation and transparent billing.',
      ),
    },
    {
      id: 'refund',
      icon: 'gavel',
      badge: pick(isVi, 'Hoàn Tiền Thống Nhất', 'Unified Refund'),
      title: pick(
        isVi,
        'Quyền Hoàn Tiền & Đối Soát Giao Dịch',
        'Refund & Disputed Render Rights',
      ),
      summary: pick(
        isVi,
        `Cửa sổ hoàn tiền tiêu chuẩn ${data.standardSubscriptionWindowDays} ngày (MASTER: ${data.masterWindowDays} ngày), xử lý đối soát trực tiếp qua ${data.supportEmail}.`,
        `${data.standardSubscriptionWindowDays}-day standard refund window (MASTER: ${data.masterWindowDays} days) with direct payout verification via ${data.supportEmail}.`,
      ),
    },
  ];
}

function buildM12Clauses(
  isVi: boolean,
  data: M12LegalContractData,
  vnRailsEnabled: boolean,
): M12TermsClause[] {
  return vnRailsEnabled
      ? [
          {
            id: 'terms-pilot-scope',
            sectionCode: '§ 1',
            title: pick(
              isVi,
              '1. Phạm Vi Gói Thử Nghiệm 14 Ngày — Option A (BASIC pilot_14d)',
              '1. 14-Day Paid Pilot Scope — Option A (BASIC pilot_14d)',
            ),
            bullets: [
              pick(
                isVi,
                `Giá niêm yết một lần: ${data.priceVnd}. Không tự động gia hạn sau khi hết hạn.`,
                `One-time fee: ${data.priceVnd}. Non-auto-renewing after expiration.`,
              ),
              pick(
                isVi,
                `Quyền lợi bao gồm: ${data.durationDays} ngày sử dụng gói BASIC và ${data.includedMcu} MCU (Mekong Compute Units) cho lập kế hoạch chiến dịch, tạo kịch bản AI và tài sản tiếp thị liên kết (affiliate assets).`,
                `Included entitlements: ${data.durationDays} days of BASIC workspace access and ${data.includedMcu} MCU (Mekong Compute Units) for campaign planning, AI script drafting, and affiliate-asset workflows.`,
              ),
              pick(
                isVi,
                `Giới hạn rõ ràng: Bao gồm ${data.guaranteedVideos} lượt dựng video cloud. Tính năng dựng video cloud chỉ áp dụng từ gói Growth (PREMIUM) trở lên.`,
                `Explicit exclusions: Includes ${data.guaranteedVideos} cloud video renders. Cloud video rendering requires Growth (PREMIUM) or higher.`,
              ),
              pick(
                isVi,
                'Không bao gồm tự động đăng công khai lên YouTube/TikTok và không bao gồm suy luận AI không giới hạn.',
                'Does not include public YouTube/TikTok auto-publishing or unlimited AI inference.',
              ),
            ],
          },
          {
            id: 'terms-byok',
            sectionCode: '§ 2',
            title: pick(
              isVi,
              '2. Mô Hình BYOK (Bring Your Own Key) & Chi Phí Nhà Cung Cấp AI Thứ Ba',
              '2. BYOK (Bring Your Own Key) & Third-Party AI Provider Costs',
            ),
            paragraphs: [
              pick(
                isVi,
                `Khách hàng kết nối khóa 1-Key FAL_KEY (fal.ai) và các khóa tùy chọn (OpenRouter, Anthropic, ElevenLabs, HeyGen) qua Setup Wizard. Khóa API được mã hóa AES-256-GCM trong kho khóa workspace của bạn. Mọi chi phí gọi API bên thứ ba do các nhà cung cấp đó thu trực tiếp từ tài khoản của bạn; phí gói ${data.priceVnd} và ${data.includedMcu} MCU của Sophia không chi trả cho hóa đơn nhà cung cấp AI bên thứ ba.`,
                `Customers connect their own 1-Key FAL_KEY (fal.ai) and optional overrides (OpenRouter, Anthropic, ElevenLabs, HeyGen) via the Setup Wizard. Keys are stored encrypted with AES-256-GCM in your workspace vault. All third-party AI provider usage is billed directly to your own provider accounts; Sophia's ${data.priceVnd} pilot fee and ${data.includedMcu} MCU do not pay for third-party provider bills.`,
              ),
            ],
          },
          {
            id: 'terms-payment',
            sectionCode: '§ 3',
            title: pick(
              isVi,
              '3. Thanh Toán & Kích Hoạt Quyền Lợi',
              '3. Payment Settlement & Entitlement Activation',
            ),
            paragraphs: [
              pick(
                isVi,
                `Gói thử nghiệm này chỉ dùng chuyển khoản ngân hàng thủ công với mã tham chiếu riêng cho từng đơn. Quyền truy cập BASIC và ${data.includedMcu} MCU chỉ được cấp một lần, sau khi xác minh giao dịch với ngân hàng và phê duyệt kích hoạt.`,
                `This pilot uses manual bank transfer only, with a unique reference for each order. BASIC access and ${data.includedMcu} MCU are granted once, after bank settlement is independently verified and activation is approved.`,
              ),
            ],
          },
          {
            id: 'terms-refund',
            sectionCode: '§ 4',
            title: pick(isVi, '4. Chính Sách Hoàn Tiền Thống Nhất', '4. Unified Refund Policy'),
            bullets: [
              `${data.optionAScopeCopy}${data.optionARefundCopy}`,
              pick(
                isVi,
                `Gói đăng ký tiêu chuẩn (BASIC, PREMIUM, ENTERPRISE): Cửa sổ yêu cầu hoàn tiền ${data.standardSubscriptionWindowDays} ngày (không hoàn lại thời gian và MCU đã sử dụng). Gói MASTER: cửa sổ ${data.masterWindowDays} ngày.`,
                `Standard subscriptions (BASIC, PREMIUM, ENTERPRISE): ${data.standardSubscriptionWindowDays}-day refund window (used time and consumed MCU are non-refundable). MASTER tier: ${data.masterWindowDays}-day window.`,
              ),
              pick(
                isVi,
                'Chi phí API trả cho nhà cung cấp BYOK bên thứ ba không thuộc phạm vi hoàn tiền của Sophia AI Factory.',
                'Third-party BYOK AI provider charges are never refundable by Sophia AI Factory.',
              ),
              pick(
                isVi,
                `Quy trình hoàn tiền thủ công: Gửi mã đơn hàng về ${data.supportEmail}. Sau khi xác minh điều kiện, quản trị viên sẽ thực hiện chuyển khoản hoàn trả thủ công, cung cấp mã giao dịch ngân hàng đối soát và thu hồi quyền lợi/MCU còn lại của gói thử nghiệm.`,
                `Manual refund process: Email your order ID to ${data.supportEmail}. Once verified, an administrator executes the bank refund, records the bank payout reference, and revokes remaining pilot access and unused pilot MCU.`,
              ),
            ],
          },
          {
            id: 'terms-liability',
            sectionCode: '§ 5',
            title: pick(
              isVi,
              '5. Giới Hạn Trách Nhiệm & Quyền Riêng Tư',
              '5. Limitation of Liability & Privacy',
            ),
            paragraphs: [
              pick(
                isVi,
                'Sophia AI Factory cung cấp công cụ phần mềm hỗ trợ quy trình nội dung và chiến dịch; chúng tôi không cam kết doanh thu, lượt xem hay hoa hồng affiliate cụ thể. Tổng trách nhiệm bồi thường tối đa (nếu có) không vượt quá số tiền thực tế khách hàng đã thanh toán cho gói dịch vụ tương ứng.',
                'Sophia AI Factory provides workflow software for content and campaign operations; we do not guarantee specific revenue, views, or affiliate commissions. Aggregate liability is capped at the fees actually paid by the customer for the applicable plan.',
              ),
            ],
          },
        ]
      : [
          {
            id: 'terms-byok',
            sectionCode: '§ 1',
            title: pick(
              isVi,
              '1. Mô Hình BYOK (Bring Your Own Key) & Chi Phí Nhà Cung Cấp AI Thứ Ba',
              '1. BYOK (Bring Your Own Key) & Third-Party AI Provider Costs',
            ),
            paragraphs: [
              pick(
                isVi,
                'Khách hàng kết nối khóa 1-Key FAL_KEY (fal.ai) và các khóa tùy chọn (OpenRouter, Anthropic, ElevenLabs, HeyGen) qua Setup Wizard để vận hành 4-Tab Video Studio và 5-Gate Viral. Khóa API được mã hóa AES-256-GCM trong kho khóa workspace của bạn. Mọi chi phí gọi API bên thứ ba do các nhà cung cấp đó thu trực tiếp từ tài khoản của bạn và không phải là phí của Sophia AI Factory.',
                'Customers connect their own 1-Key FAL_KEY (fal.ai) and optional overrides (OpenRouter, Anthropic, ElevenLabs, HeyGen) via the Setup Wizard to operate the 4-Tab Video Studio and 5-Gate Viral pipeline. Keys are stored encrypted with AES-256-GCM in your workspace vault. All third-party AI provider usage is billed directly to your own provider accounts and is separate from Sophia AI Factory fees.',
              ),
            ],
          },
          {
            id: 'terms-payment',
            sectionCode: '§ 2',
            title: pick(
              isVi,
              '2. Thanh Toán & Kích Hoạt Quyền Lợi',
              '2. Payment Settlement & Entitlement Activation',
            ),
            paragraphs: [
              pick(
                isVi,
                'Mọi gói bản quyền phần mềm thương mại B2B được thanh toán bằng USD thuần (Pure Fiat USD) qua MoR (Card/ACH cho gói định kỳ) hoặc Hóa đơn Xuất khẩu Phần mềm B2B USD (Payoneer ACH/Card/SWIFT USD) kèm bản Apache-2.0 BYOC miễn phí ($0 phí nền tảng). Quyền lợi được kích hoạt ngay sau khi xác nhận thanh toán hợp lệ.',
                'All commercial B2B software licenses settle in Pure Fiat USD via Merchant of Record (Card/ACH for recurring plans) or B2B Software Export USD Invoices (Payoneer ACH/Card/SWIFT USD), alongside the free Apache-2.0 BYOC engine ($0 platform fee). Entitlements activate upon verified settlement.',
              ),
              pick(isVi, NON_VN_USDT_JURISDICTION_NOTICE.vi, NON_VN_USDT_JURISDICTION_NOTICE.en),
            ],
          },
          {
            id: 'terms-refund',
            sectionCode: '§ 3',
            title: pick(isVi, '3. Chính Sách Hoàn Tiền Thống Nhất', '3. Unified Refund Policy'),
            bullets: [
              pick(
                isVi,
                `Gói đăng ký tiêu chuẩn (BASIC, PREMIUM, ENTERPRISE): Cửa sổ yêu cầu hoàn tiền ${data.standardSubscriptionWindowDays} ngày (không hoàn lại thời gian và MCU đã sử dụng). Gói MASTER: cửa sổ ${data.masterWindowDays} ngày.`,
                `Standard subscriptions (BASIC, PREMIUM, ENTERPRISE): ${data.standardSubscriptionWindowDays}-day refund window (used time and consumed MCU are non-refundable). MASTER tier: ${data.masterWindowDays}-day window.`,
              ),
              pick(
                isVi,
                'Chi phí API trả cho nhà cung cấp BYOK bên thứ ba không thuộc phạm vi hoàn tiền của Sophia AI Factory.',
                'Third-party BYOK AI provider charges are never refundable by Sophia AI Factory.',
              ),
              pick(
                isVi,
                `Quy trình hoàn tiền: Gửi mã đơn hàng về ${data.supportEmail}. Sau khi xác minh điều kiện, yêu cầu hoàn tiền được xử lý qua kênh thanh toán ban đầu và thu hồi quyền lợi/MCU còn lại.`,
                `Refund process: Email your order ID to ${data.supportEmail}. Once verified, the refund is processed via the original payment channel and unused entitlements/MCU are revoked.`,
              ),
            ],
          },
          {
            id: 'terms-liability',
            sectionCode: '§ 4',
            title: pick(
              isVi,
              '4. Giới Hạn Trách Nhiệm & Quyền Riêng Tư',
              '4. Limitation of Liability & Privacy',
            ),
            paragraphs: [
              pick(
                isVi,
                'Sophia AI Factory cung cấp công cụ phần mềm hỗ trợ quy trình nội dung và chiến dịch; chúng tôi không cam kết doanh thu, lượt xem hay hoa hồng affiliate cụ thể. Tổng trách nhiệm bồi thường tối đa (nếu có) không vượt quá số tiền thực tế khách hàng đã thanh toán cho gói dịch vụ tương ứng.',
                'Sophia AI Factory provides workflow software for content and campaign operations; we do not guarantee specific revenue, views, or affiliate commissions. Aggregate liability is capped at the fees actually paid by the customer for the applicable plan.',
              ),
            ],
          },
        ];
}

export function buildM12Content(
  locale: M12Locale,
  data: M12LegalContractData,
  vnRailsEnabled = false,
): M12Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandTitle: 'Sophia AI Factory',
    brandSubtitle: pick(isVi, 'Điều Khoản & Hoàn Tiền', 'Legal & Refund Protocol'),
    navLinks: [
      { id: 'overview', label: pick(isVi, 'Tổng quan', 'Overview'), href: '/' },
      { id: 'features', label: pick(isVi, 'Tính năng', 'Features'), href: '/features' },
      { id: 'pricing', label: pick(isVi, 'Bảng giá', 'Pricing'), href: '/pricing' },
      { id: 'privacy', label: pick(isVi, 'Bảo mật', 'Privacy'), href: '/privacy' },
      { id: 'terms', label: pick(isVi, 'Điều khoản', 'Terms'), href: '/terms', active: true },
    ],
    loginLabel: pick(isVi, 'Đăng nhập', 'Sign In'),
    heroEyebrow: pick(
      isVi,
      `Phiên bản ${data.termsVersion} · Điều Khoản Chính Thức`,
      `Version ${data.termsVersion} · Official Terms of Service`,
    ),
    heroTitle: vnRailsEnabled
      ? pick(
          isVi,
          'Điều Khoản Sử Dụng, Phụ Lục Gói Thử Nghiệm 14 Ngày (Option A) & Chính Sách Hoàn Tiền',
          'Terms of Service, 14-Day Paid Pilot Addendum (Option A) & Refund Policy',
        )
      : pick(
          isVi,
          'Điều Khoản Sử Dụng & Chính Sách Hoàn Tiền',
          'Terms of Service & Refund Policy',
        ),
    heroSubtitle: pick(
      isVi,
      `Áp dụng cho nền tảng ${SOPHIA_LEGAL_OPERATOR_NAME}. Mọi yêu cầu hỗ trợ hoặc hoàn tiền gửi về ${data.supportEmail}.`,
      `Applies to the ${SOPHIA_LEGAL_OPERATOR_NAME} platform. Direct support and refund requests to ${data.supportEmail}.`,
    ),
    versionBadge: `${data.termsVersion} · BYOK AES-256-GCM`,
    commitmentsHeading: pick(isVi, 'Cam Kết Minh Bạch Bằng Ngôn Ngữ Dễ Hiểu', 'Plain-Language Commitments'),
    commitments: buildM12Commitments(isVi, data),
    masterTermsHeading: pick(
      isVi,
      'Điều Khoản Chính Thức & Giao Thức Hoàn Tiền',
      'Sophia AI Factory Master Terms of Service & Refund Protocol',
    ),
    tocHeading: pick(isVi, 'Mục Lục Điều Khoản', 'Clause Navigation'),
    clauses: buildM12Clauses(isVi, data, vnRailsEnabled),
    governanceCtaTitle: pick(
      isVi,
      'Cần Đối Soát Hợp Đồng Hoặc Hỗ Trợ Hoàn Tiền?',
      'Need Contract Verification or Refund Support?',
    ),
    governanceCtaBody: pick(
      isVi,
      `Gửi mã đơn hàng hoặc yêu cầu pháp lý trực tiếp tới ${data.supportEmail} hoặc xem Chính Sách Bảo Mật (Nghị định 13/2023/NĐ-CP).`,
      `Send your order reference or legal inquiry directly to ${data.supportEmail} or review our Privacy & Decree 13/2023/ND-CP Notice.`,
    ),
    privacyLinkLabel: pick(isVi, 'Xem Chính Sách Bảo Mật', 'View Privacy Policy'),
    pricingLinkLabel: pick(isVi, 'Xem Bảng Giá', 'View Pricing'),
    loginCtaLabel: pick(isVi, 'Vào Workspace', 'Open Workspace'),
    supportEmail: data.supportEmail,
  };
}
