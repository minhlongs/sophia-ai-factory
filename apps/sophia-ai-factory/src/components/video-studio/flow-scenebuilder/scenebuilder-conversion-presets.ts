/**
 * Sophia Flow SceneBuilder — 5 Global High-Converting AI KOL Archetype Presets.
 *
 * Bilingual (VI / EN) 9:16 conversion templates grounded in global short-form
 * affiliate benchmarks (Riley Brown, Futurepedia, AI Advantage, Lu do Magalu, OpusClip).
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-conversion-presets
 */

import { rebuildProjectCaptions } from './scenebuilder-starter-project';
import type {
  DemoPlaybackRateOption,
  FlowConversionArchetypeId,
  KolCompositeMode,
  KolDemoLayoutPreference,
  SceneBuilderBeat,
  SceneBuilderBeatPhase,
  SceneBuilderFocalClick,
  SceneBuilderLocale,
  SceneBuilderProject,
} from './scenebuilder-types';

export interface FlowConversionArchetypePreset {
  readonly id: FlowConversionArchetypeId;
  readonly kolLayoutPreference: KolDemoLayoutPreference;
  readonly demoPlaybackRate: DemoPlaybackRateOption;
  readonly durationMs: number;
  readonly referenceTag: string;
  readonly name: Readonly<Record<SceneBuilderLocale, string>>;
  readonly summary: Readonly<Record<SceneBuilderLocale, string>>;
  readonly topHookBadge: Readonly<Record<SceneBuilderLocale, string>>;
  readonly couponCode: string;
  readonly beats: Readonly<Record<SceneBuilderLocale, readonly SceneBuilderBeat[]>>;
  readonly focalClicks: Readonly<Record<SceneBuilderLocale, readonly SceneBuilderFocalClick[]>>;
}

type BeatTuple = readonly [
  phase: SceneBuilderBeatPhase,
  startMs: number,
  endMs: number,
  stepTitle: string,
  screenCaption: string,
  scriptLine: string,
  roiBadge?: string,
];

function buildPresetBeats(
  prefix: string,
  demoLayout: KolDemoLayoutPreference,
  rows: readonly BeatTuple[],
): readonly SceneBuilderBeat[] {
  return rows.map(([phase, startMs, endMs, stepTitle, screenCaption, scriptLine, roiBadge], i) => {
    const kolMode: KolCompositeMode =
      phase === 'hook' || phase === 'cta_toast' ? 'fullscreen_cutback' : demoLayout;
    return {
      id: `${prefix}-b${i + 1}-${phase}`,
      index: i + 1,
      startMs,
      endMs,
      phase,
      kolMode,
      stepTitle,
      screenCaption,
      scriptLine,
      ...(roiBadge ? { roiBadge } : {}),
    };
  });
}

function buildClicks(
  prefix: string,
  specs: readonly (readonly [number, number, number, string])[],
): readonly SceneBuilderFocalClick[] {
  return specs.map(([timestampMs, x, y, label], i) => ({
    id: `${prefix}-click-${i + 1}`,
    timestampMs,
    x,
    y,
    targetScale: 1.85,
    holdMs: 1700,
    label,
  }));
}

export const FLOW_CONVERSION_ARCHETYPE_PRESETS: readonly FlowConversionArchetypePreset[] = [
  {
    id: 'saas_split_60_40',
    kolLayoutPreference: 'split_bottom_40',
    demoPlaybackRate: 1.65,
    durationMs: 21_500,
    referenceTag: 'Riley Brown',
    name: { vi: '60/40 Demo SaaS Trực Tiếp', en: '60/40 Live SaaS Workflow' },
    summary: {
      vi: '60% màn hình tốc độ 1.65x + 40% KOL dẫn, 3 điểm zoom 1.85x.',
      en: 'Top 60% 1.65x live screen + bottom 40% locked KOL with 3 spring zooms.',
    },
    topHookBadge: { vi: 'DEMO THẬT · 60/40 1.65x', en: 'LIVE SAAS · 60/40 1.65x' },
    couponCode: 'SOPHIA30',
    beats: {
      vi: buildPresetBeats('saas6040-vi', 'split_bottom_40', [
        ['hook', 0, 2800, 'Mở đầu chống quảng cáo', '30 giây dựng video affiliate', 'Đừng đốt tiền chạy ads nữa, xem cách tôi dựng video affiliate trong 30 giây.'],
        ['agitation', 2800, 6200, 'Vấn đề quay dựng thủ công', 'Bỏ qua Premiere nặng máy', 'Bình thường phải quay màn hình, cắt zoom rồi chèn phụ đề mất cả buổi chiều.'],
        ['micro_demo', 6200, 15500, 'Demo 3 cú click zoom 1.85x', 'Màn hình trên 60% · KOL dưới 40%', 'Chọn tab SaaS, bấm 3 điểm chính để máy tự zoom mượt và giữ mặt KOL cố định.'],
        ['roi_proof', 15500, 18500, 'Xuất MP4 GPU $0 chi phí', '1080×1920 30fps ngay trình duyệt', 'Xuất thẳng file MP4 sắc nét bằng GPU trình duyệt, không tốn phí server.', '$0.00 chi phí · 0B R2'],
        ['cta_toast', 18500, 21500, 'CTA mã ưu đãi ghim bio', 'Nhập mã SOPHIA30 hôm nay', 'Thử ngay trên trình duyệt và nhập mã SOPHIA30 để nhận ưu đãi hôm nay.'],
      ]),
      en: buildPresetBeats('saas6040-en', 'split_bottom_40', [
        ['hook', 0, 2800, 'Anti-Ad Hook', '30s affiliate video workflow', 'Stop burning cash on ads, watch how I build an affiliate demo in 30 seconds.'],
        ['agitation', 2800, 6200, 'Manual Editing Bottleneck', 'Skip heavy timeline editors', 'Normally recording screens, keyframing zooms, and syncing captions takes hours.'],
        ['micro_demo', 6200, 15500, '3-Click 1.85x Spring Demo', 'Top 60% screen · Bottom 40% KOL', 'Pick your SaaS tab, click 3 key actions for smooth zoom while keeping one KOL locked.'],
        ['roi_proof', 15500, 18500, 'Zero-COGS GPU MP4 Export', '1080×1920 30fps in browser', 'Export a crisp MP4 straight on your browser GPU with zero cloud render fees.', '$0.00 COGS · 0B R2'],
        ['cta_toast', 18500, 21500, 'Coupon-Lock CTA', 'Use code SOPHIA30 below', 'Try it in your browser now and apply code SOPHIA30 pinned right below.'],
      ]),
    },
    focalClicks: {
      vi: buildClicks('saas6040-vi', [[7000, 0.34, 0.38, 'Chọn chiến dịch'], [10200, 0.66, 0.48, 'Bật Auto Zoom'], [13200, 0.52, 0.64, 'Xuất MP4 1080p']]),
      en: buildClicks('saas6040-en', [[7000, 0.34, 0.38, 'Select Campaign'], [10200, 0.66, 0.48, 'Enable Auto Zoom'], [13200, 0.52, 0.64, 'Export 1080p MP4']]),
    },
  },
  {
    id: 'three_tool_replacement',
    kolLayoutPreference: 'split_bottom_40',
    demoPlaybackRate: 1.85,
    durationMs: 21_500,
    referenceTag: 'Futurepedia',
    name: { vi: '"Ngừng Dùng X" · Thay 3 Bước', en: '"Stop Using X" · 3-Step Swap' },
    summary: {
      vi: 'Nhịp nhanh 1.85x: Nỗi đau → So sánh công cụ cũ/mới → Khóa mã ưu đãi.',
      en: 'Fast 1.85x pace: Pain hook → Old vs New workflow swap → Coupon lock.',
    },
    topHookBadge: { vi: 'NGỪNG DÙNG CÁCH CŨ · 1.85x', en: 'STOP USING OLD TOOLS · 1.85x' },
    couponCode: 'SWAP30',
    beats: {
      vi: buildPresetBeats('swap3-vi', 'split_bottom_40', [
        ['hook', 0, 2800, 'Ngừng dùng cách dựng cũ', 'Thay 3 app bằng 1 luồng', 'Ngừng trả tiền cho 3 công cụ rời rạc khi một luồng duy nhất làm xong hết.'],
        ['agitation', 2800, 6200, 'So sánh công cụ cũ vs mới', 'Tốn thời gian xuất đi xuất lại', 'Cách cũ phải quay màn hình, tải lên rồi ghép mặt người dẫn qua 3 phần mềm.'],
        ['micro_demo', 6200, 15500, '3 bước thay thế trực tiếp', 'Dán link · Quay 1.85x · Xuất MP4', 'Bước 1 dán link sản phẩm, bước 2 chạy demo 1.85x, bước 3 chèn phụ đề 4 từ tự động.'],
        ['roi_proof', 15500, 18500, 'Rút ngắn quy trình 3 bước', 'Chạy 100% trên trình duyệt', 'Gọn quy trình từ nhiều giờ xuống vài phút ngay trên máy bạn.', '3 bước · 1 trình duyệt'],
        ['cta_toast', 18500, 21500, 'Khóa ưu đãi đổi công cụ', 'Nhập mã SWAP30 ngay dưới', 'Bấm link ghim và dùng mã SWAP30 để dùng thử miễn phí ngay hôm nay.'],
      ]),
      en: buildPresetBeats('swap3-en', 'split_bottom_40', [
        ['hook', 0, 2800, 'Stop Using Legacy Tools', 'Replace 3 apps with 1 flow', 'Stop paying for three separate video tools when one browser flow handles it all.'],
        ['agitation', 2800, 6200, 'Old Tool vs New Workflow', 'No more export-reupload loops', 'The old stack forces screen capture, cloud upload, and manual caption alignment.'],
        ['micro_demo', 6200, 15500, '3-Step Live Replacement', 'Paste URL · 1.85x Demo · Export', 'Step one paste your link, step two run 1.85x demo, step three lock 4-word captions.'],
        ['roi_proof', 15500, 18500, 'One-Tab Workflow Proof', 'Runs locally on your GPU', 'Replace a multi-hour editing stack with one repeatable browser workflow.', '3 Steps · 1 Tab'],
        ['cta_toast', 18500, 21500, 'Coupon-Lock CTA', 'Apply SWAP30 at link below', 'Tap the pinned link and enter code SWAP30 to test the full flow today.'],
      ]),
    },
    focalClicks: {
      vi: buildClicks('swap3-vi', [[6800, 0.28, 0.36, 'Bước 1: Nhập URL'], [10000, 0.62, 0.5, 'Bước 2: So sánh'], [13000, 0.54, 0.62, 'Bước 3: Xuất ngay']]),
      en: buildClicks('swap3-en', [[6800, 0.28, 0.36, 'Step 1: Paste URL'], [10000, 0.62, 0.5, 'Step 2: Compare'], [13000, 0.54, 0.62, 'Step 3: Export']]),
    },
  },
  {
    id: 'calm_b2b_micro_feature',
    kolLayoutPreference: 'pip_bottom_right',
    demoPlaybackRate: 1.5,
    durationMs: 20_000,
    referenceTag: 'AI Advantage',
    name: { vi: 'B2B Tính Năng Ẩn (20s)', en: 'Zero-Hype B2B Feature (20s)' },
    summary: {
      vi: 'PiP điềm tĩnh 1.5x cho tệp B2B US/EU/DACH, tập trung minh chứng tiết kiệm thời gian.',
      en: 'Calm 1.5x PiP demo for US/EU/DACH B2B buyers with concrete time-saved proof.',
    },
    topHookBadge: { vi: 'B2B WORKFLOW · 20 GIÂY', en: 'B2B MICRO-FEATURE · 20S' },
    couponCode: 'TEAM20',
    beats: {
      vi: buildPresetBeats('calmb2b-vi', 'pip_bottom_right', [
        ['hook', 0, 2600, 'Tính năng ẩn tiết kiệm giờ làm', 'Không thổi phồng · Xem thực tế', 'Một tính năng nhỏ ít đội ngũ để ý nhưng giúp giảm hẳn thao tác lặp mỗi tuần.'],
        ['agitation', 2600, 5600, 'Điểm nghẽn vận hành B2B', 'Kiểm duyệt từng bước rõ ràng', 'Khi xuất nhiều biến thể cho từng thị trường, khâu đồng bộ phụ đề rất dễ sai sót.'],
        ['micro_demo', 5600, 14400, 'Minh họa 1 tính năng cốt lõi', 'Tốc độ 1.5x dễ theo dõi', 'Chỉ bật mẫu chuẩn, chọn tốc độ 1.5x và kiểm tra trước từng khung hình 9:16.'],
        ['roi_proof', 14400, 17200, 'Minh chứng thời gian thực', 'Giữ nguyên cấu trúc dữ liệu', 'Mọi bước đều kiểm soát được trên trình duyệt, không đẩy dữ liệu thô lên cloud.', '100% cục bộ · Kiểm soát rõ'],
        ['cta_toast', 17200, 20000, 'Dùng thử cho đội ngũ', 'Mã TEAM20 ở phần mô tả', 'Link tài liệu và mã TEAM20 được ghim ngay bên dưới để đội bạn kiểm chứng.'],
      ]),
      en: buildPresetBeats('calmb2b-en', 'pip_bottom_right', [
        ['hook', 0, 2600, 'Quiet B2B Time-Saver', 'Zero hype · Real screen proof', 'Here is one overlooked workflow setting that removes repetitive weekly editing work.'],
        ['agitation', 2600, 5600, 'Operational Bottleneck', 'Consistent QA across regions', 'Shipping localized vertical demos across teams usually breaks caption alignment.'],
        ['micro_demo', 5600, 14400, 'Single-Feature Walkthrough', 'Steady 1.5x guided pace', 'Select the preset once, run at 1.5x clarity, and inspect every frame before export.'],
        ['roi_proof', 14400, 17200, 'Measurable Time Proof', 'Local browser verification', 'Everything renders locally in-browser so raw team recordings never leave your device.', 'Local GPU · Verified Flow'],
        ['cta_toast', 17200, 20000, 'Calm Team Trial CTA', 'Code TEAM20 pinned below', 'Documentation and code TEAM20 are pinned below if your team wants to evaluate it.'],
      ]),
    },
    focalClicks: {
      vi: buildClicks('calmb2b-vi', [[6400, 0.38, 0.4, 'Mở cài đặt'], [9400, 0.6, 0.46, 'Khóa phụ đề'], [12200, 0.5, 0.58, 'Kiểm tra MP4']]),
      en: buildClicks('calmb2b-en', [[6400, 0.38, 0.4, 'Open Preset'], [9400, 0.6, 0.46, 'Lock Captions'], [12200, 0.5, 0.58, 'Verify MP4']]),
    },
  },
  {
    id: 'coupon_flash_proof',
    kolLayoutPreference: 'split_bottom_40',
    demoPlaybackRate: 1.65,
    durationMs: 21_500,
    referenceTag: 'Lu do Magalu',
    name: { vi: 'Mở Hộp & Khóa Mã Ưu Đãi', en: 'Coupon-Lock App Unboxing' },
    summary: {
      vi: 'Chia 60/40 tốc độ 1.65x: Chớp ưu đãi sớm + mở tính năng trực quan + toast mã nổi bật.',
      en: '60/40 at 1.65x: Early deal flash + live app walkthrough + bold coupon lock toast.',
    },
    topHookBadge: { vi: 'ƯU ĐÃI TRỰC TIẾP · MÃ FLASH30', en: 'DEAL UNBOXING · CODE FLASH30' },
    couponCode: 'FLASH30',
    beats: {
      vi: buildPresetBeats('coupon-vi', 'split_bottom_40', [
        ['hook', 0, 2800, 'Chớp ưu đãi ngay 2 giây đầu', 'Xem giá & quà tặng thực tế', 'Trước khi mua gói chính thức, kiểm tra nhanh ưu đãi mở khóa ngay trong 20 giây.'],
        ['agitation', 2800, 6200, 'Tránh mua nhầm giá gốc', 'Đối chiếu quyền lợi thực tế', 'Nhiều người đăng ký trực tiếp nên bỏ lỡ gói ưu đãi đi kèm link đối tác.'],
        ['micro_demo', 6200, 15500, 'Mở hộp ứng dụng thực tế 60/40', 'Bấm thử từng tính năng thật', 'Trên màn hình là toàn bộ giao diện thật: chọn gói, nhập mã và kích hoạt ngay lập tức.'],
        ['roi_proof', 15500, 18500, 'Xác nhận áp dụng mã thành công', 'Hiển thị rõ trước khi thanh toán', 'Mã giảm giá áp dụng trực tiếp tại bước thanh toán, minh bạch từng dòng.', 'Áp mã trực tiếp · Minh bạch'],
        ['cta_toast', 18500, 21500, 'Khóa mã FLASH30 ngay', 'Chạm link ghim dưới bình luận', 'Lưu lại mã FLASH30 và bấm link ghim bên dưới để áp dụng ngay hôm nay.'],
      ]),
      en: buildPresetBeats('coupon-en', 'split_bottom_40', [
        ['hook', 0, 2800, 'Early Deal Flash Hook', 'Verify live perks in 20s', 'Before paying full retail price, check this live partner unlock in twenty seconds.'],
        ['agitation', 2800, 6200, 'Avoid Full-Price Checkout', 'Verify perks on-screen first', 'Most buyers sign up on the homepage and miss the verified partner discount tier.'],
        ['micro_demo', 6200, 15500, '60/40 Live App Unboxing', 'Real checkout & feature tour', 'Top screen shows the real app flow: pick your plan, enter the code, and unlock perks.'],
        ['roi_proof', 15500, 18500, 'Instant Code Verification', 'Discount visible pre-checkout', 'You see the partner discount applied clearly before confirming checkout.', 'Verified Partner Code'],
        ['cta_toast', 18500, 21500, 'Bold Coupon-Lock Toast', 'Use FLASH30 at pinned link', 'Grab code FLASH30 right now from the pinned link before the window closes.'],
      ]),
    },
    focalClicks: {
      vi: buildClicks('coupon-vi', [[7100, 0.45, 0.36, 'Mở trang giá'], [10300, 0.58, 0.52, 'Nhập FLASH30'], [13400, 0.5, 0.66, 'Xác nhận gói']]),
      en: buildClicks('coupon-en', [[7100, 0.45, 0.36, 'Open Pricing'], [10300, 0.58, 0.52, 'Apply FLASH30'], [13400, 0.5, 0.66, 'Confirm Plan']]),
    },
  },
  {
    id: 'podcast_clip_split',
    kolLayoutPreference: 'split_bottom_40',
    demoPlaybackRate: 1.5,
    durationMs: 21_500,
    referenceTag: 'OpusClip',
    name: { vi: 'Cắt 16:9 Sang 9:16 Split', en: '16:9 Demo-to-9:16 Split' },
    summary: {
      vi: 'Tái sử dụng clip 16:9 tốc độ 1.5x: Bằng chứng màn hình phía trên + diễn giả phía dưới.',
      en: 'Repurpose 16:9 demos at 1.5x: Top screen proof + bottom active speaker.',
    },
    topHookBadge: { vi: 'REPURPOSE 16:9 → 9:16 · 1.5x', en: '16:9 → 9:16 SPLIT · 1.5x' },
    couponCode: 'CLIP25',
    beats: {
      vi: buildPresetBeats('podcast-vi', 'split_bottom_40', [
        ['hook', 0, 2800, 'Biến clip ngang thành 9:16', 'Giữ trọn màn hình & người nói', 'Đừng cắt mất chữ khi chuyển video demo 16:9 sang TikTok và Shorts nữa.'],
        ['agitation', 2800, 6200, 'Lỗi crop dọc hay gặp', 'Che nút bấm hoặc che mặt KOL', 'Crop tự động thông thường hay cắt mất nút bấm SaaS hoặc đè phụ đề lên mặt diễn giả.'],
        ['micro_demo', 6200, 15500, 'Bố cục Split 60/40 chuẩn ranh giới', 'Phụ đề 4 từ nằm ngay đường chia', 'Đặt màn hình demo 60% phía trên, diễn giả 40% phía dưới và phụ đề 4 từ ngay đường chia.'],
        ['roi_proof', 15500, 18500, 'Rõ cả giao diện lẫn biểu cảm', 'Không che mặt · Không mất nút', 'Người xem đọc rõ từng nút bấm trên màn hình mà vẫn thấy trọn cảm xúc người nói.', '0% che mặt · 0% mất chữ'],
        ['cta_toast', 18500, 21500, 'Dùng thử mẫu cắt 9:16', 'Nhập mã CLIP25 ở link ghim', 'Tải video 16:9 của bạn vào ngay và dùng mã CLIP25 ghim ngay phía dưới.'],
      ]),
      en: buildPresetBeats('podcast-en', 'split_bottom_40', [
        ['hook', 0, 2800, 'Turn 16:9 Clips Into 9:16', 'Keep UI & speaker intact', 'Stop cropping out half your dashboard when turning 16:9 demos into Shorts and Reels.'],
        ['agitation', 2800, 6200, 'Why Center-Crop Fails', 'Clipped buttons & covered faces', 'Standard vertical crops slice off SaaS buttons or drop captions right over the speaker.'],
        ['micro_demo', 6200, 15500, 'Seam-Aligned 60/40 Split', '4-word captions on the seam', 'Pin the 16:9 demo in the top 60%, speaker in the bottom 40%, and captions on the seam.'],
        ['roi_proof', 15500, 18500, 'Unobstructed Dual Clarity', 'Clear UI + clear expression', 'Viewers follow every button click above while staying locked on the speaker below.', '0% Face Overlap'],
        ['cta_toast', 18500, 21500, 'Repurpose Your Next Clip', 'Use code CLIP25 pinned below', 'Drop in your 16:9 recording now and unlock the workflow with code CLIP25 below.'],
      ]),
    },
    focalClicks: {
      vi: buildClicks('podcast-vi', [[7200, 0.36, 0.42, 'Khung 16:9 trên'], [10400, 0.64, 0.44, 'Điểm nhấn UI'], [13400, 0.5, 0.56, 'Xuất 9:16']]),
      en: buildClicks('podcast-en', [[7200, 0.36, 0.42, 'Top 16:9 Frame'], [10400, 0.64, 0.44, 'UI Highlight'], [13400, 0.5, 0.56, 'Export 9:16']]),
    },
  },
];

export function getConversionArchetypePreset(
  id: FlowConversionArchetypeId,
): FlowConversionArchetypePreset {
  return (
    FLOW_CONVERSION_ARCHETYPE_PRESETS.find((preset) => preset.id === id) ??
    FLOW_CONVERSION_ARCHETYPE_PRESETS[0]!
  );
}

/**
 * Applies a Global Conversion Archetype Preset to an existing `SceneBuilderProject`
 * while preserving any locally captured `screenVideoUrl`, `screenFileName`,
 * `screenSourceKind`, and locked KOL/product metadata.
 */
export function applyConversionArchetypeToProject(
  current: SceneBuilderProject,
  archetypeId: FlowConversionArchetypeId,
  locale: SceneBuilderLocale = current.locale,
): SceneBuilderProject {
  const preset = getConversionArchetypePreset(archetypeId);
  const beats = preset.beats[locale].map((beat) => ({ ...beat }));
  const focalClicks = preset.focalClicks[locale].map((click) => ({ ...click }));

  return {
    ...current,
    locale,
    archetypeId: preset.id,
    durationMs: preset.durationMs,
    topHookBadge: preset.topHookBadge[locale],
    couponCode: preset.couponCode,
    kolLayoutPreference: preset.kolLayoutPreference,
    demoPlaybackRate: preset.demoPlaybackRate,
    ingredients: {
      ...current.ingredients,
    },
    beats,
    focalClicks,
    captions: rebuildProjectCaptions(beats),
  };
}
