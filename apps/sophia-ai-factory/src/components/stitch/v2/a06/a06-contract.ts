import type {
  AuditLogItem,
  KeyVersionItem,
} from '@/app/(app)/dashboard/admin/byok-rotation/components/types';

export type A06Locale = 'vi' | 'en';

export interface A06Telemetry {
  adminId: string;
  activeVersionNumber: number | null;
  activeKeyType: string | null;
  activeCreatedAt: string | null;
  activeKeyAgeDays: number | null;
  totalVersionsCount: number;
  retiredVersionsCount: number;
  auditEventsCount: number;
  latestAuditAction: string | null;
  latestAuditAt: number | string | null;
  hasActiveKey: boolean;
}

export interface A06GuaranteeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A06AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A06Content {
  locale: A06Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  statusActive: string;
  statusUnconfigured: string;
  guardBannerEyebrow: string;
  guardBannerTitle: string;
  guardBannerDescription: string;
  policyBadge: string;
  encryptionLabel: string;
  encryptionValue: string;
  adminScopeLabel: string;
  metricActiveVersionLabel: string;
  metricActiveVersionEmpty: string;
  metricActiveKeyTypePrefix: string;
  metricKeyAgeLabel: string;
  metricKeyAgeEmpty: string;
  metricKeyCreatedPrefix: string;
  metricVersionsLabel: string;
  metricVersionsEmpty: string;
  metricVersionsRetiredPrefix: string;
  metricAuditLabel: string;
  metricAuditEmpty: string;
  metricAuditLatestPrefix: string;
  consoleSectionEyebrow: string;
  consoleSectionTitle: string;
  consoleSectionSubtitle: string;
  guaranteesTitle: string;
  guaranteesSubtitle: string;
  guarantees: readonly A06GuaranteeItem[];
  quickNavTitle: string;
  quickNavItems: readonly A06AdminNavItem[];
  footerCaption: string;
}

const A06_CONTENT_BY_LOCALE: Record<A06Locale, A06Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • XOAY KHÓA CHỦ',
    title: 'Xoay Khóa Chủ Mã Hóa',
    subtitle:
      'Quản lý vòng đời khóa chủ bảo vệ khóa kết nối của khách hàng, theo dõi lịch sử phiên bản và nhật ký kiểm toán trực tiếp từ cơ sở dữ liệu.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Số liệu trực tiếp từ cơ sở dữ liệu',
    statusActive: 'Khóa chủ đang hoạt động',
    statusUnconfigured: 'Chưa khởi tạo khóa chủ',
    guardBannerEyebrow: 'HÀNG RÀO BẢO VỆ KHÓA MÃ HÓA',
    guardBannerTitle: 'Khóa chủ không bao giờ hiển thị dạng văn bản thuần trên trình duyệt',
    guardBannerDescription:
      'Mỗi lần xoay khóa sẽ tạo phiên bản mới và duy trì cơ chế giải mã song song trong 7 ngày cho các tác vụ đang chạy, đồng thời ghi nhận đầy đủ vào nhật ký kiểm toán.',
    policyBadge: 'Giải mã song song 7 ngày',
    encryptionLabel: 'Chuẩn mã hóa',
    encryptionValue: 'AES-256-GCM',
    adminScopeLabel: 'Quản trị viên phụ trách',
    metricActiveVersionLabel: 'Phiên bản đang dùng',
    metricActiveVersionEmpty: 'Chưa có khóa hoạt động',
    metricActiveKeyTypePrefix: 'Loại khóa:',
    metricKeyAgeLabel: 'Tuổi khóa hiện tại',
    metricKeyAgeEmpty: 'Chưa có dữ liệu thời gian',
    metricKeyCreatedPrefix: 'Khởi tạo:',
    metricVersionsLabel: 'Lịch sử phiên bản',
    metricVersionsEmpty: 'Chưa có lịch sử phiên bản',
    metricVersionsRetiredPrefix: 'Đã thay thế:',
    metricAuditLabel: 'Sự kiện kiểm toán',
    metricAuditEmpty: 'Chưa ghi nhận sự kiện xoay khóa',
    metricAuditLatestPrefix: 'Gần nhất:',
    consoleSectionEyebrow: 'BẢNG ĐIỀU KHIỂN XOAY KHÓA TRỰC TIẾP',
    consoleSectionTitle: 'Thao Tác Xoay Khóa & Nhật Ký Kiểm Toán',
    consoleSectionSubtitle:
      'Khởi chạy xoay khóa chủ có hộp thoại xác nhận, xem chi tiết lịch sử phiên bản và theo dõi nhật ký sự kiện.',
    guaranteesTitle: 'Lớp bảo vệ đang kích hoạt',
    guaranteesSubtitle: 'Các cơ chế kiểm soát phía máy chủ cho mọi thao tác xoay khóa.',
    guarantees: [
      {
        id: 'master-rbac',
        icon: 'admin_panel_settings',
        title: 'Khóa quyền quản trị cấp cao',
        subtitle: 'Kiểm tra phiên đăng nhập và quyền quản trị tối cao phía máy chủ trước khi tải dữ liệu',
        accent: 'primary',
      },
      {
        id: 'zero-plaintext',
        icon: 'visibility_off',
        title: 'Không lộ khóa dạng văn bản thuần',
        subtitle: 'Giao diện chỉ hiển thị mã phiên bản và siêu dữ liệu vòng đời, tuyệt đối không xuất khóa gốc',
        accent: 'secondary',
      },
      {
        id: 'dual-decrypt',
        icon: 'history_toggle_off',
        title: 'Tương thích ngược trong 7 ngày',
        subtitle: 'Các yêu cầu đang xử lý tiếp tục giải mã an toàn trong thời gian mã hóa lại toàn bộ khóa',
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
        id: 'affiliate-payouts',
        href: '/admin/affiliate-payouts',
        icon: 'payments',
        label: 'Duyệt chi trả đối tác',
        shortLabel: 'Chi trả',
      },
      {
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'Thương hiệu riêng',
        shortLabel: 'Thương hiệu',
      },
    ],
    footerCaption: 'Sophia Quản trị • Quản lý xoay khóa chủ mã hóa',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • MASTER KEY ROTATION',
    title: 'BYOK Master Key Rotation',
    subtitle:
      'Manage cryptographic master key versions protecting tenant BYOK credentials, monitor version history, and inspect live D1 rotation audit events.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Vault Telemetry',
    statusActive: 'Active Master Key',
    statusUnconfigured: 'No Active Master Key',
    guardBannerEyebrow: 'CRYPTOGRAPHIC ROTATION BOUNDARY',
    guardBannerTitle: 'Plaintext master keys are never returned to or rendered in the browser',
    guardBannerDescription:
      'Initiating a rotation provisions a new key version while preserving a 7-day dual-decrypt compatibility window for in-flight requests and recording every action in the audit log.',
    policyBadge: '7-Day Dual-Decrypt Window',
    encryptionLabel: 'Cipher Standard',
    encryptionValue: 'AES-256-GCM',
    adminScopeLabel: 'Acting Admin',
    metricActiveVersionLabel: 'Active Key Version',
    metricActiveVersionEmpty: 'No active master key',
    metricActiveKeyTypePrefix: 'Key type:',
    metricKeyAgeLabel: 'Active Key Age',
    metricKeyAgeEmpty: 'No timestamp recorded',
    metricKeyCreatedPrefix: 'Created:',
    metricVersionsLabel: 'Version History',
    metricVersionsEmpty: 'No version history recorded',
    metricVersionsRetiredPrefix: 'Retired:',
    metricAuditLabel: 'Rotation Audit Events',
    metricAuditEmpty: 'No rotation events logged',
    metricAuditLatestPrefix: 'Latest:',
    consoleSectionEyebrow: 'LIVE ROTATION CONSOLE',
    consoleSectionTitle: 'Master Key Controls & Audit Trail',
    consoleSectionSubtitle:
      'Trigger confirmed master key rotation, inspect version lifecycle metadata, and review immutable audit entries.',
    guaranteesTitle: 'Active Vault Safeguards',
    guaranteesSubtitle: 'Server-enforced security controls governing master key rotation.',
    guarantees: [
      {
        id: 'master-rbac',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced MASTER RBAC',
        subtitle: 'Better Auth session and MASTER tier verification gate D1 reads and rotation requests',
        accent: 'primary',
      },
      {
        id: 'zero-plaintext',
        icon: 'visibility_off',
        title: 'Zero Plaintext Key Exposure',
        subtitle: 'Only version numbers and lifecycle metadata are queried; raw cryptographic keys never leave the server',
        accent: 'secondary',
      },
      {
        id: 'dual-decrypt',
        icon: 'history_toggle_off',
        title: '7-Day Backward Compatibility',
        subtitle: 'In-flight encrypted payloads remain decryptable while background re-encryption completes',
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
        id: 'affiliate-payouts',
        href: '/admin/affiliate-payouts',
        icon: 'payments',
        label: 'Affiliate Payouts',
        shortLabel: 'Payouts',
      },
      {
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'White-Label',
        shortLabel: 'Branding',
      },
    ],
    footerCaption: 'Sophia Admin • BYOK Master Key Rotation',
  },
};

export function buildA06Content(locale: A06Locale): A06Content {
  return A06_CONTENT_BY_LOCALE[locale];
}

export interface A06TelemetryInput {
  adminId: string;
  currentVersion: KeyVersionItem | null;
  versionHistory: readonly KeyVersionItem[];
  auditLogs: readonly AuditLogItem[];
}

function parseTimestamp(value: string | number | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return new Date(value * 1000);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function computeDaysSince(value: string | number | null | undefined): number | null {
  const date = parseTimestamp(value);
  if (!date) return null;
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function createA06Telemetry(input: A06TelemetryInput): A06Telemetry {
  const retiredVersionsCount = input.versionHistory.filter((item) => item.is_active !== 1).length;
  const latestAudit = input.auditLogs[0] ?? null;

  return {
    adminId: input.adminId,
    activeVersionNumber: input.currentVersion ? input.currentVersion.version : null,
    activeKeyType: input.currentVersion ? input.currentVersion.key_type : null,
    activeCreatedAt: input.currentVersion ? input.currentVersion.created_at : null,
    activeKeyAgeDays: input.currentVersion
      ? computeDaysSince(input.currentVersion.created_at)
      : null,
    totalVersionsCount: input.versionHistory.length,
    retiredVersionsCount,
    auditEventsCount: input.auditLogs.length,
    latestAuditAction: latestAudit ? latestAudit.action : null,
    latestAuditAt: latestAudit ? latestAudit.created_at : null,
    hasActiveKey: input.currentVersion !== null,
  };
}

export function formatA06Integer(value: number, locale: A06Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA06Date(
  value: string | number | null | undefined,
  locale: A06Locale,
): string {
  const date = parseTimestamp(value);
  if (!date) return '—';
  return date.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function formatA06AgeDays(days: number | null, locale: A06Locale): string {
  if (days === null) return '—';
  const formatted = formatA06Integer(days, locale);
  return locale === 'vi' ? `${formatted} ngày` : `${formatted}d`;
}
