/**
 * Bilingual (VN + EN) Copy Dictionary for AutoCommercialFinisherCard.
 *
 * Customer-facing, zero developer jargon, zero raw tracking URLs.
 *
 * @module components/video-studio/auto-commercial-finisher/auto-commercial-finisher-copy
 */

export interface AutoCommercialFinisherCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly badgeIdle: string;
  readonly badgeMastering: string;
  readonly badgeCompleted: string;
  readonly badgeFallback: string;
  readonly layoutLabel: string;
  readonly layoutPip: string;
  readonly layoutSplit: string;
  readonly reMasterButton: string;
  readonly masteringButton: string;
  readonly downloadMasterButton: string;
  readonly downloadCloudFallbackButton: string;
  readonly fallbackNoticeTitle: string;
  readonly fallbackNoticeBody: string;
  readonly videoAriaLabel: string;
  readonly progressAriaLabel: string;
  readonly metaSpecPrefix: string;
}

const EN_COPY: AutoCommercialFinisherCopy = {
  title: 'Commercial Master Finisher',
  subtitle: '4-layer browser GPU finishing: PiP KOL, 1.85x zoom, coupon toast, and 3-bus audio.',
  badgeIdle: 'Ready to Master 4-Layer Commercial MP4',
  badgeMastering: 'Auto-Mastering 4-Layer Commercial MP4 (PiP + 1.85x Zoom + BGM)',
  badgeCompleted: 'Commercial Master MP4 Ready (1080×1920 • $0.00 Server Cost)',
  badgeFallback: 'Cloud MP4 Fallback Active (Browser WebCodecs Unavailable)',
  layoutLabel: 'KOL Layout',
  layoutPip: 'PiP Corner KOL',
  layoutSplit: '60/40 Split-Screen',
  reMasterButton: 'Re-Master 60fps MP4',
  masteringButton: 'Mastering Commercial MP4…',
  downloadMasterButton: 'Download Commercial Master MP4 (1080×1920)',
  downloadCloudFallbackButton: 'Download Raw Cloud MP4',
  fallbackNoticeTitle: 'Browser GPU finishing is unavailable on this device',
  fallbackNoticeBody:
    'Your rendered Cloud MP4 is ready below. Open in Chrome or Edge on desktop for automatic 4-layer PiP + 1.85x zoom finishing.',
  videoAriaLabel: 'Commercial master MP4 preview',
  progressAriaLabel: 'Commercial master export progress',
  metaSpecPrefix: 'Mastered locally',
};

const VI_COPY: AutoCommercialFinisherCopy = {
  title: 'Hậu Kỳ Video Thương Mại Tự Động',
  subtitle: 'Tự động ghép 4 lớp trên trình duyệt: KOL PiP, Zoom 1.85x, thẻ mã giảm giá và nhạc nền.',
  badgeIdle: 'Sẵn sàng hậu kỳ MP4 Thương mại 4 lớp',
  badgeMastering: 'Đang tự động hậu kỳ MP4 Thương mại 4 lớp (PiP + Zoom 1.85x + Nhạc nền)',
  badgeCompleted: 'MP4 Thương Mại 4 Lớp Đã Sẵn Sàng (1080×1920 • $0.00 Chi phí máy chủ)',
  badgeFallback: 'Đang dùng bản MP4 Cloud gốc (Trình duyệt chưa hỗ trợ WebCodecs)',
  layoutLabel: 'Bố cục KOL',
  layoutPip: 'PiP Góc Màn Hình',
  layoutSplit: 'Chia Đôi 60/40',
  reMasterButton: 'Xuất Lại MP4 60fps',
  masteringButton: 'Đang Xuất MP4 Thương Mại…',
  downloadMasterButton: 'Tải MP4 Thương Mại Đa Lớp (1080×1920)',
  downloadCloudFallbackButton: 'Tải MP4 Cloud Gốc',
  fallbackNoticeTitle: 'Thiết bị chưa hỗ trợ hậu kỳ GPU trên trình duyệt',
  fallbackNoticeBody:
    'Bản MP4 Cloud gốc của bạn đã sẵn sàng bên dưới. Mở bằng Chrome hoặc Edge trên máy tính để tự động ghép 4 lớp PiP + Zoom 1.85x.',
  videoAriaLabel: 'Xem trước video MP4 thương mại',
  progressAriaLabel: 'Tiến độ xuất video MP4 thương mại',
  metaSpecPrefix: 'Xử lý trực tiếp trên máy',
};

export function getAutoCommercialFinisherCopy(locale: 'vi' | 'en'): AutoCommercialFinisherCopy {
  return locale === 'vi' ? VI_COPY : EN_COPY;
}
