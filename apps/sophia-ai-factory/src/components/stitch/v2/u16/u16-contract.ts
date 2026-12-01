export type U16Locale = 'vi' | 'en';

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
