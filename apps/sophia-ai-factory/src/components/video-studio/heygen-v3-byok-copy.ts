/**
 * Bilingual VN + EN copy dictionary for HeyGen v3 BYOK Quick Video Studio.
 *
 * @module components/video-studio/heygen-v3-byok-copy
 */

export type StudioLocale = 'vi' | 'en';
export type VideoPlatform = 'youtube_shorts' | 'tiktok' | 'instagram_reels';

export interface StudioCopy {
  badge: string;
  title: string;
  subtitle: string;
  setupWizardCta: string;
  noAvatarsHint: string;
  topicLabel: string;
  topicPlaceholder: string;
  nicheLabel: string;
  nichePlaceholder: string;
  platformLabel: string;
  languageLabel: string;
  avatarLabel: string;
  avatarAutoOption: string;
  loadingAvatars: string;
  submitIdle: string;
  submitSubmitting: string;
  submitRendering: string;
  renderingTitle: string;
  renderingDesc: string;
  jobIdLabel: string;
  successTitle: string;
  successDesc: string;
  downloadMp4: string;
  createAnother: string;
  errorPrefix: string;
  errorEmptyTopic: string;
  errorMissingByok: string;
  errorGeneric: string;
  errorRenderFailed: string;
  platforms: Record<VideoPlatform, string>;
  languages: Record<StudioLocale, string>;
}

const COPY_VI: StudioCopy = {
  badge: 'HeyGen v3 BYOK · MP4 Studio',
  title: 'Tạo Video AI Nhanh (HeyGen v3 BYOK)',
  subtitle:
    'Nhập chủ đề affiliate — Sophia tự viết kịch bản, dựng video HeyGen v3 bằng khóa BYOK của bạn và xuất MP4 sẵn sàng đăng tải.',
  setupWizardCta: 'Mở Setup Wizard để thêm khóa HeyGen',
  noAvatarsHint:
    'Chưa tải được danh sách avatar HeyGen (chưa có khóa BYOK hoặc kết nối bị gián đoạn). Bạn có thể cấu hình khóa tại Setup Wizard.',
  topicLabel: 'Chủ đề video',
  topicPlaceholder: 'Ví dụ: 3 lý do phần mềm quản lý tài chính giúp CEO tiết kiệm 10 giờ/tuần',
  nicheLabel: 'Ngách / Sản phẩm (tùy chọn)',
  nichePlaceholder: 'Ví dụ: SaaS, tài chính cá nhân, sức khỏe',
  platformLabel: 'Nền tảng mục tiêu',
  languageLabel: 'Ngôn ngữ kịch bản',
  avatarLabel: 'Avatar HeyGen v3 (tùy chọn)',
  avatarAutoOption: 'Tự động chọn avatar mặc định',
  loadingAvatars: 'Đang tải danh sách avatar HeyGen v3...',
  submitIdle: 'Tạo Video MP4 Ngay',
  submitSubmitting: 'Đang gửi yêu cầu tạo video...',
  submitRendering: 'Đang dựng video trên HeyGen v3...',
  renderingTitle: 'Video đang được dựng trên HeyGen v3',
  renderingDesc: 'Hệ thống tự động kiểm tra trạng thái mỗi 5 giây. Vui lòng giữ tab này mở.',
  jobIdLabel: 'Mã tiến trình',
  successTitle: 'Video MP4 đã sẵn sàng',
  successDesc: 'Xem trước trực tiếp bên dưới hoặc tải tệp MP4 về máy để đăng tải.',
  downloadMp4: 'Tải xuống MP4',
  createAnother: 'Tạo video khác',
  errorPrefix: 'Không thể tạo video:',
  errorEmptyTopic: 'Vui lòng nhập chủ đề video trước khi tạo.',
  errorMissingByok:
    'Bạn chưa cấu hình khóa API HeyGen BYOK. Hãy thêm khóa trong Setup Wizard để dựng video.',
  errorGeneric: 'Đã xảy ra lỗi khi gửi yêu cầu tạo video. Vui lòng thử lại.',
  errorRenderFailed: 'HeyGen báo lỗi trong quá trình dựng video.',
  platforms: {
    youtube_shorts: 'YouTube Shorts',
    tiktok: 'TikTok',
    instagram_reels: 'Instagram Reels',
  },
  languages: {
    vi: 'Tiếng Việt (VI)',
    en: 'English (EN)',
  },
};

const COPY_EN: StudioCopy = {
  badge: 'HeyGen v3 BYOK · MP4 Studio',
  title: 'Quick AI Video Studio (HeyGen v3 BYOK)',
  subtitle:
    'Enter an affiliate topic — Sophia writes the script, renders via your HeyGen v3 BYOK key, and delivers a downloadable MP4.',
  setupWizardCta: 'Open Setup Wizard to add HeyGen key',
  noAvatarsHint:
    'Could not load HeyGen avatars yet (BYOK key not configured or provider unavailable). Configure your key in Setup Wizard.',
  topicLabel: 'Video topic',
  topicPlaceholder: 'e.g. 3 reasons finance automation saves solo founders 10 hours/week',
  nicheLabel: 'Niche / Product (optional)',
  nichePlaceholder: 'e.g. SaaS, personal finance, wellness',
  platformLabel: 'Target platform',
  languageLabel: 'Script language',
  avatarLabel: 'HeyGen v3 Avatar Look (optional)',
  avatarAutoOption: 'Auto-select default avatar',
  loadingAvatars: 'Loading HeyGen v3 avatar looks...',
  submitIdle: 'Generate MP4 Video',
  submitSubmitting: 'Submitting video mission...',
  submitRendering: 'Rendering on HeyGen v3...',
  renderingTitle: 'Rendering your video on HeyGen v3',
  renderingDesc: 'Automatically polling render status every 5 seconds. Keep this tab open.',
  jobIdLabel: 'Job ID',
  successTitle: 'Your MP4 video is ready',
  successDesc: 'Preview below or download the MP4 file directly.',
  downloadMp4: 'Download MP4',
  createAnother: 'Create another video',
  errorPrefix: 'Video generation failed:',
  errorEmptyTopic: 'Please enter a video topic before generating.',
  errorMissingByok:
    'Your HeyGen BYOK API key is not configured yet. Add it in Setup Wizard to render videos.',
  errorGeneric: 'Unable to submit video mission. Please try again.',
  errorRenderFailed: 'HeyGen reported an error while rendering your video.',
  platforms: {
    youtube_shorts: 'YouTube Shorts',
    tiktok: 'TikTok',
    instagram_reels: 'Instagram Reels',
  },
  languages: {
    vi: 'Tiếng Việt (VI)',
    en: 'English (EN)',
  },
};

export function getStudioCopy(locale: StudioLocale): StudioCopy {
  return locale === 'vi' ? COPY_VI : COPY_EN;
}
