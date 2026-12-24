export type A01Locale = 'vi' | 'en';

export interface A01AuditEvent {
  id: string;
  actionType: string;
  actorUserId: string;
  createdAtEpoch: number;
}

export interface A01RecentSignup {
  userId: string;
  displayLabel: string;
  tier: string;
  role: string;
  createdAtRaw: string | number | null;
}

export interface A01Telemetry {
  totalUsersCount: number;
  activeSubscriptionsCount: number;
  pendingPayoutsCount: number;
  quiescenceActive: boolean;
  quiescenceKnown: boolean;
  deploySha: string | null;
  operatorEmail: string | null;
  recentAuditEvents: readonly A01AuditEvent[];
  dataLoadFailed: boolean;
}

export interface A01PostureCard {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  statusLabel: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A01AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface A01Content {
  locale: A01Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  primaryCtaLabel: string;
  secondaryCtaLabel: string;
  statusHealthyLabel: string;
  statusQuiescenceLabel: string;
  statusUnknownLabel: string;
  statusStripClusterLabel: string;
  deployShaLabel: string;
  deployShaUnavailable: string;
  operatorLabel: string;
  dataWarningTitle: string;
  dataWarningDescription: string;
  metricUsersLabel: string;
  metricUsersCaption: string;
  metricSubscriptionsLabel: string;
  metricSubscriptionsCaption: string;
  metricPayoutsLabel: string;
  metricPayoutsCaption: string;
  metricQuiescenceLabel: string;
  metricQuiescenceActiveCaption: string;
  metricQuiescenceNormalCaption: string;
  metricQuiescenceUnknownCaption: string;
  quiescenceBannerEyebrow: string;
  quiescenceBannerActiveTitle: string;
  quiescenceBannerNormalTitle: string;
  quiescenceBannerActionLabel: string;
  postureSectionTitle: string;
  postureCards: readonly A01PostureCard[];
  quickActionsTitle: string;
  auditSectionEyebrow: string;
  auditSectionTitle: string;
  auditSectionSubtitle: string;
  auditViewAllLabel: string;
  auditColAction: string;
  auditColActor: string;
  auditColTime: string;
  auditEmptyTitle: string;
  auditEmptyDescription: string;
  overviewSectionEyebrow: string;
  overviewSectionTitle: string;
  overviewSectionSubtitle: string;
  governanceActionsTitle: string;
  navSectionTitle: string;
  navItems: readonly A01AdminNavItem[];
  mobileNavItems: readonly A01AdminNavItem[];
  footerCaption: string;
  overviewNavLabel: string;
  topbarBreadcrumb: string;
  inspectLabel: string;
  d1Heading: string;
  d1ConnectedBadge: string;
  d1ConnectedDesc: string;
  d1FailedBadge: string;
  d1FailedDesc: string;
  quiescenceOpenBadge: string;
  quiescenceOpenDesc: string;
  quiescenceActiveBadge: string;
  quiescenceActiveDesc: string;
  quiescenceUnknownBadge: string;
  quiescenceUnknownDesc: string;
  signupsHeading: string;
  signupsSubtitle: string;
  signupsEmptyTitle: string;
  signupsEmptyDesc: string;
  signupsErrorTitle: string;
  signupsErrorDesc: string;
}

const A01_CONTENT_BY_LOCALE: Record<A01Locale, A01Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • TRUNG TÂM ĐIỀU HÀNH',
    title: 'Trung Tâm Điều Hành Quản Trị',
    subtitle:
      'Giám sát tổng quan hệ thống Sophia theo dữ liệu thực từ cơ sở dữ liệu, kiểm soát trạng thái vận hành, chi trả đối tác và nhật ký kiểm toán.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    primaryCtaLabel: 'Mở Kho kiểm toán',
    secondaryCtaLabel: 'Phân tích tăng trưởng',
    statusHealthyLabel: 'Hệ thống ổn định',
    statusQuiescenceLabel: 'Đang tạm dừng xuất bản',
    statusUnknownLabel: 'Chưa xác định trạng thái',
    statusStripClusterLabel: 'Bản triển khai',
    deployShaLabel: 'Mã bản triển khai',
    deployShaUnavailable: 'Chưa gắn mã bản dựng',
    operatorLabel: 'Quản trị viên',
    dataWarningTitle: 'Một phần dữ liệu tổng hợp chưa tải đầy đủ',
    dataWarningDescription:
      'Một số bảng dữ liệu chưa phản hồi trong lần tải này. Các chỉ số hiển thị phản ánh phần dữ liệu đã đọc thành công.',
    metricUsersLabel: 'Hồ sơ người dùng',
    metricUsersCaption: 'Tổng hồ sơ đã ghi nhận trong cơ sở dữ liệu',
    metricSubscriptionsLabel: 'Gói đang hoạt động',
    metricSubscriptionsCaption: 'Thuê bao đang kích hoạt trên hệ thống',
    metricPayoutsLabel: 'Chi trả chờ xử lý',
    metricPayoutsCaption: 'Yêu cầu thanh toán cần quản trị viên duyệt',
    metricQuiescenceLabel: 'Chế độ tạm dừng xuất bản',
    metricQuiescenceActiveCaption: 'Đang chặn luồng xuất bản tự động để bảo vệ hệ thống',
    metricQuiescenceNormalCaption: 'Luồng xuất bản đang mở và vận hành bình thường',
    metricQuiescenceUnknownCaption: 'Không đọc được cờ trạng thái tạm dừng hiện tại',
    quiescenceBannerEyebrow: 'TRẠNG THÁI VẬN HÀNH',
    quiescenceBannerActiveTitle: 'Đang bật chế độ tạm dừng xuất bản an toàn',
    quiescenceBannerNormalTitle: 'Hệ thống xuất bản đang hoạt động bình thường',
    quiescenceBannerActionLabel: 'Giám sát',
    postureSectionTitle: 'Lớp bảo vệ nền tảng',
    postureCards: [
      {
        id: 'auth-guard',
        eyebrow: 'BẢO VỆ TRUY CẬP',
        title: 'Xác thực phiên & Phân quyền quản trị',
        description:
          'Kiểm tra phiên đăng nhập và đối chiếu vai trò quản trị trực tiếp trên máy chủ trước khi tải dữ liệu.',
        statusLabel: 'Đã bật',
        icon: 'verified_user',
        accent: 'primary',
      },
      {
        id: 'key-enclave',
        eyebrow: 'BẢO MẬT KHÓA',
        title: 'Kho khóa mã hóa do khách hàng tự quản lý',
        description:
          'Khóa dịch vụ trí tuệ nhân tạo do từng khách hàng tự nhập và lưu trữ ở dạng mã hóa tách biệt.',
        statusLabel: 'Mã hóa',
        icon: 'lock_reset',
        accent: 'tertiary',
      },
      {
        id: 'payment-rails',
        eyebrow: 'THANH TOÁN',
        title: 'Cổng thanh toán quốc tế & nội địa',
        description:
          'Hỗ trợ kích hoạt gói tự động qua cổng thanh toán tiền mã hóa và chuyển khoản nội địa Việt Nam.',
        statusLabel: 'Sẵn sàng',
        icon: 'payments',
        accent: 'secondary',
      },
    ],
    quickActionsTitle: 'Thao tác nhanh quản trị',
    auditSectionEyebrow: 'NHẬT KÝ KIỂM TOÁN',
    auditSectionTitle: 'Hoạt động quản trị gần đây',
    auditSectionSubtitle: 'Các bản ghi thao tác mới nhất từ bảng nhật ký kiểm toán quản trị.',
    auditViewAllLabel: 'Xem toàn bộ kho kiểm toán',
    auditColAction: 'Thao tác',
    auditColActor: 'Người thực hiện',
    auditColTime: 'Thời điểm',
    auditEmptyTitle: 'Chưa có bản ghi kiểm toán gần đây',
    auditEmptyDescription:
      'Khi quản trị viên thực hiện thao tác thay đổi cấu hình hoặc duyệt chi trả, lịch sử sẽ hiển thị tại đây.',
    overviewSectionEyebrow: 'BẢNG ĐIỀU KHIỂN CHI TIẾT',
    overviewSectionTitle: 'Tình trạng vận hành & Đăng ký gần đây',
    overviewSectionSubtitle:
      'Trạng thái kết nối cơ sở dữ liệu D1, chế độ tạm dừng xuất bản và danh sách hồ sơ đăng ký mới nhất.',
    governanceActionsTitle: 'Điều hướng quản trị trọng yếu',
    navSectionTitle: 'Phân khu quản trị',
    navItems: [
      {
        id: 'growth-analytics',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Phân tích tăng trưởng',
        shortLabel: 'Tăng trưởng',
        description: 'Theo dõi phễu chuyển đổi và doanh thu định kỳ',
      },
      {
        id: 'audit-vault',
        href: '/admin/audit-vault',
        icon: 'shield_lock',
        label: 'Kho kiểm toán',
        shortLabel: 'Kiểm toán',
        description: 'Tra cứu chuỗi nhật ký kiểm toán hệ thống',
      },
      {
        id: 'affiliate-payouts',
        href: '/admin/affiliate-payouts',
        icon: 'account_balance_wallet',
        label: 'Duyệt chi trả đối tác',
        shortLabel: 'Chi trả',
        description: 'Kiểm tra và xử lý hàng đợi thanh toán hoa hồng',
      },
      {
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'Thương hiệu riêng',
        shortLabel: 'Thương hiệu',
        description: 'Quản lý tên miền tùy chỉnh và nhận diện khách thuê',
      },
      {
        id: 'unit-economics',
        href: '/admin/unit-economics',
        icon: 'account_balance',
        label: 'Kinh tế đơn vị',
        shortLabel: 'Kinh tế',
        description: 'Biên lợi nhuận và chi phí vận hành theo khách hàng',
      },
      {
        id: 'monitoring',
        href: '/dashboard/admin/monitoring',
        icon: 'hub',
        label: 'Giám sát hệ thống',
        shortLabel: 'Giám sát',
        description: 'Kiểm tra trạng thái dịch vụ và cầu dao bảo vệ',
      },
    ],
    mobileNavItems: [
      {
        id: 'center',
        href: '/admin',
        icon: 'dashboard',
        label: 'Trung tâm',
        shortLabel: 'Trung tâm',
        description: 'Tổng quan quản trị',
      },
      {
        id: 'audit',
        href: '/admin/audit-vault',
        icon: 'gavel',
        label: 'Kiểm toán',
        shortLabel: 'Kiểm toán',
        description: 'Kho kiểm toán',
      },
      {
        id: 'payouts',
        href: '/admin/affiliate-payouts',
        icon: 'payments',
        label: 'Chi trả',
        shortLabel: 'Chi trả',
        description: 'Hàng đợi chi trả',
      },
    ],
    footerCaption: 'Sophia Quản trị • Trung tâm điều hành nền tảng',
    overviewNavLabel: 'Tổng quan',
    topbarBreadcrumb: 'QUẢN TRỊ / TRUNG TÂM ĐIỀU HÀNH',
    inspectLabel: 'Kiểm tra',
    d1Heading: 'Kết nối D1 & Mã bản dựng',
    d1ConnectedBadge: 'Đã kết nối D1',
    d1ConnectedDesc: 'Các truy vấn quản trị đang đọc dữ liệu thực trực tiếp từ Cloudflare D1.',
    d1FailedBadge: 'Lỗi đọc dữ liệu D1',
    d1FailedDesc:
      'Một hoặc nhiều truy vấn D1 chưa phản hồi thành công. Trạng thái vận hành được giữ an toàn cho đến khi khôi phục.',
    quiescenceOpenBadge: 'Đang mở luồng',
    quiescenceOpenDesc: 'Trạng thái xác thực từ D1 cho thấy luồng xuất bản đang hoạt động bình thường.',
    quiescenceActiveBadge: 'Đang tạm dừng',
    quiescenceActiveDesc: 'Hệ thống đang chặn luồng xuất bản tự động theo cơ chế an toàn fail-closed.',
    quiescenceUnknownBadge: 'Chưa xác minh',
    quiescenceUnknownDesc:
      'Không đọc được trạng thái tạm dừng xuất bản từ bộ lưu trữ chính. Kiểm tra ngay tại mục Giám sát.',
    signupsHeading: 'Hồ sơ đăng ký gần đây',
    signupsSubtitle: 'Dữ liệu thực từ bảng user_profiles',
    signupsEmptyTitle: 'Chưa có hồ sơ người dùng nào',
    signupsEmptyDesc: 'Hồ sơ người dùng mới tạo sẽ hiển thị tại đây ngay sau khi ghi vào D1.',
    signupsErrorTitle: 'Không thể tải danh sách hồ sơ đăng ký',
    signupsErrorDesc: 'Truy vấn bảng user_profiles thất bại trong lần tải này.',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • COMMAND CENTER',
    title: 'Admin Overview Command Center',
    subtitle:
      'Real-time operational oversight of Sophia AI Factory backed by live D1 telemetry, publishing quiescence controls, payout queues, and audit logs.',
    backToDashboardLabel: 'Back to Dashboard',
    primaryCtaLabel: 'Open Audit Vault',
    secondaryCtaLabel: 'Growth Analytics',
    statusHealthyLabel: 'Systems Nominal',
    statusQuiescenceLabel: 'Quiescence Active',
    statusUnknownLabel: 'State Unavailable',
    statusStripClusterLabel: 'Deploy Build',
    deployShaLabel: 'Worker Build SHA',
    deployShaUnavailable: 'Unset in runtime',
    operatorLabel: 'Operator',
    dataWarningTitle: 'Some telemetry queries did not complete',
    dataWarningDescription:
      'One or more D1 queries returned an error during this render. Displayed figures reflect successfully loaded records.',
    metricUsersLabel: 'User Profiles',
    metricUsersCaption: 'Total profiles stored in D1',
    metricSubscriptionsLabel: 'Active Subscriptions',
    metricSubscriptionsCaption: 'Currently active tenant subscriptions',
    metricPayoutsLabel: 'Pending Payouts',
    metricPayoutsCaption: 'Payout requests awaiting admin review',
    metricQuiescenceLabel: 'Publishing Quiescence',
    metricQuiescenceActiveCaption: 'Automated publishing is paused fail-closed',
    metricQuiescenceNormalCaption: 'Publishing pipelines are open and nominal',
    metricQuiescenceUnknownCaption: 'Unable to verify quiescence store state',
    quiescenceBannerEyebrow: 'OPERATIONAL POSTURE',
    quiescenceBannerActiveTitle: 'Fail-closed publishing quiescence is active',
    quiescenceBannerNormalTitle: 'Publishing pipelines are operating normally',
    quiescenceBannerActionLabel: 'Monitor',
    postureSectionTitle: 'Platform Security Posture',
    postureCards: [
      {
        id: 'auth-guard',
        eyebrow: 'SECURITY GUARD',
        title: 'Better Auth & Admin RBAC',
        description:
          'Server-side session validation and D1 admin role verification enforced before loading operational data.',
        statusLabel: 'Enforced',
        icon: 'verified_user',
        accent: 'primary',
      },
      {
        id: 'key-enclave',
        eyebrow: 'KEY ENCLAVE',
        title: 'Encrypted BYOK Vault',
        description:
          'Customer-owned AI provider credentials encrypted per tenant with zero operator key sharing.',
        statusLabel: 'Encrypted',
        icon: 'lock_reset',
        accent: 'tertiary',
      },
      {
        id: 'payment-rails',
        eyebrow: 'PAYMENT RAILS',
        title: 'Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key',
        description:
          'Automated tier activation backed by Apache-2.0 BYOC + ZAi MCP Key IPN webhook verification.',
        statusLabel: 'Ready',
        icon: 'payments',
        accent: 'secondary',
      },
    ],
    quickActionsTitle: 'Admin Quick Actions',
    auditSectionEyebrow: 'AUDIT STREAM',
    auditSectionTitle: 'Recent Admin Activity',
    auditSectionSubtitle: 'Latest recorded mutations from the immutable admin audit log table.',
    auditViewAllLabel: 'View Full Audit Vault',
    auditColAction: 'Action',
    auditColActor: 'Actor',
    auditColTime: 'Timestamp',
    auditEmptyTitle: 'No recent audit events recorded',
    auditEmptyDescription:
      'Admin configuration updates, payout approvals, and operational mutations will appear here automatically.',
    overviewSectionEyebrow: 'DETAILED WORKSPACE',
    overviewSectionTitle: 'Runtime Health & Recent Signups',
    overviewSectionSubtitle:
      'Authoritative publishing quiescence state, live D1 connectivity status, and latest user signups.',
    governanceActionsTitle: 'Governance Actions',
    navSectionTitle: 'Admin Modules',
    navItems: [
      {
        id: 'growth-analytics',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Growth Analytics',
        shortLabel: 'Growth',
        description: 'Conversion funnel and recurring revenue tracking',
      },
      {
        id: 'audit-vault',
        href: '/admin/audit-vault',
        icon: 'shield_lock',
        label: 'Audit Vault',
        shortLabel: 'Audit',
        description: 'Inspect cryptographic audit logs and trails',
      },
      {
        id: 'affiliate-payouts',
        href: '/admin/affiliate-payouts',
        icon: 'account_balance_wallet',
        label: 'Affiliate Payouts',
        shortLabel: 'Payouts',
        description: 'Review and settle pending partner payouts',
      },
      {
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'White-Label Domains',
        shortLabel: 'Branding',
        description: 'Manage custom hostnames and tenant branding',
      },
      {
        id: 'unit-economics',
        href: '/admin/unit-economics',
        icon: 'account_balance',
        label: 'Unit Economics',
        shortLabel: 'Economics',
        description: 'Per-tenant margin and infrastructure cost telemetry',
      },
      {
        id: 'monitoring',
        href: '/dashboard/admin/monitoring',
        icon: 'hub',
        label: 'System Monitoring',
        shortLabel: 'Monitor',
        description: 'Inspect service health and circuit breakers',
      },
    ],
    mobileNavItems: [
      {
        id: 'center',
        href: '/admin',
        icon: 'dashboard',
        label: 'Center',
        shortLabel: 'Center',
        description: 'Admin command overview',
      },
      {
        id: 'audit',
        href: '/admin/audit-vault',
        icon: 'gavel',
        label: 'Audit',
        shortLabel: 'Audit',
        description: 'Cryptographic audit vault',
      },
      {
        id: 'payouts',
        href: '/admin/affiliate-payouts',
        icon: 'payments',
        label: 'Payouts',
        shortLabel: 'Payouts',
        description: 'Partner payout queue',
      },
    ],
    footerCaption: 'Sophia Admin • Platform Command Center',
    overviewNavLabel: 'Overview',
    topbarBreadcrumb: 'ADMIN / COMMAND CENTER',
    inspectLabel: 'Inspect',
    d1Heading: 'D1 Connectivity & Build SHA',
    d1ConnectedBadge: 'D1 Connected',
    d1ConnectedDesc: 'Admin telemetry queries are reading live records directly from Cloudflare D1.',
    d1FailedBadge: 'D1 Read Degraded',
    d1FailedDesc:
      'One or more D1 queries failed during this render. Operational status is withheld until connectivity recovers.',
    quiescenceOpenBadge: 'Open & Nominal',
    quiescenceOpenDesc: 'Authoritative D1 state confirms publishing pipelines are open and nominal.',
    quiescenceActiveBadge: 'Paused (Fail-Closed)',
    quiescenceActiveDesc: 'Automated publishing is actively paused to protect downstream channels.',
    quiescenceUnknownBadge: 'Unverified',
    quiescenceUnknownDesc:
      'Could not verify authoritative publishing quiescence state. Inspect System Monitoring immediately.',
    signupsHeading: 'Recent User Signups',
    signupsSubtitle: 'Live records from user_profiles',
    signupsEmptyTitle: 'No user profiles recorded yet',
    signupsEmptyDesc: 'New user profiles will appear here automatically once written to D1.',
    signupsErrorTitle: 'Unable to load recent user signups',
    signupsErrorDesc: 'Querying user_profiles failed during this render.',
  },
};

export function buildA01Content(locale: A01Locale): A01Content {
  return A01_CONTENT_BY_LOCALE[locale];
}

export function getA01IntlLocale(locale: A01Locale): 'vi-VN' | 'en-US' {
  return locale === 'vi' ? 'vi-VN' : 'en-US';
}

export function formatA01Number(value: number, locale: A01Locale): string {
  return value.toLocaleString(getA01IntlLocale(locale));
}

function formatUtcStamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm} UTC`;
}

export function formatA01Timestamp(epochSeconds: number, _locale: A01Locale): string {
  if (!Number.isFinite(epochSeconds) || epochSeconds <= 0) {
    return '—';
  }
  const ms = epochSeconds > 1_000_000_000_000 ? epochSeconds : epochSeconds * 1000;
  return formatUtcStamp(new Date(ms));
}

export function formatA01DateValue(
  rawValue: string | number | null | undefined,
  locale: A01Locale,
): string {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return '—';
  }
  if (typeof rawValue === 'number') {
    return formatA01Timestamp(rawValue, locale);
  }
  const trimmed = rawValue.trim();
  if (/^\d+$/.test(trimmed)) {
    return formatA01Timestamp(Number(trimmed), locale);
  }
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return formatUtcStamp(parsed);
}

export function resolveA01QuiescenceStatus(
  content: A01Content,
  telemetry: A01Telemetry,
): {
  label: string;
  caption: string;
  isAlert: boolean;
} {
  if (!telemetry.quiescenceKnown) {
    return {
      label: content.statusUnknownLabel,
      caption: content.metricQuiescenceUnknownCaption,
      isAlert: false,
    };
  }
  if (telemetry.quiescenceActive) {
    return {
      label: content.statusQuiescenceLabel,
      caption: content.metricQuiescenceActiveCaption,
      isAlert: true,
    };
  }
  return {
    label: content.statusHealthyLabel,
    caption: content.metricQuiescenceNormalCaption,
    isAlert: false,
  };
}
