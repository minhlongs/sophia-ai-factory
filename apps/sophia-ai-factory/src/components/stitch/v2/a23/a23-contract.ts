export type A23Locale = 'vi' | 'en';

export interface A23Telemetry {
  adminId: string;
  sentryOk: boolean;
  sentryDsnPreview: string;
  sentryTracesSampleRate: string;
  honeycombKeyOk: boolean;
  honeycombDataset: string;
  otelSampleRate: string;
  otelServiceName: string;
  nodeEnv: string;
  releaseTag: string;
  d1BindingOk: boolean;
  configuredProvidersCount: number;
  totalProvidersCount: number;
}

export interface A23SafeguardItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A23AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A23Content {
  locale: A23Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  healthProbeLabel: string;
  truthBadgeConnected: string;
  truthBadgeDegraded: string;
  statusAllConfigured: string;
  statusPartialConfig: string;
  statusNotConfigured: string;
  statusD1Unavailable: string;
  statusConfiguredPill: string;
  statusNotSetPill: string;
  statusConnectedPill: string;
  statusUnavailablePill: string;
  postureBannerEyebrow: string;
  postureBannerTitle: string;
  postureBannerDescription: string;
  coverageLabel: string;
  adminScopeLabel: string;
  d1WarningEyebrow: string;
  d1WarningTitle: string;
  d1WarningDescription: string;
  metricSentryLabel: string;
  metricSentryTracePrefix: string;
  metricOtelLabel: string;
  metricOtelDatasetPrefix: string;
  metricD1Label: string;
  metricD1ServicePrefix: string;
  metricRuntimeLabel: string;
  metricRuntimeReleasePrefix: string;
  metricCoverageLabel: string;
  metricCoverageDetail: string;
  monitoringSectionEyebrow: string;
  monitoringSectionTitle: string;
  monitoringSectionSubtitle: string;
  safeguardsTitle: string;
  safeguardsSubtitle: string;
  safeguards: readonly A23SafeguardItem[];
  quickNavTitle: string;
  quickNavItems: readonly A23AdminNavItem[];
  footerCaption: string;
}

const A23_CONTENT_BY_LOCALE: Record<A23Locale, A23Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • GIÁM SÁT HỆ THỐNG',
    title: 'Giám Sát Vận Hành Nền Tảng',
    subtitle:
      'Kiểm tra trạng thái cấu hình Sentry, OpenTelemetry, kết nối cơ sở dữ liệu và điểm kiểm tra sức khỏe thực tế của máy chủ.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    healthProbeLabel: 'Kiểm tra trạng thái hệ thống',
    truthBadgeConnected: 'Trạng thái cấu hình trực tiếp',
    truthBadgeDegraded: 'Cần kiểm tra kết nối dữ liệu',
    statusAllConfigured: 'Đã bật đủ kênh giám sát',
    statusPartialConfig: 'Đã bật một phần kênh giám sát',
    statusNotConfigured: 'Chưa cấu hình kênh giám sát ngoài',
    statusD1Unavailable: 'Chưa kết nối cơ sở dữ liệu',
    statusConfiguredPill: 'Đã cấu hình',
    statusNotSetPill: 'Chưa cấu hình',
    statusConnectedPill: 'Đã kết nối',
    statusUnavailablePill: 'Chưa sẵn sàng',
    postureBannerEyebrow: 'TRẠNG THÁI VẬN HÀNH THỰC TẾ',
    postureBannerTitle: 'Chỉ hiển thị trạng thái cấu hình và kết nối thực tế từ môi trường máy chủ',
    postureBannerDescription:
      'Màn hình này phản ánh đúng biến môi trường giám sát đang hoạt động và trạng thái kết nối cơ sở dữ liệu. Không hiển thị số liệu giả lập hay biểu đồ thời gian thực không có nguồn dữ liệu.',
    coverageLabel: 'Kênh giám sát đang bật',
    adminScopeLabel: 'Quản trị viên phụ trách',
    d1WarningEyebrow: 'CẢNH BÁO KẾT NỐI CƠ SỞ DỮ LIỆU',
    d1WarningTitle: 'Không thể khởi tạo kết nối cơ sở dữ liệu chính trên phiên hiện tại',
    d1WarningDescription:
      'Vui lòng kiểm tra cấu hình kết nối máy chủ hoặc mở điểm kiểm tra sức khỏe hệ thống để xác nhận trạng thái.',
    metricSentryLabel: 'Theo dõi lỗi Sentry',
    metricSentryTracePrefix: 'Tỉ lệ lấy mẫu:',
    metricOtelLabel: 'Đo lường OpenTelemetry',
    metricOtelDatasetPrefix: 'Tập dữ liệu:',
    metricD1Label: 'Cơ sở dữ liệu hệ thống',
    metricD1ServicePrefix: 'Dịch vụ:',
    metricRuntimeLabel: 'Môi trường chạy',
    metricRuntimeReleasePrefix: 'Bản phát hành:',
    metricCoverageLabel: 'Độ phủ cấu hình giám sát',
    metricCoverageDetail: 'Kênh đo lường đang kích hoạt trên máy chủ',
    monitoringSectionEyebrow: 'CHI TIẾT CẤU HÌNH TRỰC TIẾP',
    monitoringSectionTitle: 'Bảng Cấu Hình Giám Sát & Kiểm Tra Sức Khỏe',
    monitoringSectionSubtitle:
      'Xem thông số cấu hình hiện tại của Sentry, OpenTelemetry và mở trực tiếp đường dẫn kiểm tra sức khỏe máy chủ.',
    safeguardsTitle: 'Hàng rào vận hành an toàn',
    safeguardsSubtitle: 'Các lớp bảo vệ được kiểm soát phía máy chủ cho khu vực giám sát quản trị.',
    safeguards: [
      {
        id: 'master-rbac',
        icon: 'admin_panel_settings',
        title: 'Xác thực quyền quản trị cấp cao',
        subtitle: 'Kiểm tra phiên đăng nhập và quyền quản trị cao nhất phía máy chủ trước khi hiển thị cấu hình',
        accent: 'primary',
      },
      {
        id: 'env-isolation',
        icon: 'shield_lock',
        title: 'Che giấu khóa bí mật cấu hình',
        subtitle: 'Chỉ hiển thị trạng thái đã bật hoặc tiền tố rút gọn, không xuất khóa bí mật ra trình duyệt',
        accent: 'secondary',
      },
      {
        id: 'live-probe',
        icon: 'health_and_safety',
        title: 'Kiểm tra sức khỏe trực tiếp',
        subtitle: 'Liên kết trực tiếp tới đường dẫn kiểm tra máy chủ để xác nhận trạng thái phản hồi thực tế',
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
        id: 'payouts',
        href: '/admin/affiliate-payouts',
        icon: 'account_balance_wallet',
        label: 'Duyệt chi trả đối tác',
        shortLabel: 'Chi trả',
      },
      {
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Phân tích tăng trưởng',
        shortLabel: 'Tăng trưởng',
      },
    ],
    footerCaption: 'Sophia Quản trị • Giám sát vận hành nền tảng',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • PLATFORM MONITORING',
    title: 'Platform Operations Monitoring',
    subtitle:
      'Inspect live Sentry and OpenTelemetry configuration, database binding availability, and runtime health probe endpoints.',
    backToDashboardLabel: 'Back to Dashboard',
    healthProbeLabel: 'Open /api/health',
    truthBadgeConnected: 'Live Runtime Config',
    truthBadgeDegraded: 'Database Binding Check',
    statusAllConfigured: 'All Telemetry Configured',
    statusPartialConfig: 'Partial Telemetry Active',
    statusNotConfigured: 'External Telemetry Unset',
    statusD1Unavailable: 'D1 Binding Unavailable',
    statusConfiguredPill: 'Configured',
    statusNotSetPill: 'Not Set',
    statusConnectedPill: 'Connected',
    statusUnavailablePill: 'Unavailable',
    postureBannerEyebrow: 'TRUTHFUL RUNTIME POSTURE',
    postureBannerTitle: 'Displays verified server environment configuration and live binding state only',
    postureBannerDescription:
      'This console reflects active observability environment variables and D1 binding status directly from the runtime. Simulated uptime percentages and synthetic realtime streams are intentionally omitted.',
    coverageLabel: 'Configured Providers',
    adminScopeLabel: 'Acting Admin',
    d1WarningEyebrow: 'DATABASE BINDING ALERT',
    d1WarningTitle: 'Primary D1 database binding is unavailable in this runtime context',
    d1WarningDescription:
      'Verify Worker bindings and open the runtime health endpoint to confirm platform availability.',
    metricSentryLabel: 'Sentry Error Tracking',
    metricSentryTracePrefix: 'Traces sample:',
    metricOtelLabel: 'OpenTelemetry (Honeycomb)',
    metricOtelDatasetPrefix: 'Dataset:',
    metricD1Label: 'D1 Database Binding',
    metricD1ServicePrefix: 'Service:',
    metricRuntimeLabel: 'Runtime Environment',
    metricRuntimeReleasePrefix: 'Release:',
    metricCoverageLabel: 'Telemetry Coverage',
    metricCoverageDetail: 'External observability providers configured',
    monitoringSectionEyebrow: 'LIVE CONFIGURATION INSPECTOR',
    monitoringSectionTitle: 'Observability & Health Check Controls',
    monitoringSectionSubtitle:
      'Inspect active Sentry and OpenTelemetry settings and launch the live runtime health endpoint.',
    safeguardsTitle: 'Platform Monitoring Safeguards',
    safeguardsSubtitle: 'Server-enforced controls protecting operational diagnostics.',
    safeguards: [
      {
        id: 'master-rbac',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Master RBAC',
        subtitle: 'Authenticated session and MASTER tier check gate all runtime diagnostics on the server',
        accent: 'primary',
      },
      {
        id: 'env-isolation',
        icon: 'shield_lock',
        title: 'Secret-Safe Redaction',
        subtitle: 'Exposes boolean configuration states and truncated prefixes only — never raw API keys',
        accent: 'secondary',
      },
      {
        id: 'live-probe',
        icon: 'health_and_safety',
        title: 'Direct Health Endpoint Probe',
        subtitle: 'Links directly to /api/health so operators can verify live Worker responsiveness',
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
        id: 'payouts',
        href: '/admin/affiliate-payouts',
        icon: 'account_balance_wallet',
        label: 'Affiliate Payouts',
        shortLabel: 'Payouts',
      },
      {
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Growth Analytics',
        shortLabel: 'Growth',
      },
    ],
    footerCaption: 'Sophia Admin • Platform Operations Monitoring',
  },
};

export function buildA23Content(locale: A23Locale): A23Content {
  return A23_CONTENT_BY_LOCALE[locale];
}

export interface A23TelemetryInput {
  adminId: string;
  sentryOk: boolean;
  sentryDsn: string;
  sentryTracesSampleRate: string;
  honeycombKeyOk: boolean;
  honeycombDataset: string;
  otelSampleRate: string;
  otelServiceName: string;
  nodeEnv: string;
  releaseTag: string;
  d1BindingOk: boolean;
}

export function redactSentryDsn(rawDsn: string | null | undefined): string {
  const trimmed = rawDsn?.trim() ?? '';
  if (!trimmed) {
    return '[not configured]';
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '[redacted]';
  }

  if (parsed.username.length < 8) {
    return '[redacted]';
  }

  const maskedUser = `${parsed.username.slice(0, 4)}…`;
  const safePath = /^\/\d+$/.test(parsed.pathname) ? parsed.pathname : '';
  return `${parsed.protocol}//${maskedUser}@[redacted-host]${safePath}`;
}

export function createA23Telemetry(input: A23TelemetryInput): A23Telemetry {
  const configuredProvidersCount = (input.sentryOk ? 1 : 0) + (input.honeycombKeyOk ? 1 : 0);

  return {
    adminId: input.adminId,
    sentryOk: input.sentryOk,
    sentryDsnPreview: input.sentryOk ? redactSentryDsn(input.sentryDsn) : '',
    sentryTracesSampleRate: input.sentryTracesSampleRate,
    honeycombKeyOk: input.honeycombKeyOk,
    honeycombDataset: input.honeycombDataset,
    otelSampleRate: input.otelSampleRate,
    otelServiceName: input.otelServiceName,
    nodeEnv: input.nodeEnv,
    releaseTag: input.releaseTag,
    d1BindingOk: input.d1BindingOk,
    configuredProvidersCount,
    totalProvidersCount: 2,
  };
}

export function formatA23Integer(value: number, locale: A23Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function resolveA23OverallStatus(
  content: A23Content,
  telemetry: A23Telemetry,
): {
  label: string;
  truthLabel: string;
  isDegraded: boolean;
  isAllConfigured: boolean;
} {
  if (!telemetry.d1BindingOk) {
    return {
      label: content.statusD1Unavailable,
      truthLabel: content.truthBadgeDegraded,
      isDegraded: true,
      isAllConfigured: false,
    };
  }
  if (telemetry.configuredProvidersCount === telemetry.totalProvidersCount) {
    return {
      label: content.statusAllConfigured,
      truthLabel: content.truthBadgeConnected,
      isDegraded: false,
      isAllConfigured: true,
    };
  }
  if (telemetry.configuredProvidersCount > 0) {
    return {
      label: content.statusPartialConfig,
      truthLabel: content.truthBadgeConnected,
      isDegraded: false,
      isAllConfigured: false,
    };
  }
  return {
    label: content.statusNotConfigured,
    truthLabel: content.truthBadgeConnected,
    isDegraded: false,
    isAllConfigured: false,
  };
}
