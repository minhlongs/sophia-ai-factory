import type { PayoutListRow } from '@/app/api/admin/affiliate-payouts/route-helpers';

export type A15Locale = 'vi' | 'en';

export interface A15CurrencyBucket {
  currency: string;
  amountCents: number;
  count: number;
}

export interface A15Telemetry {
  adminId: string;
  pendingCount: number;
  uniquePartnersCount: number;
  totalCommissionsCount: number;
  primaryCurrency: string;
  totalPendingAmountCents: number;
  highestPayoutCents: number;
  currencyBuckets: readonly A15CurrencyBucket[];
  hasLoadError: boolean;
  autoApproveCeilingUsd: number;
}

export interface A15GuaranteeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A15AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A15Content {
  locale: A15Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  truthBadgeError: string;
  statusQueuePending: string;
  statusQueueClear: string;
  statusQueueError: string;
  gatePolicyBadge: string;
  gateBannerEyebrow: string;
  gateBannerTitle: string;
  gateBannerDescription: string;
  adminScopeLabel: string;
  loadErrorEyebrow: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  metricVolumeLabel: string;
  metricVolumeEmptyDetail: string;
  metricVolumeMultiCurrencyPrefix: string;
  metricPendingLabel: string;
  metricPendingDetailActive: string;
  metricPendingDetailEmpty: string;
  metricPartnersLabel: string;
  metricPartnersDetailPrefix: string;
  metricPartnersDetailEmpty: string;
  metricCommissionsLabel: string;
  metricCommissionsHighestPrefix: string;
  metricCommissionsDetailEmpty: string;
  metricGateLabel: string;
  metricGateValue: string;
  metricGateDetail: string;
  queueSectionEyebrow: string;
  queueSectionTitle: string;
  queueSectionSubtitle: string;
  guaranteesTitle: string;
  guaranteesSubtitle: string;
  guarantees: readonly A15GuaranteeItem[];
  quickNavTitle: string;
  quickNavItems: readonly A15AdminNavItem[];
  footerCaption: string;
}

const A15_CONTENT_BY_LOCALE: Record<A15Locale, A15Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • CHI TRẢ ĐỐI TÁC',
    title: 'Duyệt Chi Trả Hoa Hồng Đối Tác',
    subtitle:
      'Xem xét và phê duyệt thủ công 100% các khoản chi trả hoa hồng (ngưỡng tự động 0 USD) theo dữ liệu trực tiếp từ sổ cái hệ thống.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Số liệu trực tiếp từ sổ cái',
    truthBadgeError: 'Lỗi đồng bộ sổ cái',
    statusQueuePending: 'Đang chờ phê duyệt',
    statusQueueClear: 'Đã đối soát xong',
    statusQueueError: 'Cần kiểm tra kết nối',
    gatePolicyBadge: 'Khóa duyệt thủ công > 0 USD',
    gateBannerEyebrow: 'CƠ CHẾ KHÓA CHI TRẢ AN TOÀN',
    gateBannerTitle: 'Mọi khoản chi trả (> 0 USD) đều yêu cầu quản trị viên xác nhận thủ công',
    gateBannerDescription:
      'Trang này chỉ thực hiện phê duyệt hoặc từ chối trạng thái trên sổ cái với khóa chống ghi đè đồng thời; hệ thống không tự động chuyển tiền ra ngoài.',
    adminScopeLabel: 'Quản trị viên phụ trách',
    loadErrorEyebrow: 'CẢNH BÁO TẢI HÀNG ĐỢI',
    loadErrorTitle: 'Không thể nạp danh sách khoản chi trả chờ duyệt',
    loadErrorDescription:
      'Vui lòng kiểm tra trạng thái kết nối cơ sở dữ liệu và tải lại trang trước khi thực hiện thao tác phê duyệt.',
    metricVolumeLabel: 'Tổng giá trị chờ duyệt',
    metricVolumeEmptyDetail: 'Hiện không có khoản chi trả nào đang treo',
    metricVolumeMultiCurrencyPrefix: 'Đa loại tiền tệ:',
    metricPendingLabel: 'Khoản chờ duyệt',
    metricPendingDetailActive: 'Yêu cầu xác nhận từ quản trị viên',
    metricPendingDetailEmpty: 'Hàng đợi hiện đang trống',
    metricPartnersLabel: 'Đối tác chờ nhận',
    metricPartnersDetailPrefix: 'Tài khoản đối tác duy nhất',
    metricPartnersDetailEmpty: 'Chưa có đối tác phát sinh yêu cầu',
    metricCommissionsLabel: 'Khoản hoa hồng gộp',
    metricCommissionsHighestPrefix: 'Khoản lớn nhất:',
    metricCommissionsDetailEmpty: 'Không có hoa hồng chờ đối soát',
    metricGateLabel: 'Ngưỡng duyệt thủ công',
    metricGateValue: '> 0 USD (100% duyệt tay)',
    metricGateDetail: 'Khóa chống xung đột phiên bản đang bật',
    queueSectionEyebrow: 'HÀNG ĐỢI PHÊ DUYỆT TRỰC TIẾP',
    queueSectionTitle: 'Danh Sách Khoản Chi Trả Chờ Quyết Định',
    queueSectionSubtitle:
      'Sắp xếp ưu tiên từ giá trị cao nhất. Khi từ chối bắt buộc nhập lý do rõ ràng để đối tác theo dõi.',
    guaranteesTitle: 'Hàng rào bảo vệ tài chính',
    guaranteesSubtitle: 'Các lớp kiểm soát đang bảo vệ quy trình duyệt chi trả hoa hồng.',
    guarantees: [
      {
        id: 'admin-gate',
        icon: 'admin_panel_settings',
        title: 'Xác thực quyền quản trị phía máy chủ',
        subtitle: 'Kiểm tra phiên đăng nhập và vai trò quản trị trước khi tải hàng đợi chi trả',
        accent: 'primary',
      },
      {
        id: 'occ-lock',
        icon: 'lock_clock',
        title: 'Khóa chống ghi đè đồng thời',
        subtitle: 'Mỗi quyết định đối chiếu đúng phiên bản bản ghi để tránh hai quản trị viên duyệt trùng',
        accent: 'secondary',
      },
      {
        id: 'reject-reason',
        icon: 'fact_check',
        title: 'Minh bạch lý do từ chối',
        subtitle: 'Mọi thao tác từ chối bắt buộc có lý do tối thiểu 3 ký tự để đối tác đối soát',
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
      {
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Phân tích tăng trưởng',
        shortLabel: 'Tăng trưởng',
      },
    ],
    footerCaption: 'Sophia Quản trị • Phê duyệt chi trả hoa hồng đối tác',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • AFFILIATE PAYOUTS',
    title: 'Affiliate Payout Approval Queue',
    subtitle:
      'Review and manually approve or reject affiliate payouts (100% manual review above $0) backed by live D1 ledger records.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Ledger Data',
    truthBadgeError: 'Ledger Sync Error',
    statusQueuePending: 'Awaiting Approval',
    statusQueueClear: 'Queue Clear',
    statusQueueError: 'Connection Attention',
    gatePolicyBadge: 'Manual Gate > $0',
    gateBannerEyebrow: 'FINANCIAL APPROVAL BOUNDARY',
    gateBannerTitle: 'All affiliate payouts (> $0) require explicit admin sign-off with OCC version locking',
    gateBannerDescription:
      'Decisions update ledger approval state only using optimistic concurrency checks. Automated external disbursement is not triggered directly from this review queue.',
    adminScopeLabel: 'Acting Admin',
    loadErrorEyebrow: 'PAYOUT QUEUE LOAD ERROR',
    loadErrorTitle: 'Unable to load pending affiliate payouts from D1',
    loadErrorDescription:
      'Verify database availability and reload this page before taking any approval or rejection actions.',
    metricVolumeLabel: 'Queued Volume',
    metricVolumeEmptyDetail: 'No pending payouts in queue',
    metricVolumeMultiCurrencyPrefix: 'Additional currencies:',
    metricPendingLabel: 'Pending Payouts',
    metricPendingDetailActive: 'Awaiting manual admin decision',
    metricPendingDetailEmpty: 'All reviewable items cleared',
    metricPartnersLabel: 'Unique Partners',
    metricPartnersDetailPrefix: 'Distinct partner accounts queued',
    metricPartnersDetailEmpty: 'No partners awaiting sign-off',
    metricCommissionsLabel: 'Bundled Commissions',
    metricCommissionsHighestPrefix: 'Largest claim:',
    metricCommissionsDetailEmpty: 'No commission items pending',
    metricGateLabel: 'Approval Ceiling',
    metricGateValue: '> $0 (100% manual)',
    metricGateDetail: 'Optimistic concurrency lock enforced',
    queueSectionEyebrow: 'LIVE DECISION QUEUE',
    queueSectionTitle: 'Pending Affiliate Payouts',
    queueSectionSubtitle:
      'Ordered by highest claim amount first. Rejections require a clear reason visible to the affiliate partner.',
    guaranteesTitle: 'Financial Ledger Safeguards',
    guaranteesSubtitle: 'Active server-enforced controls protecting every payout decision.',
    guarantees: [
      {
        id: 'admin-gate',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and admin role checks gate D1 queue loading and mutations',
        accent: 'primary',
      },
      {
        id: 'occ-lock',
        icon: 'lock_clock',
        title: 'Optimistic Concurrency Lock',
        subtitle: 'Each approve or reject call validates row version to prevent duplicate actions (HTTP 409)',
        accent: 'secondary',
      },
      {
        id: 'reject-reason',
        icon: 'fact_check',
        title: 'Mandatory Rejection Reason',
        subtitle: 'Rejections require at least 3 characters so partners receive clear audit feedback',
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
      {
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Growth Analytics',
        shortLabel: 'Growth',
      },
    ],
    footerCaption: 'Sophia Admin • Affiliate Payout Approval Queue',
  },
};

export function buildA15Content(locale: A15Locale): A15Content {
  return A15_CONTENT_BY_LOCALE[locale];
}

export interface A15TelemetryInput {
  adminId: string;
  payouts: readonly PayoutListRow[];
  loadError: string | null;
}

export function createA15Telemetry(input: A15TelemetryInput): A15Telemetry {
  const partnerIds = new Set<string>();
  const bucketMap = new Map<string, A15CurrencyBucket>();
  let totalCommissionsCount = 0;
  let highestPayoutCents = 0;

  for (const row of input.payouts) {
    partnerIds.add(row.partner_id);
    totalCommissionsCount += row.commission_count;
    if (row.amount_cents > highestPayoutCents) {
      highestPayoutCents = row.amount_cents;
    }

    const currencyKey = row.currency || 'USD';
    const existing = bucketMap.get(currencyKey);
    if (existing) {
      existing.amountCents += row.amount_cents;
      existing.count += 1;
    } else {
      bucketMap.set(currencyKey, {
        currency: currencyKey,
        amountCents: row.amount_cents,
        count: 1,
      });
    }
  }

  const currencyBuckets = Array.from(bucketMap.values());
  const primaryBucket = currencyBuckets[0] ?? null;

  return {
    adminId: input.adminId,
    pendingCount: input.payouts.length,
    uniquePartnersCount: partnerIds.size,
    totalCommissionsCount,
    primaryCurrency: primaryBucket?.currency ?? 'USD',
    totalPendingAmountCents: primaryBucket?.amountCents ?? 0,
    highestPayoutCents,
    currencyBuckets,
    hasLoadError: Boolean(input.loadError),
    autoApproveCeilingUsd: 0,
  };
}

export function formatA15Integer(value: number, locale: A15Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA15Money(cents: number, currency: string, locale: A15Locale): string {
  const formatted = (cents / 100).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function resolveA15OverallStatus(
  content: A15Content,
  telemetry: A15Telemetry,
): {
  label: string;
  truthLabel: string;
  isError: boolean;
  hasPending: boolean;
} {
  if (telemetry.hasLoadError) {
    return {
      label: content.statusQueueError,
      truthLabel: content.truthBadgeError,
      isError: true,
      hasPending: false,
    };
  }
  if (telemetry.pendingCount > 0) {
    return {
      label: content.statusQueuePending,
      truthLabel: content.truthBadgeLive,
      isError: false,
      hasPending: true,
    };
  }
  return {
    label: content.statusQueueClear,
    truthLabel: content.truthBadgeLive,
    isError: false,
    hasPending: false,
  };
}
