import type { DashboardData, RecentActivity } from '@/forest/dashboard/types';
import type { SystemReadiness } from '@/tree/readiness/readiness-checker';

export type U06Locale = 'vi' | 'en';

export interface U06UserSummary {
  name: string | null;
  email: string | null;
  tier: string;
}

export interface U06NavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  active?: boolean;
}

export interface U06KpiItem {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  footerLabel: string;
  footerValue: string;
  icon: string;
}

export interface U06Content {
  locale: U06Locale;
  brandName: string;
  workspaceLabel: string;
  consoleTitle: string;
  greetingPrefix: string;
  defaultGreetingName: string;
  subtitle: string;
  searchPlaceholder: string;
  statusActive: string;
  statusGuest: string;
  byokReadyLabel: string;
  byokPendingLabel: string;
  vaultBadge: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  firstValueCtaLabel: string;
  exportIdleLabel: string;
  exportBusyLabel: string;
  exportSuccessLabel: string;
  exportErrorLabel: string;
  setupBannerTitle: string;
  setupBannerBody: string;
  setupBannerCta: string;
  loadErrorTitle: string;
  loadErrorBody: string;
  pipelinesTitle: string;
  pipelinesSubtitle: string;
  colActivity: string;
  colType: string;
  colStatus: string;
  colDate: string;
  emptyActivityTitle: string;
  emptyActivityBody: string;
  emptyActivityCta: string;
  utilizationTitle: string;
  utilizationSummary: string;
  studioCardTitle: string;
  studioCardBadge: string;
  studioCardBody: string;
  studioCardCta: string;
  vaultCardTitle: string;
  authGuardLabel: string;
  byokVaultLabel: string;
  securedLabel: string;
  needsSetupLabel: string;
  paymentGatewaysTitle: string;
  nowPaymentsDesc: string;
  payOsDesc: string;
  quickActionsTitle: string;
  recentActivityTitle: string;
  viewAllLabel: string;
  creditsUnit: string;
  deskDarkNav: readonly U06NavItem[];
  deskLightNav: readonly U06NavItem[];
  mobDarkNav: readonly U06NavItem[];
  mobLightNav: readonly U06NavItem[];
  kpiLabels: {
    videos: { label: string; sub: string; footer: string };
    campaigns: { label: string; sub: string; footer: string };
    successRate: { label: string; sub: string; footer: string };
    credits: { label: string; sub: string; footer: string };
  };
}

export interface U06VariantProps {
  content: U06Content;
  initialData?: DashboardData;
  loadFailed: boolean;
  readiness: SystemReadiness | null;
  user: U06UserSummary | null;
  isAuthenticated: boolean;
}

function pick<T>(isVi: boolean, vi: T, en: T): T {
  return isVi ? vi : en;
}

export function buildU06Content(locale: U06Locale): U06Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandName: 'Sophia AI',
    workspaceLabel: pick(isVi, 'Workspace Mặc Định', 'Default Workspace'),
    consoleTitle: pick(isVi, 'Trung tâm điều hành Sophia AI', 'Sophia AI Executive Console'),
    greetingPrefix: pick(isVi, 'Xin chào', 'Welcome back'),
    defaultGreetingName: pick(isVi, 'Nhà sáng lập', 'Founder'),
    subtitle: pick(
      isVi,
      'Theo dõi chiến dịch, chỉ số thực tế và quy trình sản xuất video AI trên hạ tầng BYOK.',
      'Monitor live campaigns, verified metrics, and AI video production workflows on your BYOK workspace.',
    ),
    searchPlaceholder: pick(isVi, 'Tìm chiến dịch, mẫu, nhật ký...', 'Search pipelines, models, logs...'),
    statusActive: pick(isVi, 'Phiên đang hoạt động', 'Session Active'),
    statusGuest: pick(isVi, 'Chưa đăng nhập', 'Sign In Required'),
    byokReadyLabel: pick(isVi, 'BYOK đã sẵn sàng', 'BYOK Ready'),
    byokPendingLabel: pick(isVi, 'Cần cấu hình BYOK', 'BYOK Setup Required'),
    vaultBadge: pick(isVi, 'Kho khóa BYOK AES-256-GCM', 'AES-256-GCM BYOK Vault'),
    primaryCtaLabel: pick(isVi, 'Tạo chiến dịch mới', 'New Campaign'),
    primaryCtaHref: '/dashboard/campaigns',
    firstValueCtaLabel: pick(isVi, 'Tạo video đầu tiên', 'First-Value Studio'),
    exportIdleLabel: pick(isVi, 'Xuất CSV', 'Export CSV'),
    exportBusyLabel: pick(isVi, 'Đang xuất...', 'Exporting...'),
    exportSuccessLabel: pick(isVi, 'Đã tải tệp CSV phân tích.', 'Analytics CSV downloaded.'),
    exportErrorLabel: pick(isVi, 'Không thể xuất CSV. Vui lòng thử lại.', 'Failed to export CSV. Please retry.'),
    setupBannerTitle: pick(isVi, 'Hoàn tất thiết lập BYOK để mở khóa sản xuất', 'Complete BYOK Setup to Unlock Production'),
    setupBannerBody: pick(
      isVi,
      'Kết nối khóa API của bạn trong Trình hướng dẫn thiết lập để chạy chiến dịch video tự động.',
      'Connect your AI provider keys in the Setup Wizard to launch automated video campaigns.',
    ),
    setupBannerCta: pick(isVi, 'Mở Trình thiết lập', 'Open Setup Wizard'),
    loadErrorTitle: pick(isVi, 'Không thể tải dữ liệu bảng điều khiển', 'Unable to load dashboard data'),
    loadErrorBody: pick(
      isVi,
      'Dữ liệu thực tế tạm thời không khả dụng. Các liên kết điều hướng và cấu hình vẫn hoạt động bình thường.',
      'Live metrics are temporarily unavailable. Workspace navigation and configuration remain accessible.',
    ),
    pipelinesTitle: pick(isVi, 'Hoạt động & Chiến dịch gần đây', 'Active Pipelines & Recent Activity'),
    pipelinesSubtitle: pick(
      isVi,
      'Luồng sự kiện thực tế từ chiến dịch, thanh toán và hệ thống workspace.',
      'Verified event stream across workspace campaigns, billing, and system actions.',
    ),
    colActivity: pick(isVi, 'Hoạt động', 'Activity'),
    colType: pick(isVi, 'Loại', 'Type'),
    colStatus: pick(isVi, 'Trạng thái', 'Status'),
    colDate: pick(isVi, 'Thời gian', 'Date'),
    emptyActivityTitle: pick(isVi, 'Chưa có hoạt động chiến dịch nào', 'No campaign activity yet'),
    emptyActivityBody: pick(
      isVi,
      'Khởi chạy luồng tạo video đầu tiên hoặc tạo chiến dịch mới để xem tiến trình tại đây.',
      'Launch your first video flow or create a new campaign to see live activity here.',
    ),
    emptyActivityCta: pick(isVi, 'Bắt đầu tạo video', 'Start First Video'),
    utilizationTitle: pick(isVi, 'Tỷ lệ hoàn tất chiến dịch', 'Campaign Completion Rate'),
    utilizationSummary: pick(isVi, 'Dữ liệu thực từ D1', 'Verified D1 Telemetry'),
    studioCardTitle: pick(isVi, 'Xưởng Video AI', 'AI Video Studio'),
    studioCardBadge: pick(isVi, 'BYOK Sẵn sàng', 'BYOK Pipeline'),
    studioCardBody: pick(
      isVi,
      'Khởi chạy quy trình tạo kịch bản, giọng đọc và dựng video tự động từ khóa API của riêng bạn.',
      'Launch guided script, voice, and video generation workflows powered by your own API keys.',
    ),
    studioCardCta: pick(isVi, 'Mở Video Studio', 'Open Video Studio'),
    vaultCardTitle: pick(isVi, 'Bảo mật & Phiên đăng nhập', 'Vault & Session Guard'),
    authGuardLabel: 'Better Auth Guard',
    byokVaultLabel: 'AES-256-GCM BYOK',
    securedLabel: pick(isVi, 'Đã bảo vệ', 'Secured'),
    needsSetupLabel: pick(isVi, 'Chưa thiết lập', 'Setup Needed'),
    paymentGatewaysTitle: pick(isVi, 'Cổng thanh toán', 'Payment Gateways'),
    nowPaymentsDesc: pick(isVi, 'Thanh toán USDT tự động', 'Automated USDT Checkout'),
    payOsDesc: pick(isVi, 'Xác nhận IPN tức thì', 'Instant IPN Settlement'),
    quickActionsTitle: pick(isVi, 'Lối tắt vận hành', 'Quick Actions'),
    recentActivityTitle: pick(isVi, 'Hoạt động gần đây', 'Recent Activity'),
    viewAllLabel: pick(isVi, 'Xem tất cả', 'View All'),
    creditsUnit: 'MCU',
    deskDarkNav: [
      { id: 'studio', href: '/dashboard', icon: 'smart_toy', label: 'Studio', active: true },
      { id: 'video-studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'pipeline', href: '/dashboard/campaigns', icon: 'account_tree', label: pick(isVi, 'Chiến dịch', 'Pipeline') },
      { id: 'analytics', href: '/dashboard/youtube/analytics', icon: 'analytics', label: pick(isVi, 'Phân tích', 'Analytics') },
      { id: 'billing', href: '/dashboard/monetization', icon: 'receipt_long', label: pick(isVi, 'Thanh toán', 'Billing') },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    deskLightNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: pick(isVi, 'Tổng quan', 'Home'), active: true },
      { id: 'studio', href: '/dashboard/first-value', icon: 'smart_toy', label: 'Studio' },
      { id: 'research', href: '/dashboard/niche-studio', icon: 'science', label: pick(isVi, 'Nghiên cứu', 'Research') },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: pick(isVi, 'Doanh thu', 'Revenue') },
      { id: 'content', href: '/dashboard/campaigns', icon: 'article', label: pick(isVi, 'Nội dung', 'Content') },
      { id: 'channels', href: '/dashboard/youtube/analytics', icon: 'hub', label: pick(isVi, 'Kênh', 'Channels') },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    mobDarkNav: [
      { id: 'overview', href: '/dashboard', icon: 'grid_view', label: pick(isVi, 'Tổng quan', 'Overview'), active: true },
      { id: 'pipelines', href: '/dashboard/campaigns', icon: 'account_tree', label: pick(isVi, 'Chiến dịch', 'Pipelines') },
      { id: 'studio', href: '/dashboard/first-value', icon: 'movie_creation', label: 'Studio' },
      { id: 'assets', href: '/dashboard/youtube/analytics', icon: 'folder_data', label: pick(isVi, 'Phân tích', 'Assets') },
      { id: 'settings', href: '/dashboard/settings', icon: 'tune', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    mobLightNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: pick(isVi, 'Trang chủ', 'Home'), active: true },
      { id: 'studio', href: '/dashboard/first-value', icon: 'neurology', label: 'Studio' },
      { id: 'templates', href: '/dashboard/niche-studio', icon: 'grid_view', label: pick(isVi, 'Mẫu', 'Templates') },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    kpiLabels: {
      videos: {
        label: pick(isVi, 'Video đã tạo', 'Videos Generated'),
        sub: pick(isVi, 'Tổng video từ chiến dịch', 'Total campaign videos'),
        footer: 'Cloudflare R2',
      },
      campaigns: {
        label: pick(isVi, 'Chiến dịch hoạt động', 'Active Campaigns'),
        sub: pick(isVi, 'Đang chạy trên workspace', 'Running on workspace'),
        footer: 'Inngest Queue',
      },
      successRate: {
        label: pick(isVi, 'Tỷ lệ thành công', 'Success Rate'),
        sub: pick(isVi, 'Hoàn tất không lỗi', 'Completed without error'),
        footer: 'D1 Ledger',
      },
      credits: {
        label: pick(isVi, 'Số dư tín dụng MCU', 'MCU Balance'),
        sub: pick(isVi, 'Khả dụng cho tác vụ AI', 'Available for AI jobs'),
        footer: 'BYOK Metering',
      },
    },
  };
}

export function resolveU06Kpis(
  initialData: DashboardData | undefined,
  readiness: SystemReadiness | null,
  content: U06Content
): U06KpiItem[] {
  const cm = initialData?.campaignMetrics;
  const metrics = initialData?.metrics ?? [];

  const videosValue =
    metrics[0]?.value ?? String(cm?.totalVideosGenerated ?? 0);
  const campaignsValue =
    metrics[1]?.value ?? String(cm?.activeCampaigns ?? 0);
  const successValue =
    metrics[2]?.value ?? `${Math.round(cm?.successRate ?? 0)}%`;
  const creditsValue =
    readiness != null
      ? String(readiness.mcuBalance)
      : metrics[3]?.value ?? '0';

  return [
    {
      id: 'videos',
      label: content.kpiLabels.videos.label,
      value: videosValue,
      sublabel: metrics[0]?.change ?? content.kpiLabels.videos.sub,
      footerLabel: content.kpiLabels.videos.footer,
      footerValue: `${cm?.completedCampaigns ?? 0}`,
      icon: 'video_library',
    },
    {
      id: 'campaigns',
      label: content.kpiLabels.campaigns.label,
      value: campaignsValue,
      sublabel: metrics[1]?.change ?? content.kpiLabels.campaigns.sub,
      footerLabel: content.kpiLabels.campaigns.footer,
      footerValue: `${cm?.totalCampaigns ?? 0}`,
      icon: 'account_tree',
    },
    {
      id: 'success',
      label: content.kpiLabels.successRate.label,
      value: successValue,
      sublabel: metrics[2]?.change ?? content.kpiLabels.successRate.sub,
      footerLabel: content.kpiLabels.successRate.footer,
      footerValue: readiness?.byokEncrypted ? 'BYOK' : '0',
      icon: 'check_circle',
    },
    {
      id: 'credits',
      label: content.kpiLabels.credits.label,
      value: creditsValue,
      sublabel: content.kpiLabels.credits.sub,
      footerLabel: content.kpiLabels.credits.footer,
      footerValue: readiness?.tier ?? 'BASIC',
      icon: 'bolt',
    },
  ];
}

export function resolveU06Activities(initialData: DashboardData | undefined): RecentActivity[] {
  return initialData?.recentActivities ?? [];
}
