/**
 * Sophia Flow SceneBuilder — 21.5s 5-Beat Starter Project Factory.
 *
 * Builds the default Anti-Ad Micro-Demo timeline:
 *   0–2.8s Hook -> 2.8–6.2s Agitation PiP -> 6.2–15.5s 3-Zoom Micro-Demo ->
 *   15.5–18.5s Floating ROI Pill -> 18.5–21.5s Native CTA Sliding Coupon Toast.
 *
 * @module components/video-studio/flow-scenebuilder/scenebuilder-starter-project
 */

import { alignWordsToSegment } from '@/tree/video/render/karaoke-caption-layout';
import {
  DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
  type SceneBuilderBeat,
  type SceneBuilderCaptionWord,
  type SceneBuilderFocalClick,
  type SceneBuilderLocale,
  type SceneBuilderProject,
} from './scenebuilder-types';

interface StarterLocaleBundle {
  readonly topHookBadge: string;
  readonly kolRole: string;
  readonly voiceoverNote: string;
  readonly beats: readonly SceneBuilderBeat[];
  readonly focalClicks: readonly SceneBuilderFocalClick[];
}

const STARTER_BUNDLES: Readonly<Record<SceneBuilderLocale, StarterLocaleBundle>> = {
  vi: {
    topHookBadge: 'DEMO THẬT · 0 ĐỒNG RENDER',
    kolRole: 'KOL Cố Định · Xuyên Suốt 5 Nhịp',
    voiceoverNote: 'Giọng đọc đồng bộ từng từ',
    beats: [
      {
        id: 'beat-1-hook',
        index: 1,
        startMs: 0,
        endMs: 2800,
        phase: 'hook',
        kolMode: 'fullscreen_cutback',
        stepTitle: 'Mở đầu chống quảng cáo',
        screenCaption: '30 giây tạo video affiliate',
        scriptLine:
          'Đừng đốt tiền chạy ads nữa, xem cách tôi làm video affiliate trong 30 giây.',
      },
      {
        id: 'beat-2-agitation',
        index: 2,
        startMs: 2800,
        endMs: 6200,
        phase: 'agitation',
        kolMode: 'split_bottom_40',
        stepTitle: 'Vấn đề quay dựng thủ công',
        screenCaption: 'Không cần Premiere hay server render',
        scriptLine:
          'Bình thường phải quay màn hình, cắt zoom rồi chèn phụ đề mất cả buổi chiều.',
      },
      {
        id: 'beat-3-micro-demo',
        index: 3,
        startMs: 6200,
        endMs: 15500,
        phase: 'micro_demo',
        kolMode: 'split_bottom_40',
        stepTitle: 'Demo 3 cú click tự động zoom',
        screenCaption: 'Click tự zoom 1.85x + giữ nguyên KOL',
        scriptLine:
          'Ở đây chỉ cần chọn tab SaaS, bấm 3 điểm quan trọng để máy tự zoom mượt và giữ mặt KOL xuyên suốt.',
      },
      {
        id: 'beat-4-roi-proof',
        index: 4,
        startMs: 15500,
        endMs: 18500,
        phase: 'roi_proof',
        kolMode: 'split_bottom_40',
        stepTitle: 'Xuất MP4 GPU $0 chi phí',
        screenCaption: '1080×1920 30fps chạy ngay trên trình duyệt',
        scriptLine:
          'Xuất thẳng file MP4 sắc nét bằng GPU trình duyệt, không tốn xu nào tiền server.',
        roiBadge: '$0.00 chi phí · 0B R2',
      },
      {
        id: 'beat-5-cta-toast',
        index: 5,
        startMs: 18500,
        endMs: 21500,
        phase: 'cta_toast',
        kolMode: 'fullscreen_cutback',
        stepTitle: 'CTA tự nhiên + mã ưu đãi',
        screenCaption: 'Nhập mã SOPHIA30 ngay dưới bio',
        scriptLine:
          'Thử ngay trên trình duyệt và nhập mã SOPHIA30 để nhận ưu đãi hôm nay.',
      },
    ],
    focalClicks: [
      { id: 'click-1-connect', timestampMs: 7000, x: 0.34, y: 0.38, targetScale: 1.85, holdMs: 1800, label: 'Chọn chiến dịch' },
      { id: 'click-2-workflow', timestampMs: 10200, x: 0.66, y: 0.48, targetScale: 1.85, holdMs: 1900, label: 'Bật Auto Zoom' },
      { id: 'click-3-export', timestampMs: 13200, x: 0.52, y: 0.64, targetScale: 1.85, holdMs: 1700, label: 'Xuất MP4 1080p' },
    ],
  },
  en: {
    topHookBadge: 'LIVE DEMO · $0 RENDER',
    kolRole: 'Locked Single KOL · 5-Beat Continuity',
    voiceoverNote: 'Word-synced narration track',
    beats: [
      {
        id: 'beat-1-hook',
        index: 1,
        startMs: 0,
        endMs: 2800,
        phase: 'hook',
        kolMode: 'fullscreen_cutback',
        stepTitle: 'Anti-Ad Hook',
        screenCaption: '30s affiliate video workflow',
        scriptLine:
          'Stop burning cash on ads, watch how I build an affiliate demo in 30 seconds.',
      },
      {
        id: 'beat-2-agitation',
        index: 2,
        startMs: 2800,
        endMs: 6200,
        phase: 'agitation',
        kolMode: 'split_bottom_40',
        stepTitle: 'Manual Editing Bottleneck',
        screenCaption: 'Zero Premiere or cloud render queue',
        scriptLine:
          'Normally recording screens, keyframing zooms, and syncing captions takes all afternoon.',
      },
      {
        id: 'beat-3-micro-demo',
        index: 3,
        startMs: 6200,
        endMs: 15500,
        phase: 'micro_demo',
        kolMode: 'split_bottom_40',
        stepTitle: '3-Click Guided Micro-Demo',
        screenCaption: 'Auto 1.85x click zoom + locked KOL',
        scriptLine:
          'Here you pick your SaaS tab, click 3 key moments for smooth spring zoom while keeping one KOL locked.',
      },
      {
        id: 'beat-4-roi-proof',
        index: 4,
        startMs: 15500,
        endMs: 18500,
        phase: 'roi_proof',
        kolMode: 'split_bottom_40',
        stepTitle: 'Zero-COGS GPU MP4 Export',
        screenCaption: '1080×1920 30fps directly in browser',
        scriptLine:
          'Export a crisp MP4 straight on your browser GPU with zero cloud rendering fees.',
        roiBadge: '$0.00 COGS · 0B R2',
      },
      {
        id: 'beat-5-cta-toast',
        index: 5,
        startMs: 18500,
        endMs: 21500,
        phase: 'cta_toast',
        kolMode: 'fullscreen_cutback',
        stepTitle: 'Native CTA + Coupon Toast',
        screenCaption: 'Apply code SOPHIA30 in bio',
        scriptLine: 'Try it in your browser now and use code SOPHIA30 for today only.',
      },
    ],
    focalClicks: [
      { id: 'click-1-connect', timestampMs: 7000, x: 0.34, y: 0.38, targetScale: 1.85, holdMs: 1800, label: 'Select Campaign' },
      { id: 'click-2-workflow', timestampMs: 10200, x: 0.66, y: 0.48, targetScale: 1.85, holdMs: 1900, label: 'Enable Auto Zoom' },
      { id: 'click-3-export', timestampMs: 13200, x: 0.52, y: 0.64, targetScale: 1.85, holdMs: 1700, label: 'Export 1080p MP4' },
    ],
  },
};

export function rebuildProjectCaptions(
  beats: readonly SceneBuilderBeat[],
): SceneBuilderCaptionWord[] {
  const words: SceneBuilderCaptionWord[] = [];
  for (const beat of beats) {
    for (const item of alignWordsToSegment(beat.scriptLine, beat.startMs, beat.endMs)) {
      words.push({ word: item.word, startMs: item.startMs, endMs: item.endMs });
    }
  }
  return words;
}

export function createStarterAffiliateFlowProject(
  locale: SceneBuilderLocale = 'vi',
): SceneBuilderProject {
  const bundle = STARTER_BUNDLES[locale];
  const beats = bundle.beats.map((beat) => ({ ...beat }));
  return {
    id: 'starter-affiliate-flow-21-5s',
    locale,
    durationMs: 21_500,
    fps: 30,
    width: 1080,
    height: 1920,
    topHookBadge: bundle.topHookBadge,
    couponCode: 'SOPHIA30',
    kolLayoutPreference: 'split_bottom_40',
    demoPlaybackRate: DEFAULT_SCENEBUILDER_DEMO_PLAYBACK_RATE,
    archetypeId: 'saas_split_60_40',
    ingredients: {
      kolName: 'Minh Anh Studio',
      kolRole: bundle.kolRole,
      kolIdentityLocked: true,
      productName: 'Sophia Affiliate Flow',
      screenSourceKind: 'guided_saas_canvas',
      screenVideoUrl: null,
      screenFileName: null,
      voiceoverNote: bundle.voiceoverNote,
    },
    beats,
    focalClicks: bundle.focalClicks.map((click) => ({ ...click })),
    captions: rebuildProjectCaptions(beats),
  };
}
