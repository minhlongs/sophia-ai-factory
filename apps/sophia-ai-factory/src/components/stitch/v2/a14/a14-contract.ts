import type { GrowthAnalyticsSummary } from '@/seed/types/solutions-types';

export type A14Locale = 'vi' | 'en';

export interface A14ChannelHighlight {
  channel: string;
  labelVi: string;
  labelEn: string;
  visitors: number;
  leads: number;
  paid: number;
  conversionRatePct: number;
  mrrContributionUsd: number;
  sharePct: number;
}

export interface A14FunnelStageHighlight {
  stage: string;
  labelVi: string;
  labelEn: string;
  count: number;
  conversionRateFromPrev: number;
}

export interface A14Telemetry {
  adminId: string;
  hasLoadError: boolean;
  windowDays: number;
  currentMrrUsd: number;
  targetMrrUsd: number;
  mrrProgressPct: number;
  gapToTargetUsd: number;
  currentPayingCustomers: number;
  targetPayingCustomers: number;
  customerProgressPct: number;
  customerGap: number;
  arpuUsd: number;
  runwayVelocityPct: number;
  totalVisitors: number;
  totalLeads: number;
  totalTrials: number;
  totalPaid: number;
  overallConversionRatePct: number;
  recentLeadsCount: number;
  activeChannelsCount: number;
  channelHighlights: readonly A14ChannelHighlight[];
  funnelStages: readonly A14FunnelStageHighlight[];
}

export interface A14SafeguardItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A14AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A14Content {
  locale: A14Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  truthBadgeError: string;
  statusMilestoneReached: string;
  statusTracking: string;
  statusError: string;
  windowBadge: string;
  adminScopeLabel: string;
  loadErrorEyebrow: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  metricMrrLabel: string;
  metricMrrTargetPrefix: string;
  metricMrrGapPrefix: string;
  metricMrrReachedDetail: string;
  metricCustomersLabel: string;
  metricCustomersTargetPrefix: string;
  metricCustomersRemainingSuffix: string;
  metricCustomersReachedDetail: string;
  metricConversionLabel: string;
  metricConversionDetailPrefix: string;
  metricConversionEmptyDetail: string;
  metricArpuLabel: string;
  metricArpuDetailActive: string;
  metricArpuDetailEmpty: string;
  secondaryVisitorsLabel: string;
  secondaryLeadsDetailPrefix: string;
  secondaryTrialsLabel: string;
  secondaryPaidDetailPrefix: string;
  secondaryMilestoneLabel: string;
  secondaryMilestoneUtilizedSuffix: string;
  channelsTitle: string;
  channelsActiveSuffix: string;
  channelsEmptyLabel: string;
  dashboardSectionEyebrow: string;
  dashboardSectionTitle: string;
  dashboardSectionSubtitle: string;
  dashboardUnavailableTitle: string;
  dashboardUnavailableBody: string;
  safeguardsTitle: string;
  safeguardsSubtitle: string;
  safeguards: readonly A14SafeguardItem[];
  quickNavTitle: string;
  quickNavItems: readonly A14AdminNavItem[];
  footerCaption: string;
}

const A14_CONTENT_BY_LOCALE: Record<A14Locale, A14Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • PHÂN TÍCH TĂNG TRƯỞNG',
    title: 'Phân Tích Tăng Trưởng & Doanh Thu',
    subtitle:
      'Theo dõi trực tiếp cột mốc 5.000 USD doanh thu định kỳ hằng tháng, 10 khách hàng trả phí đầu tiên và phễu chuyển đổi 4 giai đoạn từ cơ sở dữ liệu hệ thống.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Số liệu trực tiếp từ hệ thống',
    truthBadgeError: 'Lỗi đồng bộ dữ liệu tăng trưởng',
    statusMilestoneReached: 'Đã đạt mục tiêu cột mốc',
    statusTracking: 'Đang theo dõi tăng trưởng',
    statusError: 'Cần kiểm tra kết nối',
    windowBadge: 'Chu kỳ 30 ngày gần nhất',
    adminScopeLabel: 'Quản trị viên phụ trách',
    loadErrorEyebrow: 'CẢNH BÁO TẢI SỐ LIỆU',
    loadErrorTitle: 'Không thể nạp tổng hợp tăng trưởng từ cơ sở dữ liệu',
    loadErrorDescription:
      'Vui lòng kiểm tra trạng thái kết nối dữ liệu và tải lại trang để xem phễu chuyển đổi và tiến độ doanh thu mới nhất.',
    metricMrrLabel: 'Doanh thu định kỳ tháng',
    metricMrrTargetPrefix: 'Mục tiêu:',
    metricMrrGapPrefix: 'Còn thiếu:',
    metricMrrReachedDetail: 'Đã hoàn thành mục tiêu doanh thu cột mốc',
    metricCustomersLabel: 'Khách hàng trả phí',
    metricCustomersTargetPrefix: 'Mục tiêu:',
    metricCustomersRemainingSuffix: 'khách nữa để đạt mốc',
    metricCustomersReachedDetail: 'Đã đạt mốc khách hàng trả phí đầu tiên',
    metricConversionLabel: 'Tỷ lệ chuyển đổi chung',
    metricConversionDetailPrefix: 'Lượt khách tiềm năng:',
    metricConversionEmptyDetail: 'Chưa phát sinh lượt truy cập trong chu kỳ',
    metricArpuLabel: 'Doanh thu bình quân / khách',
    metricArpuDetailActive: 'Tính trên nhóm khách hàng đang trả phí',
    metricArpuDetailEmpty: 'Chưa có khách hàng trả phí trong chu kỳ',
    secondaryVisitorsLabel: 'Khách truy cập & Tiềm năng',
    secondaryLeadsDetailPrefix: 'Khách tiềm năng ghi nhận:',
    secondaryTrialsLabel: 'Dùng thử & Chốt đơn',
    secondaryPaidDetailPrefix: 'Khách hàng trả phí:',
    secondaryMilestoneLabel: 'Tiến độ cột mốc doanh thu',
    secondaryMilestoneUtilizedSuffix: 'hoàn thành',
    channelsTitle: 'Phân bổ doanh thu theo kênh',
    channelsActiveSuffix: 'kênh có dữ liệu',
    channelsEmptyLabel: 'Chưa có dữ liệu phân bổ kênh trong 30 ngày qua.',
    dashboardSectionEyebrow: 'BẢNG ĐIỀU KHIỂN TĂNG TRƯỞNG TRỰC TIẾP',
    dashboardSectionTitle: 'Phễu Chuyển Đổi, Phân Bổ Kênh & Sức Khỏe Khách Hàng',
    dashboardSectionSubtitle:
      'Lọc trực tiếp theo từng chặng phễu, theo dõi luồng khách tiềm năng gần đây và cảnh báo giữ chân khách hàng.',
    dashboardUnavailableTitle: 'Bảng phân tích chi tiết tạm thời chưa sẵn sàng',
    dashboardUnavailableBody:
      'Hệ thống không thể tải chi tiết phễu chuyển đổi. Vui lòng tải lại trang sau ít phút.',
    safeguardsTitle: 'Hàng rào dữ liệu tăng trưởng',
    safeguardsSubtitle: 'Các nguyên tắc đảm bảo độ chính xác cho bảng điều khiển quản trị.',
    safeguards: [
      {
        id: 'admin-gate',
        icon: 'admin_panel_settings',
        title: 'Xác thực quyền quản trị phía máy chủ',
        subtitle: 'Kiểm tra phiên đăng nhập và vai trò quản trị trước khi truy xuất số liệu doanh thu',
        accent: 'primary',
      },
      {
        id: 'truthful-ledger',
        icon: 'verified',
        title: 'Số liệu thực tế, không mô phỏng',
        subtitle: 'Mọi chỉ số phễu, kênh và doanh thu được tổng hợp trực tiếp từ dữ liệu hệ thống',
        accent: 'secondary',
      },
      {
        id: 'retention-watch',
        icon: 'monitoring',
        title: 'Theo dõi sức khỏe giữ chân khách hàng',
        subtitle: 'Tích hợp theo dõi luồng khách tiềm năng và cảnh báo sớm rủi ro rời bỏ',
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
        icon: 'payments',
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
    footerCaption: 'Sophia Quản trị • Phân tích tăng trưởng & doanh thu',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • GROWTH ANALYTICS',
    title: 'Growth & Revenue Analytics',
    subtitle:
      'Live telemetry for the $5,000 MRR milestone, first 10 paying customers, and 4-stage omnichannel conversion funnel backed by D1 records.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Analytics Data',
    truthBadgeError: 'Analytics Sync Error',
    statusMilestoneReached: 'Milestone Reached',
    statusTracking: 'Tracking Growth',
    statusError: 'Connection Attention',
    windowBadge: 'Rolling 30-Day Window',
    adminScopeLabel: 'Acting Admin',
    loadErrorEyebrow: 'ANALYTICS LOAD ERROR',
    loadErrorTitle: 'Unable to load growth analytics summary from D1',
    loadErrorDescription:
      'Verify database availability and reload this page to inspect live funnel stages and revenue milestones.',
    metricMrrLabel: 'Monthly Recurring Revenue',
    metricMrrTargetPrefix: 'Target:',
    metricMrrGapPrefix: 'Gap to goal:',
    metricMrrReachedDetail: 'Target MRR milestone achieved',
    metricCustomersLabel: 'Paying Customers',
    metricCustomersTargetPrefix: 'Goal:',
    metricCustomersRemainingSuffix: 'remaining to milestone',
    metricCustomersReachedDetail: 'First 10 paying customers milestone reached',
    metricConversionLabel: 'Overall Conversion',
    metricConversionDetailPrefix: 'Captured leads:',
    metricConversionEmptyDetail: 'No visitor traffic recorded in window',
    metricArpuLabel: 'Average Revenue / User',
    metricArpuDetailActive: 'Computed across active paying accounts',
    metricArpuDetailEmpty: 'No paying customers recorded yet',
    secondaryVisitorsLabel: 'Visitors & Leads',
    secondaryLeadsDetailPrefix: 'Qualified leads:',
    secondaryTrialsLabel: 'Trials & Conversions',
    secondaryPaidDetailPrefix: 'Paying accounts:',
    secondaryMilestoneLabel: 'MRR Milestone Progress',
    secondaryMilestoneUtilizedSuffix: 'complete',
    channelsTitle: 'Channel Attribution Mix',
    channelsActiveSuffix: 'active channels',
    channelsEmptyLabel: 'No channel attribution activity recorded in the last 30 days.',
    dashboardSectionEyebrow: 'LIVE GROWTH WORKSPACE',
    dashboardSectionTitle: 'Conversion Funnel, Channel Attribution & Retention Monitor',
    dashboardSectionSubtitle:
      'Filter leads by funnel stage, inspect channel contribution, and review customer health alerts.',
    dashboardUnavailableTitle: 'Detailed analytics workspace is temporarily unavailable',
    dashboardUnavailableBody:
      'The live funnel and channel summary could not be loaded. Reload the page to retry.',
    safeguardsTitle: 'Revenue Telemetry Safeguards',
    safeguardsSubtitle: 'Server-enforced guardrails protecting admin growth reporting.',
    safeguards: [
      {
        id: 'admin-gate',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and admin role checks gate D1 growth summary queries',
        accent: 'primary',
      },
      {
        id: 'truthful-ledger',
        icon: 'verified',
        title: 'Zero-Synthetic Telemetry',
        subtitle: 'Every MRR, funnel, and channel metric is aggregated directly from live D1 tables',
        accent: 'secondary',
      },
      {
        id: 'retention-watch',
        icon: 'monitoring',
        title: 'Retention & Health Monitoring',
        subtitle: 'Combines live lead stream filtering with customer anti-churn health signals',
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
        icon: 'payments',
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
    footerCaption: 'Sophia Admin • Growth & Revenue Analytics',
  },
};

export function buildA14Content(locale: A14Locale): A14Content {
  return A14_CONTENT_BY_LOCALE[locale];
}

export interface A14TelemetryInput {
  adminId: string;
  summary: GrowthAnalyticsSummary | null;
  loadError: string | null;
  windowDays?: number;
}

export function createA14Telemetry(input: A14TelemetryInput): A14Telemetry {
  const { summary } = input;
  const windowDays = input.windowDays ?? 30;

  if (!summary) {
    return {
      adminId: input.adminId,
      hasLoadError: Boolean(input.loadError),
      windowDays,
      currentMrrUsd: 0,
      targetMrrUsd: 5000,
      mrrProgressPct: 0,
      gapToTargetUsd: 5000,
      currentPayingCustomers: 0,
      targetPayingCustomers: 10,
      customerProgressPct: 0,
      customerGap: 10,
      arpuUsd: 0,
      runwayVelocityPct: 0,
      totalVisitors: 0,
      totalLeads: 0,
      totalTrials: 0,
      totalPaid: 0,
      overallConversionRatePct: 0,
      recentLeadsCount: 0,
      activeChannelsCount: 0,
      channelHighlights: [],
      funnelStages: [],
    };
  }

  const totalChannelMrr = summary.channelAttribution.reduce(
    (sum, item) => sum + Math.max(0, item.mrrContributionUsd),
    0,
  );
  const totalChannelVisitors = summary.channelAttribution.reduce(
    (sum, item) => sum + Math.max(0, item.visitors),
    0,
  );

  const channelHighlights: A14ChannelHighlight[] = summary.channelAttribution.map((item) => {
    const sharePct =
      totalChannelMrr > 0
        ? Math.min(100, Math.round((item.mrrContributionUsd / totalChannelMrr) * 100))
        : totalChannelVisitors > 0
          ? Math.min(100, Math.round((item.visitors / totalChannelVisitors) * 100))
          : 0;

    return {
      channel: item.channel,
      labelVi: item.channelLabelVi,
      labelEn: item.channelLabelEn,
      visitors: item.visitors,
      leads: item.leads,
      paid: item.paid,
      conversionRatePct: item.conversionRatePct,
      mrrContributionUsd: item.mrrContributionUsd,
      sharePct,
    };
  });

  const activeChannelsCount = channelHighlights.filter(
    (item) => item.visitors > 0 || item.leads > 0 || item.paid > 0 || item.mrrContributionUsd > 0,
  ).length;

  const funnelStages: A14FunnelStageHighlight[] = summary.funnelStages.map((stage) => ({
    stage: stage.stage,
    labelVi: stage.labelVi,
    labelEn: stage.labelEn,
    count: stage.count,
    conversionRateFromPrev: stage.conversionRateFromPrev,
  }));

  return {
    adminId: input.adminId,
    hasLoadError: Boolean(input.loadError),
    windowDays,
    currentMrrUsd: summary.mrrProgress.currentMrrUsd,
    targetMrrUsd: summary.mrrProgress.targetMrrUsd,
    mrrProgressPct: Math.min(100, Math.max(0, summary.mrrProgress.progressPct)),
    gapToTargetUsd: summary.mrrProgress.gapToTargetUsd,
    currentPayingCustomers: summary.mrrProgress.currentPayingCustomers,
    targetPayingCustomers: summary.mrrProgress.targetPayingCustomers,
    customerProgressPct: Math.min(100, Math.max(0, summary.mrrProgress.customerProgressPct)),
    customerGap: summary.mrrProgress.customerGap,
    arpuUsd: summary.mrrProgress.arpu,
    runwayVelocityPct: summary.mrrProgress.runwayVelocityPct,
    totalVisitors: summary.totalVisitors,
    totalLeads: summary.totalLeads,
    totalTrials: summary.totalTrials,
    totalPaid: summary.totalPaid,
    overallConversionRatePct: summary.overallConversionRatePct,
    recentLeadsCount: summary.recentLeads.length,
    activeChannelsCount,
    channelHighlights,
    funnelStages,
  };
}

export function formatA14Integer(value: number, locale: A14Locale): string {
  return Math.round(value).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA14Usd(amount: number, locale: A14Locale): string {
  const formatted = amount.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return locale === 'vi' ? `${formatted} USD` : `$${formatted}`;
}

export function formatA14Percent(value: number, locale: A14Locale): string {
  const formatted = value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${formatted}%`;
}

export function resolveA14OverallStatus(
  content: A14Content,
  telemetry: A14Telemetry,
): {
  label: string;
  truthLabel: string;
  isError: boolean;
  isMilestoneReached: boolean;
} {
  if (telemetry.hasLoadError) {
    return {
      label: content.statusError,
      truthLabel: content.truthBadgeError,
      isError: true,
      isMilestoneReached: false,
    };
  }
  if (telemetry.currentMrrUsd >= telemetry.targetMrrUsd && telemetry.targetMrrUsd > 0) {
    return {
      label: content.statusMilestoneReached,
      truthLabel: content.truthBadgeLive,
      isError: false,
      isMilestoneReached: true,
    };
  }
  return {
    label: content.statusTracking,
    truthLabel: content.truthBadgeLive,
    isError: false,
    isMilestoneReached: false,
  };
}
