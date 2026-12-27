export type U26Locale = 'vi' | 'en';

export type U26Tab = 'partners' | 'discovery';
export type U26StatusFilter = 'all' | 'active' | 'pending';
export type U26RefreshState = 'idle' | 'loading' | 'success' | 'error';

export interface U26PartnerRecord {
  id: string;
  name: string;
  codeOrEmail: string;
  routingPath: string | null;
  tierLabel: string;
  commissionRatePct: number;
  status: 'active' | 'pending' | 'suspended';
  totalEarningsCents: number;
  pendingPayoutCents: number;
  settledPayoutCents: number;
  createdAtMs: number;
}

export interface U26TelemetryStats {
  totalAffiliates: number;
  activeAffiliates: number;
  totalCommissionCents: number;
  pendingCommissionCents: number;
  settledCommissionCents: number;
  availableOffersCount: number;
  currentPartnerCode: string | null;
  currentPartnerTier: string | null;
  currentPartnerRatePct: number | null;
  currentPartnerReferrals: number;
  currentPartnerConversionPct: number;
  partners: readonly U26PartnerRecord[];
}

export interface U26KpiCard {
  id: string;
  label: string;
  value: string;
  badge: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U26FormattedPartner {
  id: string;
  name: string;
  codeOrEmail: string;
  routingPath: string | null;
  tierLabel: string;
  rateFormatted: string;
  status: 'active' | 'pending' | 'suspended';
  statusLabel: string;
  totalEarningsFormatted: string;
  pendingFormatted: string;
  settledFormatted: string;
  createdDateFormatted: string;
}

export interface U26Content {
  locale: U26Locale;
  eyebrow: string;
  breadcrumbRoot: string;
  breadcrumbCurrent: string;
  statusBadge: string;
  backToDashboardLabel: string;
  title: string;
  subtitle: string;
  refreshIdleLabel: string;
  refreshLoadingLabel: string;
  refreshSuccessLabel: string;
  refreshErrorFallback: string;
  inviteCtaLabel: string;
  partnersTabLabel: string;
  discoveryTabLabel: string;
  kpis: readonly U26KpiCard[];
  policySectionTitle: string;
  policySectionSubtitle: string;
  policyBadge: string;
  policyNoticeTitle: string;
  policyNoticeBody: string;
  pendingBarLabel: string;
  pendingBarValue: string;
  pendingBarFootnote: string;
  pendingBarPercent: number;
  settledBarLabel: string;
  settledBarValue: string;
  settledBarFootnote: string;
  settledBarPercent: number;
  registryTitle: string;
  registrySubtitle: string;
  searchPlaceholder: string;
  filterAllLabel: string;
  filterActiveLabel: string;
  filterPendingLabel: string;
  colPartner: string;
  colTierRate: string;
  colRouting: string;
  colPending: string;
  colSettled: string;
  colStatus: string;
  colActions: string;
  copyLinkLabel: string;
  copiedLabel: string;
  noLinkLabel: string;
  emptyRegistryTitle: string;
  emptyRegistryBody: string;
  emptyFilteredBody: string;
  resetFilterLabel: string;
  discoverySectionTitle: string;
  selfSellingSpotlight: {
    readonly badge: string;
    readonly title: string;
    readonly summary: string;
    readonly playCommand: string;
    readonly atozCommand: string;
  };
  partnerBannerLabel: string;
  partnerBannerCode: string | null;
  partnerBannerMeta: string | null;
  payoutCtaLabel: string;
  partners: readonly U26FormattedPartner[];
}

export function formatUsdFromCents(cents: number, locale: U26Locale): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeCents / 100);
}

function formatInteger(value: number, locale: U26Locale): string {
  const safeValue = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(intlLocale).format(safeValue);
}

function formatDateMs(ms: number, locale: U26Locale): string {
  if (!Number.isFinite(ms) || ms <= 0) {
    return '—';
  }
  const intlLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Date(ms).toLocaleDateString(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

const STATIC_COPY: Record<
  U26Locale,
  {
    eyebrow: string;
    breadcrumbRoot: string;
    breadcrumbCurrent: string;
    statusBadge: string;
    backToDashboardLabel: string;
    title: string;
    subtitle: string;
    refreshIdleLabel: string;
    refreshLoadingLabel: string;
    refreshSuccessLabel: string;
    refreshErrorFallback: string;
    inviteCtaLabel: string;
    partnersTabLabel: string;
    discoveryTabLabel: string;
    policySectionTitle: string;
    policySectionSubtitle: string;
    policyBadge: string;
    policyNoticeTitle: string;
    policyNoticeBody: string;
    pendingBarLabel: string;
    pendingBarFootnote: string;
    settledBarLabel: string;
    settledBarFootnote: string;
    registryTitle: string;
    registrySubtitle: string;
    searchPlaceholder: string;
    filterAllLabel: string;
    filterActiveLabel: string;
    filterPendingLabel: string;
    colPartner: string;
    colTierRate: string;
    colRouting: string;
    colPending: string;
    colSettled: string;
    colStatus: string;
    colActions: string;
    copyLinkLabel: string;
    copiedLabel: string;
    noLinkLabel: string;
    emptyRegistryTitle: string;
    emptyRegistryBody: string;
    emptyFilteredBody: string;
    resetFilterLabel: string;
    discoverySectionTitle: string;
    partnerBannerLabel: string;
    payoutCtaLabel: string;
    statusActive: string;
    statusPending: string;
    statusSuspended: string;
  }
> = {
  vi: {
    eyebrow: 'ĐỐI TÁC TIẾP THỊ • U26',
    breadcrumbRoot: 'BẢNG ĐIỀU KHIỂN',
    breadcrumbCurrent: 'Đối tác & Liên kết tiếp thị',
    statusBadge: 'Sổ cái đối soát trực tiếp',
    backToDashboardLabel: 'Bảng điều khiển',
    title: 'Quản lý Đối tác & Chiến dịch Tiếp thị',
    subtitle:
      'Theo dõi đối tác giới thiệu, quản lý liên kết tiếp thị và đối soát hoa hồng minh bạch theo dữ liệu thực tế.',
    refreshIdleLabel: 'Làm mới số liệu',
    refreshLoadingLabel: 'Đang cập nhật…',
    refreshSuccessLabel: 'Đã đồng bộ số liệu mới nhất',
    refreshErrorFallback: 'Không thể cập nhật số liệu lúc này. Vui lòng thử lại.',
    inviteCtaLabel: 'Mời đối tác mới',
    partnersTabLabel: 'Đối tác & Liên kết',
    discoveryTabLabel: 'Khám phá chương trình',
    policySectionTitle: 'Đối soát hoa hồng & Chính sách minh bạch',
    policySectionSubtitle:
      'Tách biệt rõ hoa hồng đang chờ đối soát với khoản đã thanh toán thực tế để bảo vệ dòng tiền.',
    policyBadge: 'ĐỐI SOÁT THỰC TẾ',
    policyNoticeTitle: 'Cam kết số liệu trung thực — Không doanh thu ảo',
    policyNoticeBody:
      'Mọi khoản hoa hồng đều được ghi nhận từ giao dịch thực trong hệ thống và trải qua chu kỳ giữ đối soát 14 ngày trước khi duyệt chi trả.',
    pendingBarLabel: 'HOA HỒNG CHỜ ĐỐI SOÁT',
    pendingBarFootnote: 'Đang trong chu kỳ xác minh đơn hàng thực tế',
    settledBarLabel: 'ĐÃ THANH TOÁN THỰC TẾ',
    settledBarFootnote: 'Chỉ cộng dồn sau khi hoàn tất duyệt chi',
    registryTitle: 'Danh sách Đối tác & Lời mời',
    registrySubtitle:
      'Quản lý mã giới thiệu, tỷ lệ hoa hồng và trạng thái hoạt động của từng đối tác.',
    searchPlaceholder: 'Tìm theo tên, mã đối tác hoặc email…',
    filterAllLabel: 'Tất cả trạng thái',
    filterActiveLabel: 'Đang hoạt động',
    filterPendingLabel: 'Chờ xác nhận',
    colPartner: 'Đối tác & Mã',
    colTierRate: 'Hạng & Tỷ lệ',
    colRouting: 'Liên kết giới thiệu',
    colPending: 'Chờ đối soát',
    colSettled: 'Đã chi trả',
    colStatus: 'Trạng thái',
    colActions: 'Thao tác',
    copyLinkLabel: 'Sao chép',
    copiedLabel: 'Đã sao chép',
    noLinkLabel: 'Chờ kích hoạt',
    emptyRegistryTitle: 'Chưa có đối tác hoặc lời mời nào',
    emptyRegistryBody:
      'Mời đối tác đầu tiên hoặc chuyển sang mục Khám phá chương trình để chọn chiến dịch tiếp thị phù hợp.',
    emptyFilteredBody: 'Không tìm thấy đối tác phù hợp với bộ lọc hiện tại.',
    resetFilterLabel: 'Xóa bộ lọc',
    discoverySectionTitle: 'Khám phá chương trình tiếp thị',
    partnerBannerLabel: 'Mã đối tác của bạn',
    payoutCtaLabel: 'Yêu cầu rút hoa hồng',
    statusActive: 'Đang hoạt động',
    statusPending: 'Chờ xác nhận',
    statusSuspended: 'Tạm ngưng',
  },
  en: {
    eyebrow: 'AFFILIATES HUB • U26',
    breadcrumbRoot: 'DASHBOARD',
    breadcrumbCurrent: 'Affiliate Partners & Links',
    statusBadge: 'Live Ledger Sync',
    backToDashboardLabel: 'Dashboard',
    title: 'Affiliate Partners & Campaigns',
    subtitle:
      'Manage referral partners, tracking links, and verified commission accounting powered by live ledger records.',
    refreshIdleLabel: 'Refresh Stats',
    refreshLoadingLabel: 'Refreshing…',
    refreshSuccessLabel: 'Live ledger stats updated',
    refreshErrorFallback: 'Unable to refresh affiliate stats right now. Please try again.',
    inviteCtaLabel: 'Invite Partner',
    partnersTabLabel: 'Partners & Links',
    discoveryTabLabel: 'Discover Offers',
    policySectionTitle: 'Commission Accounting & Verification Policy',
    policySectionSubtitle:
      'Separates unverified pending commissions from finalized payouts with strict ledger integrity.',
    policyBadge: 'VERIFIED LEDGER',
    policyNoticeTitle: 'Zero Synthetic Revenue Policy Active',
    policyNoticeBody:
      'All commissions reflect verified transactions only and follow a 14-day settlement hold before payout approval.',
    pendingBarLabel: 'PENDING ATTRIBUTION',
    pendingBarFootnote: 'Awaiting settlement hold and payout review',
    settledBarLabel: 'ACTUAL SETTLED',
    settledBarFootnote: 'Disbursed only after verified payout completion',
    registryTitle: 'Affiliate Partners & Invites Registry',
    registrySubtitle:
      'Track partner referral links, commission tiers, and settlement balances in real time.',
    searchPlaceholder: 'Search partners, codes, or emails…',
    filterAllLabel: 'All Statuses',
    filterActiveLabel: 'Active',
    filterPendingLabel: 'Pending',
    colPartner: 'Partner & Code',
    colTierRate: 'Tier & Rate',
    colRouting: 'Referral Endpoint',
    colPending: 'Pending',
    colSettled: 'Settled',
    colStatus: 'Status',
    colActions: 'Actions',
    copyLinkLabel: 'Copy',
    copiedLabel: 'Copied',
    noLinkLabel: 'Pending invite',
    emptyRegistryTitle: 'No affiliate partners or invites yet',
    emptyRegistryBody:
      'Invite your first partner or explore verified affiliate programs in the Discover Offers tab.',
    emptyFilteredBody: 'No partners match your current search or status filter.',
    resetFilterLabel: 'Clear Filters',
    discoverySectionTitle: 'Affiliate Offer Discovery',
    partnerBannerLabel: 'Your Partner Code',
    payoutCtaLabel: 'Request Payout',
    statusActive: 'Active',
    statusPending: 'Pending',
    statusSuspended: 'Paused',
  },
};

function buildOffersCatalogKpi(
  locale: U26Locale,
  stats: U26TelemetryStats,
): U26KpiCard {
  const isVi = locale === 'vi';
  const hasReferrals = stats.currentPartnerReferrals > 0;
  const referralCount = formatInteger(stats.currentPartnerReferrals, locale);
  const convPct = stats.currentPartnerConversionPct.toFixed(1);
  const badgeVi = hasReferrals ? `${referralCount} giới thiệu` : 'Danh mục thực';
  const badgeEn = hasReferrals ? `${referralCount} referrals` : 'Live catalog';
  const footnoteVi = hasReferrals
    ? `Tỷ lệ chuyển đổi ${convPct}%`
    : 'Sẵn sàng tạo chiến dịch';
  const footnoteEn = hasReferrals
    ? `${convPct}% conversion rate`
    : 'Ready for campaign adoption';

  return {
    id: 'offers-catalog',
    label: isVi ? 'Chương trình sẵn có' : 'Available Offers',
    value: formatInteger(stats.availableOffersCount, locale),
    badge: isVi ? badgeVi : badgeEn,
    footnote: isVi ? footnoteVi : footnoteEn,
    icon: 'campaign',
    accent: 'primary',
  };
}

function buildU26Kpis(locale: U26Locale, stats: U26TelemetryStats): U26KpiCard[] {
  const isVi = locale === 'vi';
  const totalAffiliates = formatInteger(stats.totalAffiliates, locale);
  const totalRecorded = formatUsdFromCents(stats.totalCommissionCents, locale);

  return [
    {
      id: 'active-partners',
      label: isVi ? 'Đối tác đang hoạt động' : 'Active Partners',
      value: formatInteger(stats.activeAffiliates, locale),
      badge: isVi ? `${totalAffiliates} tổng` : `${totalAffiliates} total`,
      footnote: isVi ? 'Đối tác đã xác minh trong sổ cái' : 'Verified partners in ledger',
      icon: 'group',
      accent: 'primary',
    },
    buildOffersCatalogKpi(locale, stats),
    {
      id: 'pending-commission',
      label: isVi ? 'Hoa hồng chờ đối soát' : 'Pending Attribution',
      value: formatUsdFromCents(stats.pendingCommissionCents, locale),
      badge: isVi ? 'GIỮ 14 NGÀY' : '14D HOLD',
      footnote: isVi ? 'Chờ hoàn tất đối soát trước khi chi' : 'Awaiting settlement review',
      icon: 'hourglass_top',
      accent: 'secondary',
    },
    {
      id: 'settled-commission',
      label: isVi ? 'Đã thanh toán thực tế' : 'Actual Settled',
      value: formatUsdFromCents(stats.settledCommissionCents, locale),
      badge: isVi ? 'MINH BẠCH' : 'VERIFIED',
      footnote: isVi ? `Tổng ghi nhận: ${totalRecorded}` : `Total recorded: ${totalRecorded}`,
      icon: 'verified',
      accent: 'tertiary',
    },
  ];
}

function formatU26Partner(
  item: U26TelemetryStats['partners'][number],
  locale: U26Locale,
  copy: (typeof STATIC_COPY)[U26Locale],
): U26FormattedPartner {
  const statusLabels: Record<U26FormattedPartner['status'], string> = {
    active: copy.statusActive,
    suspended: copy.statusSuspended,
    pending: copy.statusPending,
  };

  return {
    id: item.id,
    name: item.name,
    codeOrEmail: item.codeOrEmail,
    routingPath: item.routingPath,
    tierLabel: item.tierLabel,
    rateFormatted: `${item.commissionRatePct}%`,
    status: item.status,
    statusLabel: statusLabels[item.status],
    totalEarningsFormatted: formatUsdFromCents(item.totalEarningsCents, locale),
    pendingFormatted: formatUsdFromCents(item.pendingPayoutCents, locale),
    settledFormatted: formatUsdFromCents(item.settledPayoutCents, locale),
    createdDateFormatted: formatDateMs(item.createdAtMs, locale),
  };
}

function buildPartnerBannerMeta(
  locale: U26Locale,
  stats: U26TelemetryStats,
): string | null {
  if (!stats.currentPartnerCode || stats.currentPartnerRatePct == null) {
    return null;
  }
  const tier = stats.currentPartnerTier ?? 'SILVER';
  return locale === 'vi'
    ? `Hạng ${tier} • Hoa hồng ${stats.currentPartnerRatePct}%`
    : `Tier ${tier} • ${stats.currentPartnerRatePct}% Commission`;
}

export function buildU26Content(
  locale: U26Locale,
  stats: U26TelemetryStats,
): U26Content {
  const copy = STATIC_COPY[locale];

  const totalLedgerPool = stats.pendingCommissionCents + stats.settledCommissionCents;
  const pendingBarPercent =
    totalLedgerPool > 0
      ? clampPercent((stats.pendingCommissionCents / totalLedgerPool) * 100)
      : 0;
  const settledBarPercent =
    totalLedgerPool > 0
      ? clampPercent((stats.settledCommissionCents / totalLedgerPool) * 100)
      : 0;

  const kpis = buildU26Kpis(locale, stats);
  const partners = stats.partners.map((item) => formatU26Partner(item, locale, copy));
  const partnerBannerMeta = buildPartnerBannerMeta(locale, stats);

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbRoot: copy.breadcrumbRoot,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    statusBadge: copy.statusBadge,
    backToDashboardLabel: copy.backToDashboardLabel,
    title: copy.title,
    subtitle: copy.subtitle,
    refreshIdleLabel: copy.refreshIdleLabel,
    refreshLoadingLabel: copy.refreshLoadingLabel,
    refreshSuccessLabel: copy.refreshSuccessLabel,
    refreshErrorFallback: copy.refreshErrorFallback,
    inviteCtaLabel: copy.inviteCtaLabel,
    partnersTabLabel: copy.partnersTabLabel,
    discoveryTabLabel: copy.discoveryTabLabel,
    kpis,
    policySectionTitle: copy.policySectionTitle,
    policySectionSubtitle: copy.policySectionSubtitle,
    policyBadge: copy.policyBadge,
    policyNoticeTitle: copy.policyNoticeTitle,
    policyNoticeBody: copy.policyNoticeBody,
    pendingBarLabel: copy.pendingBarLabel,
    pendingBarValue: formatUsdFromCents(stats.pendingCommissionCents, locale),
    pendingBarFootnote: copy.pendingBarFootnote,
    pendingBarPercent,
    settledBarLabel: copy.settledBarLabel,
    settledBarValue: formatUsdFromCents(stats.settledCommissionCents, locale),
    settledBarFootnote: copy.settledBarFootnote,
    settledBarPercent,
    registryTitle: copy.registryTitle,
    registrySubtitle: copy.registrySubtitle,
    searchPlaceholder: copy.searchPlaceholder,
    filterAllLabel: copy.filterAllLabel,
    filterActiveLabel: copy.filterActiveLabel,
    filterPendingLabel: copy.filterPendingLabel,
    colPartner: copy.colPartner,
    colTierRate: copy.colTierRate,
    colRouting: copy.colRouting,
    colPending: copy.colPending,
    colSettled: copy.colSettled,
    colStatus: copy.colStatus,
    colActions: copy.colActions,
    copyLinkLabel: copy.copyLinkLabel,
    copiedLabel: copy.copiedLabel,
    noLinkLabel: copy.noLinkLabel,
    emptyRegistryTitle: copy.emptyRegistryTitle,
    emptyRegistryBody: copy.emptyRegistryBody,
    emptyFilteredBody: copy.emptyFilteredBody,
    resetFilterLabel: copy.resetFilterLabel,
    discoverySectionTitle: copy.discoverySectionTitle,
    selfSellingSpotlight:
      locale === 'vi'
        ? {
            badge: 'FLAGSHIP DEAL #0 · PURE USD · COOKIE 90 NGÀY',
            title: 'Quảng Bá Sophia AI Factory (30% Định Kỳ · $499.90 MASTER)',
            summary:
              'Nhận 30% Starter ($59.70/tháng), 25% Growth ($99.75/tháng), 20% Premium ($159.80/tháng) trong 12 tháng và 10% VIP MASTER ($499.90 USD một lần) với cookie 90 ngày.',
            playCommand:
              '/zai-play create --slug sophia-self-sell --template high-ticket-b2b-saas --domain aff.mekongmind.com --brand "Sophia AI Factory"',
            atozCommand: '/zai-atoz aff.mekongmind.com',
          }
        : {
            badge: 'FLAGSHIP DEAL #0 · PURE USD · 90-DAY COOKIE',
            title: 'Promote Sophia AI Factory (30% Recurring · $499.90 MASTER)',
            summary:
              'Earn 30% Starter ($59.70/mo), 25% Growth ($99.75/mo), 20% Premium ($159.80/mo) for 12 months, and 10% VIP MASTER ($499.90 USD one-time) with a 90-day attribution cookie.',
            playCommand:
              '/zai-play create --slug sophia-self-sell --template high-ticket-b2b-saas --domain aff.mekongmind.com --brand "Sophia AI Factory"',
            atozCommand: '/zai-atoz aff.mekongmind.com',
          },
    partnerBannerLabel: copy.partnerBannerLabel,
    partnerBannerCode: stats.currentPartnerCode,
    partnerBannerMeta,
    payoutCtaLabel: copy.payoutCtaLabel,
    partners,
  };
}
