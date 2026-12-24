export type A21Locale = 'vi' | 'en';

export interface A21Telemetry {
  orgId: string | null;
  totalEvents: number;
  loadedEventsCount: number;
  chainValid: boolean | null;
  verifiedEventsCount: number | null;
  verifiedAt: string | null;
  latestHashPrefix: string | null;
  genesisHashPrefix: string | null;
  tamperedEventId: string | null;
  tamperedReason: string | null;
  d1Connected: boolean;
}

export interface A21GuaranteeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A21AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A21Content {
  locale: A21Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  statusVerified: string;
  statusTampered: string;
  statusUnverified: string;
  d1ConnectedLabel: string;
  d1UnavailableLabel: string;
  orgScopeLabel: string;
  platformScopeFallback: string;
  integrityAlertEyebrow: string;
  integrityAlertTitle: string;
  integrityAlertFallbackReason: string;
  integrityAlertEventLabel: string;
  metricChainLabel: string;
  metricChainDetailVerified: string;
  metricChainDetailTampered: string;
  metricChainDetailPending: string;
  metricEventsLabel: string;
  metricEventsDetailSuffix: string;
  metricDigestLabel: string;
  metricDigestGenesisPrefix: string;
  metricDigestEmpty: string;
  metricStorageLabel: string;
  metricStorageValueConnected: string;
  metricStorageValueUnavailable: string;
  explorerSectionEyebrow: string;
  explorerSectionTitle: string;
  explorerSectionSubtitle: string;
  guaranteesTitle: string;
  guaranteesSubtitle: string;
  guarantees: readonly A21GuaranteeItem[];
  quickNavTitle: string;
  quickNavItems: readonly A21AdminNavItem[];
  verifiedAtLabel: string;
  notVerifiedYetLabel: string;
  footerCaption: string;
}

const A21_CONTENT_BY_LOCALE: Record<A21Locale, A21Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'ADMIN • KHO KIỂM TOÁN MẬT MÃ',
    title: 'Kho Nhật Ký Kiểm Toán Chuỗi Băm SHA-256',
    subtitle:
      'Sổ cái kiểm toán bảo mật bất biến trên Cloudflare D1, liên kết từng sự kiện bằng chuỗi băm SHA-256 chống giả mạo và bảo vệ bằng phân quyền Admin.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    statusVerified: 'Chuỗi hợp lệ',
    statusTampered: 'Phát hiện sai lệch',
    statusUnverified: 'Chưa xác minh',
    d1ConnectedLabel: 'D1 sẵn sàng',
    d1UnavailableLabel: 'D1 chưa kết nối',
    orgScopeLabel: 'Phạm vi tổ chức',
    platformScopeFallback: 'Toàn hệ thống',
    integrityAlertEyebrow: 'CẢNH BÁO TOÀN VẸN CHUỖI BĂM',
    integrityAlertTitle: 'Phát hiện sai lệch trong chuỗi kiểm toán SHA-256',
    integrityAlertFallbackReason:
      'Một hoặc nhiều bản ghi không khớp với hàm băm liên kết trước đó. Hãy kiểm tra chi tiết bên dưới.',
    integrityAlertEventLabel: 'Mã sự kiện bị ảnh hưởng',
    metricChainLabel: 'Toàn vẹn chuỗi',
    metricChainDetailVerified: 'Liên kết SHA-256 khớp toàn phần',
    metricChainDetailTampered: 'Cần điều tra bản ghi sai lệch',
    metricChainDetailPending: 'Chưa có kết quả xác minh từ D1',
    metricEventsLabel: 'Tổng sự kiện kiểm toán',
    metricEventsDetailSuffix: 'bản ghi đang hiển thị',
    metricDigestLabel: 'Hàm băm SHA-256 mới nhất',
    metricDigestGenesisPrefix: 'Gốc:',
    metricDigestEmpty: 'Chưa có bản ghi',
    metricStorageLabel: 'Lưu trữ D1 & Phân quyền',
    metricStorageValueConnected: 'D1 Hoạt động',
    metricStorageValueUnavailable: 'Chưa kết nối',
    explorerSectionEyebrow: 'SỔ CÁI BẤT BIẾN',
    explorerSectionTitle: 'Trình tra cứu & xác minh chuỗi kiểm toán',
    explorerSectionSubtitle:
      'Lọc theo hành động, người thực hiện, khoảng thời gian và chạy xác minh mật mã trực tiếp qua Server Action.',
    guaranteesTitle: 'Cấu trúc bảo vệ sổ cái',
    guaranteesSubtitle: 'Cơ chế kỹ thuật đang vận hành trên tuyến quản trị này.',
    guarantees: [
      {
        id: 'sha256',
        icon: 'fingerprint',
        title: 'Liên kết chuỗi băm SHA-256',
        subtitle: 'content_hash = sha256(prev_hash + timestamp + action + actor + payload)',
        accent: 'primary',
      },
      {
        id: 'rbac',
        icon: 'admin_panel_settings',
        title: 'Kiểm soát truy cập Admin RBAC',
        subtitle: 'Xác thực Better Auth & isUserAdminWithRole trên máy chủ',
        accent: 'secondary',
      },
      {
        id: 'd1',
        icon: 'database',
        title: 'Lưu trữ Cloudflare D1',
        subtitle: 'Truy vấn trực tiếp sổ cái và kiểm tra toàn vẹn theo tổ chức',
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
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Phân tích tăng trưởng',
        shortLabel: 'Tăng trưởng',
      },
      {
        id: 'economics',
        href: '/admin/unit-economics',
        icon: 'account_balance',
        label: 'Kinh tế đơn vị',
        shortLabel: 'Kinh tế',
      },
      {
        id: 'whitelabel',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'Thương hiệu riêng',
        shortLabel: 'White-label',
      },
    ],
    verifiedAtLabel: 'Xác minh gần nhất',
    notVerifiedYetLabel: 'Chưa có mốc xác minh',
    footerCaption: 'Sophia Admin • Sổ cái kiểm toán chuỗi băm SHA-256',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • CRYPTOGRAPHIC AUDIT VAULT',
    title: 'SHA-256 Hash-Chain Audit Vault',
    subtitle:
      'Immutable, tamper-evident security audit ledger backed by Cloudflare D1 with SHA-256 hash chaining and server-enforced Admin RBAC.',
    backToDashboardLabel: 'Back to Dashboard',
    statusVerified: 'Chain Verified',
    statusTampered: 'Integrity Alert',
    statusUnverified: 'Unverified',
    d1ConnectedLabel: 'D1 Connected',
    d1UnavailableLabel: 'D1 Unavailable',
    orgScopeLabel: 'Organization Scope',
    platformScopeFallback: 'Platform Scope',
    integrityAlertEyebrow: 'HASH-CHAIN INTEGRITY ALERT',
    integrityAlertTitle: 'Discrepancy detected in SHA-256 audit chain',
    integrityAlertFallbackReason:
      'One or more audit records failed hash-chain linkage verification. Inspect the affected event below.',
    integrityAlertEventLabel: 'Affected Event ID',
    metricChainLabel: 'Chain Integrity',
    metricChainDetailVerified: 'SHA-256 hash linkage verified',
    metricChainDetailTampered: 'Tampered record requires review',
    metricChainDetailPending: 'No D1 verification result available',
    metricEventsLabel: 'Indexed Audit Events',
    metricEventsDetailSuffix: 'events in current view',
    metricDigestLabel: 'Latest SHA-256 Digest',
    metricDigestGenesisPrefix: 'Genesis:',
    metricDigestEmpty: 'No entries recorded',
    metricStorageLabel: 'D1 Persistence & RBAC',
    metricStorageValueConnected: 'D1 Active',
    metricStorageValueUnavailable: 'Offline',
    explorerSectionEyebrow: 'IMMUTABLE LEDGER',
    explorerSectionTitle: 'Cryptographic Audit Explorer & Verifier',
    explorerSectionSubtitle:
      'Filter by action, actor, or date range and run live SHA-256 chain verification via Server Actions.',
    guaranteesTitle: 'Ledger Security Architecture',
    guaranteesSubtitle: 'Active cryptographic and access controls backing this route.',
    guarantees: [
      {
        id: 'sha256',
        icon: 'fingerprint',
        title: 'SHA-256 Hash Chaining',
        subtitle: 'content_hash = sha256(prev_hash + timestamp + action + actor + payload)',
        accent: 'primary',
      },
      {
        id: 'rbac',
        icon: 'admin_panel_settings',
        title: 'Admin RBAC Guard',
        subtitle: 'Server-side Better Auth session & isUserAdminWithRole check',
        accent: 'secondary',
      },
      {
        id: 'd1',
        icon: 'database',
        title: 'Cloudflare D1 Ledger',
        subtitle: 'Scoped organization queries and deterministic chain verification',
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
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Growth Analytics',
        shortLabel: 'Growth',
      },
      {
        id: 'economics',
        href: '/admin/unit-economics',
        icon: 'account_balance',
        label: 'Unit Economics',
        shortLabel: 'Economics',
      },
      {
        id: 'whitelabel',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'White-Label',
        shortLabel: 'Branding',
      },
    ],
    verifiedAtLabel: 'Last Verified',
    notVerifiedYetLabel: 'Not verified yet',
    footerCaption: 'Sophia Admin • SHA-256 Hash-Chain Audit Ledger',
  },
};

export function buildA21Content(locale: A21Locale): A21Content {
  return A21_CONTENT_BY_LOCALE[locale];
}

export interface A21TelemetryInput {
  orgId?: string;
  totalEvents: number;
  loadedEventsCount: number;
  verification: {
    valid: boolean;
    totalEvents: number;
    verifiedAt: string;
    latestHash?: string | null;
    genesisHash?: string | null;
    tamperedEventId?: string;
    reason?: string;
  } | null;
  d1Connected: boolean;
}

export function createA21Telemetry(input: A21TelemetryInput): A21Telemetry {
  const { verification } = input;
  return {
    orgId: input.orgId ?? null,
    totalEvents: input.totalEvents,
    loadedEventsCount: input.loadedEventsCount,
    chainValid: verification ? verification.valid : null,
    verifiedEventsCount: verification ? verification.totalEvents : null,
    verifiedAt: verification?.verifiedAt ?? null,
    latestHashPrefix: verification?.latestHash ? verification.latestHash.slice(0, 12) : null,
    genesisHashPrefix: verification?.genesisHash ? verification.genesisHash.slice(0, 12) : null,
    tamperedEventId: verification?.tamperedEventId ?? null,
    tamperedReason: verification?.reason ?? null,
    d1Connected: input.d1Connected,
  };
}
