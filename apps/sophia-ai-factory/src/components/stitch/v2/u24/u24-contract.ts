import type {
  ChannelCardData,
  ChannelHealthStatus,
} from '@/components/social-publisher/channel-credentials-grid';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';

export type U24Locale = 'vi' | 'en';

export interface U24DraftSummary {
  id: string;
  platform: SocialPlatform;
  title: string;
  status: string;
  createdAt: number;
  scheduledFor?: number;
}

export interface U24KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'secondary' | 'tertiary' | 'error';
  progressPercent: number;
}

export interface U24ChannelSummary {
  id: string;
  platform: SocialPlatform;
  platformLabel: string;
  channelName: string;
  connected: boolean;
  status: ChannelHealthStatus;
  statusLabel: string;
  statusTone: 'secondary' | 'tertiary' | 'error' | 'neutral';
  quotaLabel: string;
  expiryLabel: string;
  icon: string;
  killSwitchActive: boolean;
}

export interface U24DraftRow {
  id: string;
  createdAtLabel: string;
  platformLabel: string;
  title: string;
  statusLabel: string;
  scheduleLabel: string;
}

export interface U24Content {
  locale: U24Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  backToDashboardLabel: string;
  scheduleLinkLabel: string;
  meshBannerTitle: string;
  meshBannerDescription: string;
  meshBannerBadge: string;
  quotaMetricLabel: string;
  quotaMetricValue: string;
  draftMetricLabel: string;
  draftMetricValue: string;
  channelsSectionTitle: string;
  channelsSectionSubtitle: string;
  cockpitSectionTitle: string;
  cockpitSectionSubtitle: string;
  cockpitCountLabel: string;
  draftsSectionTitle: string;
  draftsSectionSubtitle: string;
  draftsEmptyLabel: string;
  tableHeaders: {
    createdAt: string;
    platform: string;
    title: string;
    schedule: string;
    status: string;
  };
  fieldLabels: {
    connectionStatus: string;
    dailyQuota: string;
    tokenExpiry: string;
    safetyMode: string;
    safetyPaused: string;
    safetyNormal: string;
  };
  kpis: readonly U24KpiCard[];
  channels: readonly U24ChannelSummary[];
  draftRows: readonly U24DraftRow[];
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function formatPlatformLabel(platform: SocialPlatform): string {
  switch (platform) {
    case 'YOUTUBE_SHORTS':
      return 'YouTube Shorts';
    case 'TIKTOK_V2':
      return 'TikTok';
    case 'INSTAGRAM_REELS':
      return 'Instagram Reels';
  }
}

function resolvePlatformIcon(platform: SocialPlatform): string {
  switch (platform) {
    case 'YOUTUBE_SHORTS':
      return 'smart_display';
    case 'TIKTOK_V2':
      return 'video_library';
    case 'INSTAGRAM_REELS':
      return 'photo_camera';
  }
}

function formatDateTime(unixMs: number, locale: U24Locale): string {
  if (!Number.isFinite(unixMs) || unixMs <= 0) return '—';
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const timeZone = locale === 'vi' ? 'Asia/Ho_Chi_Minh' : 'UTC';
  return new Intl.DateTimeFormat(dateLocale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(unixMs));
}

function formatDateOnly(unixMs: number, locale: U24Locale): string {
  if (!Number.isFinite(unixMs) || unixMs <= 0) return '—';
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const timeZone = locale === 'vi' ? 'Asia/Ho_Chi_Minh' : 'UTC';
  return new Intl.DateTimeFormat(dateLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone,
  }).format(new Date(unixMs));
}

function resolveStatusMeta(
  status: ChannelHealthStatus,
  isVi: boolean
): { label: string; tone: 'secondary' | 'tertiary' | 'error' | 'neutral' } {
  switch (status) {
    case 'HEALTHY':
      return { label: isVi ? 'Đang hoạt động' : 'Connected', tone: 'secondary' };
    case 'EXPIRING_SOON':
      return { label: isVi ? 'Sắp hết hạn' : 'Expiring Soon', tone: 'tertiary' };
    case 'KILL_SWITCH_ACTIVE':
      return { label: isVi ? 'Đang tạm dừng' : 'Paused', tone: 'error' };
    case 'DISCONNECTED':
    default:
      return { label: isVi ? 'Chưa kết nối' : 'Not Connected', tone: 'neutral' };
  }
}

function buildChannelSummaries(
  locale: U24Locale,
  channels: readonly ChannelCardData[]
): U24ChannelSummary[] {
  const isVi = locale === 'vi';
  return channels.map((channel) => {
    const statusMeta = resolveStatusMeta(channel.status, isVi);
    const expiryLabel = channel.connected
      ? formatDateOnly(channel.tokenExpiresAt, locale)
      : isVi ? 'Chưa liên kết' : 'Not linked';
    return {
      id: channel.channelId,
      platform: channel.platform,
      platformLabel: formatPlatformLabel(channel.platform),
      channelName: channel.channelName,
      connected: channel.connected,
      status: channel.status,
      statusLabel: statusMeta.label,
      statusTone: statusMeta.tone,
      quotaLabel: `${channel.dailyPostsUsed} / ${channel.dailyPostsMax}`,
      expiryLabel,
      icon: resolvePlatformIcon(channel.platform),
      killSwitchActive: channel.killSwitchActive,
    };
  });
}

function buildDraftRows(
  locale: U24Locale,
  drafts: readonly U24DraftSummary[]
): U24DraftRow[] {
  const isVi = locale === 'vi';
  return drafts.slice(0, 8).map((draft) => ({
    id: draft.id,
    createdAtLabel: formatDateTime(draft.createdAt, locale),
    platformLabel: formatPlatformLabel(draft.platform),
    title: draft.title.trim() || (isVi ? 'Bản nháp chưa đặt tiêu đề' : 'Untitled draft'),
    statusLabel: isVi ? 'Chờ duyệt' : 'Draft',
    scheduleLabel: draft.scheduledFor
      ? formatDateTime(draft.scheduledFor, locale)
      : isVi ? 'Đăng ngay khi duyệt' : 'Publish on approval',
  }));
}

interface U24StaticCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  scheduleLinkLabel: string;
  meshBannerBadge: string;
  quotaMetricLabel: string;
  draftMetricLabel: string;
  channelsSectionTitle: string;
  channelsSectionSubtitle: string;
  cockpitSectionTitle: string;
  cockpitSectionSubtitle: string;
  draftsSectionTitle: string;
  draftsSectionSubtitle: string;
  draftsEmptyLabel: string;
  tableHeaders: U24Content['tableHeaders'];
  fieldLabels: U24Content['fieldLabels'];
}

const STATIC_COPY: Record<U24Locale, U24StaticCopy> = {
  vi: {
    eyebrow: 'PHÂN PHỐI ĐA KÊNH',
    title: 'Đăng bài đa kênh',
    subtitle:
      'Quản lý kết nối mạng xã hội, theo dõi hạn mức đăng mỗi ngày và duyệt bản nháp xuất bản video.',
    backToDashboardLabel: 'Bảng điều khiển',
    scheduleLinkLabel: 'Lịch xuất bản',
    meshBannerBadge: 'Đồng bộ trực tiếp',
    quotaMetricLabel: 'Hạn mức hôm nay',
    draftMetricLabel: 'Bản nháp chờ duyệt',
    channelsSectionTitle: 'Trạng thái các kênh phân phối',
    channelsSectionSubtitle:
      'Theo dõi tình trạng kết nối và hạn mức đăng bài trong ngày của từng nền tảng',
    cockpitSectionTitle: 'Bảng điều khiển đăng bài & bản nháp',
    cockpitSectionSubtitle:
      'Tạo bài đăng mới, bật tắt tạm dừng an toàn cho từng kênh và duyệt bản nháp chờ xuất bản.',
    draftsSectionTitle: 'Danh sách bản nháp gần đây',
    draftsSectionSubtitle:
      'Hiển thị các bản nháp video đang chờ duyệt trong không gian làm việc của bạn.',
    draftsEmptyLabel: 'Hiện chưa có bản nháp nào đang chờ duyệt.',
    tableHeaders: {
      createdAt: 'Thời gian tạo',
      platform: 'Nền tảng',
      title: 'Tiêu đề video',
      schedule: 'Lịch phát hành',
      status: 'Trạng thái',
    },
    fieldLabels: {
      connectionStatus: 'Tình trạng kết nối',
      dailyQuota: 'Bài đăng hôm nay',
      tokenExpiry: 'Hạn kết nối',
      safetyMode: 'Chế độ an toàn',
      safetyPaused: 'Đang tạm dừng',
      safetyNormal: 'Bình thường',
    },
  },
  en: {
    eyebrow: 'DISTRIBUTION CHANNELS',
    title: 'Social Publisher',
    subtitle:
      'Manage social channel connections, monitor daily publishing limits, and review video drafts.',
    backToDashboardLabel: 'Dashboard',
    scheduleLinkLabel: 'Publish Schedule',
    meshBannerBadge: 'Live Sync',
    quotaMetricLabel: 'Daily Quota Used',
    draftMetricLabel: 'Draft Queue',
    channelsSectionTitle: 'Connected Distribution Channels',
    channelsSectionSubtitle:
      'Track connection health and daily posting capacity per platform',
    cockpitSectionTitle: 'Publishing Controls & Drafts',
    cockpitSectionSubtitle:
      'Compose posts, toggle per-channel safety pauses, and approve queued drafts.',
    draftsSectionTitle: 'Recent Draft Queue',
    draftsSectionSubtitle:
      'Showing video drafts awaiting approval in your workspace.',
    draftsEmptyLabel: 'There are currently no pending drafts awaiting approval.',
    tableHeaders: {
      createdAt: 'Created',
      platform: 'Platform',
      title: 'Video Title',
      schedule: 'Schedule',
      status: 'Status',
    },
    fieldLabels: {
      connectionStatus: 'Connection',
      dailyQuota: 'Daily Posts',
      tokenExpiry: 'Renewal Date',
      safetyMode: 'Safety Pause',
      safetyPaused: 'Paused',
      safetyNormal: 'Normal',
    },
  },
};

function buildAttentionKpi(
  isVi: boolean,
  totalChannels: number,
  expiringCount: number,
  pausedCount: number
): U24KpiCard {
  const attentionCount = expiringCount + pausedCount;
  const hasAttention = attentionCount > 0;
  const deltaVi = hasAttention ? 'Cần kiểm tra' : 'Ổn định';
  const deltaEn = hasAttention ? 'Action needed' : 'All clear';
  const footnoteVi = hasAttention
    ? `${expiringCount} sắp hết hạn, ${pausedCount} đang tạm dừng`
    : 'Không có cảnh báo kết nối';
  const footnoteEn = hasAttention
    ? `${expiringCount} expiring soon, ${pausedCount} paused`
    : 'No connection warnings';

  return {
    id: 'attention-channels',
    label: isVi ? 'Cần chú ý' : 'Needs Attention',
    value: String(attentionCount),
    delta: isVi ? deltaVi : deltaEn,
    footnote: isVi ? footnoteVi : footnoteEn,
    icon: 'warning',
    accent: hasAttention ? 'tertiary' : 'secondary',
    progressPercent:
      totalChannels > 0 ? clampPercent((attentionCount / totalChannels) * 100) : 0,
  };
}

function buildActiveChannelKpi(
  isVi: boolean,
  totalChannels: number,
  healthyCount: number
): U24KpiCard {
  const hasHealthy = healthyCount > 0;
  const deltaVi = hasHealthy ? 'Sẵn sàng đăng' : 'Chưa có kênh bật';
  const deltaEn = hasHealthy ? 'Ready to publish' : 'None connected';
  return {
    id: 'active-channels',
    label: isVi ? 'Đang hoạt động' : 'Active Connected',
    value: String(healthyCount),
    delta: isVi ? deltaVi : deltaEn,
    footnote: isVi
      ? `${healthyCount}/${totalChannels} kênh sẵn sàng phân phối`
      : `${healthyCount}/${totalChannels} channels ready`,
    icon: 'check_circle',
    accent: 'secondary',
    progressPercent:
      totalChannels > 0 ? clampPercent((healthyCount / totalChannels) * 100) : 0,
  };
}

function buildPendingDraftsKpi(isVi: boolean, draftsCount: number): U24KpiCard {
  const hasDrafts = draftsCount > 0;
  const deltaVi = hasDrafts ? 'Đang chờ xử lý' : 'Trống';
  const deltaEn = hasDrafts ? 'Awaiting review' : 'Empty';
  return {
    id: 'pending-drafts',
    label: isVi ? 'Bản nháp chờ duyệt' : 'Pending Drafts',
    value: String(draftsCount),
    delta: isVi ? deltaVi : deltaEn,
    footnote: isVi
      ? 'Duyệt bản nháp ngay trong bảng điều khiển bên dưới'
      : 'Review and approve drafts directly below',
    icon: 'drafts',
    accent: hasDrafts ? 'primary' : 'secondary',
    progressPercent: clampPercent((draftsCount / 20) * 100),
  };
}

function buildU24Kpis(
  locale: U24Locale,
  channels: readonly ChannelCardData[],
  drafts: readonly U24DraftSummary[]
): U24KpiCard[] {
  const isVi = locale === 'vi';
  const totalChannels = channels.length;
  const healthyCount = channels.filter((c) => c.status === 'HEALTHY').length;
  const expiringCount = channels.filter((c) => c.status === 'EXPIRING_SOON').length;
  const pausedCount = channels.filter((c) => c.status === 'KILL_SWITCH_ACTIVE').length;

  return [
    {
      id: 'total-channels',
      label: isVi ? 'Tổng số kênh' : 'Total Channels',
      value: String(totalChannels),
      delta: isVi ? 'Nền tảng hỗ trợ' : 'Supported platforms',
      footnote: isVi
        ? 'YouTube Shorts, TikTok và Instagram Reels'
        : 'YouTube Shorts, TikTok, and Instagram Reels',
      icon: 'hub',
      accent: 'primary',
      progressPercent: 100,
    },
    buildActiveChannelKpi(isVi, totalChannels, healthyCount),
    buildAttentionKpi(isVi, totalChannels, expiringCount, pausedCount),
    buildPendingDraftsKpi(isVi, drafts.length),
  ];
}

function buildDynamicBannerCopy(
  locale: U24Locale,
  connectedCount: number
): Pick<U24Content, 'statusLabel' | 'meshBannerTitle' | 'meshBannerDescription'> {
  const hasConnected = connectedCount > 0;
  if (locale === 'vi') {
    return {
      statusLabel: hasConnected
        ? `${connectedCount} kênh đã kết nối`
        : 'Chưa liên kết kênh',
      meshBannerTitle: hasConnected
        ? 'Hệ thống phân phối sẵn sàng'
        : 'Bắt đầu kết nối kênh phân phối',
      meshBannerDescription: hasConnected
        ? 'Mọi lệnh đăng bài và nút tạm dừng an toàn đều được đồng bộ trực tiếp theo tài khoản của bạn.'
        : 'Liên kết ít nhất một kênh mạng xã hội để gửi video trực tiếp và quản lý bản nháp.',
    };
  }
  return {
    statusLabel: hasConnected
      ? `${connectedCount} channels connected`
      : 'No channels linked',
    meshBannerTitle: hasConnected
      ? 'Distribution Channels Ready'
      : 'Connect Your Distribution Channels',
    meshBannerDescription: hasConnected
      ? 'Publishing actions and channel safety pauses sync directly with your workspace.'
      : 'Link at least one social channel to prepare video posts and manage drafts.',
  };
}

export function buildU24Content(
  locale: U24Locale,
  channels: readonly ChannelCardData[],
  drafts: readonly U24DraftSummary[]
): U24Content {
  const isVi = locale === 'vi';
  const copy = STATIC_COPY[locale];
  const connectedCount = channels.filter((c) => c.connected).length;
  const totalUsed = channels.reduce((sum, c) => sum + c.dailyPostsUsed, 0);
  const totalMax = channels.reduce((sum, c) => sum + c.dailyPostsMax, 0);

  return {
    locale,
    ...copy,
    ...buildDynamicBannerCopy(locale, connectedCount),
    quotaMetricValue: `${totalUsed} / ${totalMax}`,
    draftMetricValue: isVi ? `${drafts.length} bản nháp` : `${drafts.length} drafts`,
    cockpitCountLabel: isVi ? `${channels.length} nền tảng` : `${channels.length} platforms`,
    kpis: buildU24Kpis(locale, channels, drafts),
    channels: buildChannelSummaries(locale, channels),
    draftRows: buildDraftRows(locale, drafts),
  };
}
