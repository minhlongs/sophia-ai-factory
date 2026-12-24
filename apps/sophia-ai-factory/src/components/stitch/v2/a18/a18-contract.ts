import type {
  ProviderCostItem,
  TierMarginItem,
} from '@/seed/types/unit-economics-types';
import type {
  UnitEconomicsDataSource,
  UnitEconomicsSummaryWithProvenance,
} from '@/land/economics/unit/types';

export type A18Locale = 'vi' | 'en';

export type A18TruthMode = 'live' | 'empty' | 'benchmark' | 'error';

export interface A18ProviderAllocation {
  id: string;
  displayName: string;
  totalJobs: number;
  successfulJobs: number;
  failedJobs: number;
  totalCostUsd: number;
  avgCostPerJobUsd: number;
  costSharePct: number;
  failureRatePct: number;
  avgLatencyMs: number;
}

export interface A18TierSnapshot {
  tier: TierMarginItem['tier'];
  monthlyPriceUsd: number;
  activeSubscribers: number;
  monthlyRevenueUsd: number;
  estimatedCogsUsd: number;
  grossMarginPct: number;
  status: TierMarginItem['status'];
}

export interface A18Telemetry {
  adminId: string;
  timeframeDays: number;
  grossMarginPct: number;
  totalRevenueUsd: number;
  totalCogsUsd: number;
  cogsPerVideoUsd: number;
  totalVideosCompleted: number;
  activePayingCustomers: number;
  arpuUsd: number;
  ltvUsd: number;
  cacUsd: number;
  ltvCacRatio: number;
  paybackMonths: number;
  estimatedMonthlyChurnPct: number;
  activeEdgeNodes: number;
  edgeNodeSavingsUsd: number;
  affiliateCommissionCogsUsd: number;
  providerAllocations: readonly A18ProviderAllocation[];
  tierSnapshots: readonly A18TierSnapshot[];
  generatedAt: string;
  dataSource: UnitEconomicsDataSource;
  isBenchmarkFallback: boolean;
  hasLoadError: boolean;
}

export interface A18SafeguardItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface A18AdminNavItem {
  id: string;
  href: string;
  icon: string;
  label: string;
  shortLabel: string;
}

export interface A18Content {
  locale: A18Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  truthBadgeLive: string;
  truthBadgeEmpty: string;
  truthBadgeBenchmark: string;
  truthBadgeError: string;
  truthBannerEyebrowLive: string;
  truthBannerEyebrowEmpty: string;
  truthBannerEyebrowBenchmark: string;
  truthBannerTitleLive: string;
  truthBannerTitleEmpty: string;
  truthBannerTitleBenchmark: string;
  truthBannerDescriptionLive: string;
  truthBannerDescriptionEmpty: string;
  truthBannerDescriptionBenchmark: string;
  loadErrorEyebrow: string;
  loadErrorTitle: string;
  loadErrorDescription: string;
  timeframePrefix: string;
  timeframeUnit: string;
  adminScopeLabel: string;
  metricMarginLabel: string;
  metricMarginOptimalBadge: string;
  metricMarginHealthyBadge: string;
  metricCogsLabel: string;
  metricCogsVideosSuffix: string;
  metricLtvCacLabel: string;
  metricLtvCacHealthyBadge: string;
  metricLtvCacTargetBadge: string;
  metricEdgeSavingsLabel: string;
  metricEdgeNodesSuffix: string;
  metricRevenueLabel: string;
  metricTotalCostLabel: string;
  metricCustomersLabel: string;
  metricArpuLabel: string;
  metricPaybackLabel: string;
  metricPaybackUnit: string;
  metricChurnLabel: string;
  providerSectionEyebrow: string;
  providerSectionTitle: string;
  providerSectionSubtitle: string;
  providerColumnService: string;
  providerColumnJobs: string;
  providerColumnShare: string;
  providerColumnAvgCost: string;
  providerColumnTotalCost: string;
  providerColumnReliability: string;
  providerEmptyText: string;
  tierSectionEyebrow: string;
  tierSectionTitle: string;
  tierSectionSubtitle: string;
  tierSubscribersSuffix: string;
  tierRevenueLabel: string;
  tierCostLabel: string;
  tierLabels: Record<TierMarginItem['tier'], string>;
  tierStatusLabels: Record<TierMarginItem['status'], string>;
  cohortSectionTitle: string;
  cohortSectionSubtitle: string;
  workspaceSectionEyebrow: string;
  workspaceSectionTitle: string;
  workspaceSectionSubtitle: string;
  safeguardsTitle: string;
  safeguardsSubtitle: string;
  safeguards: readonly A18SafeguardItem[];
  quickNavTitle: string;
  quickNavItems: readonly A18AdminNavItem[];
  footerCaption: string;
}

const A18_CONTENT_BY_LOCALE: Record<A18Locale, A18Content> = {
  vi: {
    locale: 'vi',
    eyebrow: 'QUẢN TRỊ • KINH TẾ ĐƠN VỊ',
    title: 'Hiệu Quả Kinh Tế Đơn Vị & Phân Bổ Chi Phí',
    subtitle:
      'Theo dõi biên lợi nhuận gộp, giá vốn mỗi video, tỷ lệ giá trị khách hàng trên chi phí thu hút và mức tiết kiệm hạ tầng nút biên.',
    backToDashboardLabel: 'Quay lại Bảng điều khiển',
    truthBadgeLive: 'Số liệu trực tiếp từ sổ cái',
    truthBadgeEmpty: 'Sổ cái trống (0 phát sinh)',
    truthBadgeBenchmark: 'Dữ liệu tham chiếu chuẩn',
    truthBadgeError: 'Lỗi đồng bộ dữ liệu',
    truthBannerEyebrowLive: 'NGUỒN SỐ LIỆU TÀI CHÍNH ĐÃ XÁC THỰC',
    truthBannerEyebrowEmpty: 'SỔ CÁI TRỰC TIẾP CHƯA CÓ PHÁT SINH',
    truthBannerEyebrowBenchmark: 'CHẾ ĐỘ THAM CHIẾU CHƯA CÓ PHÁT SINH',
    truthBannerTitleLive: 'Số liệu được tổng hợp trực tiếp từ dữ liệu thanh toán và nhật ký sản xuất',
    truthBannerTitleEmpty:
      'Chưa có giao dịch thanh toán hoặc video hoàn tất trong kỳ — hiển thị chỉ số thực tế bằng 0',
    truthBannerTitleBenchmark:
      'Hệ thống đang hiển thị bộ chỉ số tham chiếu chuẩn do chưa có giao dịch hoặc video phát sinh trong kỳ',
    truthBannerDescriptionLive:
      'Mọi chỉ số doanh thu, giá vốn sản xuất và biên lợi nhuận theo gói được tính toán phía máy chủ cho quản trị viên.',
    truthBannerDescriptionEmpty:
      'Hệ thống không hiển thị doanh thu mô phỏng. Khi có giao dịch thanh toán đã quyết toán hoặc video hoàn tất, số liệu thực tế sẽ tự động cập nhật.',
    truthBannerDescriptionBenchmark:
      'Khi có đơn đăng ký gói hoặc tác vụ dựng video hoàn tất, số liệu thực tế sẽ tự động thay thế bộ chỉ số tham chiếu này.',
    loadErrorEyebrow: 'CẢNH BÁO TẢI DỮ LIỆU KINH TẾ ĐƠN VỊ',
    loadErrorTitle: 'Không thể nạp số liệu kinh tế đơn vị trực tiếp từ cơ sở dữ liệu',
    loadErrorDescription:
      'Vui lòng kiểm tra kết nối cơ sở dữ liệu và tải lại trang trước khi ra quyết định điều chỉnh ngân sách hoặc bảng giá.',
    timeframePrefix: 'Chu kỳ',
    timeframeUnit: 'ngày',
    adminScopeLabel: 'Quản trị viên phụ trách',
    metricMarginLabel: 'Biên lợi nhuận gộp',
    metricMarginOptimalBadge: 'Tối ưu',
    metricMarginHealthyBadge: 'Ổn định',
    metricCogsLabel: 'Giá vốn mỗi video',
    metricCogsVideosSuffix: 'video hoàn tất',
    metricLtvCacLabel: 'Tỷ lệ giá trị / chi phí',
    metricLtvCacHealthyBadge: 'Hiệu quả cao',
    metricLtvCacTargetBadge: 'Theo mục tiêu',
    metricEdgeSavingsLabel: 'Tiết kiệm nút biên',
    metricEdgeNodesSuffix: 'nút đang hoạt động',
    metricRevenueLabel: 'Tổng doanh thu kỳ',
    metricTotalCostLabel: 'Tổng giá vốn sản xuất',
    metricCustomersLabel: 'Khách hàng trả phí',
    metricArpuLabel: 'Doanh thu bình quân',
    metricPaybackLabel: 'Thời gian hoàn vốn',
    metricPaybackUnit: 'tháng',
    metricChurnLabel: 'Tỷ lệ rời bỏ tháng',
    providerSectionEyebrow: 'PHÂN BỔ CHI PHÍ HẠ TẦNG',
    providerSectionTitle: 'Ma Trận Chi Phí Theo Nhà Cung Cấp Dịch Vụ',
    providerSectionSubtitle:
      'So sánh sản lượng tác vụ, tỷ trọng chi phí và độ ổn định vận hành giữa các nhà cung cấp trí tuệ nhân tạo và nút biên.',
    providerColumnService: 'Nhà cung cấp',
    providerColumnJobs: 'Tác vụ hoàn tất',
    providerColumnShare: 'Tỷ trọng chi phí',
    providerColumnAvgCost: 'Chi phí / tác vụ',
    providerColumnTotalCost: 'Tổng chi phí',
    providerColumnReliability: 'Tỷ lệ lỗi',
    providerEmptyText: 'Chưa ghi nhận chi phí nhà cung cấp nào trong kỳ theo dõi.',
    tierSectionEyebrow: 'HIỆU SUẤT THEO GÓI DỊCH VỤ',
    tierSectionTitle: 'Biên Lợi Nhuận Theo Từng Gói',
    tierSectionSubtitle: 'Đối chiếu doanh thu định kỳ với giá vốn ước tính của từng hạng gói.',
    tierSubscribersSuffix: 'khách hàng',
    tierRevenueLabel: 'Doanh thu tháng',
    tierCostLabel: 'Giá vốn ước tính',
    tierLabels: {
      BASIC: 'Cơ Bản',
      PREMIUM: 'Cao Cấp',
      ENTERPRISE: 'Doanh Nghiệp',
      MASTER: 'Chủ Sở Hữu',
    },
    tierStatusLabels: {
      OPTIMAL: 'Tối ưu',
      HEALTHY: 'Ổn định',
      COMPRESSED: 'Cần tối ưu',
    },
    cohortSectionTitle: 'Hiệu Suất Khách Hàng & Hoàn Vốn',
    cohortSectionSubtitle: 'Các chỉ số duy trì khách hàng và doanh thu bình quân theo kỳ.',
    workspaceSectionEyebrow: 'BẢNG PHÂN TÍCH TƯƠNG TÁC',
    workspaceSectionTitle: 'Chi Tiết Kinh Tế Đơn Vị & Mô Phỏng Giá Vốn',
    workspaceSectionSubtitle:
      'Chuyển đổi giữa tổng quan, nhà cung cấp, biên lợi nhuận theo gói và công cụ mô phỏng chi phí sản xuất video.',
    safeguardsTitle: 'Hàng rào quản trị tài chính',
    safeguardsSubtitle: 'Các lớp kiểm soát bảo vệ độ chính xác của báo cáo lợi nhuận.',
    safeguards: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Kiểm soát quyền quản trị phía máy chủ',
        subtitle: 'Xác thực phiên đăng nhập và vai trò quản trị viên trước khi tải dữ liệu tài chính',
        accent: 'primary',
      },
      {
        id: 'truth-source',
        icon: 'fact_check',
        title: 'Minh bạch nguồn số liệu',
        subtitle: 'Phân tách rõ số liệu thực tế từ sổ cái với dữ liệu tham chiếu chuẩn',
        accent: 'secondary',
      },
      {
        id: 'byok-isolation',
        icon: 'shield_lock',
        title: 'Tách bạch chi phí khách hàng tự cung cấp khóa',
        subtitle: 'Không cộng phụ phí ẩn vào chi phí xử lý trực tiếp trên tài khoản khách hàng',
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
        id: 'admin-home',
        href: '/admin',
        icon: 'admin_panel_settings',
        label: 'Trung tâm quản trị',
        shortLabel: 'Quản trị',
      },
      {
        id: 'payouts',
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
    ],
    footerCaption: 'Sophia Quản trị • Hiệu quả kinh tế đơn vị & phân bổ chi phí',
  },
  en: {
    locale: 'en',
    eyebrow: 'ADMIN • UNIT ECONOMICS',
    title: 'Unit Economics & Cost Allocation',
    subtitle:
      'Monitor gross margin, video production COGS, LTV:CAC efficiency, and edge compute savings across active service tiers.',
    backToDashboardLabel: 'Back to Dashboard',
    truthBadgeLive: 'Live D1 Ledger Data',
    truthBadgeEmpty: 'Empty Ledger (0 Records)',
    truthBadgeBenchmark: 'Reference Benchmark Mode',
    truthBadgeError: 'Data Sync Error',
    truthBannerEyebrowLive: 'VERIFIED FINANCIAL TELEMETRY',
    truthBannerEyebrowEmpty: 'LIVE D1 LEDGER — NO ACTIVITY YET',
    truthBannerEyebrowBenchmark: 'BENCHMARK FALLBACK ACTIVE',
    truthBannerTitleLive: 'Metrics aggregated directly from settled payments and media job records',
    truthBannerTitleEmpty:
      'No settled payments or completed media jobs recorded in this window — displaying truthful 0 KPIs',
    truthBannerTitleBenchmark:
      'Displaying baseline reference benchmarks because no settled revenue or completed jobs exist in this window',
    truthBannerDescriptionLive:
      'Revenue, video COGS, provider cost shares, and tier margins are computed server-side behind admin RBAC.',
    truthBannerDescriptionEmpty:
      'Synthetic or benchmark revenue is never substituted. Live ledger figures will populate automatically once settled transactions or jobs are recorded.',
    truthBannerDescriptionBenchmark:
      'Live D1 metrics replace these reference benchmarks automatically once settled subscriptions or media jobs are recorded.',
    loadErrorEyebrow: 'UNIT ECONOMICS LOAD ERROR',
    loadErrorTitle: 'Unable to load live unit economics telemetry from D1',
    loadErrorDescription:
      'Verify database availability and reload this page before making pricing or capital allocation decisions.',
    timeframePrefix: 'Window',
    timeframeUnit: 'days',
    adminScopeLabel: 'Acting Admin',
    metricMarginLabel: 'Gross Margin',
    metricMarginOptimalBadge: 'Optimal',
    metricMarginHealthyBadge: 'Healthy',
    metricCogsLabel: 'COGS per Video',
    metricCogsVideosSuffix: 'videos completed',
    metricLtvCacLabel: 'LTV : CAC Ratio',
    metricLtvCacHealthyBadge: 'High Efficiency',
    metricLtvCacTargetBadge: 'On Target',
    metricEdgeSavingsLabel: 'Edge GPU Savings',
    metricEdgeNodesSuffix: 'active nodes',
    metricRevenueLabel: 'Period Revenue',
    metricTotalCostLabel: 'Total Video COGS',
    metricCustomersLabel: 'Paying Customers',
    metricArpuLabel: 'ARPU',
    metricPaybackLabel: 'Payback Period',
    metricPaybackUnit: 'mo',
    metricChurnLabel: 'Monthly Churn',
    providerSectionEyebrow: 'INFRASTRUCTURE COST ATTRIBUTION',
    providerSectionTitle: 'Provider Cost & Reliability Matrix',
    providerSectionSubtitle:
      'Compare completed job volume, cost share, and failure rate across AI providers and local edge nodes.',
    providerColumnService: 'Provider',
    providerColumnJobs: 'Completed Jobs',
    providerColumnShare: 'Cost Share',
    providerColumnAvgCost: 'Avg / Job',
    providerColumnTotalCost: 'Total Cost',
    providerColumnReliability: 'Failure Rate',
    providerEmptyText: 'No provider cost records captured in the selected window.',
    tierSectionEyebrow: 'TIER MARGIN PROFILE',
    tierSectionTitle: 'Gross Margin by Plan Tier',
    tierSectionSubtitle: 'Compare recurring tier revenue against estimated production COGS.',
    tierSubscribersSuffix: 'subscribers',
    tierRevenueLabel: 'Monthly Revenue',
    tierCostLabel: 'Estimated COGS',
    tierLabels: {
      BASIC: 'Basic',
      PREMIUM: 'Premium',
      ENTERPRISE: 'Enterprise',
      MASTER: 'Master',
    },
    tierStatusLabels: {
      OPTIMAL: 'Optimal',
      HEALTHY: 'Healthy',
      COMPRESSED: 'Compressed',
    },
    cohortSectionTitle: 'Cohort Retention & Payback',
    cohortSectionSubtitle: 'Recurring efficiency, payback window, and average revenue per account.',
    workspaceSectionEyebrow: 'INTERACTIVE ANALYSIS WORKSPACE',
    workspaceSectionTitle: 'Unit Economics Deep-Dive & Arbitrage Simulator',
    workspaceSectionSubtitle:
      'Switch between overview charts, provider breakdowns, tier margins, and the multimodal cost arbitrage simulator.',
    safeguardsTitle: 'Financial Governance Safeguards',
    safeguardsSubtitle: 'Server-enforced controls protecting unit economics reporting integrity.',
    safeguards: [
      {
        id: 'admin-rbac',
        icon: 'admin_panel_settings',
        title: 'Server-Enforced Admin RBAC',
        subtitle: 'Better Auth session and admin role checks gate all financial telemetry loads',
        accent: 'primary',
      },
      {
        id: 'truth-source',
        icon: 'fact_check',
        title: 'Explicit Data Provenance',
        subtitle: 'Distinguishes live settled D1 ledger metrics from baseline reference benchmarks',
        accent: 'secondary',
      },
      {
        id: 'byok-isolation',
        icon: 'shield_lock',
        title: 'BYOK Cost Isolation',
        subtitle: 'Customer-supplied provider keys incur zero hidden platform surcharges',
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
        id: 'admin-home',
        href: '/admin',
        icon: 'admin_panel_settings',
        label: 'Admin Command',
        shortLabel: 'Admin',
      },
      {
        id: 'payouts',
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
    ],
    footerCaption: 'Sophia Admin • Unit Economics & Cost Allocation',
  },
};

export function buildA18Content(locale: A18Locale): A18Content {
  return A18_CONTENT_BY_LOCALE[locale];
}

export interface A18TelemetryInput {
  adminId: string;
  summary: UnitEconomicsSummaryWithProvenance;
  dataSource?: UnitEconomicsDataSource;
  isBenchmarkFallback?: boolean;
  hasLoadError?: boolean;
}

function mapProviderAllocation(item: ProviderCostItem): A18ProviderAllocation {
  return {
    id: String(item.provider),
    displayName: item.displayName,
    totalJobs: item.totalJobs,
    successfulJobs: item.successfulJobs,
    failedJobs: item.failedJobs,
    totalCostUsd: item.totalCostUsd,
    avgCostPerJobUsd: item.avgCostPerJobUsd,
    costSharePct: item.costSharePct,
    failureRatePct: item.failureRatePct,
    avgLatencyMs: item.avgLatencyMs,
  };
}

function mapTierSnapshot(item: TierMarginItem): A18TierSnapshot {
  return {
    tier: item.tier,
    monthlyPriceUsd: item.monthlyPriceUsd,
    activeSubscribers: item.activeSubscribers,
    monthlyRevenueUsd: item.monthlyRevenueUsd,
    estimatedCogsUsd: item.estimatedCogsUsd,
    grossMarginPct: item.grossMarginPct,
    status: item.status,
  };
}

export function createA18Telemetry(input: A18TelemetryInput): A18Telemetry {
  const { summary } = input;
  const dataSource: UnitEconomicsDataSource =
    input.dataSource ?? summary.dataSource ?? (input.hasLoadError ? 'd1_error' : 'live_d1');
  const hasLoadError = Boolean(input.hasLoadError) || dataSource === 'd1_error';
  const isBenchmarkFallback = !hasLoadError && Boolean(input.isBenchmarkFallback);

  return {
    adminId: input.adminId,
    timeframeDays: summary.timeframeDays,
    grossMarginPct: summary.metrics.grossMarginPct,
    totalRevenueUsd: summary.metrics.totalRevenueUsd,
    totalCogsUsd: summary.metrics.totalCogsUsd,
    cogsPerVideoUsd: summary.metrics.cogsPerVideoUsd,
    totalVideosCompleted: summary.totalVideosCompleted,
    activePayingCustomers: summary.activePayingCustomers,
    arpuUsd: summary.arpuUsd,
    ltvUsd: summary.metrics.ltvUsd,
    cacUsd: summary.metrics.cacUsd,
    ltvCacRatio: summary.metrics.ltvCacRatio,
    paybackMonths: summary.ltvCacMetrics.estimatedPaybackPeriodMonths,
    estimatedMonthlyChurnPct: summary.ltvCacMetrics.estimatedMonthlyChurnPct,
    activeEdgeNodes: summary.activeEdgeNodes,
    edgeNodeSavingsUsd: summary.edgeNodeSavingsUsd,
    affiliateCommissionCogsUsd: summary.ltvCacMetrics.affiliateCommissionCogsUsd,
    providerAllocations: summary.providerCosts.map(mapProviderAllocation),
    tierSnapshots: summary.tierEconomics.map(mapTierSnapshot),
    generatedAt: summary.generatedAt,
    dataSource,
    isBenchmarkFallback,
    hasLoadError,
  };
}

export function formatA18Integer(value: number, locale: A18Locale): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US');
}

export function formatA18CurrencyUsd(
  value: number,
  locale: A18Locale,
  fractionDigits = 2,
): string {
  const formatted = value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return locale === 'vi' ? `${formatted} USD` : `$${formatted}`;
}

export function formatA18Percent(
  value: number,
  locale: A18Locale,
  fractionDigits = 1,
): string {
  const formatted = value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  return `${formatted}%`;
}

export function formatA18Ratio(value: number, locale: A18Locale): string {
  const formatted = value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted}x`;
}

export function formatA18Decimal(
  value: number,
  locale: A18Locale,
  fractionDigits = 1,
): string {
  return value.toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function resolveA18FinancialTruth(
  content: A18Content,
  telemetry: A18Telemetry,
): {
  mode: A18TruthMode;
  badgeLabel: string;
  bannerEyebrow: string;
  bannerTitle: string;
  bannerDescription: string;
} {
  if (telemetry.hasLoadError || telemetry.dataSource === 'd1_error') {
    return {
      mode: 'error',
      badgeLabel: content.truthBadgeError,
      bannerEyebrow: content.loadErrorEyebrow,
      bannerTitle: content.loadErrorTitle,
      bannerDescription: content.loadErrorDescription,
    };
  }
  if (telemetry.dataSource === 'empty_d1') {
    return {
      mode: 'empty',
      badgeLabel: content.truthBadgeEmpty,
      bannerEyebrow: content.truthBannerEyebrowEmpty,
      bannerTitle: content.truthBannerTitleEmpty,
      bannerDescription: content.truthBannerDescriptionEmpty,
    };
  }
  if (telemetry.isBenchmarkFallback) {
    return {
      mode: 'benchmark',
      badgeLabel: content.truthBadgeBenchmark,
      bannerEyebrow: content.truthBannerEyebrowBenchmark,
      bannerTitle: content.truthBannerTitleBenchmark,
      bannerDescription: content.truthBannerDescriptionBenchmark,
    };
  }
  return {
    mode: 'live',
    badgeLabel: content.truthBadgeLive,
    bannerEyebrow: content.truthBannerEyebrowLive,
    bannerTitle: content.truthBannerTitleLive,
    bannerDescription: content.truthBannerDescriptionLive,
  };
}
