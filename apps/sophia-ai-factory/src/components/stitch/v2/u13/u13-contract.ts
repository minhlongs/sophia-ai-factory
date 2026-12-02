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

export function buildU13Content(locale: U13Locale): U13Content {
  const isVi = locale === 'vi';

  return {
    locale,
    brandName: 'Sophia AI',
    brandSubtitle: isVi ? 'YOUTUBE STUDIO' : 'YOUTUBE STUDIO',
    brandExecutive: 'EXECUTIVE STUDIO',
    studioNavigatorTitle: isVi ? 'Điều hướng Studio' : 'Studio Navigator',
    navAriaLabel: isVi ? 'Điều hướng YouTube Studio' : 'YouTube Studio navigation',
    mobileNavAriaLabel: isVi ? 'Điều hướng di động' : 'Mobile navigation',
    deskDarkNav: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', href: '/dashboard', icon: 'grid_view' },
      { id: 'youtube', label: isVi ? 'Kênh YouTube' : 'YouTube Hub', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: isVi ? 'Chiến lược' : 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy', active: true },
      { id: 'calendar', label: isVi ? 'Lịch nội dung' : 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'videos', label: isVi ? 'Video Studio' : 'Video Studio', href: '/dashboard/first-value', icon: 'videocam' },
      { id: 'analytics', label: isVi ? 'Phân tích' : 'Analytics', href: '/dashboard/youtube/analytics', icon: 'analytics' },
      { id: 'settings', label: isVi ? 'Cài đặt' : 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    deskLightNav: [
      { id: 'overview', label: isVi ? 'Tổng quan' : 'Overview', href: '/dashboard', icon: 'dashboard' },
      { id: 'youtube', label: isVi ? 'YouTube' : 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: isVi ? 'Chiến lược' : 'Strategy', href: '/dashboard/youtube/strategy', icon: 'neurology', active: true },
      { id: 'calendar', label: isVi ? 'Lịch nội dung' : 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
    ],
    mobDarkNav: [
      { id: 'home', label: isVi ? 'Trang chủ' : 'Home', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
      { id: 'strategy', label: isVi ? 'Chiến lược' : 'Strategy', href: '/dashboard/youtube/strategy', icon: 'strategy', active: true },
      { id: 'calendar', label: isVi ? 'Lịch' : 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'campaigns', label: isVi ? 'Chiến dịch' : 'Campaigns', href: '/dashboard/campaigns', icon: 'grid_view' },
      { id: 'profile', label: isVi ? 'Hồ sơ' : 'Profile', href: '/dashboard/settings', icon: 'account_circle' },
    ],
    mobLightNav: [
      { id: 'home', label: isVi ? 'Trang chủ' : 'Home', href: '/dashboard', icon: 'home' },
      { id: 'studio', label: 'Studio', href: '/dashboard/first-value', icon: 'neurology' },
      { id: 'youtube', label: 'YouTube', href: '/dashboard/youtube', icon: 'smart_display' },
      { id: 'strategy', label: isVi ? 'Chiến lược' : 'Strategy', href: '/dashboard/youtube/strategy', icon: 'article', active: true },
      { id: 'calendar', label: isVi ? 'Lịch' : 'Calendar', href: '/dashboard/youtube/calendar', icon: 'calendar_month' },
      { id: 'settings', label: isVi ? 'Cài đặt' : 'Settings', href: '/dashboard/settings', icon: 'settings' },
    ],
    eyebrow: isVi ? 'CHIẾN LƯỢC YOUTUBE' : 'YOUTUBE STRATEGY',
    statusLabel: isVi ? 'Đồng bộ D1' : 'D1 Synced',
    kpiChannelConfigsLabel: isVi ? 'Cấu hình kênh' : 'Channel Configs',
    kpiStrategiesLabel: isVi ? 'Chiến lược đã tạo' : 'Generated Strategies',
    kpiContentTypesLabel: isVi ? 'Định dạng nội dung' : 'Content Formats',
    kpiLatestRunLabel: isVi ? 'Lần tạo gần nhất' : 'Latest Run',
    channelSectionTitle: isVi ? 'Kích hoạt pipeline chiến lược' : 'Trigger Strategy Pipeline',
    channelSectionSubtitle: isVi
      ? 'Chạy luồng tạo chiến lược nội dung mới dựa trên cấu hình kênh YouTube của bạn.'
      : 'Run a new content strategy generation flow using your active YouTube channel configuration.',
    historySectionEyebrow: isVi ? 'LỊCH SỬ CHIẾN LƯỢC' : 'STRATEGY HISTORY',
    historySectionTitle: isVi ? 'Danh sách chiến lược gần đây' : 'Recent Strategy Runs',
    pillarsTitle: isVi ? 'Nguyên tắc vận hành chiến lược' : 'Strategy Execution Pillars',
    pillarsBadge: isVi ? '3 bước' : '3 Pillars',
    backToYoutubeLabel: isVi ? 'Quay lại YouTube' : 'Back to YouTube',
    pillars: [
      {
        id: 'channel-sync',
        icon: 'tune',
        title: isVi ? 'Cấu hình kênh chuẩn hóa' : 'Channel Configuration',
        description: isVi
          ? 'Mỗi chiến lược kế thừa trực tiếp chủ đề, ngôn ngữ và định hướng từ cấu hình kênh đã lưu.'
          : 'Every strategy inherits topic focus, language, and positioning directly from your saved channel config.',
        accent: 'primary',
      },
      {
        id: 'pipeline-trigger',
        icon: 'play_circle',
        title: isVi ? 'Kích hoạt theo yêu cầu' : 'On-Demand Pipeline Trigger',
        description: isVi
          ? 'Khởi chạy pipeline bất đồng bộ qua Inngest mà không chặn phiên làm việc hiện tại.'
          : 'Dispatch durable async pipeline runs via Inngest without blocking your active workspace session.',
        accent: 'secondary',
      },
      {
        id: 'history-audit',
        icon: 'history',
        title: isVi ? 'Theo dõi lịch sử & trạng thái' : 'History & Status Tracking',
        description: isVi
          ? 'Kiểm tra chủ đề, loại nội dung và trạng thái xử lý của tối đa 20 chiến lược gần nhất.'
          : 'Inspect topic, content format, and live processing status across your 20 most recent strategy runs.',
        accent: 'tertiary',
      },
    ],
  };
}
