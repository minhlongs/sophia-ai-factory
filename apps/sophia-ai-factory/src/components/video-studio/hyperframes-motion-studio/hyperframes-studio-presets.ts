/**
 * Sophia HyperFrames Motion Studio — 6 Apache-2.0 Commercial SaaS Affiliate B-Roll Presets.
 *
 * Self-contained preset schema & timing helpers so Wave-18B compiles independently
 * of sibling branches while maintaining full convergence compatibility.
 *
 * @module components/video-studio/hyperframes-motion-studio/hyperframes-studio-presets
 */

export type HyperFramesStudioLocale = 'vi' | 'en';

export type HyperFramesBlockId =
  | 'apple_money_count'
  | 'app_showcase_3d'
  | 'bar_chart_race_roi'
  | 'ai_chat_reveal'
  | 'code_terminal_2026'
  | 'kinetic_3d_caption_orbit';

export type HyperFramesAspectRatio = '9:16' | '16:9';
export type HyperFramesFps = 60 | 30;
export type HyperFramesDurationSec = 4 | 6;

export type HyperFramesSeamTransition =
  | 'camera_dolly_zoom'
  | 'beat_freeze_cut'
  | 'chromatic_radial_split';

export interface HyperFramesFrameCutMarker {
  readonly frame: number;
  readonly timeSec: number;
  readonly label: string;
}

export interface HyperFramesStudioPreset {
  readonly id: HyperFramesBlockId;
  readonly badge: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly descriptionVi: string;
  readonly descriptionEn: string;
  readonly defaultHeadlineVi: string;
  readonly defaultHeadlineEn: string;
  readonly defaultKpiMetric: string;
  readonly beforeRoiValue: number;
  readonly afterRoiValue: number;
  readonly beforeLabelVi: string;
  readonly beforeLabelEn: string;
  readonly afterLabelVi: string;
  readonly afterLabelEn: string;
  readonly vanityCoupon: string;
  readonly defaultAspectRatio: HyperFramesAspectRatio;
  readonly defaultFps: HyperFramesFps;
  readonly defaultDurationSec: HyperFramesDurationSec;
  readonly defaultSeamTransition: HyperFramesSeamTransition;
}

export interface HyperFramesStudioConfig {
  readonly presetId: HyperFramesBlockId;
  readonly locale: HyperFramesStudioLocale;
  readonly aspectRatio: HyperFramesAspectRatio;
  readonly fps: HyperFramesFps;
  readonly durationSec: HyperFramesDurationSec;
  readonly seamTransition: HyperFramesSeamTransition;
  readonly headline: string;
  readonly kpiMetric: string;
  readonly vanityCoupon: string;
  readonly customFrameCuts?: readonly HyperFramesFrameCutMarker[];
}

export const HYPERFRAMES_STUDIO_PRESETS: readonly HyperFramesStudioPreset[] = [
  {
    id: 'apple_money_count',
    badge: '01 · KPI ROLLER',
    titleVi: 'Đếm Doanh Thu Apple Style',
    titleEn: 'Apple-Style Money Counter',
    descriptionVi: 'Số doanh thu hoa hồng cuộn mượt 60fps với tabular-nums sắc nét.',
    descriptionEn: 'Silky 60fps rolling affiliate commission counter with crisp tabular numerals.',
    defaultHeadlineVi: 'Hoa hồng Affiliate tự động mỗi tháng',
    defaultHeadlineEn: 'Automated Monthly Affiliate Commissions',
    defaultKpiMetric: '$14,820',
    beforeRoiValue: 1850,
    afterRoiValue: 14820,
    beforeLabelVi: 'Thủ công',
    beforeLabelEn: 'Manual',
    afterLabelVi: 'Sophia AI',
    afterLabelEn: 'Sophia AI',
    vanityCoupon: 'SOPHIA30',
    defaultAspectRatio: '9:16',
    defaultFps: 60,
    defaultDurationSec: 4,
    defaultSeamTransition: 'camera_dolly_zoom',
  },
  {
    id: 'app_showcase_3d',
    badge: '02 · SAAS 3D',
    titleVi: 'Trình Diễn SaaS 3D Nổi',
    titleEn: '3D SaaS App Showcase',
    descriptionVi: 'Khung trình duyệt SaaS nổi với thẻ chỉ số chuyển đổi & CTA ưu đãi.',
    descriptionEn: 'Elevated SaaS browser chrome with live conversion cards and vanity CTA.',
    defaultHeadlineVi: 'Một cú nhấp tạo 30 video bán hàng',
    defaultHeadlineEn: 'One Click Generates 30 Converting Videos',
    defaultKpiMetric: '4.8x ROAS',
    beforeRoiValue: 1.2,
    afterRoiValue: 4.8,
    beforeLabelVi: 'Quay tay',
    beforeLabelEn: 'Manual Edit',
    afterLabelVi: 'Tự động',
    afterLabelEn: 'Automated',
    vanityCoupon: 'SOPHIA30',
    defaultAspectRatio: '9:16',
    defaultFps: 60,
    defaultDurationSec: 6,
    defaultSeamTransition: 'camera_dolly_zoom',
  },
  {
    id: 'bar_chart_race_roi',
    badge: '03 · ROI RACE',
    titleVi: 'Biểu Đồ Đua ROI Trước / Sau',
    titleEn: 'Before / After ROI Bar Race',
    descriptionVi: 'So sánh trực quan tốc độ tăng trưởng ROI trước và sau khi dùng SaaS.',
    descriptionEn: 'Animated before-and-after ROI bar race proving affiliate uplift.',
    defaultHeadlineVi: 'Tăng 6.4x tỷ lệ chuyển đổi trong 14 ngày',
    defaultHeadlineEn: '6.4x Conversion Uplift in 14 Days',
    defaultKpiMetric: '+540% ROI',
    beforeRoiValue: 100,
    afterRoiValue: 640,
    beforeLabelVi: 'Trước',
    beforeLabelEn: 'Before',
    afterLabelVi: 'Sau',
    afterLabelEn: 'After',
    vanityCoupon: 'SOPHIA30',
    defaultAspectRatio: '16:9',
    defaultFps: 60,
    defaultDurationSec: 6,
    defaultSeamTransition: 'beat_freeze_cut',
  },
  {
    id: 'ai_chat_reveal',
    badge: '04 · AI PROMPT',
    titleVi: 'Hé Lộ Hội Thoại AI Prompt',
    titleEn: 'AI Chat Prompt Reveal',
    descriptionVi: 'Mô phỏng nhập lệnh prompt AI tạo kịch bản & link affiliate tức thì.',
    descriptionEn: 'Streaming AI prompt-to-script reveal for SaaS workflow demos.',
    defaultHeadlineVi: 'Nhập link sản phẩm, AI viết kịch bản viral',
    defaultHeadlineEn: 'Paste Product URL, AI Drafts Viral Script',
    defaultKpiMetric: '12s / Clip',
    beforeRoiValue: 90,
    afterRoiValue: 12,
    beforeLabelVi: '90 phút',
    beforeLabelEn: '90 mins',
    afterLabelVi: '12 giây',
    afterLabelEn: '12 secs',
    vanityCoupon: 'SOPHIA30',
    defaultAspectRatio: '9:16',
    defaultFps: 60,
    defaultDurationSec: 4,
    defaultSeamTransition: 'beat_freeze_cut',
  },
  {
    id: 'code_terminal_2026',
    badge: '05 · TERMINAL',
    titleVi: 'Terminal Tự Động Hóa 2026',
    titleEn: '2026 Automation Terminal',
    descriptionVi: 'Dòng lệnh JetBrains Mono mô phỏng pipeline xuất video không tốn phí server.',
    descriptionEn: 'JetBrains Mono telemetry terminal showcasing $0.00 WebCodecs export.',
    defaultHeadlineVi: 'Xuất MP4 60fps ngay trên GPU trình duyệt',
    defaultHeadlineEn: 'Render 60fps MP4 Directly on Browser GPU',
    defaultKpiMetric: '$0.00 COGS',
    beforeRoiValue: 49,
    afterRoiValue: 0,
    beforeLabelVi: 'Cloud GPU',
    beforeLabelEn: 'Cloud GPU',
    afterLabelVi: 'WebCodecs',
    afterLabelEn: 'WebCodecs',
    vanityCoupon: 'SOPHIA30',
    defaultAspectRatio: '16:9',
    defaultFps: 60,
    defaultDurationSec: 4,
    defaultSeamTransition: 'chromatic_radial_split',
  },
  {
    id: 'kinetic_3d_caption_orbit',
    badge: '06 · KINETIC 3D',
    titleVi: 'Chữ Chuyển Động Quỹ Đạo 3D',
    titleEn: 'Kinetic 3D Caption Orbit',
    descriptionVi: 'Phụ đề tiếng Việt sắc nét với vệ tinh ưu đãi quay quanh vùng an toàn.',
    descriptionEn: 'High-contrast kinetic hook captions with orbiting discount badges.',
    defaultHeadlineVi: 'Ngừng đốt ngân sách quảng cáo ngay hôm nay',
    defaultHeadlineEn: 'Stop Burning Paid Ad Spend Today',
    defaultKpiMetric: '98.4% Hook',
    beforeRoiValue: 28,
    afterRoiValue: 98,
    beforeLabelVi: 'Thường',
    beforeLabelEn: 'Standard',
    afterLabelVi: 'HyperFrames',
    afterLabelEn: 'HyperFrames',
    vanityCoupon: 'SOPHIA30',
    defaultAspectRatio: '9:16',
    defaultFps: 60,
    defaultDurationSec: 4,
    defaultSeamTransition: 'chromatic_radial_split',
  },
] as const;

export const HYPERFRAMES_SEAM_TRANSITIONS: readonly {
  readonly id: HyperFramesSeamTransition;
  readonly labelVi: string;
  readonly labelEn: string;
}[] = [
  {
    id: 'camera_dolly_zoom',
    labelVi: 'Camera Dolly Zoom',
    labelEn: 'Camera Dolly Zoom',
  },
  {
    id: 'beat_freeze_cut',
    labelVi: 'Beat Freeze Cut',
    labelEn: 'Beat Freeze Cut',
  },
  {
    id: 'chromatic_radial_split',
    labelVi: 'Chromatic Radial Split',
    labelEn: 'Chromatic Radial Split',
  },
] as const;

export function getHyperFramesPresetById(id: HyperFramesBlockId): HyperFramesStudioPreset {
  return (
    HYPERFRAMES_STUDIO_PRESETS.find((preset) => preset.id === id) ?? HYPERFRAMES_STUDIO_PRESETS[0]!
  );
}

export function resolveHyperFramesDimensions(aspectRatio: HyperFramesAspectRatio): {
  readonly width: number;
  readonly height: number;
} {
  return aspectRatio === '16:9' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 };
}

export function createDefaultHyperFramesConfig(
  presetId: HyperFramesBlockId = 'apple_money_count',
  locale: HyperFramesStudioLocale = 'vi',
): HyperFramesStudioConfig {
  const preset = getHyperFramesPresetById(presetId);
  return {
    presetId: preset.id,
    locale,
    aspectRatio: preset.defaultAspectRatio,
    fps: preset.defaultFps,
    durationSec: preset.defaultDurationSec,
    seamTransition: preset.defaultSeamTransition,
    headline: locale === 'vi' ? preset.defaultHeadlineVi : preset.defaultHeadlineEn,
    kpiMetric: preset.defaultKpiMetric,
    vanityCoupon: preset.vanityCoupon,
  };
}

/**
 * Computes exact truncated `frame ÷ fps` timestamp to 6 decimals (never rounded up),
 * matching the GEC HyperFrames Lab frame-boundary rule (e.g. `83 / 30` → `2.766666s`).
 */
export function formatTruncatedFrameTimestamp(
  frameIndex: number,
  fps: HyperFramesFps,
): string {
  const safeFrame = Number.isFinite(frameIndex) ? Math.max(0, Math.floor(frameIndex)) : 0;
  const safeFps = fps > 0 ? fps : 60;
  const microSeconds = Math.trunc((safeFrame * 1_000_000) / safeFps);
  const wholeSec = Math.floor(microSeconds / 1_000_000);
  const fracPart = String(microSeconds % 1_000_000).padStart(6, '0');
  return `${wholeSec}.${fracPart}s`;
}

function parseSingleFrameCutMarker(
  item: unknown,
  index: number,
  fps: HyperFramesFps,
): HyperFramesFrameCutMarker | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;
  if (typeof record.frame !== 'number' || !Number.isFinite(record.frame)) return null;

  const frame = Math.max(0, Math.floor(record.frame));
  const timeSec =
    typeof record.timeSec === 'number' && Number.isFinite(record.timeSec)
      ? Math.max(0, record.timeSec)
      : Math.trunc((frame * 1_000_000) / fps) / 1_000_000;
  const rawLabel = typeof record.label === 'string' ? record.label.trim() : '';
  const label = rawLabel.length > 0 ? rawLabel.slice(0, 32) : `CUT #${index + 1}`;
  return { frame, timeSec, label };
}

/**
 * Parses optional GEC Lab frame-cut JSON timing markers (`[{ frame, timeSec?, label? }]`).
 * Returns `null` when JSON is invalid or does not contain an array of valid markers.
 */
export function parseCustomFrameCutsJson(
  rawJson: string,
  fps: HyperFramesFps = 60,
): readonly HyperFramesFrameCutMarker[] | null {
  const trimmed = rawJson.trim();
  if (!trimmed) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return null;
    const markers: HyperFramesFrameCutMarker[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const marker = parseSingleFrameCutMarker(parsed[i], i, fps);
      if (!marker) return null;
      markers.push(marker);
    }
    return markers;
  } catch {
    return null;
  }
}
