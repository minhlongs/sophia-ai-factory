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

export function buildU27WindowKpis(
  content: U27Content,
  filteredTimeline: readonly U27TimelinePoint[],
  windowKey: U27TimeWindow,
): readonly U27KpiCard[] {
  const isVi = content.locale === 'vi';
  const windowLabel = content.timeWindowLabels[windowKey];

  let windowRevenue = 0;
  let windowConversions = 0;
  let windowClicks = 0;
  let hasClicks = false;
  let windowPendingUsd = 0;
  let windowSettledUsd = 0;
  let hasRevenueSplit = false;

  for (const point of filteredTimeline) {
    const rev = Number.isFinite(point.revenue) ? point.revenue : 0;
    windowRevenue += rev;
    windowConversions += Number.isFinite(point.conversions)
      ? Number(point.conversions)
      : 0;
    if (typeof point.clicks === 'number' && Number.isFinite(point.clicks)) {
      hasClicks = true;
      windowClicks += point.clicks;
    }
    if (
      typeof point.pendingRevenue === 'number' ||
      typeof point.settledRevenue === 'number'
    ) {
      hasRevenueSplit = true;
      windowPendingUsd += Number.isFinite(point.pendingRevenue)
        ? Number(point.pendingRevenue)
        : 0;
      windowSettledUsd += Number.isFinite(point.settledRevenue)
        ? Number(point.settledRevenue)
        : 0;
    }
  }

  const effectivePendingUsd = hasRevenueSplit ? windowPendingUsd : 0;
  const effectiveSettledUsd = hasRevenueSplit ? windowSettledUsd : windowRevenue;
  const windowCvr =
    hasClicks && windowClicks > 0 ? (windowConversions / windowClicks) * 100 : 0;

  return content.kpis.map((kpi) => {
    if (kpi.id === 'active-campaigns') {
      return {
        ...kpi,
        footnote: isVi
          ? `${formatInteger(filteredTimeline.length, content.locale)} ngày có dữ liệu (${windowLabel})`
          : `${formatInteger(filteredTimeline.length, content.locale)} active days (${windowLabel})`,
      };
    }
    if (kpi.id === 'clicks-conversions') {
      if (hasClicks) {
        return {
          ...kpi,
          value: formatInteger(windowClicks, content.locale),
          footnote: isVi
            ? `${formatInteger(windowConversions, content.locale)} chuyển đổi · ${formatPercent(windowCvr, content.locale)}`
            : `${formatInteger(windowConversions, content.locale)} conversions · ${formatPercent(windowCvr, content.locale)}`,
        };
      }
      return {
        ...kpi,
        label: isVi ? `Chuyển đổi (${windowLabel})` : `Conversions (${windowLabel})`,
        value: formatInteger(windowConversions, content.locale),
        footnote: isVi
          ? `${formatInteger(content.totalClicks, content.locale)} lượt nhấp toàn thời gian`
          : `${formatInteger(content.totalClicks, content.locale)} all-time clicks`,
      };
    }
    if (kpi.id === 'pending-attribution') {
      return {
        ...kpi,
        value: formatCurrencyUsd(effectivePendingUsd, content.locale),
        footnote: isVi
          ? `Trong ${windowLabel} · chờ đối soát`
          : `${windowLabel} window · pending`,
      };
    }
    if (kpi.id === 'settled-revenue') {
      return {
        ...kpi,
        value: formatCurrencyUsd(effectiveSettledUsd, content.locale),
        footnote: isVi
          ? `Tổng ${windowLabel}: ${formatCurrencyUsd(windowRevenue, content.locale)}`
          : `${windowLabel} total: ${formatCurrencyUsd(windowRevenue, content.locale)}`,
      };
    }
    return kpi;
  });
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

export function buildU27Content({
  locale,
  campaign,
  links,
  timeline = [],
  nowMs,
  pageTitle,
}: BuildU27ContentInput): U27Content {
  const isVi = locale === 'vi';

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
      label: isVi ? 'Chiến dịch đang chạy' : 'Active Campaigns',
      value: formatInteger(campaign.activeCampaignCount, locale),
      footnote: isVi
        ? `${formatInteger(links.length, locale)} liên kết theo dõi`
        : `${formatInteger(links.length, locale)} tracked links`,
      icon: 'campaign',
      accent: 'primary',
      progressPercent: clampPercent(campaign.progress),
    },
    {
      id: 'clicks-conversions',
      label: isVi ? 'Lượt nhấp & chuyển đổi' : 'Tracked Clicks & Conversions',
      value: formatInteger(totalClicks, locale),
      footnote: isVi
        ? `${formatInteger(totalConversions, locale)} chuyển đổi · ${formatPercent(conversionRatePct, locale)}`
        : `${formatInteger(totalConversions, locale)} conversions · ${formatPercent(conversionRatePct, locale)}`,
      icon: 'analytics',
      accent: 'secondary',
      progressPercent: clampPercent(conversionRatePct * 10),
    },
    {
      id: 'pending-attribution',
      label: isVi ? 'Doanh thu chờ đối soát' : 'Pending Attribution',
      value: formatCurrencyUsd(pendingRevenueUsd, locale),
      footnote: isVi
        ? 'Đang chờ mạng liên kết xác nhận'
        : 'Awaiting partner network confirmation',
      icon: 'hourglass_top',
      accent: 'tertiary',
      progressPercent: pendingSharePct,
    },
    {
      id: 'settled-revenue',
      label: isVi ? 'Doanh thu thực đã xác nhận' : 'Actual Settled Revenue',
      value: formatCurrencyUsd(settledRevenueUsd, locale),
      footnote: isVi
        ? '100% dữ liệu thực, không số ảo'
        : 'Verified ledger data only, zero synthetic',
      icon: 'verified',
      accent: 'neutral',
      progressPercent: settledSharePct,
    },
  ];

  const defaultTitle = isVi
    ? 'Hiệu quả chiến dịch & Đối soát doanh thu'
    : 'Campaign Performance & Attribution Ledger';

  return {
    locale,
    eyebrow: isVi ? 'ĐỐI SOÁT DOANH THU THỰC' : 'VERIFIED ATTRIBUTION LEDGER',
    breadcrumbParent: isVi ? 'Chiến dịch' : 'Campaigns',
    breadcrumbCurrent: isVi ? 'Hiệu quả & ROI' : 'ROI & Attribution',
    backToCampaignsLabel: isVi ? 'Danh sách chiến dịch' : 'All Campaigns',
    campaignIdLabel: isVi ? 'Mã chiến dịch' : 'Campaign ID',
    title: pageTitle || defaultTitle,
    subtitle: isVi
      ? 'Theo dõi lượt nhấp thực tế, tỷ lệ chuyển đổi và doanh thu đã đối soát của chiến dịch. Hệ thống không tạo số liệu doanh thu ảo.'
      : 'Track verified clicks, conversion rates, and settled partner revenue for this campaign. Zero synthetic or estimated revenue is injected.',
    syncedTimeLabel: isVi ? `Cập nhật ${syncedTime}` : `Synced ${syncedTime}`,
    refreshLabel: isVi ? 'Làm mới dữ liệu' : 'Refresh Data',
    refreshingLabel: isVi ? 'Đang làm mới…' : 'Refreshing…',
    refreshedLabel: isVi ? 'Đã cập nhật dữ liệu mới nhất' : 'Data refreshed',
    refreshErrorLabel: isVi
      ? 'Không thể làm mới lúc này. Vui lòng thử lại.'
      : 'Unable to refresh right now. Please try again.',
    exportCsvLabel: isVi ? 'Xuất bảng CSV' : 'Export Ledger CSV',
    exportedCsvLabel: isVi ? 'Đã tải tệp CSV đối soát' : 'Attribution CSV downloaded',
    exportEmptyLabel: isVi
      ? 'Chưa có liên kết nào để xuất CSV.'
      : 'No tracked links available to export yet.',
    createCampaignLabel: isVi ? 'Tạo chiến dịch mới' : 'Create Campaign',
    viewCampaignsLabel: isVi ? 'Xem tất cả chiến dịch' : 'View All Campaigns',
    truthBannerTitle: isVi
      ? 'Chế độ minh bạch tài chính đang hoạt động'
      : 'Verified Financial Truth Mode Active',
    truthBannerBadge: isVi ? 'KHÔNG DỮ LIỆU ẢO' : 'ZERO SYNTHETIC',
    truthBannerDescription: isVi
      ? 'Mọi khoản doanh thu chờ đối soát được tách biệt hoàn toàn với doanh thu đã xác nhận. Số liệu chỉ tăng khi có ghi nhận chuyển đổi thực từ liên kết của bạn.'
      : 'Pending partner conversions remain strictly isolated from finalized settled revenue. Totals update only from verified conversion records.',
    truthBannerActionLabel: isVi ? 'Xem bảng đối soát' : 'Inspect Ledger',
    timelineTitle: isVi ? 'Dòng thời gian doanh thu thực' : 'Verified Revenue Timeline',
    timelineSubtitle: isVi
      ? 'Tổng hợp theo ngày từ các giao dịch chuyển đổi đã ghi nhận.'
      : 'Daily totals aggregated from recorded conversion events.',
    ledgerTitle: isVi ? 'Bảng liên kết & đối soát chuyển đổi' : 'Active Routing & Attribution Ledger',
    ledgerSubtitle: isVi
      ? 'Dữ liệu lượt nhấp và doanh thu thực theo từng liên kết trong không gian làm việc của bạn.'
      : 'Real click and revenue attribution per tracked link in your workspace.',
    searchPlaceholder: isVi
      ? 'Tìm theo tên chiến dịch hoặc mã liên kết...'
      : 'Filter by campaign name or link code...',
    searchAriaLabel: isVi ? 'Lọc bảng liên kết' : 'Filter attribution ledger',
    emptyLedgerTitle: isVi
      ? 'Chưa có liên kết theo dõi nào được ghi nhận'
      : 'No tracked attribution links yet',
    emptyLedgerDescription: isVi
      ? 'Khi bạn tạo liên kết tiếp thị và có lượt nhấp thực tế, bảng đối soát sẽ tự động hiển thị tại đây.'
      : 'Once you create affiliate links and receive verified clicks, attribution rows will appear here automatically.',
    emptySearchMessage: isVi
      ? 'Không tìm thấy liên kết nào khớp với từ khóa lọc.'
      : 'No attribution links match your current filter.',
    colCampaignCode: isVi ? 'Chiến dịch & Mã' : 'Campaign & Code',
    colTargetUrl: isVi ? 'Liên kết đích' : 'Target URL',
    colRoutingEndpoint: isVi ? 'Đường dẫn rút gọn' : 'Routing Link',
    colClicksConversions: isVi ? 'Lượt nhấp / Chuyển đổi' : 'Clicks / Conversions',
    colPendingRevenue: isVi ? 'Chờ đối soát' : 'Pending Attribution',
    colSettledRevenue: isVi ? 'Đã xác nhận' : 'Actual Settled',
    colStatus: isVi ? 'Trạng thái' : 'Status',
    statusLabels: {
      live: isVi ? 'Đang hoạt động' : 'Live',
      pending_verification: isVi ? 'Chờ xác nhận' : 'Pending Review',
      dormant: isVi ? 'Chưa có lượt nhấp' : 'Idle',
    },
    paginationSummary: (shown: number, total: number) =>
      isVi
        ? `Hiển thị ${shown} trên tổng số ${total} liên kết`
        : `Showing ${shown} of ${total} tracked links`,
    previousLabel: isVi ? 'Trước' : 'Previous',
    nextLabel: isVi ? 'Tiếp' : 'Next',
    timeWindowLabels: {
      '7d': isVi ? '7 ngày' : '7D',
      '30d': isVi ? '30 ngày' : '30D',
      '90d': isVi ? '90 ngày' : '90D',
    },
    timeWindowGroupLabel: isVi ? 'Chọn khoảng thời gian' : 'Select reporting window',
    mobileLinksTitle: isVi ? 'Bảng liên kết toàn thời gian' : 'All-Time Link Ledger',
    mobileLinksAllTimeBadge: isVi ? 'Toàn thời gian' : 'All-time',
    emptyTimelineWindowMessage: (windowLabel: string) =>
      isVi
        ? `Chưa có chuyển đổi nào được ghi nhận trong cửa sổ ${windowLabel}.`
        : `No conversion events recorded in the ${windowLabel} window.`,
    expandWindowLabel: isVi ? 'Xem 90 ngày' : 'Show 90D',
    mobileClicksLabel: isVi ? 'Lượt nhấp' : 'Clicks',
    mobilePendingLabel: isVi ? 'Chờ đối soát' : 'Pending',
    mobileCvrLabel: isVi ? 'Tỷ lệ chuyển đổi' : 'Conv. Rate',
    footerRefLabel: isVi ? 'Mã chiến dịch:' : 'Campaign Ref:',
    footerStatusLabel: isVi ? 'Trạng thái hệ thống: Ổn định' : 'System Status: Optimal',
    footerVerifiedLabel: isVi ? 'Dữ liệu thực đã đối soát' : 'Ledger Verified',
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
