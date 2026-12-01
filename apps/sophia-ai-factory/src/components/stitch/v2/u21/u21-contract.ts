export type U21Locale = 'vi' | 'en';

export interface U21JobRecord {
  id: string;
  sourceVideoId: string;
  status: string;
  createdAt: string | number | null | undefined;
  updatedAt?: string | number | null;
}

export interface U21TelemetryStats {
  totalJobs: number;
  completedJobs: number;
  activeJobs: number;
  failedJobs: number;
  latestUpdatedAt: number | null;
}

export interface U21KpiCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  footnote: string;
  icon: string;
  accent: 'primary' | 'tertiary' | 'secondary';
  progressPercent: number;
}

export interface U21OutputFormat {
  id: string;
  icon: string;
  title: string;
  ratio: string;
  description: string;
  badge: string;
  accent: 'primary' | 'tertiary' | 'secondary';
}

export interface U21RecentActivityItem {
  id: string;
  shortId: string;
  sourceVideoId: string;
  statusLabel: string;
  statusTone: 'completed' | 'active' | 'failed' | 'pending';
  formattedDate: string;
}

export interface U21Content {
  locale: U21Locale;
  eyebrow: string;
  statusLabel: string;
  backToDashboardLabel: string;
  pageTitle: string;
  pageSubtitle: string;
  workflowSectionTitle: string;
  workflowSectionBadge: string;
  formatsTitle: string;
  formatsBadge: string;
  recentTitle: string;
  recentEmptyLabel: string;
  kpis: readonly U21KpiCard[];
  formats: readonly U21OutputFormat[];
  recentItems: readonly U21RecentActivityItem[];
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function parseU21TimestampMs(
  value: string | number | null | undefined
): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    return value < 1_000_000_000_000 ? value * 1000 : value;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;
    return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
  }
  const isoCandidate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const parsed = Date.parse(isoCandidate);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatU21Timestamp(
  value: string | number | null | undefined,
  locale: U21Locale
): string {
  const ms = parseU21TimestampMs(value);
  if (ms === null) {
    return locale === 'vi' ? 'Chưa có thời gian' : 'No timestamp';
  }
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  return new Date(ms).toLocaleString(dateLocale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

const STATUS_META_BY_KEY: Record<
  string,
  { vi: string; en: string; tone: U21RecentActivityItem['statusTone'] }
> = {
  completed: { vi: 'Hoàn tất', en: 'Completed', tone: 'completed' },
  clips_ready: { vi: 'Sẵn sàng clip', en: 'Clips Ready', tone: 'completed' },
  analyzing: { vi: 'Đang phân tích', en: 'Analyzing', tone: 'active' },
  processing: { vi: 'Đang xử lý', en: 'Processing', tone: 'active' },
  failed: { vi: 'Thất bại', en: 'Failed', tone: 'failed' },
  pending: { vi: 'Chờ xử lý', en: 'Pending', tone: 'pending' },
};

function mapStatusMeta(
  status: string,
  locale: U21Locale
): { label: string; tone: U21RecentActivityItem['statusTone'] } {
  const entry = STATUS_META_BY_KEY[status.toLowerCase()] ?? STATUS_META_BY_KEY.pending;
  return { label: entry[locale], tone: entry.tone };
}

export function computeU21Stats(jobs: readonly U21JobRecord[]): U21TelemetryStats {
  let completedJobs = 0;
  let activeJobs = 0;
  let failedJobs = 0;
  let latestUpdatedAt: number | null = null;

  for (const job of jobs) {
    const normalized = job.status.toLowerCase();
    if (normalized === 'completed' || normalized === 'clips_ready') {
      completedJobs += 1;
    } else if (normalized === 'failed') {
      failedJobs += 1;
    } else {
      activeJobs += 1;
    }
    const ts = parseU21TimestampMs(job.updatedAt ?? job.createdAt);
    if (ts !== null && (latestUpdatedAt === null || ts > latestUpdatedAt)) {
      latestUpdatedAt = ts;
    }
  }

  return {
    totalJobs: jobs.length,
    completedJobs,
    activeJobs,
    failedJobs,
    latestUpdatedAt,
  };
}

const KPI_LABELS: Record<
  U21Locale,
  {
    total: string;
    totalDelta: string;
    totalFoot: string;
    completed: string;
    completedFoot: string;
    active: string;
    activeDelta: string;
    activeFoot: string;
    failed: string;
    healthyDelta: string;
    failedDelta: string;
    noActivity: string;
  }
> = {
  vi: {
    total: 'Tổng tác vụ',
    totalDelta: 'Không gian làm việc',
    totalFoot: 'Dữ liệu đồng bộ trực tiếp',
    completed: 'Đã hoàn tất',
    completedFoot: 'Sẵn sàng đăng tải đa kênh',
    active: 'Đang xử lý',
    activeDelta: 'Hàng đợi',
    activeFoot: 'Chờ xử lý & đang chạy',
    failed: 'Cần kiểm tra',
    healthyDelta: 'Ổn định',
    failedDelta: 'Thất bại',
    noActivity: 'Chưa có cập nhật',
  },
  en: {
    total: 'Total Jobs',
    totalDelta: 'Workspace',
    totalFoot: 'Live workspace records',
    completed: 'Completed',
    completedFoot: 'Ready for distribution',
    active: 'In Progress',
    activeDelta: 'Queued',
    activeFoot: 'Pending & processing',
    failed: 'Needs Attention',
    healthyDelta: 'Healthy',
    failedDelta: 'Failed',
    noActivity: 'No activity yet',
  },
};

function computeRatioPercent(part: number, total: number): number {
  return total > 0 ? clampPercent((part / total) * 100) : 0;
}

function buildU21Kpis(
  locale: U21Locale,
  stats: U21TelemetryStats
): readonly U21KpiCard[] {
  const labels = KPI_LABELS[locale];
  const completionRate = computeRatioPercent(stats.completedJobs, stats.totalJobs);
  const activeRate = computeRatioPercent(stats.activeJobs, stats.totalJobs);
  const failedRate = computeRatioPercent(stats.failedJobs, stats.totalJobs);
  const volumeProgress = clampPercent((stats.totalJobs / 25) * 100);
  const failedDelta = stats.failedJobs === 0 ? labels.healthyDelta : labels.failedDelta;
  const failedFootnote = stats.latestUpdatedAt
    ? formatU21Timestamp(stats.latestUpdatedAt, locale)
    : labels.noActivity;

  return [
    {
      id: 'total',
      label: labels.total,
      value: String(stats.totalJobs),
      delta: labels.totalDelta,
      footnote: labels.totalFoot,
      icon: 'autorenew',
      accent: 'primary',
      progressPercent: volumeProgress,
    },
    {
      id: 'completed',
      label: labels.completed,
      value: String(stats.completedJobs),
      delta: `${completionRate}%`,
      footnote: labels.completedFoot,
      icon: 'verified',
      accent: 'secondary',
      progressPercent: completionRate,
    },
    {
      id: 'active',
      label: labels.active,
      value: String(stats.activeJobs),
      delta: labels.activeDelta,
      footnote: labels.activeFoot,
      icon: 'schedule',
      accent: 'tertiary',
      progressPercent: activeRate,
    },
    {
      id: 'failed',
      label: labels.failed,
      value: String(stats.failedJobs),
      delta: failedDelta,
      footnote: failedFootnote,
      icon: 'error_outline',
      accent: 'secondary',
      progressPercent: failedRate,
    },
  ];
}

function buildU21Formats(locale: U21Locale): readonly U21OutputFormat[] {
  const isVi = locale === 'vi';
  return [
    {
      id: 'youtube-shorts',
      icon: 'play_arrow',
      title: 'YouTube Shorts',
      ratio: '9:16',
      description: isVi
        ? 'Cắt dọc tự động tối ưu cho video ngắn trên YouTube.'
        : 'Auto-framed vertical cuts tailored for YouTube Shorts.',
      badge: isVi ? 'Video dọc' : 'Vertical',
      accent: 'primary',
    },
    {
      id: 'tiktok-vertical',
      icon: 'bolt',
      title: 'TikTok',
      ratio: '9:16',
      description: isVi
        ? 'Tối ưu nhịp mở đầu và phụ đề rõ nét cho người xem di động.'
        : 'Paced opening hooks and clear captions for mobile viewers.',
      badge: isVi ? 'Ngắn gọn' : 'Short-Form',
      accent: 'secondary',
    },
    {
      id: 'reels-carousel',
      icon: 'view_carousel',
      title: isVi ? 'Reels & Bài trình chiếu' : 'Reels & Carousel',
      ratio: '4:5',
      description: isVi
        ? 'Tách ý chính thành khung hình chuẩn mạng xã hội.'
        : 'Structured visual frames distilled from key talking points.',
      badge: isVi ? 'Đa kênh' : 'Social',
      accent: 'tertiary',
    },
    {
      id: 'summary-brief',
      icon: 'article',
      title: isVi ? 'Tóm tắt nội dung' : 'Content Brief',
      ratio: isVi ? 'Văn bản' : 'Text',
      description: isVi
        ? 'Trích xuất luận điểm chính để đăng bài viết hoặc bản tin.'
        : 'Key takeaways formatted for articles and newsletters.',
      badge: isVi ? 'Bài viết' : 'Editorial',
      accent: 'primary',
    },
  ];
}

const U21_COPY_BY_LOCALE: Record<
  U21Locale,
  Omit<U21Content, 'locale' | 'workflowSectionBadge' | 'kpis' | 'formats' | 'recentItems'>
> = {
  vi: {
    eyebrow: 'TÁI SỬ DỤNG NỘI DUNG',
    statusLabel: 'Đồng bộ trực tiếp',
    backToDashboardLabel: 'Bảng điều khiển',
    pageTitle: 'Xưởng tái sử dụng nội dung',
    pageSubtitle:
      'Chuyển đổi video dài thành nhiều định dạng ngắn đa nền tảng từ dữ liệu thực tế của tài khoản.',
    workflowSectionTitle: 'Khởi tạo & Quản lý tác vụ tái sử dụng',
    formatsTitle: 'Định dạng đầu ra hỗ trợ',
    formatsBadge: '4 định dạng',
    recentTitle: 'Hoạt động gần đây',
    recentEmptyLabel:
      'Chưa có tác vụ tái sử dụng nào. Nhập mã video hoặc đường dẫn để bắt đầu.',
  },
  en: {
    eyebrow: 'CONTENT REPURPOSE',
    statusLabel: 'Live Sync',
    backToDashboardLabel: 'Dashboard',
    pageTitle: 'Content Repurpose Studio',
    pageSubtitle:
      'Transform long-form videos into multi-platform short formats backed by live workspace records.',
    workflowSectionTitle: 'Create & Manage Repurpose Jobs',
    formatsTitle: 'Supported Output Formats',
    formatsBadge: '4 Formats',
    recentTitle: 'Recent Activity',
    recentEmptyLabel:
      'No repurpose jobs yet. Enter a video ID or URL to get started.',
  },
};

export function buildU21Content(
  locale: U21Locale,
  jobs: readonly U21JobRecord[]
): U21Content {
  const stats = computeU21Stats(jobs);
  const copy = U21_COPY_BY_LOCALE[locale];
  const recentItems: U21RecentActivityItem[] = jobs.slice(0, 5).map((job) => {
    const meta = mapStatusMeta(job.status, locale);
    return {
      id: job.id,
      shortId: job.id.slice(0, 8),
      sourceVideoId: job.sourceVideoId,
      statusLabel: meta.label,
      statusTone: meta.tone,
      formattedDate: formatU21Timestamp(job.createdAt, locale),
    };
  });

  return {
    locale,
    ...copy,
    workflowSectionBadge:
      locale === 'vi' ? `${stats.totalJobs} tác vụ` : `${stats.totalJobs} jobs`,
    kpis: buildU21Kpis(locale, stats),
    formats: buildU21Formats(locale),
    recentItems,
  };
}
