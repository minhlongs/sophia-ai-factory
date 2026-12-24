import type { CustomDomainRecord } from '@/seed/types/custom-domains';

export type A10Locale = 'vi' | 'en';

export interface A10BrandingSnapshot {
  orgId: string;
  agencyName: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  accentColor: string;
  pageTitle: string | null;
  footerText: string | null;
  welcomeMessage: string | null;
}

export interface A10Telemetry {
  orgId: string;
  totalDomains: number;
  activeDomainsCount: number;
  pendingDomainsCount: number;
  errorDomainsCount: number;
  primaryDomainHostname: string | null;
  brandingConfigured: boolean;
  agencyName: string | null;
  hasLogo: boolean;
  hasFavicon: boolean;
  hasPageTitle: boolean;
  hasFooterText: boolean;
  primaryColorToken: string | null;
  accentColorToken: string | null;
}

export interface A10GuaranteeItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A10AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A10Content {
  locale: A10Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  statusActive: string;
  statusPending: string;
  statusAttention: string;
  statusDefault: string;
  orgScopeLabel: string;
  brandingReadyLabel: string;
  brandingDefaultLabel: string;
  domainAlertEyebrow: string;
  domainAlertTitle: string;
  domainAlertDescription: string;
  metricDomainsLabel: string;
  metricDomainsActiveSuffix: string;
  metricDomainsPendingSuffix: string;
  metricDomainsEmpty: string;
  metricSslLabel: string;
  metricSslActiveDetail: string;
  metricSslPendingDetail: string;
  metricSslErrorDetail: string;
  metricSslEmptyDetail: string;
  metricBrandingLabel: string;
  metricBrandingConfiguredValue: string;
  metricBrandingDefaultValue: string;
  metricBrandingAssetsPrefix: string;
  metricTenantLabel: string;
  metricTenantPrimaryDomainPrefix: string;
  metricTenantNoDomain: string;
  workspaceSectionEyebrow: string;
  workspaceSectionTitle: string;
  workspaceSectionSubtitle: string;
  guaranteesTitle: string;
  guaranteesSubtitle: string;
  guarantees: readonly A10GuaranteeItem[];
  quickNavTitle: string;
  quickNavItems: readonly A10AdminNavItem[];
  footerCaption: string;
}

const A10_CONTENT_BY_LOCALE: Record<A10Locale, A10Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • THƯƠNG HIỆU RIÊNG',
    title: 'Quản Trị Thương Hiệu Riêng & Tên Miền Tùy Chỉnh',
    subtitle:
      'Cấu hình nhận diện thương hiệu theo từng tổ chức, cấp chứng chỉ SSL tự động qua Cloudflare và quản lý tên miền riêng với cơ chế cô lập dữ liệu trên D1.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    statusActive: 'Đang hoạt động',
    statusPending: 'Đang chờ xác minh',
    statusAttention: 'Cần kiểm tra SSL',
    statusDefault: 'Cấu hình mặc định',
    orgScopeLabel: 'Phạm vi tổ chức',
    brandingReadyLabel: 'Đã tùy biến thương hiệu',
    brandingDefaultLabel: 'Dùng nhận diện mặc định',
    domainAlertEyebrow: 'CẢNH BÁO TÊN MIỀN & CHỨNG CHỈ SSL',
    domainAlertTitle: 'Một số tên miền tùy chỉnh đang gặp lỗi xác minh',
    domainAlertDescription:
      'Hãy kiểm tra bản ghi DNS và trạng thái chứng chỉ SSL trong bảng quản lý tên miền bên dưới để hoàn tất kích hoạt.',
    metricDomainsLabel: 'Tên miền tùy chỉnh',
    metricDomainsActiveSuffix: 'đang hoạt động',
    metricDomainsPendingSuffix: 'chờ xác minh',
    metricDomainsEmpty: 'Chưa đăng ký tên miền',
    metricSslLabel: 'Chứng chỉ SSL Cloudflare',
    metricSslActiveDetail: 'Tất cả tên miền hoạt động đều có SSL hợp lệ',
    metricSslPendingDetail: 'Đang chờ đối chiếu bản ghi DNS',
    metricSslErrorDetail: 'Có tên miền cần kiểm tra lại cấu hình DNS',
    metricSslEmptyDetail: 'Tự động cấp khi thêm tên miền mới',
    metricBrandingLabel: 'Nhận diện thương hiệu',
    metricBrandingConfiguredValue: 'Đã cấu hình',
    metricBrandingDefaultValue: 'Mặc định hệ thống',
    metricBrandingAssetsPrefix: 'Thành phần đã thiết lập',
    metricTenantLabel: 'Cô lập tổ chức & D1',
    metricTenantPrimaryDomainPrefix: 'Tên miền chính:',
    metricTenantNoDomain: 'Chưa gắn tên miền chính',
    workspaceSectionEyebrow: 'TRUNG TÂM CẤU HÌNH',
    workspaceSectionTitle: 'Trình Quản Lý Tên Miền & Nhận Diện Thương Hiệu',
    workspaceSectionSubtitle:
      'Thêm tên miền tùy chỉnh, xác minh bản ghi DNS, cập nhật biểu trưng, bảng màu và xem trước giao diện trực tiếp.',
    guaranteesTitle: 'Cơ chế bảo vệ đa tổ chức',
    guaranteesSubtitle: 'Các lớp kiểm soát đang vận hành trên tuyến quản trị thương hiệu.',
    guarantees: [
      {
        id: 'tenant-isolation',
        icon: 'domain_verification',
        title: 'Cô lập dữ liệu theo tổ chức',
        subtitle: 'Mọi cấu hình tên miền và thương hiệu được gắn chặt theo mã tổ chức trên D1',
        accent: 'primary',
      },
      {
        id: 'rbac-guard',
        icon: 'admin_panel_settings',
        title: 'Phân quyền Quản trị phía máy chủ',
        subtitle: 'Xác thực phiên đăng nhập và quyền quản trị trước khi nạp hoặc lưu cấu hình',
        accent: 'secondary',
      },
      {
        id: 'ssl-automation',
        icon: 'verified_user',
        title: 'Cấp chứng chỉ SSL tự động',
        subtitle: 'Tích hợp đối chiếu DNS và kiểm tra trạng thái chứng chỉ trực tiếp qua máy chủ',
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
    ],
    footerCaption: 'Sophia Quản trị • Thương hiệu riêng & Tên miền tùy chỉnh',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • WHITE-LABEL BRANDING',
    title: 'Enterprise White-Label & Custom Domains',
    subtitle:
      'Configure tenant-scoped brand identity, automated Cloudflare SSL provisioning, and custom domains with strict D1 organization isolation.',
    backToDashboardLabel: 'Back to Dashboard',
    statusActive: 'Active',
    statusPending: 'Pending Verification',
    statusAttention: 'SSL Attention Needed',
    statusDefault: 'Default Theme',
    orgScopeLabel: 'Organization Scope',
    brandingReadyLabel: 'Custom Branding Active',
    brandingDefaultLabel: 'Platform Default Branding',
    domainAlertEyebrow: 'CUSTOM DOMAIN & SSL ALERT',
    domainAlertTitle: 'One or more custom domains require verification review',
    domainAlertDescription:
      'Inspect DNS records and Cloudflare SSL status in the domain manager below to complete activation.',
    metricDomainsLabel: 'Custom Domains',
    metricDomainsActiveSuffix: 'active',
    metricDomainsPendingSuffix: 'pending',
    metricDomainsEmpty: 'No domains registered',
    metricSslLabel: 'Cloudflare SSL Status',
    metricSslActiveDetail: 'Active custom domains are serving valid SSL',
    metricSslPendingDetail: 'Awaiting DNS verification records',
    metricSslErrorDetail: 'Domain DNS configuration needs attention',
    metricSslEmptyDetail: 'Provisioned automatically on domain registration',
    metricBrandingLabel: 'Brand Identity',
    metricBrandingConfiguredValue: 'Configured',
    metricBrandingDefaultValue: 'Platform Default',
    metricBrandingAssetsPrefix: 'Configured fields',
    metricTenantLabel: 'Tenant Isolation & D1',
    metricTenantPrimaryDomainPrefix: 'Primary host:',
    metricTenantNoDomain: 'No custom host attached',
    workspaceSectionEyebrow: 'BRANDING STUDIO',
    workspaceSectionTitle: 'Custom Domains & White-Label Manager',
    workspaceSectionSubtitle:
      'Register custom hostnames, verify DNS ownership, customize logos and theme colors, and preview live tenant branding.',
    guaranteesTitle: 'Tenant Isolation Controls',
    guaranteesSubtitle: 'Active security and persistence boundaries backing this route.',
    guarantees: [
      {
        id: 'tenant-isolation',
        icon: 'domain_verification',
        title: 'Strict Organization Scoping',
        subtitle: 'All custom domains and branding rows are scoped to the resolved D1 org ID',
        accent: 'primary',
      },
      {
        id: 'rbac-guard',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and admin role verification enforced before data loading',
        accent: 'secondary',
      },
      {
        id: 'ssl-automation',
        icon: 'verified_user',
        title: 'Automated SSL Verification',
        subtitle: 'Server Actions manage DNS ownership checks and Cloudflare SSL lifecycle',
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
    ],
    footerCaption: 'Sophia Admin • Enterprise White-Label & Custom Domains',
  },
};

export function buildA10Content(locale: A10Locale): A10Content {
  return A10_CONTENT_BY_LOCALE[locale];
}

export interface A10TelemetryInput {
  orgId: string;
  domains: readonly CustomDomainRecord[];
  branding: A10BrandingSnapshot | null;
}

export function createA10Telemetry(input: A10TelemetryInput): A10Telemetry {
  const activeDomains = input.domains.filter(
    (domain) => domain.active && domain.ssl_status === 'active',
  );
  const errorDomains = input.domains.filter(
    (domain) => domain.ssl_status === 'error' || domain.verification_status === 'failed',
  );
  const pendingDomains = input.domains.filter(
    (domain) =>
      !(domain.active && domain.ssl_status === 'active') &&
      domain.ssl_status !== 'error' &&
      domain.ssl_status !== 'revoked' &&
      domain.verification_status !== 'failed' &&
      domain.verification_status !== 'revoked',
  );

  const primaryDomain = activeDomains[0] ?? input.domains[0] ?? null;
  const branding = input.branding;
  const hasLogo = Boolean(branding?.logoUrl && branding.logoUrl.trim().length > 0);
  const hasFavicon = Boolean(branding?.faviconUrl && branding.faviconUrl.trim().length > 0);
  const hasPageTitle = Boolean(branding?.pageTitle && branding.pageTitle.trim().length > 0);
  const hasFooterText = Boolean(branding?.footerText && branding.footerText.trim().length > 0);
  const agencyName =
    branding?.agencyName && branding.agencyName.trim().length > 0
      ? branding.agencyName.trim()
      : null;

  const brandingConfigured = Boolean(agencyName || hasLogo || hasPageTitle || hasFooterText);

  return {
    orgId: input.orgId,
    totalDomains: input.domains.length,
    activeDomainsCount: activeDomains.length,
    pendingDomainsCount: pendingDomains.length,
    errorDomainsCount: errorDomains.length,
    primaryDomainHostname: primaryDomain?.hostname ?? null,
    brandingConfigured,
    agencyName,
    hasLogo,
    hasFavicon,
    hasPageTitle,
    hasFooterText,
    primaryColorToken: branding?.primaryColor ?? null,
    accentColorToken: branding?.accentColor ?? null,
  };
}

export function resolveA10OverallStatus(content: A10Content, telemetry: A10Telemetry): {
  label: string;
  sslDetail: string;
  isError: boolean;
} {
  if (telemetry.errorDomainsCount > 0) {
    return {
      label: content.statusAttention,
      sslDetail: content.metricSslErrorDetail,
      isError: true,
    };
  }
  if (telemetry.activeDomainsCount > 0) {
    return {
      label: content.statusActive,
      sslDetail: content.metricSslActiveDetail,
      isError: false,
    };
  }
  if (telemetry.pendingDomainsCount > 0) {
    return {
      label: content.statusPending,
      sslDetail: content.metricSslPendingDetail,
      isError: false,
    };
  }
  return {
    label: telemetry.brandingConfigured ? content.statusActive : content.statusDefault,
    sslDetail: content.metricSslEmptyDetail,
    isError: false,
  };
}

export function countA10BrandingFields(telemetry: A10Telemetry): number {
  let count = 0;
  if (telemetry.agencyName) count += 1;
  if (telemetry.hasLogo) count += 1;
  if (telemetry.hasFavicon) count += 1;
  if (telemetry.hasPageTitle) count += 1;
  if (telemetry.hasFooterText) count += 1;
  return count;
}
