export type U23Locale = 'vi' | 'en';

export type U23QueueJobStatus =
  | 'pending'
  | 'scheduled'
  | 'uploading'
  | 'processing'
  | 'live'
  | 'sent'
  | 'failed'
  | 'pending_approval';

export type U23FilterCategory =
  | 'all'
  | 'queued'
  | 'in-progress'
  | 'failed'
  | 'published';

export type U23GateState = 'ready' | 'approval_required' | 'attention_needed';

export interface U23QueueJobSummary {
  id: string;
  videoId: string;
  videoTitle: string;
  provider: string;
  target: string;
  status: U23QueueJobStatus;
  createdAt: number;
  scheduledAt: number;
  retryCount: number;
  errorMessage?: string;
}

export interface U23KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary' | 'error';
  progressPercent: number;
}

export interface U23FilterChip {
  id: U23FilterCategory;
  label: string;
  count: number;
}

export interface U23MobileJobCard {
  id: string;
  title: string;
  channelLabel: string;
  channelIcon: string;
  target: string;
  statusLabel: string;
  category: Exclude<U23FilterCategory, 'all'>;
  timeLabel: string;
  errorMessage?: string;
  retryCount: number;
}

export interface U23NavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly href: string;
  readonly active?: boolean;
}

export interface U23Content {
  locale: U23Locale;
  eyebrow: string;
  breadcrumbParent: string;
  breadcrumbCurrent: string;
  title: string;
  subtitle: string;
  syncedTimeLabel: string;
  channelCapacityLabel: string;
  scheduleLinkLabel: string;
  createVideoLinkLabel: string;
  backToDashboardLabel: string;
  gateState: U23GateState;
  gateBadge: string;
  gateTitle: string;
  gateDescription: string;
  gateActionLabel: string;
  failedAlertTitle: string;
  failedAlertDescription: string;
  failedAlertActionLabel: string;
  failedCount: number;
  queuedCount: number;
  inProgressCount: number;
  publishedCount: number;
  totalCount: number;
  successRateLabel: string;
  queueSectionTitle: string;
  queueSectionSubtitle: string;
  queueCountBadge: string;
  mobileSummaryTitle: string;
  mobileEmptyMessage: string;
  kpis: readonly U23KpiCard[];
  filterChips: readonly U23FilterChip[];
  recentJobs: readonly U23MobileJobCard[];
  brandName: string;
  brandShortName: string;
  brandSubtitle: string;
  studioNavigatorTitle: string;
  executiveStudioTitle: string;
  workspaceLabel: string;
  notificationsLabel: string;
  helpLabel: string;
  accountLabel: string;
  deskDarkNav: readonly U23NavItem[];
  deskLightNav: readonly U23NavItem[];
  mobDarkNav: readonly U23NavItem[];
  mobLightNav: readonly U23NavItem[];
}

export interface BuildU23ContentOptions {
  activeChannelCount: number;
  showApprovalBanner: boolean;
  nowMs: number;
  title?: string;
  subtitle?: string;
}

function toMs(timestamp: number): number {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 0;
  return timestamp > 1_000_000_000_000 ? timestamp : timestamp * 1000;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function formatDateTime(timestamp: number, locale: U23Locale): string {
  const ms = toMs(timestamp);
  if (ms === 0) return '—';
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.DateTimeFormat(dateLocale, {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

function formatSyncTime(nowMs: number, locale: U23Locale): string {
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.DateTimeFormat(dateLocale, {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(nowMs));
}

function resolveProviderLabel(provider: string, locale: U23Locale): string {
  const normalized = provider.trim().toLowerCase();
  if (normalized.includes('youtube')) return 'YouTube';
  if (normalized.includes('tiktok')) return 'TikTok';
  if (normalized.includes('instagram')) return 'Instagram';
  if (normalized.includes('facebook') || normalized.includes('meta')) return 'Facebook';
  if (normalized.includes('linkedin')) return 'LinkedIn';
  if (normalized.includes('whatsapp')) return 'WhatsApp';
  if (normalized.length === 0) {
    return locale === 'vi' ? 'Kênh mặc định' : 'Default Channel';
  }
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

function resolveProviderIcon(provider: string): string {
  const normalized = provider.trim().toLowerCase();
  if (normalized.includes('youtube')) return 'smart_display';
  if (normalized.includes('tiktok')) return 'video_library';
  if (normalized.includes('instagram')) return 'photo_camera';
  if (normalized.includes('facebook') || normalized.includes('meta')) return 'movie';
  if (normalized.includes('whatsapp')) return 'chat';
  return 'schedule_send';
}

function resolveStatusCategory(
  status: U23QueueJobStatus,
): Exclude<U23FilterCategory, 'all'> {
  if (status === 'live' || status === 'sent') return 'published';
  if (status === 'failed') return 'failed';
  if (status === 'uploading' || status === 'processing') return 'in-progress';
  return 'queued';
}

function resolveStatusLabel(status: U23QueueJobStatus, locale: U23Locale): string {
  if (locale === 'vi') {
    switch (status) {
      case 'pending':
        return 'Đang chờ';
      case 'scheduled':
        return 'Đã lên lịch';
      case 'uploading':
        return 'Đang tải lên';
      case 'processing':
        return 'Đang xử lý';
      case 'live':
        return 'Đã phát hành';
      case 'sent':
        return 'Đã gửi';
      case 'failed':
        return 'Thất bại';
      case 'pending_approval':
        return 'Cần phê duyệt';
    }
  }
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'scheduled':
      return 'Scheduled';
    case 'uploading':
      return 'Uploading';
    case 'processing':
      return 'Processing';
    case 'live':
      return 'Live';
    case 'sent':
      return 'Sent';
    case 'failed':
      return 'Failed';
    case 'pending_approval':
      return 'Approval Needed';
  }
}

interface U23QueueCounts {
  totalCount: number;
  queuedCount: number;
  inProgressCount: number;
  publishedCount: number;
  failedCount: number;
  pendingApprovalCount: number;
  effectiveChannelCount: number;
  completedCount: number;
  successRate: number;
  errorRate: number;
}

function summarizeQueueCounts(
  jobs: readonly U23QueueJobSummary[],
  activeChannelCount: number,
): U23QueueCounts {
  let queuedCount = 0;
  let inProgressCount = 0;
  let publishedCount = 0;
  let failedCount = 0;
  let pendingApprovalCount = 0;
  const distinctProviders = new Set<string>();

  for (const job of jobs) {
    if (job.provider.trim().length > 0) {
      distinctProviders.add(job.provider.trim().toLowerCase());
    }
    const category = resolveStatusCategory(job.status);
    if (category === 'queued') queuedCount += 1;
    if (category === 'in-progress') inProgressCount += 1;
    if (category === 'published') publishedCount += 1;
    if (category === 'failed') failedCount += 1;
    if (job.status === 'pending_approval') pendingApprovalCount += 1;
  }

  const totalCount = jobs.length;
  const effectiveChannelCount = Math.max(activeChannelCount, distinctProviders.size);
  const completedCount = publishedCount + failedCount;
  const successRate =
    completedCount > 0 ? clampPercent((publishedCount / completedCount) * 100) : 100;
  const errorRate =
    totalCount > 0 ? clampPercent((failedCount / totalCount) * 100) : 0;

  return {
    totalCount,
    queuedCount,
    inProgressCount,
    publishedCount,
    failedCount,
    pendingApprovalCount,
    effectiveChannelCount,
    completedCount,
    successRate,
    errorRate,
  };
}

const U23_GATE_COPY = {
  vi: {
    attentionBadge: (n: number) => `${n} MỤC CẦN XỬ LÝ`,
    attentionTitle: 'Có mục xuất bản cần kiểm tra và thử lại',
    attentionDesc: (n: number) =>
      `Hiện có ${n} mục gặp lỗi khi gửi lên kênh. Bạn có thể kiểm tra chi tiết và bấm Thử lại ngay trong bảng hàng đợi bên dưới.`,
    approvalBadge: 'CỔNG PHÊ DUYỆT ĐANG BẬT',
    approvalTitle: 'Cổng an toàn trước khi đăng đang được bảo vệ',
    approvalDesc:
      'Các lần đăng đầu tiên hoặc mục chờ duyệt cần bạn xác nhận trực tiếp trước khi hệ thống gửi tự động để tránh đăng nhầm.',
    readyBadge: 'SẴN SÀNG PHÂN PHỐI',
    readyTitle: 'Cổng kiểm tra an toàn xuất bản ổn định',
    readyDesc:
      'Tất cả mục đã lên lịch đang tuân thủ kiểm tra an toàn trước khi phân phối lên các kênh đã kết nối.',
  },
  en: {
    attentionBadge: (n: number) => `${n} ATTENTION NEEDED`,
    attentionTitle: 'Publish jobs require review and retry',
    attentionDesc: (n: number) =>
      `${n} job(s) failed during channel delivery. Inspect the reason and trigger Retry directly in the live queue below.`,
    approvalBadge: 'APPROVAL GATE ACTIVE',
    approvalTitle: 'Pre-publish approval safety gate active',
    approvalDesc:
      'First-time sends and pending items require your explicit confirmation before automated dispatch to prevent accidental posts.',
    readyBadge: 'DISTRIBUTION READY',
    readyTitle: 'Publishing safety gate is clear',
    readyDesc:
      'All scheduled items pass pre-publish safety checks before distribution across your connected channels.',
  },
} as const;

function buildGateCopy(
  locale: U23Locale,
  counts: U23QueueCounts,
  showApprovalBanner: boolean,
): { gateState: U23GateState; gateBadge: string; gateTitle: string; gateDescription: string } {
  const copy = U23_GATE_COPY[locale];
  if (counts.failedCount > 0) {
    return {
      gateState: 'attention_needed',
      gateBadge: copy.attentionBadge(counts.failedCount),
      gateTitle: copy.attentionTitle,
      gateDescription: copy.attentionDesc(counts.failedCount),
    };
  }
  if (counts.pendingApprovalCount > 0 || showApprovalBanner) {
    return {
      gateState: 'approval_required',
      gateBadge: copy.approvalBadge,
      gateTitle: copy.approvalTitle,
      gateDescription: copy.approvalDesc,
    };
  }
  return {
    gateState: 'ready',
    gateBadge: copy.readyBadge,
    gateTitle: copy.readyTitle,
    gateDescription: copy.readyDesc,
  };
}

const U23_KPI_COPY = {
  vi: {
    totalLabel: 'Tổng trong hàng đợi',
    queuedSuffix: 'đang chờ',
    inProgressSuffix: 'đang xử lý',
    channelsLabel: 'Kênh đã kết nối',
    channelsDelta: 'Đang hoạt động',
    channelsFootnote: 'Đa kênh tự động',
    successLabel: 'Tỷ lệ thành công',
    publishedSuffix: 'đã đăng',
    successFootnote: 'Trên tổng mục đã chạy',
    attentionLabel: 'Mục cần xử lý',
    failedSuffix: 'thất bại',
    pendingApprovalSuffix: 'chờ duyệt',
  },
  en: {
    totalLabel: 'Total in Queue',
    queuedSuffix: 'queued',
    inProgressSuffix: 'in progress',
    channelsLabel: 'Connected Channels',
    channelsDelta: 'Active',
    channelsFootnote: 'Omnichannel ready',
    successLabel: 'Delivery Success',
    publishedSuffix: 'published',
    successFootnote: 'Of completed jobs',
    attentionLabel: 'Needs Attention',
    failedSuffix: 'failed',
    pendingApprovalSuffix: 'pending approval',
  },
} as const;

function buildKpiCards(locale: U23Locale, counts: U23QueueCounts): U23KpiCard[] {
  const copy = U23_KPI_COPY[locale];
  const activeRatio =
    counts.totalCount > 0
      ? clampPercent(((counts.queuedCount + counts.inProgressCount) / counts.totalCount) * 100)
      : 0;
  return [
    {
      id: 'total-queued',
      label: copy.totalLabel,
      value: String(counts.totalCount),
      delta: `${counts.queuedCount} ${copy.queuedSuffix}`,
      footnote: `${counts.inProgressCount} ${copy.inProgressSuffix}`,
      icon: 'layers',
      accent: 'primary',
      progressPercent: activeRatio,
    },
    {
      id: 'active-channels',
      label: copy.channelsLabel,
      value: String(counts.effectiveChannelCount),
      delta: copy.channelsDelta,
      footnote: copy.channelsFootnote,
      icon: 'hub',
      accent: 'secondary',
      progressPercent: counts.effectiveChannelCount > 0 ? 100 : 0,
    },
    {
      id: 'delivery-success',
      label: copy.successLabel,
      value: counts.completedCount > 0 ? `${counts.successRate}%` : '—',
      delta: `${counts.publishedCount} ${copy.publishedSuffix}`,
      footnote: copy.successFootnote,
      icon: 'bolt',
      accent: 'tertiary',
      progressPercent: counts.completedCount > 0 ? counts.successRate : 0,
    },
    {
      id: 'attention-items',
      label: copy.attentionLabel,
      value: String(counts.failedCount + counts.pendingApprovalCount),
      delta: `${counts.failedCount} ${copy.failedSuffix}`,
      footnote: `${counts.pendingApprovalCount} ${copy.pendingApprovalSuffix}`,
      icon: 'error',
      accent: counts.failedCount > 0 ? 'error' : 'secondary',
      progressPercent: counts.errorRate,
    },
  ];
}

const U23_STATIC_COPY = {
  vi: {
    filterAll: 'Tất cả',
    filterQueued: 'Đang chờ',
    filterInProgress: 'Đang xử lý',
    filterFailed: 'Thất bại',
    filterPublished: 'Đã đăng',
    defaultTitle: 'Hàng đợi Xuất bản',
    defaultSubtitle:
      'Theo dõi, phê duyệt và quản lý các mục đăng video lên YouTube, TikTok, Instagram, Facebook và các kênh đã kết nối.',
    successRateDelivered: (rate: number) => `${rate}% thành công`,
    noCompletedRuns: 'Chưa có lượt hoàn tất',
    eyebrow: 'PHÂN PHỐI ĐA KÊNH',
    breadcrumbParent: 'Phân phối nội dung',
    breadcrumbCurrent: 'Hàng đợi xuất bản',
    syncedPrefix: 'Cập nhật',
    channelsReadySuffix: 'kênh sẵn sàng',
    scheduleLinkLabel: 'Lịch xuất bản',
    createVideoLinkLabel: 'Tạo video mới',
    backToDashboardLabel: 'Bảng điều khiển',
    gateActionLabel: 'Đi tới hàng đợi',
    failedAlertTitle: (n: number) => `${n} mục xuất bản không thành công`,
    failedAlertDescription:
      'Kiểm tra kết nối kênh hoặc bấm Thử lại trực tiếp trên từng mục trong bảng hàng đợi bên dưới.',
    failedAlertActionLabel: 'Xem mục lỗi',
    queueSectionTitle: 'Danh sách hàng đợi trực tiếp',
    queueSectionSubtitle:
      'Phê duyệt, thử lại, làm mới hoặc lên lịch phân phối trực tiếp từ dữ liệu thực của không gian làm việc.',
    queueCountSuffix: 'mục',
    mobileSummaryTitle: 'Tổng quan gần đây',
    mobileEmptyMessage: 'Chưa có mục nào trong bộ lọc này.',
    brandSubtitle: 'ĐIỀU PHỐI XUẤT BẢN',
    studioNavigatorTitle: 'Điều hướng Studio',
    executiveStudioTitle: 'SOPHIA STUDIO',
    workspaceLabel: 'Không gian làm việc',
    notificationsLabel: 'Thông báo',
    helpLabel: 'Trợ giúp',
    accountLabel: 'Tài khoản',
    deskDarkNav: [
      { id: 'overview', label: 'Tổng quan', icon: 'grid_view', href: '/dashboard' },
      { id: 'approval-center', label: 'Chiến dịch', icon: 'gavel', href: '/dashboard/campaigns' },
      { id: 'publishing-queue', label: 'Hàng đợi xuất bản', icon: 'send', href: '/dashboard/publish/queue', active: true },
      { id: 'payout-queue', label: 'Lịch xuất bản', icon: 'account_balance', href: '/dashboard/publish/schedule' },
      { id: 'handover-console', label: 'Video Studio', icon: 'terminal', href: '/dashboard/first-value' },
      { id: 'api-keys-byok', label: 'Khóa API & BYOK', icon: 'key', href: '/setup' },
      { id: 'audit-vault', label: 'Phân tích', icon: 'security', href: '/dashboard/youtube/analytics' },
      { id: 'settings', label: 'Cài đặt', icon: 'settings', href: '/dashboard/settings' },
    ] as readonly U23NavItem[],
    deskLightNav: [
      { id: 'overview', label: 'Tổng quan', icon: 'dashboard', href: '/dashboard' },
      { id: 'models', label: 'Video Studio', icon: 'neurology', href: '/dashboard/first-value' },
      { id: 'compute', label: 'Kịch bản', icon: 'memory', href: '/dashboard/youtube/scripts' },
      { id: 'content-calendar', label: 'Lịch nội dung', icon: 'calendar_month', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: 'Hàng đợi xuất bản', icon: 'queue', href: '/dashboard/publish/queue', active: true },
      { id: 'documentation', label: 'Cài đặt', icon: 'description', href: '/dashboard/settings' },
    ] as readonly U23NavItem[],
    mobDarkNav: [
      { id: 'home', label: 'Trang chủ', icon: 'home', href: '/dashboard' },
      { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/first-value' },
      { id: 'repurpose', label: 'Tái chế', icon: 'autorenew', href: '/dashboard/repurpose' },
      { id: 'publishing-calendar', label: 'Lịch', icon: 'calendar_month', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: 'Hàng đợi', icon: 'queue', href: '/dashboard/publish/queue', active: true },
      { id: 'research', label: 'Nghiên cứu', icon: 'science', href: '/dashboard/youtube/strategy' },
      { id: 'templates', label: 'Kịch bản', icon: 'grid_view', href: '/dashboard/youtube/scripts' },
      { id: 'profile', label: 'Hồ sơ', icon: 'account_circle', href: '/dashboard/settings' },
    ] as readonly U23NavItem[],
    mobLightNav: [
      { id: 'home', label: 'Trang chủ', icon: 'home', href: '/dashboard' },
      { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/first-value' },
      { id: 'research', label: 'Nghiên cứu', icon: 'search', href: '/dashboard/youtube/strategy' },
      { id: 'content', label: 'Nội dung', icon: 'grid_view', href: '/dashboard/youtube/scripts' },
      { id: 'strategy', label: 'Lịch', icon: 'trending_up', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: 'Xuất bản', icon: 'schedule_send', href: '/dashboard/publish/queue', active: true },
    ] as readonly U23NavItem[],
  },
  en: {
    filterAll: 'All',
    filterQueued: 'Queued',
    filterInProgress: 'In Progress',
    filterFailed: 'Failed',
    filterPublished: 'Published',
    defaultTitle: 'Publish Queue',
    defaultSubtitle:
      'Monitor, approve, and manage omnichannel video publish jobs across YouTube, TikTok, Instagram, Facebook, and connected channels.',
    successRateDelivered: (rate: number) => `${rate}% delivered`,
    noCompletedRuns: 'No completed runs',
    eyebrow: 'OMNICHANNEL DISTRIBUTION',
    breadcrumbParent: 'Content Distribution',
    breadcrumbCurrent: 'Publish Queue',
    syncedPrefix: 'Synced',
    channelsReadySuffix: 'channels ready',
    scheduleLinkLabel: 'Publish Schedule',
    createVideoLinkLabel: 'Create Video',
    backToDashboardLabel: 'Dashboard',
    gateActionLabel: 'Jump to Queue',
    failedAlertTitle: (n: number) => `${n} publish job(s) failed`,
    failedAlertDescription:
      'Check your channel connection or click Retry directly on the affected rows in the queue table below.',
    failedAlertActionLabel: 'Review Failed Jobs',
    queueSectionTitle: 'Live Distribution Queue',
    queueSectionSubtitle:
      'Approve, retry, refresh, or schedule distribution directly against your live workspace queue.',
    queueCountSuffix: 'jobs',
    mobileSummaryTitle: 'Recent Queue Activity',
    mobileEmptyMessage: 'No queue items match this filter.',
    brandSubtitle: 'FACTORY OS / CONSOLE',
    studioNavigatorTitle: 'Studio Navigator',
    executiveStudioTitle: 'EXECUTIVE STUDIO',
    workspaceLabel: 'Active Workspace',
    notificationsLabel: 'Notifications',
    helpLabel: 'Help',
    accountLabel: 'Account',
    deskDarkNav: [
      { id: 'overview', label: 'Overview / Dashboard', icon: 'grid_view', href: '/dashboard' },
      { id: 'approval-center', label: 'Campaigns', icon: 'gavel', href: '/dashboard/campaigns' },
      { id: 'publishing-queue', label: 'Publishing Queue', icon: 'send', href: '/dashboard/publish/queue', active: true },
      { id: 'payout-queue', label: 'Publish Schedule', icon: 'account_balance', href: '/dashboard/publish/schedule' },
      { id: 'handover-console', label: 'Video Studio', icon: 'terminal', href: '/dashboard/first-value' },
      { id: 'api-keys-byok', label: 'API Keys & BYOK', icon: 'key', href: '/setup' },
      { id: 'audit-vault', label: 'Analytics', icon: 'security', href: '/dashboard/youtube/analytics' },
      { id: 'settings', label: 'Settings', icon: 'settings', href: '/dashboard/settings' },
    ] as readonly U23NavItem[],
    deskLightNav: [
      { id: 'overview', label: 'Overview', icon: 'dashboard', href: '/dashboard' },
      { id: 'models', label: 'Video Studio', icon: 'neurology', href: '/dashboard/first-value' },
      { id: 'compute', label: 'Scripts', icon: 'memory', href: '/dashboard/youtube/scripts' },
      { id: 'content-calendar', label: 'Content Calendar', icon: 'calendar_month', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: 'Publishing Queue', icon: 'queue', href: '/dashboard/publish/queue', active: true },
      { id: 'documentation', label: 'Settings', icon: 'description', href: '/dashboard/settings' },
    ] as readonly U23NavItem[],
    mobDarkNav: [
      { id: 'home', label: 'Home', icon: 'home', href: '/dashboard' },
      { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/first-value' },
      { id: 'repurpose', label: 'Repurpose', icon: 'autorenew', href: '/dashboard/repurpose' },
      { id: 'publishing-calendar', label: 'Calendar', icon: 'calendar_month', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: 'Queue', icon: 'queue', href: '/dashboard/publish/queue', active: true },
      { id: 'research', label: 'Research', icon: 'science', href: '/dashboard/youtube/strategy' },
      { id: 'templates', label: 'Scripts', icon: 'grid_view', href: '/dashboard/youtube/scripts' },
      { id: 'profile', label: 'Profile', icon: 'account_circle', href: '/dashboard/settings' },
    ] as readonly U23NavItem[],
    mobLightNav: [
      { id: 'home', label: 'Home', icon: 'home', href: '/dashboard' },
      { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/first-value' },
      { id: 'research', label: 'Research', icon: 'search', href: '/dashboard/youtube/strategy' },
      { id: 'content', label: 'Content', icon: 'grid_view', href: '/dashboard/youtube/scripts' },
      { id: 'strategy', label: 'Schedule', icon: 'trending_up', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: 'Publish', icon: 'schedule_send', href: '/dashboard/publish/queue', active: true },
    ] as readonly U23NavItem[],
  },
} as const;

export function buildU23Content(
  locale: U23Locale,
  jobs: readonly U23QueueJobSummary[],
  options: BuildU23ContentOptions,
): U23Content {
  const copy = U23_STATIC_COPY[locale];
  const counts = summarizeQueueCounts(jobs, options.activeChannelCount);
  const gate = buildGateCopy(locale, counts, options.showApprovalBanner);
  const kpis = buildKpiCards(locale, counts);

  const filterChips: U23FilterChip[] = [
    { id: 'all', label: copy.filterAll, count: counts.totalCount },
    { id: 'queued', label: copy.filterQueued, count: counts.queuedCount },
    { id: 'in-progress', label: copy.filterInProgress, count: counts.inProgressCount },
    { id: 'failed', label: copy.filterFailed, count: counts.failedCount },
    { id: 'published', label: copy.filterPublished, count: counts.publishedCount },
  ];

  const recentJobs: U23MobileJobCard[] = jobs.slice(0, 6).map((job) => ({
    id: job.id,
    title: job.videoTitle || job.target,
    channelLabel: resolveProviderLabel(job.provider, locale),
    channelIcon: resolveProviderIcon(job.provider),
    target: job.target,
    statusLabel: resolveStatusLabel(job.status, locale),
    category: resolveStatusCategory(job.status),
    timeLabel: formatDateTime(job.scheduledAt || job.createdAt, locale),
    errorMessage: job.errorMessage,
    retryCount: job.retryCount,
  }));

  const syncedTime = formatSyncTime(options.nowMs, locale);
  const successRateLabel =
    counts.completedCount > 0
      ? copy.successRateDelivered(counts.successRate)
      : copy.noCompletedRuns;

  return {
    locale,
    eyebrow: copy.eyebrow,
    breadcrumbParent: copy.breadcrumbParent,
    breadcrumbCurrent: copy.breadcrumbCurrent,
    title: options.title || copy.defaultTitle,
    subtitle: options.subtitle || copy.defaultSubtitle,
    syncedTimeLabel: `${copy.syncedPrefix} ${syncedTime}`,
    channelCapacityLabel: `${counts.effectiveChannelCount} ${copy.channelsReadySuffix}`,
    scheduleLinkLabel: copy.scheduleLinkLabel,
    createVideoLinkLabel: copy.createVideoLinkLabel,
    backToDashboardLabel: copy.backToDashboardLabel,
    ...gate,
    gateActionLabel: copy.gateActionLabel,
    failedAlertTitle: copy.failedAlertTitle(counts.failedCount),
    failedAlertDescription: copy.failedAlertDescription,
    failedAlertActionLabel: copy.failedAlertActionLabel,
    failedCount: counts.failedCount,
    queuedCount: counts.queuedCount,
    inProgressCount: counts.inProgressCount,
    publishedCount: counts.publishedCount,
    totalCount: counts.totalCount,
    successRateLabel,
    queueSectionTitle: copy.queueSectionTitle,
    queueSectionSubtitle: copy.queueSectionSubtitle,
    queueCountBadge: `${counts.totalCount} ${copy.queueCountSuffix}`,
    mobileSummaryTitle: copy.mobileSummaryTitle,
    mobileEmptyMessage: copy.mobileEmptyMessage,
    kpis,
    filterChips,
    recentJobs,
    brandName: 'Sophia AI',
    brandShortName: 'SOPHIA',
    brandSubtitle: copy.brandSubtitle,
    studioNavigatorTitle: copy.studioNavigatorTitle,
    executiveStudioTitle: copy.executiveStudioTitle,
    workspaceLabel: copy.workspaceLabel,
    notificationsLabel: copy.notificationsLabel,
    helpLabel: copy.helpLabel,
    accountLabel: copy.accountLabel,
    deskDarkNav: copy.deskDarkNav,
    deskLightNav: copy.deskLightNav,
    mobDarkNav: copy.mobDarkNav,
    mobLightNav: copy.mobLightNav,
  };
}
