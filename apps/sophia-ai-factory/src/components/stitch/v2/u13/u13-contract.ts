export type U13Locale = 'vi' | 'en';

export interface U13Metrics {
  channelConfigCount: number;
  totalStrategies: number;
  uniqueContentTypes: number;
  latestStrategyDate: string;
}

export interface U13PillarGuide {
  id: string;
  icon: string;
  title: string;
  description: string;
  accent: 'primary' | 'secondary' | 'tertiary';
}

export interface U13NavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  active?: boolean;
}

export interface U13Content {
  locale: U13Locale;
  brandName: string;
  brandSubtitle: string;
  brandExecutive: string;
  studioNavigatorTitle: string;
  navAriaLabel: string;
  mobileNavAriaLabel: string;
  deskDarkNav: readonly U13NavItem[];
  deskLightNav: readonly U13NavItem[];
  mobDarkNav: readonly U13NavItem[];
  mobLightNav: readonly U13NavItem[];
  eyebrow: string;
  statusLabel: string;
  kpiChannelConfigsLabel: string;
  kpiStrategiesLabel: string;
  kpiContentTypesLabel: string;
  kpiLatestRunLabel: string;
  channelSectionTitle: string;
  channelSectionSubtitle: string;
  historySectionEyebrow: string;
  historySectionTitle: string;
  pillarsTitle: string;
  pillarsBadge: string;
  pillars: readonly U13PillarGuide[];
  backToYoutubeLabel: string;
}

const U13_CONTENT_BY_LOCALE: Record<U13Locale, U13Content> = {
  vi: {
    locale: 'vi',
    brandName: 'Sophia AI',
    brandSubtitle: 'YOUTUBE STUDIO',
    brandExecutive: 'EXECUTIVE STUDIO',
    studioNavigatorTitle: 'Điều hướng Studio',
    navAriaLabel: 'Điều hướng YouTube Studio',
    mobileNavAriaLabel: 'Điều hướng di động',
    deskDarkNav: [
      { id: 'overview', label: 'Tổng quan', href: '/dashboard', icon: 'grid_view' },
      { id: 'youtube', label: 'Kênh YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'strategy', active: true },
      { id: 'calendar', label: 'Lịch nội dung', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'videos', label: 'Video Studio', href: '/dashboard/first-value', icon: 'videocam' },
      { id: 'analytics', label: 'Phân tích', href: '/dashboard/youtube/analytics', icon: 'analytics' },
      { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
    ],
    deskLightNav: [
      { id: 'overview', label: 'Tổng quan', href: '/dashboard', icon: 'dashboard' },
      { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'neurology', active: true },
      { id: 'calendar', label: 'Lịch nội dung', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
    ],
    mobDarkNav: [
      { id: 'home', label: 'Trang chủ', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
      { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'strategy', active: true },
      { id: 'calendar', label: 'Lịch', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'campaigns', label: 'Chiến dịch', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'profile', label: 'Hồ sơ', href: '/dashboard/settings', icon: 'account_circle' },
    ],
    mobLightNav: [
      { id: 'home', label: 'Trang chủ', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
      { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: 'Chiến lược', href: '/dashboard/youtube/strategy', icon: 'article', active: true },
      { id: 'calendar', label: 'Lịch', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'settings', label: 'Cài đặt', href: '/dashboard/settings', icon: 'settings' },
    ],
    eyebrow: 'CHIẾN LƯỢC YOUTUBE',
    statusLabel: 'Đồng bộ D1',
    kpiChannelConfigsLabel: 'Cấu hình kênh',
    kpiStrategiesLabel: 'Chiến lược đã tạo',
    kpiContentTypesLabel: 'Định dạng nội dung',
    kpiLatestRunLabel: 'Lần tạo gần nhất',
    channelSectionTitle: 'Kích hoạt pipeline chiến lược',
    channelSectionSubtitle:
      'Chạy luồng tạo chiến lược nội dung mới dựa trên cấu hình kênh YouTube của bạn.',
    historySectionEyebrow: 'LỊCH SỬ CHIẾN LƯỢC',
    historySectionTitle: 'Danh sách chiến lược gần đây',
    pillarsTitle: 'Nguyên tắc vận hành chiến lược',
    pillarsBadge: '3 bước',
    backToYoutubeLabel: 'Quay lại YouTube',
    pillars: [
      {
        id: 'channel-sync',
        icon: 'tune',
        title: 'Cấu hình kênh chuẩn hóa',
        description:
          'Mỗi chiến lược kế thừa trực tiếp chủ đề, ngôn ngữ và định hướng từ cấu hình kênh đã lưu.',
        accent: 'primary',
      },
      {
        id: 'pipeline-trigger',
        icon: 'play_circle',
        title: 'Kích hoạt theo yêu cầu',
        description:
          'Khởi chạy pipeline bất đồng bộ qua Inngest mà không chặn phiên làm việc hiện tại.',
        accent: 'secondary',
      },
      {
        id: 'history-audit',
        icon: 'history',
        title: 'Theo dõi lịch sử & trạng thái',
        description:
          'Kiểm tra chủ đề, loại nội dung và trạng thái xử lý của tối đa 20 chiến lược gần nhất.',
        accent: 'tertiary',
      },
    ],
  },
  en: {
    locale: 'en',
    brandName: 'Sophia AI',
    brandSubtitle: 'YOUTUBE STUDIO',
    brandExecutive: 'EXECUTIVE STUDIO',
    studioNavigatorTitle: 'Studio Navigator',
    navAriaLabel: 'YouTube Studio navigation',
    mobileNavAriaLabel: 'Mobile navigation',
    deskDarkNav: [
      { id: 'overview', label: 'Overview', href: '/dashboard', icon: 'grid_view' },
      { id: 'youtube', label: 'YouTube Hub', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy', active: true },
      { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'videos', label: 'Video Studio', href: '/dashboard/first-value', icon: 'videocam' },
      { id: 'analytics', label: 'Analytics', href: '/dashboard/youtube/analytics', icon: 'analytics' },
      { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    deskLightNav: [
      { id: 'overview', label: 'Overview', href: '/dashboard', icon: 'dashboard' },
      { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'neurology', active: true },
      { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
    ],
    mobDarkNav: [
      { id: 'home', label: 'Home', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
      { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy', active: true },
      { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'campaigns', label: 'Campaigns', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'profile', label: 'Profile', href: '/dashboard/settings', icon: 'account_circle' },
    ],
    mobLightNav: [
      { id: 'home', label: 'Home', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
      { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: 'Strategy', href: '/dashboard/youtube/strategy', icon: 'article', active: true },
      { id: 'calendar', label: 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'settings', label: 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    eyebrow: 'YOUTUBE STRATEGY',
    statusLabel: 'D1 Synced',
    kpiChannelConfigsLabel: 'Channel Configs',
    kpiStrategiesLabel: 'Generated Strategies',
    kpiContentTypesLabel: 'Content Formats',
    kpiLatestRunLabel: 'Latest Run',
    channelSectionTitle: 'Trigger Strategy Pipeline',
    channelSectionSubtitle:
      'Run a new content strategy generation flow using your active YouTube channel configuration.',
    historySectionEyebrow: 'STRATEGY HISTORY',
    historySectionTitle: 'Recent Strategy Runs',
    pillarsTitle: 'Strategy Execution Pillars',
    pillarsBadge: '3 Pillars',
    backToYoutubeLabel: 'Back to YouTube',
    pillars: [
      {
        id: 'channel-sync',
        icon: 'tune',
        title: 'Channel Configuration',
        description:
          'Every strategy inherits topic focus, language, and positioning directly from your saved channel config.',
        accent: 'primary',
      },
      {
        id: 'pipeline-trigger',
        icon: 'play_circle',
        title: 'On-Demand Pipeline Trigger',
        description:
          'Dispatch durable async pipeline runs via Inngest without blocking your active workspace session.',
        accent: 'secondary',
      },
      {
        id: 'history-audit',
        icon: 'history',
        title: 'History & Status Tracking',
        description:
          'Inspect topic, content format, and live processing status across your 20 most recent strategy runs.',
        accent: 'tertiary',
      },
    ],
  },
};

export function buildU13Content(locale: U13Locale): U13Content {
  return U13_CONTENT_BY_LOCALE[locale];
}
