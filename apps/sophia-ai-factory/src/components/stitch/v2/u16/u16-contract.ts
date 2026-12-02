export type U16Locale = 'vi' | 'en';

export interface U16NavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly href: string;
  readonly active?: boolean;
}

export interface U16ScriptSectionMetric {
  readonly id: 'hook' | 'introduction' | 'mainContent' | 'conclusion' | 'callToAction';
  readonly label: string;
  readonly wordCount: number;
  readonly hasContent: boolean;
}

export interface U16Metrics {
  readonly totalScripts: number;
  readonly selectedWordCount: number;
  readonly selectedSectionCount: number;
  readonly totalSections: number;
  readonly selectedTitle: string;
  readonly selectedStatus: string;
  readonly selectedDuration: string;
  readonly selectedTone: string;
  readonly selectedPacing: string;
  readonly selectedCreatedAt: string;
  readonly latestScriptDate: string;
  readonly hasSelectedScript: boolean;
  readonly sectionBreakdown: readonly U16ScriptSectionMetric[];
}

export interface U16Content {
  readonly locale: U16Locale;
  readonly eyebrow: string;
  readonly statusLabel: string;
  readonly backToYoutubeLabel: string;
  readonly activeScriptLabel: string;
  readonly scriptLibraryTitle: string;
  readonly scriptOutlineTitle: string;
  readonly telemetryTitle: string;
  readonly deliverySpecsTitle: string;
  readonly quickLinksTitle: string;
  readonly kpiTotalScriptsLabel: string;
  readonly kpiWordCountLabel: string;
  readonly kpiSectionsLabel: string;
  readonly kpiLatestDateLabel: string;
  readonly durationLabel: string;
  readonly toneLabel: string;
  readonly pacingLabel: string;
  readonly statusFieldLabel: string;
  readonly updatedLabel: string;
  readonly coverageLabel: string;
  readonly wordsUnit: string;
  readonly readySectionLabel: string;
  readonly emptySectionLabel: string;
  readonly linkStrategyLabel: string;
  readonly linkCalendarLabel: string;
  readonly linkAnalyticsLabel: string;
  readonly primaryActionLabel: string;
  readonly mobilePrimaryActionLabel: string;
  readonly brandName: string;
  readonly brandShortName: string;
  readonly workspaceLabel: string;
  readonly searchPlaceholder: string;
  readonly notificationsLabel: string;
  readonly defaultUserName: string;
  readonly defaultTierLabel: string;
  readonly scriptsUnit: string;
  readonly deskDarkNav: readonly U16NavItem[];
  readonly deskLightNav: readonly U16NavItem[];
  readonly mobDarkNav: readonly U16NavItem[];
  readonly mobLightNav: readonly U16NavItem[];
  readonly sectionLabels: {
    readonly hook: string;
    readonly introduction: string;
    readonly mainContent: string;
    readonly conclusion: string;
    readonly callToAction: string;
  };
}

const VI_CONTENT: U16Content = {
  locale: 'vi',
  eyebrow: 'KỊCH BẢN YOUTUBE',
  statusLabel: 'Đã đồng bộ',
  backToYoutubeLabel: 'Quay lại YouTube',
  activeScriptLabel: 'Kịch bản đang xem',
  scriptLibraryTitle: 'Thư viện kịch bản',
  scriptOutlineTitle: 'Cấu trúc kịch bản',
  telemetryTitle: 'Thông số kịch bản',
  deliverySpecsTitle: 'Thuộc tính biên tập',
  quickLinksTitle: 'Liên kết nhanh',
  kpiTotalScriptsLabel: 'Tổng kịch bản',
  kpiWordCountLabel: 'Số từ hiện tại',
  kpiSectionsLabel: 'Phần nội dung',
  kpiLatestDateLabel: 'Cập nhật gần nhất',
  durationLabel: 'Thời lượng',
  toneLabel: 'Giọng điệu',
  pacingLabel: 'Nhịp độ',
  statusFieldLabel: 'Trạng thái',
  updatedLabel: 'Ngày tạo',
  coverageLabel: 'Độ đầy đủ cấu trúc',
  wordsUnit: 'từ',
  readySectionLabel: 'Đã có nội dung',
  emptySectionLabel: 'Trống',
  linkStrategyLabel: 'Chiến lược nội dung',
  linkCalendarLabel: 'Lịch đăng video',
  linkAnalyticsLabel: 'Phân tích hiệu suất',
  primaryActionLabel: 'Chuyển sang Lịch đăng',
  mobilePrimaryActionLabel: 'Lịch đăng',
  brandName: 'Sophia AI',
  brandShortName: 'SOPHIA',
  workspaceLabel: 'Không gian làm việc',
  searchPlaceholder: 'Tìm kịch bản, chiến dịch...',
  notificationsLabel: 'Thông báo',
  defaultUserName: 'Tài khoản Sophia',
  defaultTierLabel: 'BASIC',
  scriptsUnit: 'kịch bản',
  deskDarkNav: [
    { id: 'studio', label: 'Studio', icon: 'smart_toy', href: '/dashboard/youtube/scripts', active: true },
    { id: 'video-studio', label: 'Video Studio', icon: 'videocam', href: '/dashboard/video-studio' },
    { id: 'pipeline', label: 'Quy trình', icon: 'account_tree', href: '/dashboard/campaigns' },
    { id: 'analytics', label: 'Phân tích', icon: 'analytics', href: '/dashboard/youtube/analytics' },
    { id: 'billing', label: 'Thanh toán', icon: 'receipt_long', href: '/dashboard/billing' },
    { id: 'settings', label: 'Cài đặt', icon: 'settings', href: '/dashboard/settings' },
  ],
  deskLightNav: [
    { id: 'home', label: 'Trang chủ', icon: 'home', href: '/dashboard' },
    { id: 'studio', label: 'Studio', icon: 'smart_toy', href: '/dashboard/video-studio' },
    { id: 'script-editor', label: 'Kịch bản', icon: 'code', href: '/dashboard/youtube/scripts', active: true },
    { id: 'research', label: 'Nghiên cứu', icon: 'science', href: '/dashboard/youtube/research' },
    { id: 'revenue', label: 'Doanh thu', icon: 'payments', href: '/dashboard/revenue' },
    { id: 'content', label: 'Nội dung', icon: 'article', href: '/dashboard/youtube/calendar' },
    { id: 'channels', label: 'Kênh', icon: 'hub', href: '/dashboard/publish/queue' },
    { id: 'settings', label: 'Cài đặt', icon: 'settings', href: '/dashboard/settings' },
  ],
  mobDarkNav: [
    { id: 'home', label: 'Trang chủ', icon: 'home', href: '/dashboard' },
    { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/video-studio' },
    { id: 'strategy', label: 'Chiến lược', icon: 'trending_up', href: '/dashboard/youtube/strategy' },
    { id: 'research', label: 'Nghiên cứu', icon: 'search', href: '/dashboard/youtube/research' },
    { id: 'scripts', label: 'Kịch bản', icon: 'code', href: '/dashboard/youtube/scripts', active: true },
    { id: 'templates', label: 'Mẫu', icon: 'grid_view', href: '/dashboard/youtube/calendar' },
    { id: 'profile', label: 'Hồ sơ', icon: 'account_circle', href: '/dashboard/settings' },
  ],
  mobLightNav: [
    { id: 'home', label: 'Trang chủ', icon: 'home', href: '/dashboard' },
    { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/video-studio' },
    { id: 'scripts', label: 'Kịch bản', icon: 'code', href: '/dashboard/youtube/scripts', active: true },
    { id: 'script-editor', label: 'Chiến lược', icon: 'terminal', href: '/dashboard/youtube/strategy' },
    { id: 'templates', label: 'Lịch đăng', icon: 'grid_view', href: '/dashboard/youtube/calendar' },
    { id: 'settings', label: 'Cài đặt', icon: 'settings', href: '/dashboard/settings' },
  ],
  sectionLabels: {
    hook: 'Mở đầu thu hút',
    introduction: 'Giới thiệu',
    mainContent: 'Nội dung chính',
    conclusion: 'Kết luận',
    callToAction: 'Kêu gọi hành động',
  },
};

const EN_CONTENT: U16Content = {
  locale: 'en',
  eyebrow: 'YOUTUBE SCRIPTS',
  statusLabel: 'Synced',
  backToYoutubeLabel: 'Back to YouTube',
  activeScriptLabel: 'Active Script',
  scriptLibraryTitle: 'Script Library',
  scriptOutlineTitle: 'Script Structure',
  telemetryTitle: 'Script Telemetry',
  deliverySpecsTitle: 'Editorial Specs',
  quickLinksTitle: 'Quick Links',
  kpiTotalScriptsLabel: 'Total Scripts',
  kpiWordCountLabel: 'Word Count',
  kpiSectionsLabel: 'Sections',
  kpiLatestDateLabel: 'Latest Update',
  durationLabel: 'Duration',
  toneLabel: 'Tone',
  pacingLabel: 'Pacing',
  statusFieldLabel: 'Status',
  updatedLabel: 'Created',
  coverageLabel: 'Structure Coverage',
  wordsUnit: 'words',
  readySectionLabel: 'Ready',
  emptySectionLabel: 'Empty',
  linkStrategyLabel: 'Content Strategy',
  linkCalendarLabel: 'Content Calendar',
  linkAnalyticsLabel: 'Performance Analytics',
  primaryActionLabel: 'Open Content Calendar',
  mobilePrimaryActionLabel: 'Calendar',
  brandName: 'Sophia AI',
  brandShortName: 'SOPHIA',
  workspaceLabel: 'Default Workspace',
  searchPlaceholder: 'Search scripts, pipelines...',
  notificationsLabel: 'Notifications',
  defaultUserName: 'Sophia Account',
  defaultTierLabel: 'BASIC',
  scriptsUnit: 'scripts',
  deskDarkNav: [
    { id: 'studio', label: 'Studio', icon: 'smart_toy', href: '/dashboard/youtube/scripts', active: true },
    { id: 'video-studio', label: 'Video Studio', icon: 'videocam', href: '/dashboard/video-studio' },
    { id: 'pipeline', label: 'Pipeline', icon: 'account_tree', href: '/dashboard/campaigns' },
    { id: 'analytics', label: 'Analytics', icon: 'analytics', href: '/dashboard/youtube/analytics' },
    { id: 'billing', label: 'Billing', icon: 'receipt_long', href: '/dashboard/billing' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: '/dashboard/settings' },
  ],
  deskLightNav: [
    { id: 'home', label: 'Home', icon: 'home', href: '/dashboard' },
    { id: 'studio', label: 'Studio', icon: 'smart_toy', href: '/dashboard/video-studio' },
    { id: 'script-editor', label: 'Script Editor', icon: 'code', href: '/dashboard/youtube/scripts', active: true },
    { id: 'research', label: 'Research', icon: 'science', href: '/dashboard/youtube/research' },
    { id: 'revenue', label: 'Revenue', icon: 'payments', href: '/dashboard/revenue' },
    { id: 'content', label: 'Content', icon: 'article', href: '/dashboard/youtube/calendar' },
    { id: 'channels', label: 'Channels', icon: 'hub', href: '/dashboard/publish/queue' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: '/dashboard/settings' },
  ],
  mobDarkNav: [
    { id: 'home', label: 'Home', icon: 'home', href: '/dashboard' },
    { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/video-studio' },
    { id: 'strategy', label: 'Strategy', icon: 'trending_up', href: '/dashboard/youtube/strategy' },
    { id: 'research', label: 'Research', icon: 'search', href: '/dashboard/youtube/research' },
    { id: 'scripts', label: 'Scripts', icon: 'code', href: '/dashboard/youtube/scripts', active: true },
    { id: 'templates', label: 'Templates', icon: 'grid_view', href: '/dashboard/youtube/calendar' },
    { id: 'profile', label: 'Profile', icon: 'account_circle', href: '/dashboard/settings' },
  ],
  mobLightNav: [
    { id: 'home', label: 'Home', icon: 'home', href: '/dashboard' },
    { id: 'studio', label: 'Studio', icon: 'neurology', href: '/dashboard/video-studio' },
    { id: 'scripts', label: 'Scripts', icon: 'code', href: '/dashboard/youtube/scripts', active: true },
    { id: 'script-editor', label: 'Editor', icon: 'terminal', href: '/dashboard/youtube/strategy' },
    { id: 'templates', label: 'Templates', icon: 'grid_view', href: '/dashboard/youtube/calendar' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: '/dashboard/settings' },
  ],
  sectionLabels: {
    hook: 'Hook',
    introduction: 'Introduction',
    mainContent: 'Main Content',
    conclusion: 'Conclusion',
    callToAction: 'Call to Action',
  },
};

export function buildU16Content(locale: U16Locale): U16Content {
  return locale === 'vi' ? VI_CONTENT : EN_CONTENT;
}
