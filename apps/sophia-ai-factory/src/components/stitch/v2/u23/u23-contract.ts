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

function buildGateCopy(
  isVi: boolean,
  counts: U23QueueCounts,
  showApprovalBanner: boolean,
): { gateState: U23GateState; gateBadge: string; gateTitle: string; gateDescription: string } {
  if (counts.failedCount > 0) {
    return {
      gateState: 'attention_needed',
      gateBadge: isVi
        ? `${counts.failedCount} MỤC CẦN XỬ LÝ`
        : `${counts.failedCount} ATTENTION NEEDED`,
      gateTitle: isVi
        ? 'Có mục xuất bản cần kiểm tra và thử lại'
        : 'Publish jobs require review and retry',
      gateDescription: isVi
        ? `Hiện có ${counts.failedCount} mục gặp lỗi khi gửi lên kênh. Bạn có thể kiểm tra chi tiết và bấm Thử lại ngay trong bảng hàng đợi bên dưới.`
        : `${counts.failedCount} job(s) failed during channel delivery. Inspect the reason and trigger Retry directly in the live queue below.`,
    };
  }
  if (counts.pendingApprovalCount > 0 || showApprovalBanner) {
    return {
      gateState: 'approval_required',
      gateBadge: isVi ? 'CỔNG PHÊ DUYỆT ĐANG BẬT' : 'APPROVAL GATE ACTIVE',
      gateTitle: isVi
        ? 'Cổng an toàn trước khi đăng đang được bảo vệ'
        : 'Pre-publish approval safety gate active',
      gateDescription: isVi
        ? 'Các lần đăng đầu tiên hoặc mục chờ duyệt cần bạn xác nhận trực tiếp trước khi hệ thống gửi tự động để tránh đăng nhầm.'
        : 'First-time sends and pending items require your explicit confirmation before automated dispatch to prevent accidental posts.',
    };
  }
  return {
    gateState: 'ready',
    gateBadge: isVi ? 'SẴN SÀNG PHÂN PHỐI' : 'DISTRIBUTION READY',
    gateTitle: isVi
      ? 'Cổng kiểm tra an toàn xuất bản ổn định'
      : 'Publishing safety gate is clear',
    gateDescription: isVi
      ? 'Tất cả mục đã lên lịch đang tuân thủ kiểm tra an toàn trước khi phân phối lên các kênh đã kết nối.'
      : 'All scheduled items pass pre-publish safety checks before distribution across your connected channels.',
  };
}

function buildKpiCards(isVi: boolean, counts: U23QueueCounts): U23KpiCard[] {
  const activeRatio =
    counts.totalCount > 0
      ? clampPercent(((counts.queuedCount + counts.inProgressCount) / counts.totalCount) * 100)
      : 0;
  return [
    {
      id: 'total-queued',
      label: isVi ? 'Tổng trong hàng đợi' : 'Total in Queue',
      value: String(counts.totalCount),
      delta: isVi ? `${counts.queuedCount} đang chờ` : `${counts.queuedCount} queued`,
      footnote: isVi ? `${counts.inProgressCount} đang xử lý` : `${counts.inProgressCount} in progress`,
      icon: 'layers',
      accent: 'primary',
      progressPercent: activeRatio,
    },
    {
      id: 'active-channels',
      label: isVi ? 'Kênh đã kết nối' : 'Connected Channels',
      value: String(counts.effectiveChannelCount),
      delta: isVi ? 'Đang hoạt động' : 'Active',
      footnote: isVi ? 'Đa kênh tự động' : 'Omnichannel ready',
      icon: 'hub',
      accent: 'secondary',
      progressPercent: counts.effectiveChannelCount > 0 ? 100 : 0,
    },
    {
      id: 'delivery-success',
      label: isVi ? 'Tỷ lệ thành công' : 'Delivery Success',
      value: counts.completedCount > 0 ? `${counts.successRate}%` : '—',
      delta: isVi ? `${counts.publishedCount} đã đăng` : `${counts.publishedCount} published`,
      footnote: isVi ? 'Trên tổng mục đã chạy' : 'Of completed jobs',
      icon: 'bolt',
      accent: 'tertiary',
      progressPercent: counts.completedCount > 0 ? counts.successRate : 0,
    },
    {
      id: 'attention-items',
      label: isVi ? 'Mục cần xử lý' : 'Needs Attention',
      value: String(counts.failedCount + counts.pendingApprovalCount),
      delta: isVi ? `${counts.failedCount} thất bại` : `${counts.failedCount} failed`,
      footnote: isVi
        ? `${counts.pendingApprovalCount} chờ duyệt`
        : `${counts.pendingApprovalCount} pending approval`,
      icon: 'error',
      accent: counts.failedCount > 0 ? 'error' : 'secondary',
      progressPercent: counts.errorRate,
    },
  ];
}

export function buildU23Content(
  locale: U23Locale,
  jobs: readonly U23QueueJobSummary[],
  options: BuildU23ContentOptions,
): U23Content {
  const isVi = locale === 'vi';
  const counts = summarizeQueueCounts(jobs, options.activeChannelCount);
  const gate = buildGateCopy(isVi, counts, options.showApprovalBanner);
  const kpis = buildKpiCards(isVi, counts);

  const filterChips: U23FilterChip[] = [
    { id: 'all', label: isVi ? 'Tất cả' : 'All', count: counts.totalCount },
    { id: 'queued', label: isVi ? 'Đang chờ' : 'Queued', count: counts.queuedCount },
    { id: 'in-progress', label: isVi ? 'Đang xử lý' : 'In Progress', count: counts.inProgressCount },
    { id: 'failed', label: isVi ? 'Thất bại' : 'Failed', count: counts.failedCount },
    { id: 'published', label: isVi ? 'Đã đăng' : 'Published', count: counts.publishedCount },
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
  const defaultTitle = isVi ? 'Hàng đợi Xuất bản' : 'Publish Queue';
  const defaultSubtitle = isVi
    ? 'Theo dõi, phê duyệt và quản lý các mục đăng video lên YouTube, TikTok, Instagram, Facebook và các kênh đã kết nối.'
    : 'Monitor, approve, and manage omnichannel video publish jobs across YouTube, TikTok, Instagram, Facebook, and connected channels.';
  const successRateLabel =
    counts.completedCount > 0
      ? isVi
        ? `${counts.successRate}% thành công`
        : `${counts.successRate}% delivered`
      : isVi
        ? 'Chưa có lượt hoàn tất'
        : 'No completed runs';

  return {
    locale,
    eyebrow: isVi ? 'PHÂN PHỐI ĐA KÊNH' : 'OMNICHANNEL DISTRIBUTION',
    breadcrumbParent: isVi ? 'Phân phối nội dung' : 'Content Distribution',
    breadcrumbCurrent: isVi ? 'Hàng đợi xuất bản' : 'Publish Queue',
    title: options.title || defaultTitle,
    subtitle: options.subtitle || defaultSubtitle,
    syncedTimeLabel: isVi ? `Cập nhật ${syncedTime}` : `Synced ${syncedTime}`,
    channelCapacityLabel: isVi
      ? `${counts.effectiveChannelCount} kênh sẵn sàng`
      : `${counts.effectiveChannelCount} channels ready`,
    scheduleLinkLabel: isVi ? 'Lịch xuất bản' : 'Publish Schedule',
    createVideoLinkLabel: isVi ? 'Tạo video mới' : 'Create Video',
    backToDashboardLabel: isVi ? 'Bảng điều khiển' : 'Dashboard',
    ...gate,
    gateActionLabel: isVi ? 'Đi tới hàng đợi' : 'Jump to Queue',
    failedAlertTitle: isVi
      ? `${counts.failedCount} mục xuất bản không thành công`
      : `${counts.failedCount} publish job(s) failed`,
    failedAlertDescription: isVi
      ? 'Kiểm tra kết nối kênh hoặc bấm Thử lại trực tiếp trên từng mục trong bảng hàng đợi bên dưới.'
      : 'Check your channel connection or click Retry directly on the affected rows in the queue table below.',
    failedAlertActionLabel: isVi ? 'Xem mục lỗi' : 'Review Failed Jobs',
    failedCount: counts.failedCount,
    queuedCount: counts.queuedCount,
    inProgressCount: counts.inProgressCount,
    publishedCount: counts.publishedCount,
    totalCount: counts.totalCount,
    successRateLabel,
    queueSectionTitle: isVi ? 'Danh sách hàng đợi trực tiếp' : 'Live Distribution Queue',
    queueSectionSubtitle: isVi
      ? 'Phê duyệt, thử lại, làm mới hoặc lên lịch phân phối trực tiếp từ dữ liệu thực của không gian làm việc.'
      : 'Approve, retry, refresh, or schedule distribution directly against your live workspace queue.',
    queueCountBadge: isVi ? `${counts.totalCount} mục` : `${counts.totalCount} jobs`,
    mobileSummaryTitle: isVi ? 'Tổng quan gần đây' : 'Recent Queue Activity',
    mobileEmptyMessage: isVi
      ? 'Chưa có mục nào trong bộ lọc này.'
      : 'No queue items match this filter.',
    kpis,
    filterChips,
    recentJobs,
    brandName: 'Sophia AI',
    brandShortName: 'SOPHIA',
    brandSubtitle: isVi ? 'ĐIỀU PHỐI XUẤT BẢN' : 'FACTORY OS / CONSOLE',
    studioNavigatorTitle: isVi ? 'Điều hướng Studio' : 'Studio Navigator',
    executiveStudioTitle: isVi ? 'SOPHIA STUDIO' : 'EXECUTIVE STUDIO',
    workspaceLabel: isVi ? 'Không gian làm việc' : 'Active Workspace',
    notificationsLabel: isVi ? 'Thông báo' : 'Notifications',
    helpLabel: isVi ? 'Trợ giúp' : 'Help',
    accountLabel: isVi ? 'Tài khoản' : 'Account',
    deskDarkNav: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview / Dashboard', icon: 'grid_view', href: '/dashboard' },
      { id: 'approval-center', label: isVi ? 'Chiến dịch' : 'Campaigns', icon: 'gavel', href: '/dashboard/campaigns' },
      { id: 'publishing-queue', label: isVi ? 'Hàng đợi xuất bản' : 'Publishing Queue', icon: 'send', href: '/dashboard/publish/queue', active: true },
      { id: 'payout-queue', label: isVi ? 'Lịch xuất bản' : 'Publish Schedule', icon: 'account_balance', href: '/dashboard/publish/schedule' },
      { id: 'handover-console', label: isVi ? 'Video Studio' : 'Video Studio', icon: 'terminal', href: '/dashboard/video-studio' },
      { id: 'api-keys-byok', label: isVi ? 'Khóa API & BYOK' : 'API Keys & BYOK', icon: 'key', href: '/dashboard/setup' },
      { id: 'audit-vault', label: isVi ? 'Phân tích' : 'Analytics', icon: 'security', href: '/dashboard/youtube/analytics' },
      { id: 'settings', label: isVi ? 'Cài đặt' : 'Settings', icon: 'settings', href: '/dashboard/settings' },
    ],
    deskLightNav: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', icon: 'dashboard', href: '/dashboard' },
      { id: 'models', label: isVi ? 'Video Studio' : 'Video Studio', icon: 'neurology', href: '/dashboard/video-studio' },
      { id: 'compute', label: isVi ? 'Kịch bản' : 'Scripts', icon: 'memory', href: '/dashboard/youtube/scripts' },
      { id: 'content-calendar', label: isVi ? 'Lịch nội dung' : 'Content Calendar', icon: 'calendar_month', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: isVi ? 'Hàng đợi xuất bản' : 'Publishing Queue', icon: 'queue', href: '/dashboard/publish/queue', active: true },
      { id: 'documentation', label: isVi ? 'Cài đặt' : 'Settings', icon: 'description', href: '/dashboard/settings' },
    ],
    mobDarkNav: [
      { id: 'home', label: isVi ? 'Trang chủ' : 'Home', icon: 'home', href: '/dashboard' },
      { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/video-studio' },
      { id: 'repurpose', label: isVi ? 'Tái chế' : 'Repurpose', icon: 'autorenew', href: '/dashboard/repurpose' },
      { id: 'publishing-calendar', label: isVi ? 'Lịch' : 'Calendar', icon: 'calendar_month', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: isVi ? 'Hàng đợi' : 'Queue', icon: 'queue', href: '/dashboard/publish/queue', active: true },
      { id: 'research', label: isVi ? 'Nghiên cứu' : 'Research', icon: 'science', href: '/dashboard/youtube/research' },
      { id: 'templates', label: isVi ? 'Kịch bản' : 'Scripts', icon: 'grid_view', href: '/dashboard/youtube/scripts' },
      { id: 'profile', label: isVi ? 'Hồ sơ' : 'Profile', icon: 'account_circle', href: '/dashboard/settings' },
    ],
    mobLightNav: [
      { id: 'home', label: isVi ? 'Trang chủ' : 'Home', icon: 'home', href: '/dashboard' },
      { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/video-studio' },
      { id: 'research', label: isVi ? 'Nghiên cứu' : 'Research', icon: 'search', href: '/dashboard/youtube/research' },
      { id: 'content', label: isVi ? 'Nội dung' : 'Content', icon: 'grid_view', href: '/dashboard/youtube/scripts' },
      { id: 'strategy', label: isVi ? 'Lịch' : 'Schedule', icon: 'trending_up', href: '/dashboard/publish/schedule' },
      { id: 'publishing-queue', label: isVi ? 'Xuất bản' : 'Publish', icon: 'schedule_send', href: '/dashboard/publish/queue', active: true },
    ],
  };
}
