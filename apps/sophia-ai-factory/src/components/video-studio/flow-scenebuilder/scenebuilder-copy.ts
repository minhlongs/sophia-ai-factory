/**
 * Sophia Flow SceneBuilder — Bilingual (VI / EN) Copy Dictionary.
 *
 * Scoped exclusively inside `flow-scenebuilder/` to prevent merge conflicts
 * on shared `messages/{vi,en}.json` files during parallel waves.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-copy
 */

import type { SceneBuilderLocale } from './scenebuilder-types';

export interface SceneBuilderCopy {
  readonly studioTitle: string;
  readonly studioSubtitle: string;
  readonly zeroCogsBadge: string;
  readonly ingredientsHeading: string;
  readonly ingredientKolLabel: string;
  readonly ingredientKolLocked: string;
  readonly ingredientKolHint: string;
  readonly ingredientScreenLabel: string;
  readonly screenSourceGuided: string;
  readonly screenSourceLiveTab: string;
  readonly screenSourceLocalFile: string;
  readonly recordTabIdle: string;
  readonly recordTabActive: string;
  readonly recordTabDone: string;
  readonly recordTabErrorFallback: string;
  readonly uploadDropzoneLabel: string;
  readonly uploadDropzoneHint: string;
  readonly clearLocalSource: string;
  readonly capturedClicksBadge: (count: number) => string;
  readonly layoutHeading: string;
  readonly layoutPip: string;
  readonly layoutSplit: string;
  readonly archetypeHeading: string;
  readonly archetypeSubtitle: string;
  readonly demoSpeedLabel: string;
  readonly layoutBadgeSplit: string;
  readonly layoutBadgePip: string;
  readonly previewHeading: string;
  readonly playLabel: string;
  readonly pauseLabel: string;
  readonly restartLabel: string;
  readonly exportIdle: string;
  readonly exportRunning: (pct: number) => string;
  readonly exportSuccess: (sizeLabel: string, backendLabel: string) => string;
  readonly exportBackendGpu: string;
  readonly exportBackendFallback: string;
  readonly exportErrorFallback: string;
  readonly downloadAgain: string;
  readonly timelineHeading: string;
  readonly scrubberAriaLabel: string;
  readonly trackV1: string;
  readonly trackV2: string;
  readonly trackV3: string;
  readonly trackAudio: string;
  readonly inspectorHeading: string;
  readonly topHookLabel: string;
  readonly couponCodeLabel: string;
  readonly activeBeatTitleLabel: string;
  readonly activeBeatScriptLabel: string;
  readonly beatDurationPrefix: string;
  readonly wordCountLabel: (count: number) => string;
}

export const SCENEBUILDER_COPY: Readonly<Record<SceneBuilderLocale, SceneBuilderCopy>> = {
  vi: {
    studioTitle: 'Sophia Flow SceneBuilder',
    studioSubtitle: 'Dựng video affiliate 9:16 60fps trực tiếp trên trình duyệt — xuất MP4 GPU 1080×1920.',
    zeroCogsBadge: '$0.00 Server · 0B R2',
    ingredientsHeading: 'Nguyên liệu cảnh quay',
    ingredientKolLabel: 'Nguyên liệu 1 · Danh tính KOL khóa cứng',
    ingredientKolLocked: 'Đã khóa 1 KOL duy nhất',
    ingredientKolHint: 'Giữ nguyên 1 người dẫn từ giây 0 đến 21.5s, chuyển mượt Full-Screen ↔ PiP/Split.',
    ingredientScreenLabel: 'Nguyên liệu 2 · Màn hình Micro-Demo SaaS',
    screenSourceGuided: 'Canvas SaaS mẫu 3 điểm zoom',
    screenSourceLiveTab: 'Bản quay Tab SaaS trực tiếp',
    screenSourceLocalFile: 'Video MP4/WebM cục bộ (0B upload)',
    recordTabIdle: 'Quay màn hình Tab SaaS 10s',
    recordTabActive: 'Đang quay Tab SaaS… Bấm để dừng',
    recordTabDone: 'Đã lưu clip & tọa độ click zoom 1.85x',
    recordTabErrorFallback: 'Trình duyệt không hỗ trợ hoặc bạn đã hủy quyền quay màn hình.',
    uploadDropzoneLabel: 'Chọn video MP4/WebM từ máy',
    uploadDropzoneHint: 'Phát trực tiếp qua URL cục bộ, không tải lên máy chủ Sophia.',
    clearLocalSource: 'Dùng lại Canvas mẫu',
    capturedClicksBadge: (count) => `${count} điểm zoom 1.85x`,
    layoutHeading: 'Bố cục KOL (nhịp 2.8s – 18.5s)',
    layoutPip: 'PiP góc nổi',
    layoutSplit: 'Chia đôi 60/40',
    archetypeHeading: '5 Mẫu Chuyển Đổi Affiliate 9:16',
    archetypeSubtitle: 'Chọn nhanh cấu trúc 60/40, phụ đề 4 từ giữa đường chia và tốc độ demo — giữ nguyên video màn hình đã quay.',
    demoSpeedLabel: 'Tốc độ Demo',
    layoutBadgeSplit: '60/40',
    layoutBadgePip: 'PiP',
    previewHeading: 'Xem trước trực tiếp 9:16 (60fps)',
    playLabel: 'Phát xem trước',
    pauseLabel: 'Tạm dừng',
    restartLabel: 'Về đầu 0.0s',
    exportIdle: 'Xuất MP4 GPU 1080×1920 (30fps)',
    exportRunning: (pct) => `Đang mã hóa MP4… ${pct}%`,
    exportSuccess: (sizeLabel, backendLabel) => `Đã xuất MP4 (${sizeLabel} · ${backendLabel})`,
    exportBackendGpu: 'WebCodecs GPU',
    exportBackendFallback: 'H.264 Fallback',
    exportErrorFallback: 'Không thể xuất file MP4. Vui lòng thử lại.',
    downloadAgain: 'Tải lại .mp4',
    timelineHeading: 'Timeline 4 Track (21.5s · 5 Nhịp)',
    scrubberAriaLabel: 'Thanh tua thời gian video',
    trackV1: 'V1 · Micro-Demo SaaS',
    trackV2: 'V2 · KOL Xuyên Suốt',
    trackV3: 'V3 · Karaoke An Toàn',
    trackAudio: 'A1+A2 · Giọng & Nhịp',
    inspectorHeading: 'Chỉnh nhanh nội dung hiển thị',
    topHookLabel: 'Nhãn Hook cố định phía trên',
    couponCodeLabel: 'Mã giảm giá trượt (3s cuối)',
    activeBeatTitleLabel: 'Tiêu đề nhịp đang chọn',
    activeBeatScriptLabel: 'Lời thoại & phụ đề karaoke nhịp đang chọn',
    beatDurationPrefix: 'Nhịp',
    wordCountLabel: (count) => `${count} từ`,
  },
  en: {
    studioTitle: 'Sophia Flow SceneBuilder',
    studioSubtitle: 'Interactive 9:16 60fps browser NLE with 1080×1920 WebCodecs GPU MP4 export.',
    zeroCogsBadge: '$0.00 COGS · 0B R2',
    ingredientsHeading: 'Scene Ingredients',
    ingredientKolLabel: 'Ingredient 1 · Locked Single KOL Identity',
    ingredientKolLocked: 'Single KOL Locked',
    ingredientKolHint: 'Keeps the same creator across all 21.5s with smooth Full-Screen ↔ PiP/Split transitions.',
    ingredientScreenLabel: 'Ingredient 2 · Product Micro-Demo Source',
    screenSourceGuided: 'Guided SaaS 3-Zoom Canvas',
    screenSourceLiveTab: 'Live SaaS Tab Recording',
    screenSourceLocalFile: 'Local MP4/WebM Clip (0B uploaded)',
    recordTabIdle: 'Record Live SaaS Tab (10s)',
    recordTabActive: 'Recording SaaS Tab… Click to Stop',
    recordTabDone: 'Clip & 1.85x click keyframes captured locally',
    recordTabErrorFallback: 'Screen capture is unavailable or permission was canceled.',
    uploadDropzoneLabel: 'Choose local MP4/WebM file',
    uploadDropzoneHint: 'Loaded via local object URL — zero bytes uploaded to Sophia.',
    clearLocalSource: 'Reset to Guided Canvas',
    capturedClicksBadge: (count) => `${count} focal zooms (1.85x)`,
    layoutHeading: 'KOL Layout (2.8s – 18.5s)',
    layoutPip: 'Floating PiP',
    layoutSplit: 'Split-Screen 60/40',
    archetypeHeading: '5 Global 9:16 Conversion Archetypes',
    archetypeSubtitle: '1-click proven 60/40 layouts, seam-safe 4-word captions & demo speed — preserves your captured screen clip.',
    demoSpeedLabel: 'Demo Speed',
    layoutBadgeSplit: '60/40',
    layoutBadgePip: 'PiP',
    previewHeading: 'Live 9:16 Preview (60fps)',
    playLabel: 'Play preview',
    pauseLabel: 'Pause preview',
    restartLabel: 'Restart 0.0s',
    exportIdle: 'Export 1080×1920 GPU MP4 (30fps)',
    exportRunning: (pct) => `Encoding MP4… ${pct}%`,
    exportSuccess: (sizeLabel, backendLabel) => `Exported MP4 (${sizeLabel} · ${backendLabel})`,
    exportBackendGpu: 'WebCodecs GPU',
    exportBackendFallback: 'H.264 Fallback',
    exportErrorFallback: 'Failed to export MP4. Please try again.',
    downloadAgain: 'Download .mp4',
    timelineHeading: '4-Track Timeline (21.5s · 5 Beats)',
    scrubberAriaLabel: 'Timeline playhead scrubber',
    trackV1: 'V1 · Micro-Demo',
    trackV2: 'V2 · KOL Continuity',
    trackV3: 'V3 · Safe Karaoke',
    trackAudio: 'A1+A2 · Voice & Bed',
    inspectorHeading: 'Inline Overlay & Beat Editor',
    topHookLabel: 'Persistent Top Hook Badge',
    couponCodeLabel: 'Sliding Coupon Toast (final 3s)',
    activeBeatTitleLabel: 'Active Beat Title',
    activeBeatScriptLabel: 'Active Beat Script & Karaoke Line',
    beatDurationPrefix: 'Beat',
    wordCountLabel: (count) => `${count} words`,
  },
};
