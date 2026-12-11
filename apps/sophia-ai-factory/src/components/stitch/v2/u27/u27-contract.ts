export type U27Locale = 'vi' | 'en';

export type U27TimeWindow = '7d' | '30d' | '90d';

export type U27LinkStatus = 'live' | 'pending_verification' | 'dormant';

export type U27CampaignRoiStatus = 'winner' | 'culled' | 'pending';

export interface U27LinkAttributionRow {
  id: string;
  name: string;
  code: string;
  targetUrl: string;
  routingEndpoint: string;
  clicks: number;
  conversions: number;
  conversionRatePct: number;
  pendingUsd: number;
  settledUsd: number;
  status: U27LinkStatus;
}

export interface U27TimelinePoint {
  date: string;
  revenue: number;
  label: string;
  conversions?: number;
  clicks?: number;
  pendingRevenue?: number;
  settledRevenue?: number;
}

export interface U27CampaignSummary {
  id: string;
  name: string;
  topic: string | null;
  rawStatus: string;
  roiStatus: U27CampaignRoiStatus;
  progress: number;
  createdAtIso: string | null;
  activeCampaignCount: number;
}

export interface U27KpiCard {
  id: string;
  label: string;
  value: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary' | 'neutral';
  progressPercent: number;
}

export interface U27Content {
  locale: U27Locale;
  eyebrow: string;
  breadcrumbParent: string;
  breadcrumbCurrent: string;
  backToCampaignsLabel: string;
  campaignIdLabel: string;
  title: string;
  subtitle: string;
  syncedTimeLabel: string;
  refreshLabel: string;
  refreshingLabel: string;
  refreshedLabel: string;
  refreshErrorLabel: string;
  exportCsvLabel: string;
  exportedCsvLabel: string;
  exportEmptyLabel: string;
  createCampaignLabel: string;
  viewCampaignsLabel: string;
  truthBannerTitle: string;
  truthBannerBadge: string;
  truthBannerDescription: string;
  truthBannerActionLabel: string;
  timelineTitle: string;
  timelineSubtitle: string;
  ledgerTitle: string;
  ledgerSubtitle: string;
  searchPlaceholder: string;
  searchAriaLabel: string;
  emptyLedgerTitle: string;
  emptyLedgerDescription: string;
  emptySearchMessage: string;
  colCampaignCode: string;
  colTargetUrl: string;
  colRoutingEndpoint: string;
  colClicksConversions: string;
  colPendingRevenue: string;
  colSettledRevenue: string;
  colStatus: string;
  statusLabels: Record<U27LinkStatus, string>;
  paginationSummary: (shown: number, total: number) => string;
  previousLabel: string;
  nextLabel: string;
  timeWindowLabels: Record<U27TimeWindow, string>;
  timeWindowGroupLabel: string;
  mobileLinksTitle: string;
  mobileLinksAllTimeBadge: string;
  emptyTimelineWindowMessage: (windowLabel: string) => string;
  expandWindowLabel: string;
  mobileClicksLabel: string;
  mobilePendingLabel: string;
  mobileCvrLabel: string;
  footerRefLabel: string;
  footerStatusLabel: string;
  footerVerifiedLabel: string;
  kpis: readonly U27KpiCard[];
  links: readonly U27LinkAttributionRow[];
  timeline: readonly U27TimelinePoint[];
  nowMs: number;
  totalClicks: number;
  totalConversions: number;
  conversionRatePct: number;
  pendingRevenueUsd: number;
  settledRevenueUsd: number;
  campaign: U27CampaignSummary;
}

export interface BuildU27ContentInput {
  locale: U27Locale;
  campaign: U27CampaignSummary;
  links: readonly U27LinkAttributionRow[];
  timeline?: readonly U27TimelinePoint[];
  nowMs: number;
  pageTitle?: string;
}

const MS_PER_DAY = 86_400_000;

export const U27_WINDOW_DAYS: Record<U27TimeWindow, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

function parseDayUtcMs(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (match) {
    const ms = Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );
    return Number.isFinite(ms) ? ms : null;
  }
  const parsed = Date.parse(dateStr);
  return Number.isFinite(parsed) ? parsed : null;
}

export function filterTimelineByWindow(
  timeline: readonly U27TimelinePoint[],
  windowKey: U27TimeWindow,
  nowMs: number,
): U27TimelinePoint[] {
  if (timeline.length === 0) return [];
  const nowDate = new Date(nowMs);
  const todayUtcMs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate(),
  );
  let anchorMs = todayUtcMs;
  for (const point of timeline) {
    const ms = parseDayUtcMs(point.date);
    if (ms !== null && ms > anchorMs) {
      anchorMs = ms;
    }
  }
  const days = U27_WINDOW_DAYS[windowKey];
  const cutoffMs = anchorMs - (days - 1) * MS_PER_DAY;
  return timeline.filter((point) => {
    const ms = parseDayUtcMs(point.date);
    return ms !== null && ms >= cutoffMs;
  });
}

interface U27WindowTotals {
  windowRevenue: number;
  windowConversions: number;
  windowClicks: number;
  hasClicks: boolean;
  effectivePendingUsd: number;
  effectiveSettledUsd: number;
  windowCvr: number;
  activeDays: number;
}

function finiteOrZero(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function aggregateWindowTimeline(filteredTimeline: readonly U27TimelinePoint[]): U27WindowTotals {
  let windowRevenue = 0;
  let windowConversions = 0;
  let windowClicks = 0;
  let hasClicks = false;
  let windowPendingUsd = 0;
  let windowSettledUsd = 0;
  let hasRevenueSplit = false;

  for (const point of filteredTimeline) {
    windowRevenue += finiteOrZero(point.revenue);
    windowConversions += finiteOrZero(point.conversions);
    if (typeof point.clicks === 'number' && Number.isFinite(point.clicks)) {
      hasClicks = true;
      windowClicks += point.clicks;
    }
    if (typeof point.pendingRevenue === 'number' || typeof point.settledRevenue === 'number') {
      hasRevenueSplit = true;
      windowPendingUsd += finiteOrZero(point.pendingRevenue);
      windowSettledUsd += finiteOrZero(point.settledRevenue);
    }
  }

  return {
    windowRevenue,
    windowConversions,
    windowClicks,
    hasClicks,
    effectivePendingUsd: hasRevenueSplit ? windowPendingUsd : 0,
    effectiveSettledUsd: hasRevenueSplit ? windowSettledUsd : windowRevenue,
    windowCvr: hasClicks && windowClicks > 0 ? (windowConversions / windowClicks) * 100 : 0,
    activeDays: filteredTimeline.length,
  };
}

function mapWindowClicksKpi(
  kpi: U27KpiCard,
  content: U27Content,
  totals: U27WindowTotals,
  windowLabel: string,
): U27KpiCard {
  const isVi = content.locale === 'vi';
  if (totals.hasClicks) {
    const convText = formatInteger(totals.windowConversions, content.locale);
    const cvrText = formatPercent(totals.windowCvr, content.locale);
    return {
      ...kpi,
      value: formatInteger(totals.windowClicks, content.locale),
      footnote: isVi
        ? `${convText} chuyển đổi · ${cvrText}`
        : `${convText} conversions · ${cvrText}`,
    };
  }
  const allClicks = formatInteger(content.totalClicks, content.locale);
  return {
    ...kpi,
    label: isVi ? `Chuyển đổi (${windowLabel})` : `Conversions (${windowLabel})`,
    value: formatInteger(totals.windowConversions, content.locale),
    footnote: isVi ? `${allClicks} lượt nhấp toàn thời gian` : `${allClicks} all-time clicks`,
  };
}

function mapWindowKpiCard(
  kpi: U27KpiCard,
  content: U27Content,
  totals: U27WindowTotals,
  windowLabel: string,
): U27KpiCard {
  const isVi = content.locale === 'vi';
  if (kpi.id === 'active-campaigns') {
    const days = formatInteger(totals.activeDays, content.locale);
    return {
      ...kpi,
      footnote: isVi ? `${days} ngày có dữ liệu (${windowLabel})` : `${days} active days (${windowLabel})`,
    };
  }
  if (kpi.id === 'clicks-conversions') {
    return mapWindowClicksKpi(kpi, content, totals, windowLabel);
  }
  if (kpi.id === 'pending-attribution') {
    return {
      ...kpi,
      value: formatCurrencyUsd(totals.effectivePendingUsd, content.locale),
      footnote: isVi ? `Trong ${windowLabel} · chờ đối soát` : `${windowLabel} window · pending`,
    };
  }
  if (kpi.id === 'settled-revenue') {
    const revText = formatCurrencyUsd(totals.windowRevenue, content.locale);
    return {
      ...kpi,
      value: formatCurrencyUsd(totals.effectiveSettledUsd, content.locale),
      footnote: isVi ? `Tổng ${windowLabel}: ${revText}` : `${windowLabel} total: ${revText}`,
    };
  }
  return kpi;
}

export function buildU27WindowKpis(
  content: U27Content,
  filteredTimeline: readonly U27TimelinePoint[],
  windowKey: U27TimeWindow,
): readonly U27KpiCard[] {
  const windowLabel = content.timeWindowLabels[windowKey];
  const totals = aggregateWindowTimeline(filteredTimeline);
  return content.kpis.map((kpi) => mapWindowKpiCard(kpi, content, totals, windowLabel));
}

function formatLocaleCode(locale: U27Locale): string {
  return locale === 'vi' ? 'vi-VN' : 'en-US';
}

export function formatCurrencyUsd(amount: number, locale: U27Locale): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(formatLocaleCode(locale), {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatInteger(value: number, locale: U27Locale): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return new Intl.NumberFormat(formatLocaleCode(locale), {
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatPercent(value: number, locale: U27Locale): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${new Intl.NumberFormat(formatLocaleCode(locale), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(safe)}%`;
}

function formatSyncTime(nowMs: number, locale: U27Locale): string {
  return new Intl.DateTimeFormat(formatLocaleCode(locale), {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(nowMs));
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

const U27_STATIC_COPY = {
  vi: {
    kpiActiveLabel: 'Chiến dịch đang chạy',
    kpiTrackedLinksSuffix: 'liên kết theo dõi',
    kpiClicksLabel: 'Lượt nhấp & chuyển đổi',
    kpiConversionsSuffix: 'chuyển đổi',
    kpiPendingLabel: 'Doanh thu chờ đối soát',
    kpiPendingFootnote: 'Đang chờ mạng liên kết xác nhận',
    kpiSettledLabel: 'Doanh thu thực đã xác nhận',
    kpiSettledFootnote: '100% dữ liệu thực, không số ảo',
    defaultTitle: 'Hiệu quả chiến dịch & Đối soát doanh thu',
    eyebrow: 'ĐỐI SOÁT DOANH THU THỰC',
    breadcrumbParent: 'Chiến dịch',
    breadcrumbCurrent: 'Hiệu quả & ROI',
    backToCampaignsLabel: 'Danh sách chiến dịch',
    campaignIdLabel: 'Mã chiến dịch',
    subtitle:
      'Theo dõi lượt nhấp thực tế, tỷ lệ chuyển đổi và doanh thu đã đối soát của chiến dịch. Hệ thống không tạo số liệu doanh thu ảo.',
    syncedPrefix: 'Cập nhật',
    refreshLabel: 'Làm mới dữ liệu',
    refreshingLabel: 'Đang làm mới…',
    refreshedLabel: 'Đã cập nhật dữ liệu mới nhất',
    refreshErrorLabel: 'Không thể làm mới lúc này. Vui lòng thử lại.',
    exportCsvLabel: 'Xuất bảng CSV',
    exportedCsvLabel: 'Đã tải tệp CSV đối soát',
    exportEmptyLabel: 'Chưa có liên kết nào để xuất CSV.',
    createCampaignLabel: 'Tạo chiến dịch mới',
    viewCampaignsLabel: 'Xem tất cả chiến dịch',
    truthBannerTitle: 'Chế độ minh bạch tài chính đang hoạt động',
    truthBannerBadge: 'KHÔNG DỮ LIỆU ẢO',
    truthBannerDescription:
      'Mọi khoản doanh thu chờ đối soát được tách biệt hoàn toàn với doanh thu đã xác nhận. Số liệu chỉ tăng khi có ghi nhận chuyển đổi thực từ liên kết của bạn.',
    truthBannerActionLabel: 'Xem bảng đối soát',
    timelineTitle: 'Dòng thời gian doanh thu thực',
    timelineSubtitle: 'Tổng hợp theo ngày từ các giao dịch chuyển đổi đã ghi nhận.',
    ledgerTitle: 'Bảng liên kết & đối soát chuyển đổi',
    ledgerSubtitle:
      'Dữ liệu lượt nhấp và doanh thu thực theo từng liên kết trong không gian làm việc của bạn.',
    searchPlaceholder: 'Tìm theo tên chiến dịch hoặc mã liên kết...',
    searchAriaLabel: 'Lọc bảng liên kết',
    emptyLedgerTitle: 'Chưa có liên kết theo dõi nào được ghi nhận',
    emptyLedgerDescription:
      'Khi bạn tạo liên kết tiếp thị và có lượt nhấp thực tế, bảng đối soát sẽ tự động hiển thị tại đây.',
    emptySearchMessage: 'Không tìm thấy liên kết nào khớp với từ khóa lọc.',
    colCampaignCode: 'Chiến dịch & Mã',
    colTargetUrl: 'Liên kết đích',
    colRoutingEndpoint: 'Đường dẫn rút gọn',
    colClicksConversions: 'Lượt nhấp / Chuyển đổi',
    colPendingRevenue: 'Chờ đối soát',
    colSettledRevenue: 'Đã xác nhận',
    colStatus: 'Trạng thái',
    statusLabels: {
      live: 'Đang hoạt động',
      pending_verification: 'Chờ xác nhận',
      dormant: 'Chưa có lượt nhấp',
    },
    paginationSummary: (shown: number, total: number) =>
      `Hiển thị ${shown} trên tổng số ${total} liên kết`,
    previousLabel: 'Trước',
    nextLabel: 'Tiếp',
    timeWindowLabels: {
      '7d': '7 ngày',
      '30d': '30 ngày',
      '90d': '90 ngày',
    },
    timeWindowGroupLabel: 'Chọn khoảng thời gian',
    mobileLinksTitle: 'Bảng liên kết toàn thời gian',
    mobileLinksAllTimeBadge: 'Toàn thời gian',
    emptyTimelineWindowMessage: (windowLabel: string) =>
      `Chưa có chuyển đổi nào được ghi nhận trong cửa sổ ${windowLabel}.`,
    expandWindowLabel: 'Xem 90 ngày',
    mobileClicksLabel: 'Lượt nhấp',
    mobilePendingLabel: 'Chờ đối soát',
    mobileCvrLabel: 'Tỷ lệ chuyển đổi',
    footerRefLabel: 'Mã chiến dịch:',
    footerStatusLabel: 'Trạng thái hệ thống: Ổn định',
    footerVerifiedLabel: 'Dữ liệu thực đã đối soát',
  },
  en: {
    kpiActiveLabel: 'Active Campaigns',
    kpiTrackedLinksSuffix: 'tracked links',
    kpiClicksLabel: 'Tracked Clicks & Conversions',
    kpiConversionsSuffix: 'conversions',
    kpiPendingLabel: 'Pending Attribution',
    kpiPendingFootnote: 'Awaiting partner network confirmation',
    kpiSettledLabel: 'Actual Settled Revenue',
    kpiSettledFootnote: 'Verified ledger data only, zero synthetic',
    defaultTitle: 'Campaign Performance & Attribution Ledger',
    eyebrow: 'VERIFIED ATTRIBUTION LEDGER',
    breadcrumbParent: 'Campaigns',
    breadcrumbCurrent: 'ROI & Attribution',
    backToCampaignsLabel: 'All Campaigns',
    campaignIdLabel: 'Campaign ID',
    subtitle:
      'Track verified clicks, conversion rates, and settled partner revenue for this campaign. Zero synthetic or estimated revenue is injected.',
    syncedPrefix: 'Synced',
    refreshLabel: 'Refresh Data',
    refreshingLabel: 'Refreshing…',
    refreshedLabel: 'Data refreshed',
    refreshErrorLabel: 'Unable to refresh right now. Please try again.',
    exportCsvLabel: 'Export Ledger CSV',
    exportedCsvLabel: 'Attribution CSV downloaded',
    exportEmptyLabel: 'No tracked links available to export yet.',
    createCampaignLabel: 'Create Campaign',
    viewCampaignsLabel: 'View All Campaigns',
    truthBannerTitle: 'Verified Financial Truth Mode Active',
    truthBannerBadge: 'ZERO SYNTHETIC',
    truthBannerDescription:
      'Pending partner conversions remain strictly isolated from finalized settled revenue. Totals update only from verified conversion records.',
    truthBannerActionLabel: 'Inspect Ledger',
    timelineTitle: 'Verified Revenue Timeline',
    timelineSubtitle: 'Daily totals aggregated from recorded conversion events.',
    ledgerTitle: 'Active Routing & Attribution Ledger',
    ledgerSubtitle: 'Real click and revenue attribution per tracked link in your workspace.',
    searchPlaceholder: 'Filter by campaign name or link code...',
    searchAriaLabel: 'Filter attribution ledger',
    emptyLedgerTitle: 'No tracked attribution links yet',
    emptyLedgerDescription:
      'Once you create affiliate links and receive verified clicks, attribution rows will appear here automatically.',
    emptySearchMessage: 'No attribution links match your current filter.',
    colCampaignCode: 'Campaign & Code',
    colTargetUrl: 'Target URL',
    colRoutingEndpoint: 'Routing Link',
    colClicksConversions: 'Clicks / Conversions',
    colPendingRevenue: 'Pending Attribution',
    colSettledRevenue: 'Actual Settled',
    colStatus: 'Status',
    statusLabels: {
      live: 'Live',
      pending_verification: 'Pending Review',
      dormant: 'Idle',
    },
    paginationSummary: (shown: number, total: number) =>
      `Showing ${shown} of ${total} tracked links`,
    previousLabel: 'Previous',
    nextLabel: 'Next',
    timeWindowLabels: {
      '7d': '7D',
      '30d': '30D',
      '90d': '90D',
    },
    timeWindowGroupLabel: 'Select reporting window',
    mobileLinksTitle: 'All-Time Link Ledger',
    mobileLinksAllTimeBadge: 'All-time',
    emptyTimelineWindowMessage: (windowLabel: string) =>
      `No conversion events recorded in the ${windowLabel} window.`,
    expandWindowLabel: 'Show 90D',
    mobileClicksLabel: 'Clicks',
    mobilePendingLabel: 'Pending',
    mobileCvrLabel: 'Conv. Rate',
    footerRefLabel: 'Campaign Ref:',
    footerStatusLabel: 'System Status: Optimal',
    footerVerifiedLabel: 'Ledger Verified',
  },
} as const;

export function buildU27Content({
  locale,
  campaign,
  links,
  timeline = [],
  nowMs,
  pageTitle,
}: BuildU27ContentInput): U27Content {
  const copy = U27_STATIC_COPY[locale];

  let totalClicks = 0;
  let totalConversions = 0;
  let pendingRevenueUsd = 0;
  let settledRevenueUsd = 0;

  for (const link of links) {
    totalClicks += link.clicks;
    totalConversions += link.conversions;
    pendingRevenueUsd += link.pendingUsd;
    settledRevenueUsd += link.settledUsd;
  }

  const conversionRatePct =
    totalClicks > 0 ? (totalConversions / totalClicks) * 100 : 0;
  const totalTrackedRevenue = pendingRevenueUsd + settledRevenueUsd;
  const settledSharePct =
    totalTrackedRevenue > 0
      ? clampPercent((settledRevenueUsd / totalTrackedRevenue) * 100)
      : 0;
  const pendingSharePct =
    totalTrackedRevenue > 0
      ? clampPercent((pendingRevenueUsd / totalTrackedRevenue) * 100)
      : 0;

  const syncedTime = formatSyncTime(nowMs, locale);

  const kpis: U27KpiCard[] = [
    {
      id: 'active-campaigns',
      label: copy.kpiActiveLabel,
      value: formatInteger(campaign.activeCampaignCount, locale),
      footnote: `${formatInteger(links.length, locale)} ${copy.kpiTrackedLinksSuffix}`,
      icon: 'campaign',
      accent: 'primary',
      progressPercent: clampPercent(campaign.progress),
    },
    {
      id: 'clicks-conversions',
      label: copy.kpiClicksLabel,
      value: formatInteger(totalClicks, locale),
      footnote: `${formatInteger(totalConversions, locale)} ${copy.kpiConversionsSuffix} · ${formatPercent(conversionRatePct, locale)}`,
      icon: 'analytics',
      accent: 'secondary',
      progressPercent: clampPercent(conversionRatePct * 10),
    },
    {
      id: 'pending-attribution',
      label: copy.kpiPendingLabel,
      value: formatCurrencyUsd(pendingRevenueUsd, locale),
      footnote: copy.kpiPendingFootnote,
      icon: 'hourglass_top',
      accent: 'tertiary',
      progressPercent: pendingSharePct,
    },
    {
      id: 'settled-revenue',
      label: copy.kpiSettledLabel,
      value: formatCurrencyUsd(settledRevenueUsd, locale),
      footnote: copy.kpiSettledFootnote,
      icon: 'verified',
      accent: 'neutral',
      progressPercent: settledSharePct,
    },
  ];

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbParent: copy.breadcrumbParent,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    backToCampaignsLabel: copy.backToCampaignsLabel,
    campaignIdLabel: copy.campaignIdLabel,
    title: pageTitle || copy.defaultTitle,
    subtitle: copy.subtitle,
    syncedTimeLabel: `${copy.syncedPrefix} ${syncedTime}`,
    refreshLabel: copy.refreshLabel,
    refreshingLabel: copy.refreshingLabel,
    refreshedLabel: copy.refreshedLabel,
    refreshErrorLabel: copy.refreshErrorLabel,
    exportCsvLabel: copy.exportCsvLabel,
    exportedCsvLabel: copy.exportedCsvLabel,
    exportEmptyLabel: copy.exportEmptyLabel,
    createCampaignLabel: copy.createCampaignLabel,
    viewCampaignsLabel: copy.viewCampaignsLabel,
    truthBannerTitle: copy.truthBannerTitle,
    truthBannerBadge: copy.truthBannerBadge,
    truthBannerDescription: copy.truthBannerDescription,
    truthBannerActionLabel: copy.truthBannerActionLabel,
    timelineTitle: copy.timelineTitle,
    timelineSubtitle: copy.timelineSubtitle,
    ledgerTitle: copy.ledgerTitle,
    ledgerSubtitle: copy.ledgerSubtitle,
    searchPlaceholder: copy.searchPlaceholder,
    searchAriaLabel: copy.searchAriaLabel,
    emptyLedgerTitle: copy.emptyLedgerTitle,
    emptyLedgerDescription: copy.emptyLedgerDescription,
    emptySearchMessage: copy.emptySearchMessage,
    colCampaignCode: copy.colCampaignCode,
    colTargetUrl: copy.colTargetUrl,
    colRoutingEndpoint: copy.colRoutingEndpoint,
    colClicksConversions: copy.colClicksConversions,
    colPendingRevenue: copy.colPendingRevenue,
    colSettledRevenue: copy.colSettledRevenue,
    colStatus: copy.colStatus,
    statusLabels: copy.statusLabels,
    paginationSummary: copy.paginationSummary,
    previousLabel: copy.previousLabel,
    nextLabel: copy.nextLabel,
    timeWindowLabels: copy.timeWindowLabels,
    timeWindowGroupLabel: copy.timeWindowGroupLabel,
    mobileLinksTitle: copy.mobileLinksTitle,
    mobileLinksAllTimeBadge: copy.mobileLinksAllTimeBadge,
    emptyTimelineWindowMessage: copy.emptyTimelineWindowMessage,
    expandWindowLabel: copy.expandWindowLabel,
    mobileClicksLabel: copy.mobileClicksLabel,
    mobilePendingLabel: copy.mobilePendingLabel,
    mobileCvrLabel: copy.mobileCvrLabel,
    footerRefLabel: copy.footerRefLabel,
    footerStatusLabel: copy.footerStatusLabel,
    footerVerifiedLabel: copy.footerVerifiedLabel,
    kpis,
    links,
    timeline,
    nowMs,
    totalClicks,
    totalConversions,
    conversionRatePct,
    pendingRevenueUsd,
    settledRevenueUsd,
    campaign,
  };
}
