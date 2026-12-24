import type {
  AcceptanceStatus,
  CustomerHandoverRecord,
  HandoverStatus,
} from '@/seed/handover/handover-types';
import type { HandoverAdminConsoleStats } from '@/forest/components/handover/admin-console/types';

export type A19Locale = 'vi' | 'en';

export interface A19RecentHandoverSummary {
  id: string;
  agencyName: string;
  tier: string;
  status: HandoverStatus;
  acceptanceStatus: AcceptanceStatus;
  hasCertificate: boolean;
  createdAt: number;
}

export interface A19Telemetry {
  adminId: string;
  totalCount: number;
  pendingCount: number;
  activeCount: number;
  acceptedCount: number;
  rejectedCount: number;
  atRiskCount: number;
  verifiedCount: number;
  certifiedCount: number;
  acceptanceRatePercent: number;
  recentHandovers: readonly A19RecentHandoverSummary[];
  hasLoadError: boolean;
}

export interface A19SafeguardItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A19AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A19Content {
  locale: A19Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  truthBadgeError: string;
  statusAttentionNeeded: string;
  statusReady: string;
  statusEmpty: string;
  statusError: string;
  policyBadge: string;
  policyBannerEyebrow: string;
  policyBannerTitle: string;
  policyBannerDescription: string;
  adminScopeLabel: string;
  loadErrorEyebrow: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  metricTotalLabel: string;
  metricTotalActivePrefix: string;
  metricTotalEmptyDetail: string;
  metricPendingLabel: string;
  metricPendingDetailActive: string;
  metricPendingDetailEmpty: string;
  metricAcceptedLabel: string;
  metricAcceptedCertifiedPrefix: string;
  metricAcceptedEmptyDetail: string;
  metricVerificationLabel: string;
  metricVerificationAtRiskPrefix: string;
  metricVerificationClearDetail: string;
  metricVerificationEmptyDetail: string;
  consoleSectionEyebrow: string;
  consoleSectionTitle: string;
  consoleSectionSubtitle: string;
  recentSectionTitle: string;
  recentSectionEmpty: string;
  recentCertifiedLabel: string;
  recentPendingLabel: string;
  recentRejectedLabel: string;
  safeguardsTitle: string;
  safeguardsSubtitle: string;
  safeguards: readonly A19SafeguardItem[];
  quickNavTitle: string;
  quickNavItems: readonly A19AdminNavItem[];
  footerCaption: string;
}

const A19_CONTENT_BY_LOCALE: Record<A19Locale, A19Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • BÀN GIAO KHÁCH HÀNG',
    title: 'Bảng Điều Khiển Bàn Giao Khách Hàng',
    subtitle:
      'Theo dõi tiến độ tiếp nhận, chạy kiểm tra vận hành ngày đầu, diễn tập khôi phục dữ liệu và xác minh chứng nhận bàn giao từ dữ liệu thực tế.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Dữ liệu bàn giao trực tiếp',
    truthBadgeError: 'Lỗi đồng bộ dữ liệu',
    statusAttentionNeeded: 'Cần theo dõi',
    statusReady: 'Sẵn sàng bàn giao',
    statusEmpty: 'Chưa có hồ sơ',
    statusError: 'Cần kiểm tra kết nối',
    policyBadge: 'Kiểm tra 11 hạng mục & Chứng nhận ký số',
    policyBannerEyebrow: 'QUY TRÌNH BÀN GIAO AN TOÀN',
    policyBannerTitle: 'Mọi hồ sơ bàn giao đều yêu cầu xác thực quản trị và kiểm tra cấu hình sạch',
    policyBannerDescription:
      'Quản trị viên có thể kích hoạt kiểm tra 11 điểm ngày đầu, chạy diễn tập khôi phục và xuất cấu hình môi trường đã loại bỏ khóa bí mật ngay trên bảng điều khiển này.',
    adminScopeLabel: 'Quản trị viên phụ trách',
    loadErrorEyebrow: 'CẢNH BÁO TẢI DỮ LIỆU BÀN GIAO',
    loadErrorTitle: 'Không thể nạp danh sách hồ sơ bàn giao khách hàng',
    loadErrorDescription:
      'Vui lòng kiểm tra kết nối cơ sở dữ liệu và tải lại trang trước khi thực hiện thao tác kiểm tra hoặc xuất cấu hình.',
    metricTotalLabel: 'Tổng hồ sơ bàn giao',
    metricTotalActivePrefix: 'Đang hoạt động:',
    metricTotalEmptyDetail: 'Chưa phát sinh hồ sơ bàn giao',
    metricPendingLabel: 'Chờ khách xác nhận',
    metricPendingDetailActive: 'Đang chờ ký biên bản nghiệm thu',
    metricPendingDetailEmpty: 'Không có hồ sơ chờ xác nhận',
    metricAcceptedLabel: 'Đã nghiệm thu',
    metricAcceptedCertifiedPrefix: 'Chứng nhận đã ký:',
    metricAcceptedEmptyDetail: 'Chưa có biên bản nghiệm thu hoàn tất',
    metricVerificationLabel: 'Đã kiểm tra vận hành',
    metricVerificationAtRiskPrefix: 'Cần chú ý:',
    metricVerificationClearDetail: 'Không có hồ sơ rủi ro',
    metricVerificationEmptyDetail: 'Chưa có lượt kiểm tra hoàn tất',
    consoleSectionEyebrow: 'VẬN HÀNH BÀN GIAO TRỰC TIẾP',
    consoleSectionTitle: 'Danh Sách Khách Hàng & Công Cụ Kiểm Tra',
    consoleSectionSubtitle:
      'Lọc hồ sơ theo trạng thái, chạy kiểm tra vận hành, xuất tệp cấu hình an toàn và kiểm tra mã băm chứng nhận.',
    recentSectionTitle: 'Hồ sơ bàn giao gần đây',
    recentSectionEmpty: 'Chưa có hồ sơ bàn giao nào được ghi nhận.',
    recentCertifiedLabel: 'Đã nghiệm thu',
    recentPendingLabel: 'Chờ xác nhận',
    recentRejectedLabel: 'Từ chối',
    safeguardsTitle: 'Hàng rào an toàn bàn giao',
    safeguardsSubtitle: 'Các cơ chế kiểm soát đang bảo vệ quy trình bàn giao cho khách hàng.',
    safeguards: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Xác thực quyền quản trị máy chủ',
        subtitle: 'Kiểm tra phiên đăng nhập và vai trò quản trị trước khi tải danh sách và mở công cụ vận hành',
        accent: 'primary',
      },
      {
        id: 'day1-verify',
        icon: 'fact_check',
        title: 'Kiểm tra 11 điểm & Diễn tập khôi phục',
        subtitle: 'Đánh giá đầy đủ tình trạng dữ liệu, cấu hình và khả năng phục hồi trước khi bàn giao chính thức',
        accent: 'secondary',
      },
      {
        id: 'sanitized-env',
        icon: 'verified_user',
        title: 'Xuất cấu hình sạch & Chứng nhận ký số',
        subtitle: 'Loại bỏ hoàn toàn khóa bí mật khi xuất tệp môi trường và lưu dấu vân tay SHA-256 cho biên bản',
        accent: 'tertiary',
      },
    ],
    quickNavTitle: 'Điều hướng quản trị',
    quickNavItems: [
      {
        id: 'dashboard',
        href: '/dashboard',
        icon: 'dashboard',
        label: 'Bảng điều khiển',
        shortLabel: 'Tổng quan',
      },
      {
        id: 'payouts',
        href: '/admin/affiliate-payouts',
        icon: 'account_balance_wallet',
        label: 'Duyệt chi trả đối tác',
        shortLabel: 'Chi trả',
      },
      {
        id: 'audit-vault',
        href: '/admin/audit-vault',
        icon: 'shield_lock',
        label: 'Kho kiểm toán mật mã',
        shortLabel: 'Kiểm toán',
      },
      {
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'Thương hiệu riêng',
        shortLabel: 'Thương hiệu',
      },
    ],
    footerCaption: 'Sophia Quản trị • Bàn giao & Nghiệm thu khách hàng',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • CUSTOMER HANDOVER',
    title: 'Customer Handover Console',
    subtitle:
      'Monitor customer handover velocity, run the 11-point Day-1 verification suite, execute DR backup drills, and inspect signed acceptance certificates from live D1 data.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Handover Data',
    truthBadgeError: 'Handover Sync Error',
    statusAttentionNeeded: 'Attention Needed',
    statusReady: 'Handover Ready',
    statusEmpty: 'No Records Yet',
    statusError: 'Connection Attention',
    policyBadge: '11-Point Verification & Signed Certificates',
    policyBannerEyebrow: 'CONTROLLED HANDOVER BOUNDARY',
    policyBannerTitle: 'Every customer handover is gated by server-enforced admin RBAC and sanitized exports',
    policyBannerDescription:
      'Operators can execute the 11-point Day-1 verification suite, run automated DR backup drills, export sanitized environment templates, and inspect SHA-256 acceptance certificates directly below.',
    adminScopeLabel: 'Acting Admin',
    loadErrorEyebrow: 'HANDOVER LOAD ERROR',
    loadErrorTitle: 'Unable to load customer handover records from D1',
    loadErrorDescription:
      'Verify database availability and reload this page before running verification suites or exporting sanitized configurations.',
    metricTotalLabel: 'Total Handovers',
    metricTotalActivePrefix: 'Active tenants:',
    metricTotalEmptyDetail: 'No customer handovers recorded yet',
    metricPendingLabel: 'Pending Acceptance',
    metricPendingDetailActive: 'Awaiting customer certificate sign-off',
    metricPendingDetailEmpty: 'No pending acceptances',
    metricAcceptedLabel: 'Accepted Handovers',
    metricAcceptedCertifiedPrefix: 'Signed certificates:',
    metricAcceptedEmptyDetail: 'No accepted handovers yet',
    metricVerificationLabel: 'Verification Passed',
    metricVerificationAtRiskPrefix: 'At risk / rejected:',
    metricVerificationClearDetail: 'Zero at-risk records',
    metricVerificationEmptyDetail: 'No completed verification runs yet',
    consoleSectionEyebrow: 'LIVE HANDOVER OPERATIONS',
    consoleSectionTitle: 'Tenant Handover Directory & Verification Controls',
    consoleSectionSubtitle:
      'Filter customer records, run Day-1 verification and DR drills, export sanitized environment files, and inspect certificate digests.',
    recentSectionTitle: 'Recent Handovers',
    recentSectionEmpty: 'No handover records available yet.',
    recentCertifiedLabel: 'Accepted',
    recentPendingLabel: 'Pending',
    recentRejectedLabel: 'Rejected',
    safeguardsTitle: 'Handover Safeguards',
    safeguardsSubtitle: 'Server-enforced controls protecting every customer transition.',
    safeguards: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and database admin role checks gate D1 loading and handover actions',
        accent: 'primary',
      },
      {
        id: 'day1-verify',
        icon: 'fact_check',
        title: '11-Point Verification & DR Drill',
        subtitle: 'Validates live readiness, schema integrity, and backup recovery before final customer sign-off',
        accent: 'secondary',
      },
      {
        id: 'sanitized-env',
        icon: 'verified_user',
        title: 'Sanitized Env & SHA-256 Certificates',
        subtitle: 'Strips secret keys from exported production templates and preserves cryptographic acceptance digests',
        accent: 'tertiary',
      },
    ],
    quickNavTitle: 'Admin Navigation',
    quickNavItems: [
      {
        id: 'dashboard',
        href: '/dashboard',
        icon: 'dashboard',
        label: 'Dashboard',
        shortLabel: 'Overview',
      },
      {
        id: 'payouts',
        href: '/admin/affiliate-payouts',
        icon: 'account_balance_wallet',
        label: 'Affiliate Payouts',
        shortLabel: 'Payouts',
      },
      {
        id: 'audit-vault',
        href: '/admin/audit-vault',
        icon: 'shield_lock',
        label: 'Audit Vault',
        shortLabel: 'Audit',
      },
      {
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'White-Label',
        shortLabel: 'Branding',
      },
    ],
    footerCaption: 'Sophia Admin • Customer Handover & Acceptance Console',
  },
};

export function buildA19Content(locale: A19Locale): A19Content {
  return A19_CONTENT_BY_LOCALE[locale];
}

export interface A19TelemetryInput {
  adminId: string;
  handovers: readonly CustomerHandoverRecord[];
  stats: HandoverAdminConsoleStats;
  loadError: string | null;
}

export function createA19Telemetry(input: A19TelemetryInput): A19Telemetry {
  let atRiskCount = 0;
  let verifiedCount = 0;
  let certifiedCount = 0;

  for (const record of input.handovers) {
    if (record.status === 'at_risk' || record.status === 'churned') {
      atRiskCount += 1;
    }
    if (record.verification_passed_at !== null) {
      verifiedCount += 1;
    }
    if (Boolean(record.certificate_hash)) {
      certifiedCount += 1;
    }
  }

  const totalCount = input.stats.total;
  const acceptanceRatePercent =
    totalCount > 0 ? Math.round((input.stats.accepted / totalCount) * 100) : 0;

  const recentHandovers: A19RecentHandoverSummary[] = [...input.handovers]
    .sort((a, b) => b.created_at - a.created_at)
    .slice(0, 3)
    .map((record) => ({
      id: record.id,
      agencyName: record.agency_name,
      tier: record.tier,
      status: record.status,
      acceptanceStatus: record.acceptance_status,
      hasCertificate: Boolean(record.certificate_hash),
      createdAt: record.created_at,
    }));

  return {
    adminId: input.adminId,
    totalCount,
    pendingCount: input.stats.pending,
    activeCount: input.stats.active,
    acceptedCount: input.stats.accepted,
    rejectedCount: input.stats.rejected,
    atRiskCount,
    verifiedCount,
    certifiedCount,
    acceptanceRatePercent,
    recentHandovers,
    hasLoadError: Boolean(input.loadError),
  };
}

export function formatA19Integer(value: number, locale: A19Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA19Percent(value: number, locale: A19Locale): string {
  return `${value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')}%`;
}

export function formatA19ProgressWidth(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(8, Math.round((numerator / denominator) * 100)));
}

export function resolveA19OverallStatus(
  content: A19Content,
  telemetry: A19Telemetry,
): {
  label: string;
  truthLabel: string;
  isError: boolean;
  needsAttention: boolean;
} {
  if (telemetry.hasLoadError) {
    return {
      label: content.statusError,
      truthLabel: content.truthBadgeError,
      isError: true,
      needsAttention: true,
    };
  }
  if (telemetry.atRiskCount > 0 || telemetry.rejectedCount > 0 || telemetry.pendingCount > 0) {
    return {
      label: content.statusAttentionNeeded,
      truthLabel: content.truthBadgeLive,
      isError: false,
      needsAttention: true,
    };
  }
  if (telemetry.totalCount === 0) {
    return {
      label: content.statusEmpty,
      truthLabel: content.truthBadgeLive,
      isError: false,
      needsAttention: false,
    };
  }
  return {
    label: content.statusReady,
    truthLabel: content.truthBadgeLive,
    isError: false,
    needsAttention: false,
  };
}

export function resolveA19AcceptanceLabel(
  status: AcceptanceStatus,
  content: A19Content,
): string {
  if (status === 'accepted') {
    return content.recentCertifiedLabel;
  }
  if (status === 'rejected') {
    return content.recentRejectedLabel;
  }
  return content.recentPendingLabel;
}
