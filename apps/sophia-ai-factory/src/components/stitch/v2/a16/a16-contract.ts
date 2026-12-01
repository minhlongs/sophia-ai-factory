import type { EnterpriseDeal } from '@/seed/types/enterprise-deal';

export type A16Locale = 'vi' | 'en';

export interface A16DealsMetricsInput {
  totalDeals: number;
  hotDeals: number;
  warmDeals: number;
  coldDeals: number;
  totalEstimatedValueCents: number;
  avgBantScore: number;
  wonDeals: number;
}

export interface A16Telemetry {
  adminId: string;
  totalDeals: number;
  hotDeals: number;
  warmDeals: number;
  coldDeals: number;
  wonDeals: number;
  avgBantScore: number;
  totalEstimatedValueCents: number;
  activeSandboxCount: number;
  proposalsReadyCount: number;
  hasLoadError: boolean;
}

export interface A16SafeguardItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A16AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A16Content {
  locale: A16Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  truthBadgeError: string;
  statusActive: string;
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
  readinessPipelineTitle: string;
  readinessPipelineSubtitle: string;
  readinessEnablementTitle: string;
  readinessEnablementSubtitle: string;
  tierHotLabel: string;
  tierWarmLabel: string;
  tierColdLabel: string;
  wonDealsLabel: string;
  proposalsReadyLabel: string;
  activeSandboxesLabel: string;
  metricValueLabel: string;
  metricValueDetailActive: string;
  metricValueDetailEmpty: string;
  metricDealsLabel: string;
  metricDealsWonPrefix: string;
  metricDealsDetailEmpty: string;
  metricHotLabel: string;
  metricHotWarmPrefix: string;
  metricHotDetailEmpty: string;
  metricScoreLabel: string;
  metricScoreDetailActive: string;
  metricScoreDetailEmpty: string;
  workspaceSectionEyebrow: string;
  workspaceSectionTitle: string;
  workspaceSectionSubtitle: string;
  safeguardsTitle: string;
  safeguardsSubtitle: string;
  safeguards: readonly A16SafeguardItem[];
  quickNavTitle: string;
  quickNavItems: readonly A16AdminNavItem[];
  footerCaption: string;
}

const A16_CONTENT_BY_LOCALE: Record<A16Locale, A16Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • THƯƠNG VỤ DOANH NGHIỆP',
    title: 'Quản Lý Thương Vụ Doanh Nghiệp',
    subtitle:
      'Theo dõi danh sách khách hàng doanh nghiệp, chấm điểm tiềm năng, lập đề xuất song ngữ và cấp môi trường dùng thử từ dữ liệu trực tiếp.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Số liệu trực tiếp từ hệ thống',
    truthBadgeError: 'Lỗi đồng bộ dữ liệu',
    statusActive: 'Đang theo dõi thương vụ',
    statusEmpty: 'Chưa có thương vụ',
    statusError: 'Cần kiểm tra kết nối',
    policyBadge: 'Kiểm soát quyền quản trị',
    policyBannerEyebrow: 'PHẠM VI QUẢN TRỊ THƯƠNG VỤ',
    policyBannerTitle: 'Mọi thao tác cập nhật giai đoạn, lập đề xuất và cấp dùng thử đều xác thực trên máy chủ',
    policyBannerDescription:
      'Giá trị dự kiến chỉ phản ánh ước tính từ các thương vụ đã ghi nhận trong cơ sở dữ liệu; không phải doanh thu đã thanh toán.',
    adminScopeLabel: 'Quản trị viên phụ trách',
    loadErrorEyebrow: 'CẢNH BÁO TẢI DỮ LIỆU',
    loadErrorTitle: 'Không thể nạp đầy đủ danh sách thương vụ doanh nghiệp',
    loadErrorDescription:
      'Vui lòng kiểm tra kết nối cơ sở dữ liệu và tải lại trang trước khi cập nhật trạng thái thương vụ.',
    readinessPipelineTitle: 'Phân Bổ Mức Độ Tiềm Năng',
    readinessPipelineSubtitle: 'Tổng hợp theo phân nhóm nóng, ấm và lạnh',
    readinessEnablementTitle: 'Đề Xuất & Môi Trường Dùng Thử',
    readinessEnablementSubtitle: 'Tiến độ tài liệu thương mại và tài khoản trải nghiệm',
    tierHotLabel: 'Ưu tiên cao',
    tierWarmLabel: 'Tiềm năng ấm',
    tierColdLabel: 'Cần nuôi dưỡng',
    wonDealsLabel: 'Đã chốt thành công',
    proposalsReadyLabel: 'Đề xuất đã lập',
    activeSandboxesLabel: 'Dùng thử đang mở',
    metricValueLabel: 'Giá trị dự kiến',
    metricValueDetailActive: 'Ước tính từ thương vụ hiện có',
    metricValueDetailEmpty: 'Chưa ghi nhận ước tính thương vụ',
    metricDealsLabel: 'Tổng thương vụ',
    metricDealsWonPrefix: 'Đã chốt:',
    metricDealsDetailEmpty: 'Chưa có thương vụ nào được tạo',
    metricHotLabel: 'Cơ hội ưu tiên cao',
    metricHotWarmPrefix: 'Tiềm năng ấm:',
    metricHotDetailEmpty: 'Chưa có cơ hội ưu tiên cao',
    metricScoreLabel: 'Điểm đánh giá TB',
    metricScoreDetailActive: 'Thang điểm 0 đến 100 theo hồ sơ',
    metricScoreDetailEmpty: 'Chưa có dữ liệu chấm điểm',
    workspaceSectionEyebrow: 'KHÔNG GIAN LÀM VIỆC TRỰC TIẾP',
    workspaceSectionTitle: 'Bảng Điều Hành Thương Vụ & Hồ Sơ Khách Hàng',
    workspaceSectionSubtitle:
      'Lọc nhanh theo giai đoạn, phân nhóm tiềm năng, tạo thương vụ mới, làm giàu hồ sơ và cấp môi trường dùng thử ngay tại đây.',
    safeguardsTitle: 'Nguyên tắc vận hành dữ liệu',
    safeguardsSubtitle: 'Các lớp bảo vệ quyền truy cập và tính xác thực cho quản trị thương vụ.',
    safeguards: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Xác thực quản trị viên phía máy chủ',
        subtitle: 'Chỉ tài khoản quản trị hợp lệ mới được xem và thao tác trên danh sách thương vụ',
        accent: 'primary',
      },
      {
        id: 'truthful-metrics',
        icon: 'verified',
        title: 'Thống kê trực tiếp không giả lập',
        subtitle: 'Toàn bộ chỉ số giá trị và điểm số được tổng hợp trực tiếp từ dữ liệu đã lưu',
        accent: 'secondary',
      },
      {
        id: 'audit-ready',
        icon: 'fact_check',
        title: 'Theo dõi đầy đủ từng giai đoạn',
        subtitle: 'Tài liệu chuẩn bị họp, đề xuất song ngữ và dùng thử gắn chặt với từng hồ sơ',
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
        id: 'affiliate-payouts',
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
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Phân tích tăng trưởng',
        shortLabel: 'Tăng trưởng',
      },
    ],
    footerCaption: 'Sophia Quản trị • Thương vụ doanh nghiệp',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • ENTERPRISE DEALS',
    title: 'Enterprise Deals & B2B Pipeline',
    subtitle:
      'Manage enterprise accounts, deterministic BANT qualification, bilingual proposals, and sandbox provisioning backed by live D1 records.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Pipeline Data',
    truthBadgeError: 'Pipeline Sync Error',
    statusActive: 'Active Pipeline',
    statusEmpty: 'No Deals Recorded',
    statusError: 'Connection Attention',
    policyBadge: 'Admin RBAC Enforced',
    policyBannerEyebrow: 'ENTERPRISE PIPELINE GOVERNANCE',
    policyBannerTitle: 'Stage transitions, enrichment, proposals, and sandbox provisioning are server-authorized',
    policyBannerDescription:
      'Estimated pipeline values reflect active D1 deal records only and do not represent settled billing revenue.',
    adminScopeLabel: 'Acting Admin',
    loadErrorEyebrow: 'PIPELINE LOAD ERROR',
    loadErrorTitle: 'Unable to load complete enterprise deals data from D1',
    loadErrorDescription:
      'Verify database availability and reload this page before mutating deal stages or provisioning sandboxes.',
    readinessPipelineTitle: 'Pipeline Tier Distribution',
    readinessPipelineSubtitle: 'Live breakdown across hot, warm, and cold tiers',
    readinessEnablementTitle: 'Sales Enablement & Sandboxes',
    readinessEnablementSubtitle: 'Prepared commercial proposals and active demo environments',
    tierHotLabel: 'Hot Deals',
    tierWarmLabel: 'Warm Deals',
    tierColdLabel: 'Cold Deals',
    wonDealsLabel: 'Closed Won',
    proposalsReadyLabel: 'Proposals Ready',
    activeSandboxesLabel: 'Active Sandboxes',
    metricValueLabel: 'Estimated Pipeline',
    metricValueDetailActive: 'Aggregate estimate across loaded deals',
    metricValueDetailEmpty: 'No deal estimates recorded yet',
    metricDealsLabel: 'Total Deals',
    metricDealsWonPrefix: 'Closed won:',
    metricDealsDetailEmpty: 'No enterprise deals created yet',
    metricHotLabel: 'Hot Priority Deals',
    metricHotWarmPrefix: 'Warm tier:',
    metricHotDetailEmpty: 'No hot-tier deals queued',
    metricScoreLabel: 'Average BANT Score',
    metricScoreDetailActive: '0 to 100 qualification index',
    metricScoreDetailEmpty: 'No scored leads yet',
    workspaceSectionEyebrow: 'LIVE DEAL COMMAND CENTER',
    workspaceSectionTitle: 'Enterprise Deals Board & Account Actions',
    workspaceSectionSubtitle:
      'Filter by stage or tier, create deals, enrich lead profiles, generate bilingual proposals, and provision demo workspaces.',
    safeguardsTitle: 'Pipeline Integrity Safeguards',
    safeguardsSubtitle: 'Server-enforced controls protecting enterprise deal operations.',
    safeguards: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and admin role checks gate D1 loading and all deal actions',
        accent: 'primary',
      },
      {
        id: 'truthful-metrics',
        icon: 'verified',
        title: 'Truthful Live Aggregates',
        subtitle: 'Pipeline totals, tier counts, and BANT scores come directly from persisted D1 rows',
        accent: 'secondary',
      },
      {
        id: 'audit-ready',
        icon: 'fact_check',
        title: 'End-to-End Account Traceability',
        subtitle: 'Meeting briefs, proposals, and demo sandbox states stay bound to each deal record',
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
        id: 'affiliate-payouts',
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
        id: 'growth',
        href: '/admin/growth-analytics',
        icon: 'monitoring',
        label: 'Growth Analytics',
        shortLabel: 'Growth',
      },
    ],
    footerCaption: 'Sophia Admin • Enterprise Deals Pipeline',
  },
};

export function buildA16Content(locale: A16Locale): A16Content {
  return A16_CONTENT_BY_LOCALE[locale];
}

export interface A16TelemetryInput {
  adminId: string;
  deals: readonly EnterpriseDeal[];
  metrics?: A16DealsMetricsInput;
  loadError: string | null;
}

export function createA16Telemetry(input: A16TelemetryInput): A16Telemetry {
  const deals = input.deals;
  const fallbackHot = deals.filter((deal) => deal.pipelineTier === 'hot').length;
  const fallbackWarm = deals.filter((deal) => deal.pipelineTier === 'warm').length;
  const fallbackCold = deals.filter((deal) => deal.pipelineTier === 'cold').length;
  const fallbackWon = deals.filter((deal) => deal.dealStage === 'closed_won').length;
  const fallbackValueCents = deals.reduce((sum, deal) => sum + deal.dealValueEstimateCents, 0);
  const fallbackAvgBant =
    deals.length > 0
      ? Math.round(deals.reduce((sum, deal) => sum + deal.bantScore, 0) / deals.length)
      : 0;

  const activeSandboxCount = deals.filter(
    (deal) => deal.sandboxStatus === 'active' || deal.sandboxStatus === 'provisioning',
  ).length;
  const proposalsReadyCount = deals.filter(
    (deal) =>
      Boolean(deal.proposalId) ||
      Boolean(deal.proposalContent) ||
      deal.dealStage === 'proposal_sent' ||
      deal.dealStage === 'negotiating',
  ).length;

  return {
    adminId: input.adminId,
    totalDeals: input.metrics?.totalDeals ?? deals.length,
    hotDeals: input.metrics?.hotDeals ?? fallbackHot,
    warmDeals: input.metrics?.warmDeals ?? fallbackWarm,
    coldDeals: input.metrics?.coldDeals ?? fallbackCold,
    wonDeals: input.metrics?.wonDeals ?? fallbackWon,
    avgBantScore: Math.round(input.metrics?.avgBantScore ?? fallbackAvgBant),
    totalEstimatedValueCents: input.metrics?.totalEstimatedValueCents ?? fallbackValueCents,
    activeSandboxCount,
    proposalsReadyCount,
    hasLoadError: Boolean(input.loadError),
  };
}

export function formatA16Integer(value: number, locale: A16Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA16UsdFromCents(cents: number, locale: A16Locale): string {
  const formatted = (cents / 100).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return locale === 'vi' ? `${formatted} USD` : `$${formatted}`;
}

export function resolveA16OverallStatus(
  content: A16Content,
  telemetry: A16Telemetry,
): {
  label: string;
  truthLabel: string;
  isError: boolean;
  hasDeals: boolean;
} {
  if (telemetry.hasLoadError) {
    return {
      label: content.statusError,
      truthLabel: content.truthBadgeError,
      isError: true,
      hasDeals: false,
    };
  }
  if (telemetry.totalDeals > 0) {
    return {
      label: content.statusActive,
      truthLabel: content.truthBadgeLive,
      isError: false,
      hasDeals: true,
    };
  }
  return {
    label: content.statusEmpty,
    truthLabel: content.truthBadgeLive,
    isError: false,
    hasDeals: false,
  };
}
