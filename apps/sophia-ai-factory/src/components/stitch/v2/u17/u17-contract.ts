export type U17Locale = 'vi' | 'en';

export interface U17ProtocolItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  accent: 'primary' | 'tertiary' | 'secondary';
}

export interface U17StudioMetrics {
  grossEarningsFormatted: string;
  creatorRoyaltyFormatted: string;
  availableBalanceFormatted: string;
  templateCount: number;
  totalUses: number;
  withdrawalCount: number;
  averageRatingFormatted: string;
  totalReviews: number;
}

export interface U17Content {
  locale: U17Locale;
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  backToDashboardLabel: string;
  title: string;
  subtitle: string;
  statusBadge: string;
  protocolBadge: string;
  newTemplateCta: string;
  withdrawCta: string;
  kpiGrossLabel: string;
  kpiGrossHint: string;
  kpiRoyaltyLabel: string;
  kpiRoyaltyHint: string;
  kpiBalanceLabel: string;
  kpiBalanceHint: string;
  kpiTemplatesLabel: string;
  kpiUsesSuffix: string;
  kpiReviewsSuffix: string;
  registryTitle: string;
  registrySubtitle: string;
  registryLiveBadge: string;
  settlementTitle: string;
  settlementBadge: string;
  settlementDescription: string;
  settlementBalanceHint: string;
  usdtRailLabel: string;
  vietQrRailLabel: string;
  protocolTitle: string;
  protocolSubtitle: string;
  protocolFooterNote: string;
  settingsLinkLabel: string;
  protocolItems: readonly U17ProtocolItem[];
}

const U17_CONTENT_BY_LOCALE: Record<U17Locale, U17Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'PHÒNG SÁNG TẠO • GIAO THỨC 70/30',
    breadcrumbRoot: 'Bảng điều khiển',
    breadcrumbCurrent: 'Phòng sáng tạo',
    backToDashboardLabel: 'Quay lại bảng điều khiển',
    title: 'Phòng Sáng Tạo & Chia Sẻ Doanh Thu 70/30',
    subtitle:
      'Đóng gói mẫu video có khả năng lan tỏa, nhận tự động 70% hoa hồng tác giả và rút tiền nhanh chóng qua ví USDT (Apache-2.0 BYOC (NO-SaaS)).',
    statusBadge: 'Phòng sáng tạo đang hoạt động',
    protocolBadge: 'Chia sẻ 70/30 minh bạch',
    newTemplateCta: 'Đăng mẫu mới',
    withdrawCta: 'Rút tiền hoa hồng',
    kpiGrossLabel: 'Doanh thu gộp',
    kpiGrossHint: 'Tổng doanh thu từ kích hoạt mẫu',
    kpiRoyaltyLabel: 'Hoa hồng tác giả (70%)',
    kpiRoyaltyHint: 'Tự động ghi nhận chính xác theo tỷ lệ 70%',
    kpiBalanceLabel: 'Số dư khả dụng',
    kpiBalanceHint: 'Sẵn sàng rút về ví USDT (Apache-2.0 BYOC (NO-SaaS))',
    kpiTemplatesLabel: 'Mẫu & đánh giá',
    kpiUsesSuffix: 'lượt dùng',
    kpiReviewsSuffix: 'đánh giá',
    registryTitle: 'Danh mục mẫu & lịch sử rút tiền',
    registrySubtitle:
      'Quản lý trạng thái duyệt mẫu video, lượt sử dụng thực tế và theo dõi yêu cầu thanh toán của bạn.',
    registryLiveBadge: 'Dữ liệu trực tiếp',
    settlementTitle: 'Thanh toán & rút tiền qua Apache-2.0 BYOC + ZAi MCP Key',
    settlementBadge: 'Hỗ trợ USDT',
    settlementDescription:
      'Yêu cầu rút số dư hoa hồng khả dụng trực tiếp về ví USDT qua cổng Apache-2.0 BYOC (NO-SaaS) (TRC-20 / ERC-20).',
    settlementBalanceHint: 'số dư có thể rút',
    usdtRailLabel: 'Rút qua USDT (TRC-20)',
    vietQrRailLabel: 'Rút qua Apache-2.0 BYOC + ZAi MCP Key',
    protocolTitle: 'Bảo vệ tác giả & minh bạch doanh thu',
    protocolSubtitle: 'Cơ chế phân bổ hoa hồng rõ ràng và bảo mật tài khoản theo không gian làm việc.',
    protocolFooterNote: 'Cài đặt không gian làm việc',
    settingsLinkLabel: 'Mở cài đặt',
    protocolItems: [
      {
        id: 'royalty',
        icon: 'verified',
        title: 'Phân bổ hoa hồng 70/30 tự động',
        subtitle: 'Ghi nhận trực tiếp khi khách hàng kích hoạt mẫu',
        statusLabel: 'Đang áp dụng',
        accent: 'primary',
      },
      {
        id: 'rails',
        icon: 'account_balance_wallet',
        title: 'Rút tiền quốc tế qua Apache-2.0 BYOC + ZAi MCP Key',
        subtitle: 'Hỗ trợ thanh toán và rút hoa hồng trực tiếp về ví USDT',
        statusLabel: 'Sẵn sàng',
        accent: 'tertiary',
      },
    ],
  },
  en: {
    locale: 'en',
    eyebrow: 'CREATOR STUDIO • 70/30 PROTOCOL',
    breadcrumbRoot: 'Dashboard',
    breadcrumbCurrent: 'Creator Studio',
    backToDashboardLabel: 'Back to Dashboard',
    title: 'Creator Studio & 70/30 Royalty Protocol',
    subtitle:
      'Package viral video recipes, earn 70% automatic creator royalties, and withdraw funds via Apache-2.0 BYOC + ZAi MCP Key.',
    statusBadge: 'Creator Studio Active',
    protocolBadge: '70/30 Royalty Split',
    newTemplateCta: 'New Template',
    withdrawCta: 'Withdraw Earnings',
    kpiGrossLabel: 'Gross Volume',
    kpiGrossHint: '100% template activation fees',
    kpiRoyaltyLabel: 'Creator Royalties (70%)',
    kpiRoyaltyHint: 'Exact integer 70% creator allocation',
    kpiBalanceLabel: 'Available Balance',
    kpiBalanceHint: 'Ready for Apache-2.0 BYOC + ZAi MCP Key withdrawal',
    kpiTemplatesLabel: 'Templates & Rating',
    kpiUsesSuffix: 'uses',
    kpiReviewsSuffix: 'reviews',
    registryTitle: 'Template Registry & Payout History',
    registrySubtitle:
      'Manage your published video templates, review statuses, usage counts, and withdrawal requests.',
    registryLiveBadge: 'Live Ledger Data',
    settlementTitle: 'Apache-2.0 BYOC + ZAi MCP Key Royalty Settlement',
    settlementBadge: 'USDT Rail Active',
    settlementDescription:
      'Request payouts from your available royalty balance directly to your USDT wallet via Apache-2.0 BYOC (NO-SaaS) (TRC-20 / ERC-20).',
    settlementBalanceHint: 'available to withdraw',
    usdtRailLabel: 'Withdraw via USDT (TRC-20)',
    vietQrRailLabel: 'Withdraw via Apache-2.0 BYOC + ZAi MCP Key',
    protocolTitle: 'Creator Protection & Royalty Ledger',
    protocolSubtitle: 'Transparent revenue sharing with workspace-scoped account protection.',
    protocolFooterNote: 'Workspace preferences',
    settingsLinkLabel: 'Open Settings',
    protocolItems: [
      {
        id: 'royalty',
        icon: 'verified',
        title: 'Automatic 70/30 Royalty Split',
        subtitle: 'Recorded directly on every template activation',
        statusLabel: 'Active',
        accent: 'primary',
      },
      {
        id: 'rails',
        icon: 'account_balance_wallet',
        title: 'Apache-2.0 BYOC + ZAi MCP Key Payout Rail',
        subtitle: 'Supports direct global USDT wallet settlement via Apache-2.0 BYOC (NO-SaaS)',
        statusLabel: 'Ready',
        accent: 'tertiary',
      },
    ],
  },
};

export function buildU17Content(locale: U17Locale): U17Content {
  return U17_CONTENT_BY_LOCALE[locale];
}

export function formatU17Usd(cents: number, locale: U17Locale): string {
  const numberLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return `$${(cents / 100).toLocaleString(numberLocale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
