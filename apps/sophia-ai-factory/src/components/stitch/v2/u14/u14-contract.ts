import type { CalendarStatus } from '@/land/youtube/content-calendar';

export type U14Locale = 'vi' | 'en';

export interface U14Metrics {
  totalScheduled: number;
  scheduledCount: number;
  generatingCount: number;
  readyCount: number;
  publishedCount: number;
  attentionCount: number;
  readinessPercent: number;
  nextScheduledDate: string;
}

export interface U14FormatBreakdownItem {
  format: string;
  count: number;
  percent: number;
}

export interface U14UpcomingItem {
  id: string;
  title: string;
  topic: string | null;
  contentType: string | null;
  status: CalendarStatus;
  formattedDate: string;
  formattedTime: string;
}

export interface U14NavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  active?: boolean;
}

export interface U14Content {
  locale: U14Locale;
  brandName: string;
  brandSubtitle: string;
  brandExecutive: string;
  studioNavigatorTitle: string;
  navAriaLabel: string;
  mobileNavAriaLabel: string;
  deskDarkNav: readonly U14NavItem[];
  deskLightNav: readonly U14NavItem[];
  mobDarkNav: readonly U14NavItem[];
  mobLightNav: readonly U14NavItem[];
  eyebrow: string;
  statusLabel: string;
  backToYoutubeLabel: string;
  openStrategyLabel: string;
  statusStripLabel: string;
  statusAllLabel: string;
  statusScheduledLabel: string;
  statusGeneratingLabel: string;
  statusReadyLabel: string;
  statusPublishedLabel: string;
  statusFailedLabel: string;
  statusCancelledLabel: string;
  calendarSectionEyebrow: string;
  calendarSectionTitle: string;
  readinessTitle: string;
  readinessDescription: string;
  readinessRatioLabel: string;
  nextDropLabel: string;
  queueTotalLabel: string;
  formatsTitle: string;
  formatsEmptyText: string;
  upcomingQueueTitle: string;
  upcomingQueueEmptyText: string;
  agendaTitle: string;
  agendaCountSuffix: string;
  tipTitle: string;
  tipDescription: string;
  defaultFormatLabel: string;
  kpiTotalLabel: string;
  kpiScheduledLabel: string;
  kpiReadyLabel: string;
  itemsUnit: string;
}

const U14_VI_CONTENT: U14Content = {
  locale: 'vi',
  brandName: 'Sophia AI',
  brandSubtitle: 'YOUTUBE STUDIO',
  brandExecutive: 'EXECUTIVE STUDIO',
  studioNavigatorTitle: 'Điều hướng Studio',
  navAriaLabel: 'Điều hướng lịch nội dung',
  mobileNavAriaLabel: 'Điều hướng di động',
  deskDarkNav: [
    { id: 'overview', label: 'Tổng quan', href: '/dashboard', icon: 'grid_view' },
    { id: 'youtube', label: 'Kênh YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
    { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'strategy' },
    { id: 'calendar', label: 'Lịch nội dung', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'videos', label: 'Video Studio', href: '/dashboard/first-value', icon: 'videocam' },
    { id: 'analytics', label: 'Phân tích', href: '/dashboard/youtube/analytics', icon: 'analytics' },
    { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
  ],
  deskLightNav: [
    { id: 'overview', label: 'Tổng quan', href: '/dashboard', icon: 'dashboard' },
    { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
    { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'neurology' },
    { id: 'calendar', label: 'Lịch nội dung', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
  ],
  mobDarkNav: [
    { id: 'home', label: 'Trang chủ', href: '/dashboard', icon: 'home' },
    { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
    { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'strategy' },
    { id: 'calendar', label: 'Lịch', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'campaigns', label: 'Chiến dịch', href: '/dashboard/campaigns', icon: 'grid_view' },
    { id: 'profile', label: 'Hồ sơ', href: '/dashboard/settings', icon: 'account_circle' },
  ],
  mobLightNav: [
    { id: 'home', label: 'Trang chủ', href: '/dashboard', icon: 'home' },
    { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
    { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
    { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'strategy' },
    { id: 'calendar', label: 'Lịch', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
  ],
  eyebrow: 'LỊCH NỘI DUNG YOUTUBE',
  statusLabel: 'Dữ liệu thực',
  backToYoutubeLabel: 'Quay lại YouTube',
  openStrategyLabel: 'Tạo chiến lược mới',
  statusStripLabel: 'Trạng thái lịch đăng',
  statusAllLabel: 'Tất cả',
  statusScheduledLabel: 'Đã lên lịch',
  statusGeneratingLabel: 'Đang tạo',
  statusReadyLabel: 'Sẵn sàng',
  statusPublishedLabel: 'Đã đăng',
  statusFailedLabel: 'Cần kiểm tra',
  statusCancelledLabel: 'Đã hủy',
  calendarSectionEyebrow: 'LỊCH THÁNG',
  calendarSectionTitle: 'Lịch xuất bản nội dung',
  readinessTitle: 'Tiến độ sẵn sàng',
  readinessDescription:
    'Tỷ lệ video đã sẵn sàng hoặc đã xuất bản trong danh sách lịch sắp tới của kênh.',
  readinessRatioLabel: 'Sẵn sàng / Tổng lịch',
  nextDropLabel: 'Lịch đăng gần nhất',
  queueTotalLabel: 'Tổng trong lịch',
  formatsTitle: 'Phân bổ định dạng',
  formatsEmptyText: 'Chưa có định dạng nội dung nào trong lịch sắp tới.',
  upcomingQueueTitle: 'Danh sách sắp xuất bản',
  upcomingQueueEmptyText:
    'Chưa có video nào được lên lịch. Hãy tạo chiến lược để tự động lên lịch đăng.',
  agendaTitle: 'Lịch trình sắp tới',
  agendaCountSuffix: 'mục',
  tipTitle: 'Mẹo lập lịch đều đặn',
  tipDescription:
    'Lên lịch trước từ trang Chiến lược YouTube để Sophia tự động chuẩn bị kịch bản và video đúng giờ.',
  defaultFormatLabel: 'Video YouTube',
  kpiTotalLabel: 'Tổng lịch',
  kpiScheduledLabel: 'Đã lên lịch',
  kpiReadyLabel: 'Sẵn sàng',
  itemsUnit: 'video',
};

const U14_EN_CONTENT: U14Content = {
  locale: 'en',
  brandName: 'Sophia AI',
  brandSubtitle: 'YOUTUBE STUDIO',
  brandExecutive: 'EXECUTIVE STUDIO',
  studioNavigatorTitle: 'Studio Navigator',
  navAriaLabel: 'Content calendar navigation',
  mobileNavAriaLabel: 'Mobile navigation',
  deskDarkNav: [
    { id: 'overview', label: 'Overview', href: '/dashboard', icon: 'grid_view' },
    { id: 'youtube', label: 'YouTube Hub', href: '/dashboard/youtube', icon: 'smart_display' },
    { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy' },
    { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'videos', label: 'Video Studio', href: '/dashboard/first-value', icon: 'videocam' },
    { id: 'analytics', label: 'Analytics', href: '/dashboard/youtube/analytics', icon: 'analytics' },
    { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
  ],
  deskLightNav: [
    { id: 'overview', label: 'Overview', href: '/dashboard', icon: 'dashboard' },
    { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
    { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'neurology' },
    { id: 'calendar', label: 'Content Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
  ],
  mobDarkNav: [
    { id: 'home', label: 'Home', href: '/dashboard', icon: 'home' },
    { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
    { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy' },
    { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'campaigns', label: 'Campaigns', href: '/dashboard/campaigns', icon: 'grid_view' },
    { id: 'profile', label: 'Profile', href: '/dashboard/settings', icon: 'account_circle' },
  ],
  mobLightNav: [
    { id: 'home', label: 'Home', href: '/dashboard', icon: 'home' },
    { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
    { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
    { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy' },
    { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month', active: true },
    { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
  ],
  eyebrow: 'YOUTUBE CONTENT CALENDAR',
  statusLabel: 'Live Schedule',
  backToYoutubeLabel: 'Back to YouTube',
  openStrategyLabel: 'Open Strategy',
  statusStripLabel: 'Schedule Status',
  statusAllLabel: 'All',
  statusScheduledLabel: 'Scheduled',
  statusGeneratingLabel: 'Generating',
  statusReadyLabel: 'Ready',
  statusPublishedLabel: 'Published',
  statusFailedLabel: 'Needs Review',
  statusCancelledLabel: 'Cancelled',
  calendarSectionEyebrow: 'MONTHLY SCHEDULE',
  calendarSectionTitle: 'Editorial Publishing Grid',
  readinessTitle: 'Publishing Readiness',
  readinessDescription:
    'Share of upcoming scheduled videos that are ready or already published.',
  readinessRatioLabel: 'Ready / Scheduled',
  nextDropLabel: 'Next Scheduled',
  queueTotalLabel: 'Total Queued',
  formatsTitle: 'Format Breakdown',
  formatsEmptyText: 'No content formats scheduled yet.',
  upcomingQueueTitle: 'Upcoming Queue',
  upcomingQueueEmptyText:
    'No upcoming entries yet. Create a strategy to populate your publishing calendar.',
  agendaTitle: 'Upcoming Agenda',
  agendaCountSuffix: 'items',
  tipTitle: 'Consistent Cadence Tip',
  tipDescription:
    'Schedule ahead from YouTube Strategy so Sophia prepares scripts and videos on time.',
  defaultFormatLabel: 'YouTube Video',
  kpiTotalLabel: 'Total',
  kpiScheduledLabel: 'Scheduled',
  kpiReadyLabel: 'Ready',
  itemsUnit: 'items',
};

export function getU14StatusLabel(content: U14Content, status: CalendarStatus): string {
  switch (status) {
    case 'scheduled':
      return content.statusScheduledLabel;
    case 'generating':
      return content.statusGeneratingLabel;
    case 'ready':
      return content.statusReadyLabel;
    case 'published':
      return content.statusPublishedLabel;
    case 'failed':
      return content.statusFailedLabel;
    case 'cancelled':
      return content.statusCancelledLabel;
  }
}

export function buildU14Content(locale: U14Locale): U14Content {
  return locale === 'vi' ? U14_VI_CONTENT : U14_EN_CONTENT;
}
