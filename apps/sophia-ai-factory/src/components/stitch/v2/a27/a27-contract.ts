import type {
  BrandDomainAuditEvent,
  BrandDomainIdentity,
  BrandDomainReadinessChecks,
  TechnicalRuntimeIdentity,
} from '@/seed/domain';

export type A27Locale = 'vi' | 'en';

export interface A27Telemetry {
  adminId: string;
  workerName: string;
  technicalOrigin: string;
  technicalHostname: string;
  deploymentSha: string | null;
  environment: TechnicalRuntimeIdentity['environment'];
  staticAllowedHosts: readonly string[];
  staticAllowedHostsCount: number;
  totalDomainsCount: number;
  activeDomainsCount: number;
  verifiedDomainsCount: number;
  pendingDomainsCount: number;
  suspendedDomainsCount: number;
  totalChecksPassed: number;
  totalChecksRequired: number;
  auditEventsCount: number;
  latestAuditAt: string | null;
  hasLoadError: boolean;
}

export interface A27GuaranteeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A27AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A27Content {
  locale: A27Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  truthBadgeError: string;
  statusAllActive: string;
  statusPendingChecks: string;
  statusEmptyRegistry: string;
  statusLoadError: string;
  envProductionLabel: string;
  envPilotLabel: string;
  envDevelopmentLabel: string;
  localShaFallback: string;
  noticeEyebrow: string;
  noticePendingTitle: string;
  noticePendingDescription: string;
  noticeHealthyTitle: string;
  noticeHealthyDescription: string;
  adminScopeLabel: string;
  loadErrorEyebrow: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  metricDomainsLabel: string;
  metricDomainsActiveSuffix: string;
  metricDomainsPendingSuffix: string;
  metricDomainsTotalSuffix: string;
  metricDomainsEmptyDetail: string;
  metricReadinessLabel: string;
  metricReadinessDetailPrefix: string;
  metricReadinessEmptyDetail: string;
  metricRuntimeLabel: string;
  metricRuntimeWorkerPrefix: string;
  metricAuditLabel: string;
  metricAuditHostsSuffix: string;
  metricAuditEventsSuffix: string;
  workerNodeEyebrow: string;
  workerNodeOriginLabel: string;
  workerNodeEnvLabel: string;
  workerNodeShaLabel: string;
  workerNodeHostsLabel: string;
  workerNodeNoHostsLabel: string;
  consoleSectionEyebrow: string;
  consoleSectionTitle: string;
  consoleSectionSubtitle: string;
  guaranteesTitle: string;
  guaranteesSubtitle: string;
  guarantees: readonly A27GuaranteeItem[];
  quickNavTitle: string;
  quickNavItems: readonly A27AdminNavItem[];
  footerCaption: string;
}

const CHECK_KEYS: readonly (keyof BrandDomainReadinessChecks)[] = [
  'ownershipVerified',
  'cfZoneEligible',
  'workerAttached',
  'tlsVerified',
  'authOriginVerified',
  'accessPolicyVerified',
  'tenantAuthVerified',
  'noPublicBypassVerified',
  'externalCallbacksReviewed',
  'smokeVerified',
];

const A27_CONTENT_BY_LOCALE: Record<A27Locale, A27Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • TÊN MIỀN THƯƠNG HIỆU',
    title: 'Quản Lý Tên Miền Thương Hiệu & Định Tuyến',
    subtitle:
      'Đăng ký, kiểm tra 10 tiêu chí sẵn sàng, kích hoạt hoặc thu hồi tên miền thương hiệu gắn với máy chủ biên từ sổ dữ liệu trực tiếp.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Dữ liệu trực tiếp từ sổ tên miền',
    truthBadgeError: 'Lỗi đồng bộ sổ tên miền',
    statusAllActive: 'Tên miền sẵn sàng',
    statusPendingChecks: 'Có tên miền chờ xác minh',
    statusEmptyRegistry: 'Chưa đăng ký tên miền riêng',
    statusLoadError: 'Cần kiểm tra kết nối',
    envProductionLabel: 'Vận hành chính thức',
    envPilotLabel: 'Môi trường thử nghiệm',
    envDevelopmentLabel: 'Môi trường phát triển',
    localShaFallback: 'cục bộ',
    noticeEyebrow: 'RANH GIỚI KÍCH HOẠT TÊN MIỀN AN TOÀN',
    noticePendingTitle: 'Đang có tên miền thương hiệu chờ hoàn tất kiểm tra trước khi kích hoạt',
    noticePendingDescription:
      'Hệ thống không tự động bật tên miền mới. Quản trị viên cần xác nhận đủ 10 tiêu chí bảo mật, chứng chỉ và định tuyến trước khi chuyển sang trạng thái hoạt động.',
    noticeHealthyTitle: 'Mọi thay đổi tên miền đều qua cổng kiểm tra 10 bước và lưu nhật ký',
    noticeHealthyDescription:
      'Tên miền kỹ thuật gốc luôn tách biệt với tên miền thương hiệu; quản trị viên có thể tạm ngưng hoặc hoàn tác về tên miền gốc bất cứ lúc nào.',
    adminScopeLabel: 'Quản trị viên phụ trách',
    loadErrorEyebrow: 'CẢNH BÁO TẢI SỔ TÊN MIỀN',
    loadErrorTitle: 'Không thể nạp danh sách tên miền thương hiệu từ cơ sở dữ liệu',
    loadErrorDescription:
      'Vui lòng kiểm tra trạng thái kết nối cơ sở dữ liệu và tải lại trang trước khi thực hiện đăng ký hoặc thay đổi trạng thái tên miền.',
    metricDomainsLabel: 'Tên miền thương hiệu',
    metricDomainsActiveSuffix: 'đang hoạt động',
    metricDomainsPendingSuffix: 'chờ xác minh',
    metricDomainsTotalSuffix: 'tổng số',
    metricDomainsEmptyDetail: 'Chưa có tên miền riêng nào được gắn',
    metricReadinessLabel: 'Tiêu chí sẵn sàng',
    metricReadinessDetailPrefix: 'Hoàn thành',
    metricReadinessEmptyDetail: 'Áp dụng cổng kiểm tra 10 bước khi thêm tên miền',
    metricRuntimeLabel: 'Môi trường vận hành',
    metricRuntimeWorkerPrefix: 'Dịch vụ:',
    metricAuditLabel: 'Nhật ký & máy chủ cho phép',
    metricAuditHostsSuffix: 'máy chủ tĩnh',
    metricAuditEventsSuffix: 'sự kiện nhật ký',
    workerNodeEyebrow: 'ĐỊNH DANH MÁY CHỦ KỸ THUẬT',
    workerNodeOriginLabel: 'Địa chỉ gốc kỹ thuật',
    workerNodeEnvLabel: 'Môi trường',
    workerNodeShaLabel: 'Mã phiên bản triển khai',
    workerNodeHostsLabel: 'Danh sách máy chủ tĩnh cho phép',
    workerNodeNoHostsLabel: 'Chưa cấu hình máy chủ tĩnh bổ sung',
    consoleSectionEyebrow: 'BẢNG ĐIỀU KHIỂN SỔ TÊN MIỀN TRỰC TIẾP',
    consoleSectionTitle: 'Đăng Ký, Kiểm Tra Sẵn Sàng & Nhật Ký Tên Miền',
    consoleSectionSubtitle:
      'Thêm tên miền mới ở trạng thái chờ, cập nhật từng tiêu chí sẵn sàng và thực hiện xác minh, kích hoạt, tạm ngưng hoặc hoàn tác ngay bên dưới.',
    guaranteesTitle: 'Hàng rào bảo vệ tên miền',
    guaranteesSubtitle: 'Các lớp kiểm soát phía máy chủ bảo vệ định tuyến thương hiệu.',
    guarantees: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Khóa quyền quản trị phía máy chủ',
        subtitle: 'Mọi thao tác đọc và cập nhật sổ tên miền đều yêu cầu phiên đăng nhập quản trị hợp lệ',
        accent: 'primary',
      },
      {
        id: 'ten-gate-checklist',
        icon: 'fact_check',
        title: 'Cổng kiểm tra 10 tiêu chí bắt buộc',
        subtitle: 'Chỉ cho phép kích hoạt khi đã hoàn tất đầy đủ chứng chỉ, xác thực nguồn và kiểm thử',
        accent: 'secondary',
      },
      {
        id: 'domain-audit-trail',
        icon: 'history',
        title: 'Lưu vết toàn bộ lịch sử thay đổi',
        subtitle: 'Mỗi thao tác đăng ký, kích hoạt, tạm ngưng hoặc hoàn tác đều được ghi nhận theo người thực hiện',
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
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'Thương hiệu riêng',
        shortLabel: 'Thương hiệu',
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
        icon: 'account_balance_wallet',
        label: 'Duyệt chi trả đối tác',
        shortLabel: 'Chi trả',
      },
    ],
    footerCaption: 'Sophia Quản trị • Sổ tên miền thương hiệu và định tuyến biên',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • BRAND DOMAINS',
    title: 'Brand Domains & Edge Routing Registry',
    subtitle:
      'Register custom brand hostnames, verify all 10 readiness gates, and control activation or rollback backed by live D1 registry records.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Registry Data',
    truthBadgeError: 'Registry Sync Error',
    statusAllActive: 'Domains Ready',
    statusPendingChecks: 'Pending Verification',
    statusEmptyRegistry: 'No Custom Domains Bound',
    statusLoadError: 'Connection Attention',
    envProductionLabel: 'Production',
    envPilotLabel: 'Pilot',
    envDevelopmentLabel: 'Development',
    localShaFallback: 'local',
    noticeEyebrow: 'DOMAIN ACTIVATION BOUNDARY',
    noticePendingTitle: 'Custom brand domains are awaiting readiness verification before activation',
    noticePendingDescription:
      'New domains always register in PENDING state with no auto-activation. Complete all 10 ownership, TLS, auth-origin, and smoke checks before promoting to ACTIVE.',
    noticeHealthyTitle: 'Every brand domain transition is gated by the 10-check readiness policy',
    noticeHealthyDescription:
      'Technical worker identity remains isolated from customer-facing brand domains so admins can suspend or roll back safely at any time.',
    adminScopeLabel: 'Acting Admin',
    loadErrorEyebrow: 'DOMAIN REGISTRY LOAD ERROR',
    loadErrorTitle: 'Unable to load brand domain records from D1',
    loadErrorDescription:
      'Verify D1 binding availability and reload this page before registering domains or changing activation state.',
    metricDomainsLabel: 'Brand Domains Bound',
    metricDomainsActiveSuffix: 'active',
    metricDomainsPendingSuffix: 'pending',
    metricDomainsTotalSuffix: 'total',
    metricDomainsEmptyDetail: 'No custom brand hostnames registered yet',
    metricReadinessLabel: 'Readiness Gates',
    metricReadinessDetailPrefix: 'Completed',
    metricReadinessEmptyDetail: '10-gate checklist enforced per registered domain',
    metricRuntimeLabel: 'Runtime Environment',
    metricRuntimeWorkerPrefix: 'Worker:',
    metricAuditLabel: 'Allowed Hosts & Audit',
    metricAuditHostsSuffix: 'static hosts',
    metricAuditEventsSuffix: 'audit events',
    workerNodeEyebrow: 'TECHNICAL RUNTIME IDENTITY',
    workerNodeOriginLabel: 'Technical Origin',
    workerNodeEnvLabel: 'Environment',
    workerNodeShaLabel: 'Deployment SHA',
    workerNodeHostsLabel: 'Static Allowed Hosts',
    workerNodeNoHostsLabel: 'No additional static hosts configured',
    consoleSectionEyebrow: 'LIVE DOMAIN REGISTRY CONSOLE',
    consoleSectionTitle: 'Register Domains, Readiness Checks & Audit Trail',
    consoleSectionSubtitle:
      'Register new brand hostnames in PENDING state, toggle each readiness gate, and execute verify, activate, suspend, or rollback actions below.',
    guaranteesTitle: 'Domain Governance Safeguards',
    guaranteesSubtitle: 'Server-enforced controls protecting custom domain routing.',
    guarantees: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and admin role checks gate every registry read and mutation',
        accent: 'primary',
      },
      {
        id: 'ten-gate-checklist',
        icon: 'fact_check',
        title: 'Mandatory 10-Gate Readiness',
        subtitle: 'Activation requires all 10 TLS, zone, auth origin, policy, and smoke checks to pass',
        accent: 'secondary',
      },
      {
        id: 'domain-audit-trail',
        icon: 'history',
        title: 'Immutable Domain Audit Log',
        subtitle: 'Every registration, check update, activation, suspension, and rollback records actor identity',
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
        id: 'white-label',
        href: '/admin/white-label',
        icon: 'palette',
        label: 'White-Label',
        shortLabel: 'Branding',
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
        icon: 'account_balance_wallet',
        label: 'Affiliate Payouts',
        shortLabel: 'Payouts',
      },
    ],
    footerCaption: 'Sophia Admin • Brand Domains & Edge Routing Registry',
  },
};

export function buildA27Content(locale: A27Locale): A27Content {
  return A27_CONTENT_BY_LOCALE[locale];
}

export interface A27TelemetryInput {
  adminId: string;
  technicalIdentity: TechnicalRuntimeIdentity;
  staticAllowedHosts: readonly string[];
  domains: readonly BrandDomainIdentity[];
  auditEvents: readonly BrandDomainAuditEvent[];
  loadError: string | null;
}

export function createA27Telemetry(input: A27TelemetryInput): A27Telemetry {
  let activeDomainsCount = 0;
  let verifiedDomainsCount = 0;
  let pendingDomainsCount = 0;
  let suspendedDomainsCount = 0;
  let totalChecksPassed = 0;

  for (const domain of input.domains) {
    if (domain.status === 'ACTIVE') activeDomainsCount += 1;
    else if (domain.status === 'VERIFIED') verifiedDomainsCount += 1;
    else if (domain.status === 'PENDING') pendingDomainsCount += 1;
    else if (domain.status === 'SUSPENDED') suspendedDomainsCount += 1;

    for (const key of CHECK_KEYS) {
      if (domain.checks[key]) {
        totalChecksPassed += 1;
      }
    }
  }

  return {
    adminId: input.adminId,
    workerName: input.technicalIdentity.workerName,
    technicalOrigin: input.technicalIdentity.technicalOrigin,
    technicalHostname: input.technicalIdentity.technicalHostname,
    deploymentSha: input.technicalIdentity.deploymentSha,
    environment: input.technicalIdentity.environment,
    staticAllowedHosts: input.staticAllowedHosts,
    staticAllowedHostsCount: input.staticAllowedHosts.length,
    totalDomainsCount: input.domains.length,
    activeDomainsCount,
    verifiedDomainsCount,
    pendingDomainsCount,
    suspendedDomainsCount,
    totalChecksPassed,
    totalChecksRequired: input.domains.length * CHECK_KEYS.length,
    auditEventsCount: input.auditEvents.length,
    latestAuditAt: input.auditEvents[0]?.createdAt ?? null,
    hasLoadError: Boolean(input.loadError),
  };
}

export function formatA27Integer(value: number, locale: A27Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA27Percent(passed: number, total: number, locale: A27Locale): string {
  if (total <= 0) {
    return `${(0).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')}%`;
  }
  const pct = Math.round((passed / total) * 100);
  return `${pct.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US')}%`;
}

export function formatA27ShortSha(sha: string | null, fallbackLabel: string): string {
  if (!sha || sha.trim().length === 0) {
    return fallbackLabel;
  }
  return sha.length > 12 ? sha.slice(0, 12) : sha;
}

export function resolveA27EnvironmentLabel(
  content: A27Content,
  environment: TechnicalRuntimeIdentity['environment'],
): string {
  if (environment === 'production') return content.envProductionLabel;
  if (environment === 'pilot') return content.envPilotLabel;
  return content.envDevelopmentLabel;
}

export function resolveA27OverallStatus(
  content: A27Content,
  telemetry: A27Telemetry,
): {
  label: string;
  truthLabel: string;
  isError: boolean;
  hasPending: boolean;
} {
  if (telemetry.hasLoadError) {
    return {
      label: content.statusLoadError,
      truthLabel: content.truthBadgeError,
      isError: true,
      hasPending: false,
    };
  }
  if (telemetry.pendingDomainsCount > 0) {
    return {
      label: content.statusPendingChecks,
      truthLabel: content.truthBadgeLive,
      isError: false,
      hasPending: true,
    };
  }
  if (telemetry.totalDomainsCount === 0) {
    return {
      label: content.statusEmptyRegistry,
      truthLabel: content.truthBadgeLive,
      isError: false,
      hasPending: false,
    };
  }
  return {
    label: content.statusAllActive,
    truthLabel: content.truthBadgeLive,
    isError: false,
    hasPending: false,
  };
}
