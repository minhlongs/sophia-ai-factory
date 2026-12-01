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

export interface U13Content {
  locale: U13Locale;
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
