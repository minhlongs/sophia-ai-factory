/**
 * Presets & 6-Window Matrix Definitions for the Post-Publish Canary Patrol Console.
 *
 * Pure data module (`<= 140` LOC) backing `<OpcPostPublishPatrolConsole />`.
 *
 * @module components/opc/opc-post-publish-patrol-presets
 */

import type {
  PlatformPostSnapshot,
  PostPublishPlatform,
  PostPublishWindowId,
} from '@/tree/publishing/viral-distribution/post-publish-flywheel-evaluator';

export interface PatrolWindowSpec {
  readonly id: PostPublishWindowId;
  readonly focusVi: string;
  readonly focusEn: string;
}

export const PATROL_WINDOWS: readonly PatrolWindowSpec[] = [
  { id: 'T+1h', focusVi: 'Kiểm tra sống Pinned Bridge & nhịp mở đầu 3s', focusEn: 'Pinned Bridge liveness & 3s opening velocity' },
  { id: 'T+6h', focusVi: 'Soi CTR bao bì vs giữ chân thân bài ($0 Swap B)', focusEn: 'Packaging CTR vs body watch-time ($0 Swap B)' },
  { id: 'T+24h', focusVi: 'Khai thác Comment đối thủ thành Short tiếp theo', focusEn: 'Mine competitor objections into Short spinoffs' },
  { id: 'T+72h', focusVi: 'Khóa kênh thắng đa nền tảng (UCB1 Amplify)', focusEn: 'Lock cross-platform winner (UCB1 Amplify)' },
  { id: 'T+7d', focusVi: 'Đối soát SubID & cụm bài GEO /compare/', focusEn: 'SubID click-to-lead & GEO /compare/ audit' },
  { id: 'T+14d', focusVi: 'Lanczos Shaving & hiệu chuẩn Brier GBrain', focusEn: 'Lanczos Shaving & GBrain Brier calibration' },
];

export const PATROL_CHANNELS: readonly { id: PostPublishPlatform; label: string }[] = [
  { id: 'youtube_long', label: 'YouTube 16:9' },
  { id: 'youtube_shorts', label: 'YouTube Shorts' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'instagram_reels', label: 'Instagram Reels' },
];

export type PatrolPresetId =
  | 'packaging_leak'
  | 'ghosted_bridge'
  | 'comment_spinoff'
  | 'winner_72h';

export interface PatrolPreset {
  readonly id: PatrolPresetId;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly brandName: string;
  readonly snapshot: PlatformPostSnapshot;
  readonly extraSnapshots?: readonly PlatformPostSnapshot[];
}

export const PATROL_PRESETS: readonly PatrolPreset[] = [
  {
    id: 'packaging_leak',
    labelVi: '1. CTR Bao bì thấp · Giữ chân thân bài cao',
    labelEn: '1. Low Packaging CTR · Strong Body Watch-Time',
    brandName: 'Cometly',
    snapshot: {
      platform: 'youtube_long',
      elapsedHours: 6,
      impressions: 2400,
      views: 68,
      ctrPct: 2.8,
      retention3sPct: 68,
      bodyWatchTimeSharePct: 54,
      pinnedLinkAlive: true,
      bridgeClicks: 14,
      topComments: [],
    },
  },
  {
    id: 'ghosted_bridge',
    labelVi: '2. Đứt / Ẩn Pinned Link Cầu nối',
    labelEn: '2. Ghosted / Unclicked Pinned Bridge Link',
    brandName: 'Cometly',
    snapshot: {
      platform: 'youtube_shorts',
      elapsedHours: 2,
      impressions: 4200,
      views: 1850,
      retention3sPct: 72,
      bodyWatchTimeSharePct: 60,
      pinnedLinkAlive: false,
      bridgeClicks: 0,
      topComments: [],
    },
  },
  {
    id: 'comment_spinoff',
    labelVi: '3. Bùng nổ Comment hỏi so sánh đối thủ',
    labelEn: '3. Competitor Comparison Comment Spike',
    brandName: 'Cometly',
    snapshot: {
      platform: 'tiktok',
      elapsedHours: 24,
      impressions: 6800,
      views: 3100,
      retention3sPct: 69,
      bodyWatchTimeSharePct: 52,
      pinnedLinkAlive: true,
      bridgeClicks: 48,
      topComments: [
        'Cometly vs TripleWhale for multi-touch attribution — which is better?',
        'Is the monthly price worth it for a 5-seat team?',
      ],
    },
  },
  {
    id: 'winner_72h',
    labelVi: '4. Chiến thắng đa kênh T+72h',
    labelEn: '4. T+72h Cross-Platform Winner',
    brandName: 'Cometly',
    snapshot: {
      platform: 'youtube_shorts',
      elapsedHours: 72,
      impressions: 12000,
      views: 5200,
      retention3sPct: 76,
      bodyWatchTimeSharePct: 61,
      pinnedLinkAlive: true,
      bridgeClicks: 190,
      topComments: [],
    },
    extraSnapshots: [
      {
        platform: 'tiktok',
        elapsedHours: 72,
        impressions: 9500,
        views: 4100,
        retention3sPct: 64,
        bodyWatchTimeSharePct: 48,
        pinnedLinkAlive: true,
        bridgeClicks: 72,
        topComments: [],
      },
    ],
  },
];

export function computeBrierScore(forecastProb: number, observedOutcome: number): number {
  const clampedForecast = Math.max(0, Math.min(1, Number.isFinite(forecastProb) ? forecastProb : 0));
  const clampedOutcome = observedOutcome >= 0.5 ? 1 : 0;
  return Number(((clampedForecast - clampedOutcome) ** 2).toFixed(4));
}
