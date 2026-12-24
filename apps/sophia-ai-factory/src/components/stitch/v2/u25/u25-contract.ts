export type U25Locale = 'vi' | 'en';

export interface U25ProgramStats {
  activePartnersCount: number;
  hasInviteToken: boolean;
  isAuthenticated: boolean;
  lastSyncedAt: number | null;
}

export interface U25KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U25ProgramHighlight {
  id: string;
  category: string;
  title: string;
  badge: string;
  rateLabel: string;
  description: string;
  metaLabel: string;
  metaValue: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U25PolicyPillar {
  id: string;
  icon: string;
  title: string;
  description: string;
  badge: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U25Content {
  locale: U25Locale;
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  statusLabel: string;
  backLabel: string;
  backHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  title: string;
  subtitle: string;
  enrollmentSectionTitle: string;
  enrollmentSectionSubtitle: string;
  enrollmentStatusBadge: string;
  summaryBannerTitle: string;
  summaryBannerSubtitle: string;
  summaryBannerMetricLabel: string;
  summaryBannerMetricValue: string;
  policyNoticeLabel: string;
  policyNoticeBody: string;
  policyNoticeBadge: string;
  kpis: readonly U25KpiCard[];
  highlightsTitle: string;
  highlightsBadge: string;
  highlights: readonly U25ProgramHighlight[];
  policyTitle: string;
  policySubtitle: string;
  policyBadge: string;
  policyPillars: readonly U25PolicyPillar[];
  footerNote: string;
}

interface U25StaticCopy {
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  statusWithToken: string;
  statusNoToken: string;
  backAuth: string;
  backGuest: string;
  secondaryAuth: string;
  secondaryGuest: string;
  title: string;
  subtitle: string;
  enrollmentSectionTitle: string;
  enrollmentSectionSubtitle: string;
  enrollmentBadgeWithToken: string;
  enrollmentBadgeNoToken: string;
  summaryBannerTitle: string;
  summaryBannerSubtitle: string;
  summaryBannerMetricLabel: string;
  policyNoticeLabel: string;
  policyNoticeBody: string;
  policyNoticeBadge: string;
  highlightsTitle: string;
  highlightsBadge: string;
  highlights: readonly U25ProgramHighlight[];
  policyTitle: string;
  policySubtitle: string;
  policyBadge: string;
  policyPillars: readonly U25PolicyPillar[];
  footerNote: string;
}

const STATIC_COPY: Record<U25Locale, U25StaticCopy> = {
  vi: {
    eyebrow: 'ĐỐI TÁC LIÊN KẾT',
    breadcrumbRoot: 'SOPHIA AI FACTORY',
    breadcrumbCurrent: 'Tham gia đối tác',
    statusWithToken: 'Đã phát hiện liên kết mời',
    statusNoToken: 'Cổng xác thực lời mời',
    backAuth: 'Bảng điều khiển',
    backGuest: 'Trang chủ',
    secondaryAuth: 'Cổng đối tác',
    secondaryGuest: 'Đăng nhập',
    title: 'Tham gia Chương trình Đối tác Sophia',
    subtitle:
      'Xác nhận thư mời đối tác chính thức để nhận mã giới thiệu riêng, mức hoa hồng ưu tiên và công cụ theo dõi minh bạch.',
    enrollmentSectionTitle: 'Xác thực & Kích hoạt thư mời đối tác',
    enrollmentSectionSubtitle:
      'Hệ thống tự động kiểm tra tính hợp lệ của liên kết mời trước khi kích hoạt tài khoản đối tác.',
    enrollmentBadgeWithToken: 'Sẵn sàng xác thực',
    enrollmentBadgeNoToken: 'Cần liên kết mời',
    summaryBannerTitle: 'Chương trình đối tác chính thức',
    summaryBannerSubtitle: 'Xác thực thư mời một chạm • Đối soát minh bạch',
    summaryBannerMetricLabel: 'Hoa hồng',
    policyNoticeLabel: 'Cam kết minh bạch:',
    policyNoticeBody:
      'Mọi khoản hoa hồng chỉ phát sinh từ đơn hàng hợp lệ đã xác nhận; hệ thống không tạo số liệu giả hay tự động chi trả.',
    policyNoticeBadge: 'DOANH THU THỰC',
    highlightsTitle: 'Quyền lợi khi kích hoạt đối tác',
    highlightsBadge: '3 Quyền lợi chính',
    highlights: [
      {
        id: 'vip-invite',
        category: 'Gói lời mời ưu tiên',
        title: 'Kích hoạt đối tác trực tiếp',
        badge: 'MỜI RIÊNG',
        rateLabel: 'Hoa hồng tùy chỉnh theo thư mời (mặc định 20%)',
        description:
          'Xác thực liên kết lời mời, nhận ngay mã đối tác riêng và đường dẫn giới thiệu cá nhân hóa.',
        metaLabel: 'Cấp tài khoản',
        metaValue: 'Đối tác ưu tiên',
        icon: 'verified_user',
        accent: 'primary',
      },
      {
        id: 'asset-kits',
        category: 'Tài nguyên truyền thông',
        title: 'Bộ tài liệu giới thiệu chuẩn hóa',
        badge: 'SẴN SÀNG',
        rateLabel: 'Kèm bộ tài liệu chia sẻ khi lời mời có đính kèm',
        description:
          'Sử dụng nội dung song ngữ rõ ràng, trung thực và tuân thủ tiêu chuẩn thương hiệu Sophia.',
        metaLabel: 'Hỗ trợ ngôn ngữ',
        metaValue: 'Tiếng Việt & Tiếng Anh',
        icon: 'inventory_2',
        accent: 'secondary',
      },
      {
        id: 'transparent-ledger',
        category: 'Theo dõi minh bạch',
        title: 'Sổ đối soát doanh thu thực tế',
        badge: 'MINH BẠCH',
        rateLabel: 'Chỉ ghi nhận giao dịch thật, không số liệu ảo',
        description:
          'Quản lý liên kết giới thiệu, trạng thái đối soát và lịch sử thanh toán tập trung tại cổng đối tác.',
        metaLabel: 'Chu kỳ chi trả',
        metaValue: 'Định kỳ 30 ngày',
        icon: 'account_balance',
        accent: 'tertiary',
      },
    ],
    policyTitle: 'Điều kiện tham gia & Chính sách doanh thu thực',
    policySubtitle:
      'Chuẩn mực hợp tác minh bạch giữa Sophia AI Factory và các đối tác giới thiệu.',
    policyBadge: 'TIÊU CHUẨN TUÂN THỦ',
    policyPillars: [
      {
        id: 'single-use-invite',
        icon: 'lock',
        title: 'Lời mời xác thực một lần',
        description:
          'Mỗi liên kết mời đều có thời hạn rõ ràng và chỉ kích hoạt một lần nhằm bảo vệ quyền lợi đối tác.',
        badge: 'Bảo mật',
        accent: 'primary',
      },
      {
        id: 'verified-revenue',
        icon: 'fact_check',
        title: 'Chỉ ghi nhận doanh thu thật',
        description:
          'Hoa hồng được tính trên đơn hàng thanh toán hợp lệ, tuyệt đối không tạo số liệu giả hoặc tự động kích hoạt chi trả.',
        badge: 'Trung thực',
        accent: 'secondary',
      },
      {
        id: 'no-spam-traffic',
        icon: 'gpp_good',
        title: 'Không chấp nhận lưu lượng ảo',
        description:
          'Nghiêm cấm hành vi tạo lượt nhấp tự động, giả mạo nguồn giới thiệu hoặc quảng cáo sai sự thật.',
        badge: 'Tuân thủ',
        accent: 'tertiary',
      },
    ],
    footerNote:
      'Cổng đối tác Sophia AI Factory • Mọi thao tác kích hoạt đều được ghi nhận an toàn.',
  },
  en: {
    eyebrow: 'PARTNER ENROLLMENT',
    breadcrumbRoot: 'SOPHIA AI FACTORY',
    breadcrumbCurrent: 'Affiliate Join',
    statusWithToken: 'Invitation link detected',
    statusNoToken: 'Invitation verification portal',
    backAuth: 'Dashboard',
    backGuest: 'Home',
    secondaryAuth: 'Partner Portal',
    secondaryGuest: 'Sign In',
    title: 'Join the Sophia Partner Program',
    subtitle:
      'Verify your official partner invitation to activate your referral code, custom commission tier, and transparent tracking tools.',
    enrollmentSectionTitle: 'Verify & Activate Partner Invitation',
    enrollmentSectionSubtitle:
      'Your invitation link is validated in real time before activating your partner account.',
    enrollmentBadgeWithToken: 'Ready to verify',
    enrollmentBadgeNoToken: 'Invite link required',
    summaryBannerTitle: 'Official Partner Program',
    summaryBannerSubtitle: 'One-step invite activation • Verified settlement',
    summaryBannerMetricLabel: 'Commission',
    policyNoticeLabel: 'Integrity Policy:',
    policyNoticeBody:
      'Commissions accrue solely from confirmed customer orders; no synthetic metrics or automatic payouts are generated on signup.',
    policyNoticeBadge: 'VERIFIED ORDERS',
    highlightsTitle: 'Partner Activation Benefits',
    highlightsBadge: '3 Core Benefits',
    highlights: [
      {
        id: 'vip-invite',
        category: 'Direct Invitation',
        title: 'Instant Partner Activation',
        badge: 'INVITE-ONLY',
        rateLabel: 'Custom invite commission rate (20% default)',
        description:
          'Validate your invitation link to receive your dedicated partner code and referral URL immediately.',
        metaLabel: 'Partner Tier',
        metaValue: 'VIP Partner',
        icon: 'verified_user',
        accent: 'primary',
      },
      {
        id: 'asset-kits',
        category: 'Partner Enablement',
        title: 'Curated Campaign Asset Kits',
        badge: 'INCLUDED',
        rateLabel: 'Delivered automatically when attached to your invite',
        description:
          'Share accurate bilingual messaging and brand-approved collateral across your audience channels.',
        metaLabel: 'Languages',
        metaValue: 'Vietnamese & English',
        icon: 'inventory_2',
        accent: 'secondary',
      },
      {
        id: 'transparent-ledger',
        category: 'Verified Accounting',
        title: 'Real-Order Settlement Ledger',
        badge: 'VERIFIED',
        rateLabel: 'Only confirmed customer orders accrue commission',
        description:
          'Track referral links, conversion status, and payout schedules inside your partner dashboard.',
        metaLabel: 'Payout Cadence',
        metaValue: 'NET-30 Verified',
        icon: 'account_balance',
        accent: 'tertiary',
      },
    ],
    policyTitle: 'Eligibility & No Synthetic Revenue Policy',
    policySubtitle:
      'Transparent partnership standards protecting Sophia AI Factory and every verified partner.',
    policyBadge: 'COMPLIANCE STANDARD',
    policyPillars: [
      {
        id: 'single-use-invite',
        icon: 'lock',
        title: 'Single-Use Invite Verification',
        description:
          'Every partner invitation carries an expiration window and atomic one-time redemption to protect partner identity.',
        badge: 'Protected',
        accent: 'primary',
      },
      {
        id: 'verified-revenue',
        icon: 'fact_check',
        title: 'Zero Synthetic Revenue',
        description:
          'Commissions accrue strictly from verified paid customer orders — no fabricated metrics or auto-triggered payouts.',
        badge: 'Truthful',
        accent: 'secondary',
      },
      {
        id: 'no-spam-traffic',
        icon: 'gpp_good',
        title: 'No Automated Bot Traffic',
        description:
          'Automated clicks, incentivized traffic, and misleading claims violate partner terms and revoke eligibility.',
        badge: 'Compliance',
        accent: 'tertiary',
      },
    ],
    footerNote:
      'Sophia AI Factory Partner Portal • All activations are securely recorded.',
  },
};

function formatNumber(value: number, locale: U25Locale): string {
  const numLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(numLocale).format(Math.max(0, Math.floor(value)));
}

function formatSyncDate(epochMs: number | null, locale: U25Locale): string {
  if (!epochMs || !Number.isFinite(epochMs)) {
    return locale === 'vi' ? 'Đồng bộ trực tiếp' : 'Live directory';
  }
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Date(epochMs).toLocaleDateString(dateLocale, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function buildU25Kpis(locale: U25Locale, stats: U25ProgramStats): readonly U25KpiCard[] {
  const isVi = locale === 'vi';
  const partnerCountFormatted = formatNumber(stats.activePartnersCount, locale);

  return [
    {
      id: 'commission',
      label: isVi ? 'Mức hoa hồng cơ bản' : 'Base Commission',
      value: '20% – 30%',
      delta: isVi ? 'Theo gói & lời mời' : 'By plan & invite',
      footnote: isVi ? 'Áp dụng cho khách hàng hợp lệ' : 'On verified customer orders',
      icon: 'percent',
      accent: 'primary',
    },
    {
      id: 'tier2',
      label: isVi ? 'Thưởng giới thiệu cấp 2' : 'Tier-2 Override',
      value: '5%',
      delta: isVi ? 'Đối tác đồng hành' : 'Sub-partner tier',
      footnote: isVi ? 'Ghi nhận tự động khi kích hoạt' : 'Tracked automatically on join',
      icon: 'trending_up',
      accent: 'secondary',
    },
    {
      id: 'window',
      label: isVi ? 'Chu kỳ đối soát' : 'Settlement Cycle',
      value: isVi ? '30 ngày' : 'NET-30',
      delta: isVi ? 'Lưu ghi nhận 30 ngày' : '30-day attribution',
      footnote: isVi ? 'Đối soát minh bạch theo đơn thực' : 'Verified real-order settlement',
      icon: 'schedule',
      accent: 'primary',
    },
    {
      id: 'partners',
      label: isVi ? 'Đối tác đang hoạt động' : 'Active Partners',
      value: partnerCountFormatted,
      delta: formatSyncDate(stats.lastSyncedAt, locale),
      footnote: isVi ? 'Dữ liệu thực từ hệ thống' : 'Live platform directory',
      icon: 'verified',
      accent: 'tertiary',
    },
  ];
}

export function buildU25Content(
  locale: U25Locale,
  stats: U25ProgramStats,
): U25Content {
  const copy = STATIC_COPY[locale];

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbRoot: copy.breadcrumbRoot,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    statusLabel: stats.hasInviteToken ? copy.statusWithToken : copy.statusNoToken,
    backLabel: stats.isAuthenticated ? copy.backAuth : copy.backGuest,
    backHref: stats.isAuthenticated ? '/dashboard' : '/',
    secondaryCtaLabel: stats.isAuthenticated ? copy.secondaryAuth : copy.secondaryGuest,
    secondaryCtaHref: stats.isAuthenticated ? '/dashboard/monetization' : '/login',
    title: copy.title,
    subtitle: copy.subtitle,
    enrollmentSectionTitle: copy.enrollmentSectionTitle,
    enrollmentSectionSubtitle: copy.enrollmentSectionSubtitle,
    enrollmentStatusBadge: stats.hasInviteToken
      ? copy.enrollmentBadgeWithToken
      : copy.enrollmentBadgeNoToken,
    summaryBannerTitle: copy.summaryBannerTitle,
    summaryBannerSubtitle: copy.summaryBannerSubtitle,
    summaryBannerMetricLabel: copy.summaryBannerMetricLabel,
    summaryBannerMetricValue: '20% – 30%',
    policyNoticeLabel: copy.policyNoticeLabel,
    policyNoticeBody: copy.policyNoticeBody,
    policyNoticeBadge: copy.policyNoticeBadge,
    kpis: buildU25Kpis(locale, stats),
    highlightsTitle: copy.highlightsTitle,
    highlightsBadge: copy.highlightsBadge,
    highlights: copy.highlights,
    policyTitle: copy.policyTitle,
    policySubtitle: copy.policySubtitle,
    policyBadge: copy.policyBadge,
    policyPillars: copy.policyPillars,
    footerNote: copy.footerNote,
  };
}
