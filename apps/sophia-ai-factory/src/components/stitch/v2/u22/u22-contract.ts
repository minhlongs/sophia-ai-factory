export type U22Locale = 'vi' | 'en';

export interface U22ScheduledJobSummary {
  id: string;
  provider: string;
  target: string;
  caption: string | null;
  scheduledAt: number;
  retryCount: number;
}

export interface U22KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'tertiary' | 'secondary';
  progressPercent: number;
}

export interface U22ChannelLane {
  id: string;
  provider: string;
  label: string;
  count: number;
  nextReleaseLabel: string;
  statusLabel: string;
  icon: string;
  accent: 'primary' | 'tertiary' | 'secondary';
  jobs: ReadonlyArray<{
    id: string;
    target: string;
    caption: string;
    scheduledLabel: string;
    retryCount: number;
  }>;
}

export interface U22CalendarDay {
  key: string;
  weekday: string;
  dayNumber: string;
  isToday: boolean;
  jobCount: number;
}

export interface U22GuardrailItem {
  id: string;
  label: string;
  badge: string;
  icon: string;
}

export interface U22Content {
  locale: U22Locale;
  eyebrow: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  backToDashboardLabel: string;
  socialPublisherLabel: string;
  queueSectionTitle: string;
  queueSectionSubtitle: string;
  channelSectionTitle: string;
  channelSectionEmpty: string;
  guardrailsTitle: string;
  attentionBannerTitle: string;
  attentionBannerBody: string;
  attentionBannerBadge: string;
  retryingCount: number;
  nextDispatchPillLabel: string;
  monthYearLabel: string;
  queueCountLabel: string;
  kpis: readonly U22KpiCard[];
  channelLanes: readonly U22ChannelLane[];
  calendarDays: readonly U22CalendarDay[];
  guardrails: readonly U22GuardrailItem[];
}

const LANE_ACCENTS: ReadonlyArray<'primary' | 'tertiary' | 'secondary'> = [
  'primary',
  'tertiary',
  'secondary',
];

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function formatProviderLabel(provider: string, locale: U22Locale): string {
  const normalized = provider.trim().toLowerCase();
  if (normalized.includes('youtube')) return 'YouTube';
  if (normalized.includes('tiktok')) return 'TikTok';
  if (normalized.includes('facebook') || normalized.includes('meta')) return 'Facebook';
  if (normalized.includes('instagram')) return 'Instagram';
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
  return 'schedule_send';
}

function formatDateTime(unixSec: number, locale: U22Locale): string {
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const timeZone = locale === 'vi' ? 'Asia/Ho_Chi_Minh' : 'UTC';
  return new Intl.DateTimeFormat(dateLocale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(unixSec * 1000));
}

function formatDayKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function buildChannelLanes(
  locale: U22Locale,
  jobs: readonly U22ScheduledJobSummary[]
): U22ChannelLane[] {
  const isVi = locale === 'vi';
  const grouped = new Map<string, U22ScheduledJobSummary[]>();
  for (const job of jobs) {
    const key = job.provider.trim().toLowerCase() || 'default';
    const list = grouped.get(key) ?? [];
    list.push(job);
    grouped.set(key, list);
  }

  return Array.from(grouped.entries()).map(([providerKey, laneJobs], index) => {
    const hasRetry = laneJobs.some((item) => item.retryCount > 0);
    const fallbackCaption = isVi
      ? 'Video đã lên lịch xuất bản'
      : 'Scheduled video release';
    return {
      id: providerKey,
      provider: providerKey,
      label: formatProviderLabel(laneJobs[0]?.provider ?? providerKey, locale),
      count: laneJobs.length,
      nextReleaseLabel: laneJobs[0]
        ? formatDateTime(laneJobs[0].scheduledAt, locale)
        : '—',
      statusLabel: hasRetry
        ? isVi ? 'Đang thử lại' : 'Retrying'
        : isVi ? 'Đã lên lịch' : 'Scheduled',
      icon: resolveProviderIcon(providerKey),
      accent: LANE_ACCENTS[index % LANE_ACCENTS.length],
      jobs: laneJobs.slice(0, 3).map((item) => ({
        id: item.id,
        target: item.target,
        caption: item.caption?.trim() || fallbackCaption,
        scheduledLabel: formatDateTime(item.scheduledAt, locale),
        retryCount: item.retryCount,
      })),
    };
  });
}

function buildCalendarDays(
  locale: U22Locale,
  jobs: readonly U22ScheduledJobSummary[],
  nowMs: number
): U22CalendarDay[] {
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const timeZone = locale === 'vi' ? 'Asia/Ho_Chi_Minh' : 'UTC';
  const jobsByDay = new Map<string, number>();

  for (const job of jobs) {
    const dayKey = formatDayKey(new Date(job.scheduledAt * 1000), timeZone);
    jobsByDay.set(dayKey, (jobsByDay.get(dayKey) ?? 0) + 1);
  }

  return Array.from({ length: 7 }, (_, idx) => {
    const date = new Date(nowMs + idx * 86_400_000);
    const key = formatDayKey(date, timeZone);
    return {
      key,
      weekday: new Intl.DateTimeFormat(dateLocale, { weekday: 'short', timeZone }).format(date),
      dayNumber: new Intl.DateTimeFormat(dateLocale, { day: '2-digit', timeZone }).format(date),
      isToday: idx === 0,
      jobCount: jobsByDay.get(key) ?? 0,
    };
  });
}

interface U22StaticCopy {
  dateLocale: string;
  timeZone: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  statusLabel: string;
  backToDashboardLabel: string;
  socialPublisherLabel: string;
  queueSectionTitle: string;
  queueSectionSubtitle: string;
  channelSectionTitle: string;
  channelSectionEmpty: string;
  guardrailsTitle: string;
  attentionBannerTitle: string;
  noUpcomingRelease: string;
  scheduledKpiLabel: string;
  scheduledKpiDelta: string;
  scheduledKpiFootnote: string;
  channelsKpiLabel: string;
  channelsKpiDelta: string;
  channelsKpiEmpty: string;
  nextReleaseKpiLabel: string;
  nextReleaseIdleDelta: string;
  nextReleaseEmptyFootnote: string;
  healthKpiLabel: string;
  healthRetryingDelta: string;
  healthHealthyDelta: string;
  healthRetryingFootnote: string;
  healthHealthyFootnote: string;
}

const U22_COPY: Record<U22Locale, U22StaticCopy> = {
  vi: {
    dateLocale: 'vi-VN',
    timeZone: 'Asia/Ho_Chi_Minh',
    eyebrow: 'LỊCH XUẤT BẢN',
    title: 'Lịch xuất bản tự động',
    subtitle:
      'Theo dõi, điều phối và hủy lịch đăng video trên các kênh đã kết nối của không gian làm việc.',
    statusLabel: 'Đồng bộ lịch trực tiếp',
    backToDashboardLabel: 'Bảng điều khiển',
    socialPublisherLabel: 'Đăng bài đa kênh',
    queueSectionTitle: 'Danh sách bài chờ xuất bản',
    queueSectionSubtitle:
      'Mọi thay đổi hủy lịch được cập nhật trực tiếp lên hàng đợi xuất bản của bạn.',
    channelSectionTitle: 'Phân bổ theo kênh',
    channelSectionEmpty:
      'Chưa có bài nào đang chờ xuất bản. Hãy tạo lịch đăng từ mục Đăng bài đa kênh.',
    guardrailsTitle: 'An toàn xuất bản',
    attentionBannerTitle: 'Có lịch xuất bản đang tự động thử lại',
    noUpcomingRelease: 'Chưa có lịch sắp tới',
    scheduledKpiLabel: 'Đang chờ xuất bản',
    scheduledKpiDelta: 'Hàng đợi',
    scheduledKpiFootnote: 'Tự động phát hành theo đúng giờ đã chọn',
    channelsKpiLabel: 'Kênh đang có lịch',
    channelsKpiDelta: 'Nền tảng',
    channelsKpiEmpty: 'Chưa có kênh lên lịch',
    nextReleaseKpiLabel: 'Lượt đăng kế tiếp',
    nextReleaseIdleDelta: 'Trống',
    nextReleaseEmptyFootnote: 'Chưa có lịch đăng sắp tới',
    healthKpiLabel: 'Cần kiểm tra lại',
    healthRetryingDelta: 'Thử lại',
    healthHealthyDelta: 'Ổn định',
    healthRetryingFootnote: 'Hệ thống đang tự động thử gửi lại',
    healthHealthyFootnote: 'Tất cả lịch đăng đều sẵn sàng',
  },
  en: {
    dateLocale: 'en-US',
    timeZone: 'UTC',
    eyebrow: 'PUBLISH SCHEDULE',
    title: 'Publish Schedule',
    subtitle:
      'Monitor, coordinate, and manage scheduled video releases across your workspace channels.',
    statusLabel: 'Live Schedule Sync',
    backToDashboardLabel: 'Dashboard',
    socialPublisherLabel: 'Social Publisher',
    queueSectionTitle: 'Scheduled Publishing Queue',
    queueSectionSubtitle:
      'Cancel actions update your workspace publishing queue immediately.',
    channelSectionTitle: 'Channel Distribution',
    channelSectionEmpty:
      'No scheduled items yet. Create a scheduled release from Social Publisher.',
    guardrailsTitle: 'Publishing Safeguards',
    attentionBannerTitle: 'Scheduled releases retrying automatically',
    noUpcomingRelease: 'No upcoming release',
    scheduledKpiLabel: 'Scheduled Releases',
    scheduledKpiDelta: 'Queued',
    scheduledKpiFootnote: 'Dispatched automatically at scheduled time',
    channelsKpiLabel: 'Active Channels',
    channelsKpiDelta: 'Platforms',
    channelsKpiEmpty: 'No channels scheduled',
    nextReleaseKpiLabel: 'Next Release',
    nextReleaseIdleDelta: 'Idle',
    nextReleaseEmptyFootnote: 'No upcoming release',
    healthKpiLabel: 'Needs Attention',
    healthRetryingDelta: 'Retrying',
    healthHealthyDelta: 'Healthy',
    healthRetryingFootnote: 'Automatic retry active',
    healthHealthyFootnote: 'All scheduled items ready',
  },
};

function buildNextReleaseKpi(
  locale: U22Locale,
  copy: U22StaticCopy,
  nextJob: U22ScheduledJobSummary | undefined,
  nextDispatchLabel: string
): U22KpiCard {
  return {
    id: 'next-release',
    label: copy.nextReleaseKpiLabel,
    value: nextDispatchLabel,
    delta: nextJob
      ? formatProviderLabel(nextJob.provider, locale)
      : copy.nextReleaseIdleDelta,
    footnote: nextJob ? nextJob.target : copy.nextReleaseEmptyFootnote,
    icon: 'schedule',
    accent: 'secondary',
    progressPercent: nextJob ? 100 : 0,
  };
}

function buildHealthKpi(
  copy: U22StaticCopy,
  totalJobs: number,
  retryingCount: number
): U22KpiCard {
  const hasRetrying = retryingCount > 0;
  const healthyRatio =
    totalJobs > 0 ? clampPercent(((totalJobs - retryingCount) / totalJobs) * 100) : 100;

  return {
    id: 'health',
    label: copy.healthKpiLabel,
    value: String(retryingCount),
    delta: hasRetrying ? copy.healthRetryingDelta : copy.healthHealthyDelta,
    footnote: hasRetrying ? copy.healthRetryingFootnote : copy.healthHealthyFootnote,
    icon: 'verified_user',
    accent: hasRetrying ? 'tertiary' : 'primary',
    progressPercent: healthyRatio,
  };
}

function buildU22Kpis(
  locale: U22Locale,
  jobs: readonly U22ScheduledJobSummary[],
  channelLanes: readonly U22ChannelLane[],
  retryingCount: number,
  nextDispatchLabel: string
): U22KpiCard[] {
  const copy = U22_COPY[locale];
  const totalJobs = jobs.length;
  const channelFootnote =
    channelLanes.length > 0
      ? channelLanes.slice(0, 3).map((lane) => lane.label).join(' • ')
      : copy.channelsKpiEmpty;

  return [
    {
      id: 'scheduled',
      label: copy.scheduledKpiLabel,
      value: String(totalJobs),
      delta: copy.scheduledKpiDelta,
      footnote: copy.scheduledKpiFootnote,
      icon: 'calendar_month',
      accent: 'primary',
      progressPercent: clampPercent((totalJobs / 20) * 100),
    },
    {
      id: 'channels',
      label: copy.channelsKpiLabel,
      value: String(channelLanes.length),
      delta: copy.channelsKpiDelta,
      footnote: channelFootnote,
      icon: 'hub',
      accent: 'tertiary',
      progressPercent: clampPercent((channelLanes.length / 4) * 100),
    },
    buildNextReleaseKpi(locale, copy, jobs[0], nextDispatchLabel),
    buildHealthKpi(copy, totalJobs, retryingCount),
  ];
}

function buildGuardrails(isVi: boolean): U22GuardrailItem[] {
  return [
    {
      id: 'schedule-sync',
      label: isVi ? 'Đồng bộ lịch theo không gian làm việc' : 'Workspace-scoped schedule',
      badge: isVi ? 'Hoạt động' : 'Active',
      icon: 'sync',
    },
    {
      id: 'retry-protection',
      label: isVi ? 'Tự động thử lại khi kênh bận' : 'Automatic retry on busy channels',
      badge: isVi ? 'Đã bật' : 'Enabled',
      icon: 'autorenew',
    },
    {
      id: 'instant-cancel',
      label: isVi ? 'Hủy lịch tức thì trước giờ phát' : 'Instant pre-release cancellation',
      badge: isVi ? 'Sẵn sàng' : 'Ready',
      icon: 'shield',
    },
  ];
}

function formatDynamicLabels(
  locale: U22Locale,
  jobsCount: number,
  retryingCount: number,
  nextJob: U22ScheduledJobSummary | undefined,
  nextDispatchLabel: string
) {
  const copy = U22_COPY[locale];
  if (locale === 'vi') {
    return {
      nextDispatchPillLabel: nextJob ? `Kế tiếp: ${nextDispatchLabel}` : copy.noUpcomingRelease,
      attentionBannerBody: `Hiện có ${retryingCount} mục đang chờ thử đăng lại sau lần gửi trước. Bạn có thể giữ lịch hoặc hủy ngay trong danh sách bên dưới.`,
      attentionBannerBadge: `${retryingCount} mục thử lại`,
      queueCountLabel: `${jobsCount} mục đang chờ`,
    };
  }
  return {
    nextDispatchPillLabel: nextJob ? `Next: ${nextDispatchLabel}` : copy.noUpcomingRelease,
    attentionBannerBody: `${retryingCount} scheduled item(s) are retrying after a previous attempt. Keep them queued or cancel them directly below.`,
    attentionBannerBadge: `${retryingCount} retrying`,
    queueCountLabel: `${jobsCount} scheduled`,
  };
}

export function buildU22Content(
  locale: U22Locale,
  jobs: readonly U22ScheduledJobSummary[],
  nowMs: number
): U22Content {
  const copy = U22_COPY[locale];
  const retryingCount = jobs.filter((job) => job.retryCount > 0).length;
  const nextJob = jobs[0];
  const nextDispatchLabel = nextJob ? formatDateTime(nextJob.scheduledAt, locale) : '—';
  const channelLanes = buildChannelLanes(locale, jobs);
  const calendarDays = buildCalendarDays(locale, jobs, nowMs);
  const monthYearLabel = new Intl.DateTimeFormat(copy.dateLocale, {
    month: 'long',
    year: 'numeric',
    timeZone: copy.timeZone,
  }).format(new Date(nowMs));
  const dynamicLabels = formatDynamicLabels(
    locale,
    jobs.length,
    retryingCount,
    nextJob,
    nextDispatchLabel
  );

  return {
    locale,
    eyebrow: copy.eyebrow,
    title: copy.title,
    subtitle: copy.subtitle,
    statusLabel: copy.statusLabel,
    backToDashboardLabel: copy.backToDashboardLabel,
    socialPublisherLabel: copy.socialPublisherLabel,
    queueSectionTitle: copy.queueSectionTitle,
    queueSectionSubtitle: copy.queueSectionSubtitle,
    channelSectionTitle: copy.channelSectionTitle,
    channelSectionEmpty: copy.channelSectionEmpty,
    guardrailsTitle: copy.guardrailsTitle,
    attentionBannerTitle: copy.attentionBannerTitle,
    attentionBannerBody: dynamicLabels.attentionBannerBody,
    attentionBannerBadge: dynamicLabels.attentionBannerBadge,
    retryingCount,
    nextDispatchPillLabel: dynamicLabels.nextDispatchPillLabel,
    monthYearLabel,
    queueCountLabel: dynamicLabels.queueCountLabel,
    kpis: buildU22Kpis(locale, jobs, channelLanes, retryingCount, nextDispatchLabel),
    channelLanes,
    calendarDays,
    guardrails: buildGuardrails(locale === 'vi'),
  };
}
