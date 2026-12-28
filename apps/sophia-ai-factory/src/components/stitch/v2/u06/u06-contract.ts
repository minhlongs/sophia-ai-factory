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
  embeddedInShell?: boolean;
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
      'Hệ điều hành 1-Người-1-Công-Ty (OPC): 1) Dán 1 Khóa FAL_KEY ($10, $0 phí tháng) → 2) Đúc gói 4K 1-Dài (16:9) + 3-Ngắn (9:16) (Muse v2 & ElevenLabs v3, ~$2.17 BYOK · $0 cache stem 7 ngày) → 3) Duyệt Exit-7, Tuần tra 6 mốc & Thu Kho Tệp B2B Stack Vault + Thang Giá Trị 4 Bậc Pure-USD.',
      'One-Person Company (OPC) OS: 1) Paste 1 FAL_KEY ($10, $0/mo) → 2) Produce 4K 1-Long (16:9) + 3-Short (9:16) KOL Commander Packs (Muse v2 & ElevenLabs v3, ~$2.17 BYOK · $0 7-day stem cache) → 3) Exit-7 Approve, 6-Window Patrol & Capture Owned B2B Stack Vault + 4-Rung Pure-USD Value Ladder.',
    ),
    searchPlaceholder: pick(isVi, 'Tìm chiến dịch, kèo ZAi, nhật ký...', 'Search campaigns, ZAi deals, logs...'),
    statusActive: pick(isVi, 'Phiên đang hoạt động', 'Session Active'),
    statusGuest: pick(isVi, 'Chưa đăng nhập', 'Sign In Required'),
    byokReadyLabel: pick(isVi, 'BYOK đã sẵn sàng', 'BYOK Ready'),
    byokPendingLabel: pick(isVi, 'Cần cấu hình BYOK', 'BYOK Setup Required'),
    vaultBadge: pick(isVi, 'Kho khóa BYOK AES-256-GCM', 'AES-256-GCM BYOK Vault'),
    primaryCtaLabel: pick(isVi, 'Săn Kèo ZAi & Tạo Video KOL', 'ZAi Radar & Video Studio'),
    primaryCtaHref: '/video-studio',
    firstValueCtaLabel: pick(isVi, 'Đúc Video KOL đầu tiên', 'Render First KOL Video'),
    exportIdleLabel: pick(isVi, 'Xuất CSV', 'Export CSV'),
    exportBusyLabel: pick(isVi, 'Đang xuất...', 'Exporting...'),
    exportSuccessLabel: pick(isVi, 'Đã tải tệp CSV phân tích.', 'Analytics CSV downloaded.'),
    exportErrorLabel: pick(isVi, 'Không thể xuất CSV. Vui lòng thử lại.', 'Failed to export CSV. Please retry.'),
    setupBannerTitle: pick(
      isVi,
      'Bước 1: Dán 1 Khóa FAL_KEY ($10 Pay-As-You-Go, $0 phí tháng)',
      'Step 1: Paste 1 FAL_KEY ($10 Pay-As-You-Go, $0/mo)',
    ),
    setupBannerBody: pick(
      isVi,
      'Dán 1 khóa FAL_KEY duy nhất → chọn kèo trong 347 hãng SaaS Direct-Brand & đúc gói 4K 1-Dài (16:9) + 3-Ngắn (9:16) (Muse v2 & ElevenLabs v3, ~$2.17 BYOK · $0 cache stem 7 ngày) → duyệt Exit-7 & thu Kho Tệp B2B Stack Vault + Thang Giá Trị 4 Bậc Pure-USD (0% phí sàn).',
      'Paste 1 FAL_KEY → pick from 347 Direct-Brand SaaS deals & produce 4K 1-Long (16:9) + 3-Short (9:16) KOL Commander Packs (Muse v2 & ElevenLabs v3, ~$2.17 BYOK · $0 7-day stem cache) → Exit-7 approve & grow your Owned B2B Stack Vault + 4-Rung Pure-USD Value Ladder (0% platform fee).',
    ),
    setupBannerCta: pick(isVi, 'Dán FAL_KEY ngay', 'Paste FAL_KEY'),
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
    emptyActivityTitle: pick(isVi, 'Sẵn sàng cho Video KOL Affiliate đầu tiên', 'Ready for your first Affiliate KOL Video'),
    emptyActivityBody: pick(
      isVi,
      'Bước 1: Dán FAL_KEY ($10) → Bước 2: Chọn kèo SaaS Direct-Brand ZAi & đúc Video KOL tại Video Studio → Bước 3: Duyệt & ghim bình luận S2S để đối soát hoa hồng $ trực tiếp (0% phí sàn, tự rút trên cổng hãng SaaS).',
      'Step 1: Paste FAL_KEY ($10) → Step 2: Pick a Direct-Brand ZAi SaaS deal & render KOL video in Video Studio → Step 3: Approve & pin S2S comment for Direct-Brand Zero-Payout $ Reconciliation (0% platform fee, self-withdraw on SaaS portal).',
    ),
    emptyActivityCta: pick(isVi, 'Mở Video Studio ngay', 'Launch Video Studio'),
    utilizationTitle: pick(isVi, 'Tỷ lệ hoàn tất chiến dịch', 'Campaign Completion Rate'),
    utilizationSummary: pick(isVi, 'Dữ liệu thực từ D1', 'Verified D1 Telemetry'),
    studioCardTitle: pick(isVi, 'Bước 2: Xưởng Video KOL AI', 'Step 2: AI KOL Video Studio'),
    studioCardBadge: pick(
      isVi,
      '4K 1-Dài + 3-Ngắn · ~$2.17 BYOK',
      '4K 1-Long + 3-Short · ~$2.17 BYOK',
    ),
    studioCardBody: pick(
      isVi,
      'Chọn kèo trong 347 hãng SaaS Direct-Brand, đúc gói 4K 1-Dài (16:9) + 3-Ngắn (9:16) với Muse v2 & ElevenLabs v3 (~$2.17 BYOK · $0 cache stem 7 ngày), rồi duyệt Exit-7 & nuôi Kho Tệp B2B Stack Vault + Thang Giá Trị 4 Bậc.',
      'Pick from 347 Direct-Brand SaaS programs, render 4K 1-Long (16:9) + 3-Short (9:16) KOL Commander Packs with Muse v2 & ElevenLabs v3 (~$2.17 BYOK · $0 7-day stem cache), then Exit-7 approve & grow your Owned B2B Stack Vault + 4-Rung Value Ladder.',
    ),
    studioCardCta: pick(isVi, 'Mở Video Studio', 'Open Video Studio'),
    vaultCardTitle: pick(isVi, 'Bảo mật & Phiên đăng nhập', 'Vault & Session Guard'),
    authGuardLabel: 'Better Auth Guard',
    byokVaultLabel: 'AES-256-GCM BYOK',
    securedLabel: pick(isVi, 'Đã bảo vệ', 'Secured'),
    needsSetupLabel: pick(isVi, 'Chưa thiết lập', 'Setup Needed'),
    paymentGatewaysTitle: pick(isVi, '1-Key FAL_KEY & Đối soát Direct $', '1-Key FAL_KEY & Direct $ Reconciliation'),
    nowPaymentsDesc: pick(
      isVi,
      'S2S Postback → Rút hoa hồng Apache-2.0 BYOC + ZAi MCP Key tự động',
      'S2S Postback → Automated Apache-2.0 BYOC + ZAi MCP Key Payouts',
    ),
    payOsDesc: pick(
      isVi,
      '1-Key FAL_KEY ($10 Pay-As-You-Go · Gói 4K 1-Dài + 3-Ngắn Muse v2 & ElevenLabs v3 ~$2.17 BYOK · $0 cache stem 7 ngày) + 347 Direct-Brand SaaS',
      '1-Key FAL_KEY ($10 Pay-As-You-Go · 4K 1-Long + 3-Short Muse v2 & ElevenLabs v3 ~$2.17 BYOK · $0 7-day stem cache) + 347 Direct-Brand SaaS',
    ),
    quickActionsTitle: pick(isVi, 'Lối tắt vận hành', 'Quick Actions'),
    recentActivityTitle: pick(isVi, 'Hoạt động gần đây', 'Recent Activity'),
    viewAllLabel: pick(isVi, 'Xem tất cả', 'View All'),
    creditsUnit: 'MCU',
    deskDarkNav: [
      { id: 'studio', href: '/dashboard', icon: 'grid_view', label: pick(isVi, 'Tổng quan', 'Overview'), active: true },
      { id: 'video-studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'pipeline', href: '/dashboard/campaigns', icon: 'account_tree', label: pick(isVi, 'Chiến dịch', 'Campaigns') },
      { id: 'analytics', href: '/dashboard/approvals', icon: 'fact_check', label: pick(isVi, 'Duyệt & Xuất bản', 'Approvals') },
      { id: 'billing', href: '/dashboard/monetization', icon: 'payments', label: pick(isVi, 'Hoa hồng S2S', 'Monetization') },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    deskLightNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: pick(isVi, 'Tổng quan', 'Overview'), active: true },
      { id: 'studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'research', href: '/dashboard/affiliates', icon: 'handshake', label: pick(isVi, 'Kèo Affiliate', 'Affiliates') },
      { id: 'revenue', href: '/dashboard/monetization', icon: 'payments', label: pick(isVi, 'Hoa hồng S2S', 'Monetization') },
      { id: 'content', href: '/dashboard/campaigns', icon: 'account_tree', label: pick(isVi, 'Chiến dịch', 'Campaigns') },
      { id: 'channels', href: '/dashboard/approvals', icon: 'fact_check', label: pick(isVi, 'Duyệt & Xuất bản', 'Approvals') },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    mobDarkNav: [
      { id: 'overview', href: '/dashboard', icon: 'grid_view', label: pick(isVi, 'Tổng quan', 'Overview'), active: true },
      { id: 'pipelines', href: '/dashboard/campaigns', icon: 'account_tree', label: pick(isVi, 'Chiến dịch', 'Campaigns') },
      { id: 'studio', href: '/video-studio', icon: 'movie_creation', label: 'Video Studio' },
      { id: 'assets', href: '/dashboard/monetization', icon: 'payments', label: pick(isVi, 'Hoa hồng S2S', 'Monetization') },
      { id: 'settings', href: '/dashboard/settings', icon: 'tune', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    mobLightNav: [
      { id: 'home', href: '/dashboard', icon: 'home', label: pick(isVi, 'Tổng quan', 'Overview'), active: true },
      { id: 'studio', href: '/video-studio', icon: 'videocam', label: 'Video Studio' },
      { id: 'templates', href: '/dashboard/affiliates', icon: 'handshake', label: pick(isVi, 'Kèo Affiliate', 'Affiliates') },
      { id: 'settings', href: '/dashboard/settings', icon: 'settings', label: pick(isVi, 'Cài đặt', 'Settings') },
    ],
    kpiLabels: {
      videos: {
        label: pick(isVi, 'Video đã tạo', 'Videos Generated'),
        sub: pick(isVi, 'Tổng video từ chiến dịch', 'Total campaign videos'),
        footer: 'Pure-Data BYOK',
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
        label: pick(isVi, 'Sẵn sàng BYOK & Gói', 'BYOK & License Tier'),
        sub: pick(isVi, 'Trạng thái khóa BYOK & gói', 'BYOK vault & active license'),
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
      ? readiness.byokEncrypted
        ? 'BYOK READY'
        : readiness.tier ?? 'BYOC $0'
      : metrics[3]?.value ?? 'BYOC $0';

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
