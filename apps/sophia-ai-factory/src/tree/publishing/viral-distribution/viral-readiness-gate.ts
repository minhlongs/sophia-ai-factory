/**
 * 5-Gate Pre-Publish Viral Readiness Evaluator (0–100 Score)
 *
 * Pure deterministic evaluator scoring short-form video packs across 5
 * algorithmic distribution gates before upload:
 *   1. aspectAndDuration (25 pts)
 *   2. triModalSeoAlignment (20 pts)
 *   3. hookFirstAndDisclosure (20 pts)
 *   4. platformCleanliness (20 pts)
 *   5. channelCadenceHealth (15 pts)
 *
 * Layer: tree (pure domain logic — imports `seed` only, zero side effects)
 * @module tree/publishing/viral-distribution/viral-readiness-gate
 */

import type { Platform } from '@/seed/types/channel-provider';

const TARGET_ASPECT_RATIO = 9 / 16;
const ASPECT_TOLERANCE = 0.01;
const MAX_SILENT_TAIL_SEC = 0.3;
const CHANNEL_COOLDOWN_SEC = 4 * 3600;
const TRAILING_WINDOW_SEC = 24 * 3600;
const MAX_POSTS_PER_24H = 3;
const PASSING_SCORE_THRESHOLD = 80;

const LEADING_AD_PATTERN = /^\s*#ad(?:\b|\s|$)/i;
const STANDALONE_AD_PATTERN = /(?:^|\s)#ad(?:\b|\s|$)/i;
const RAW_URL_PATTERN = /(?:https?:\/\/|www\.)\S+/i;
const WATERMARK_PATTERN =
  /(?:tiktok\.com\/@|\bcapcut\b|\bkwai\b|\binshot\b|\bkinemaster\b|made with tiktok)/i;

const DISCLOSURE_ONLY_TAGS = new Set([
  'ad',
  'ads',
  'affiliate',
  'affiliatemarketing',
  'sponsored',
  'promo',
  'shorts',
]);

const KEYWORD_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'are',
  'was', 'have', 'has', 'not', 'but', 'can', 'will', 'just', 'into', 'over',
  'more', 'very', 'also', 'than', 'when', 'what', 'how', 'why', 'all', 'our',
  'use', 'get', 'now', 'here', 'save', 'bio', 'code', 'link', 'ad', 'affiliate',
  'của', 'và', 'cho', 'với', 'này', 'một', 'các', 'được', 'trong', 'không',
  'bạn', 'ngay', 'dùng', 'link', 'mã',
]);

export interface ViralReadinessInput {
  readonly platform: Platform;
  readonly width: number;
  readonly height: number;
  readonly durationSec: number;
  readonly tailSilenceSec: number;
  readonly spokenTranscript: string;
  readonly title: string;
  readonly caption: string;
  readonly hashtags: readonly string[];
  readonly containsSyntheticMedia?: boolean;
  readonly isAigc?: boolean;
  readonly brandContentToggle?: boolean;
  readonly watermarkMarkers?: readonly string[];
  readonly recentChannelPublishTimestampsSec: readonly number[];
  readonly targetPublishAtSec: number;
}

export interface ViralReadinessDimensions {
  readonly aspectAndDuration: number;
  readonly triModalSeoAlignment: number;
  readonly hookFirstAndDisclosure: number;
  readonly platformCleanliness: number;
  readonly channelCadenceHealth: number;
}

export interface ViralReadinessResult {
  readonly score: number;
  readonly passed: boolean;
  readonly hardBlockers: readonly string[];
  readonly fixesVi: readonly string[];
  readonly fixesEn: readonly string[];
  readonly dimensions: ViralReadinessDimensions;
}

function normalizeKeyword(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function extractSemanticKeywords(text: string): Set<string> {
  const tokens = text.normalize('NFKC').match(/[\p{L}\p{N}]{2,}/gu) ?? [];
  const result = new Set<string>();
  for (const raw of tokens) {
    const normalized = normalizeKeyword(raw);
    if (
      normalized.length >= 2 &&
      !/^\d+$/.test(normalized) &&
      !KEYWORD_STOPWORDS.has(normalized) &&
      !DISCLOSURE_ONLY_TAGS.has(normalized)
    ) {
      result.add(normalized);
    }
  }
  return result;
}

function evaluateAspectAndDuration(
  input: ViralReadinessInput,
  blockers: string[],
  fixesVi: string[],
  fixesEn: string[],
): number {
  const validDims =
    Number.isFinite(input.width) &&
    Number.isFinite(input.height) &&
    input.width > 0 &&
    input.height > 0;
  const ratio = validDims ? input.width / input.height : 0;
  const isExact1080x1920 = input.width === 1080 && input.height === 1920;
  const isVertical916 =
    validDims &&
    Math.abs(ratio - TARGET_ASPECT_RATIO) / TARGET_ASPECT_RATIO <= ASPECT_TOLERANCE;
  const aspectOk = isExact1080x1920 || isVertical916;

  if (!aspectOk) {
    blockers.push('INVALID_ASPECT_RATIO');
    fixesVi.push('Xuất lại video chuẩn dọc 9:16 (1080×1920) để tránh bị cắt khung hình.');
    fixesEn.push('Re-render video in vertical 9:16 (1080x1920) to avoid feed cropping.');
  }

  let durationPoints = 0;
  const validDuration = Number.isFinite(input.durationSec);
  if (validDuration && input.durationSec >= 18 && input.durationSec <= 28) {
    durationPoints = 25;
  } else if (validDuration && input.durationSec >= 15 && input.durationSec <= 34) {
    durationPoints = 20;
  } else {
    blockers.push('INVALID_DURATION_WINDOW');
    fixesVi.push('Điều chỉnh thời lượng video trong khoảng 15–34 giây (tối ưu 18–28 giây).');
    fixesEn.push('Adjust video duration to 15–34s (optimal 18–28s for retention).');
  }

  let points = aspectOk ? durationPoints : 0;

  if (
    !Number.isFinite(input.tailSilenceSec) ||
    input.tailSilenceSec < 0 ||
    input.tailSilenceSec > MAX_SILENT_TAIL_SEC
  ) {
    points = Math.max(0, points - 15);
    blockers.push('SILENT_TAIL_EXCEEDED');
    fixesVi.push('Cắt khoảng im lặng cuối video xuống <= 0.3 giây để giữ tỷ lệ xem lại.');
    fixesEn.push('Trim trailing dead silence to <= 0.3s to preserve loop retention.');
  }

  return points;
}

function evaluateTriModalSeoAlignment(
  input: ViralReadinessInput,
  blockers: string[],
  fixesVi: string[],
  fixesEn: string[],
): number {
  const nonDisclosureTags = input.hashtags
    .map((tag) => normalizeKeyword(tag))
    .filter((tag) => tag.length >= 2 && !DISCLOSURE_ONLY_TAGS.has(tag));
  const uniqueTopicTags = [...new Set(nonDisclosureTags)];

  const transcriptKeywords = extractSemanticKeywords(input.spokenTranscript);
  const compactTranscript = normalizeKeyword(input.spokenTranscript);
  const metadataKeywords = extractSemanticKeywords(
    `${input.title} ${uniqueTopicTags.join(' ')}`,
  );

  let sharedCount = 0;
  for (const kw of metadataKeywords) {
    if (transcriptKeywords.has(kw) || (kw.length >= 3 && compactTranscript.includes(kw))) {
      sharedCount += 1;
    }
  }

  let points = 0;
  if (sharedCount >= 2) {
    points += 10;
  } else {
    fixesVi.push('Đồng bộ ít nhất 2 từ khóa chủ đề giữa lời thoại, tiêu đề và hashtag.');
    fixesEn.push('Align at least 2 semantic keywords across spoken transcript, title, and hashtags.');
  }

  if (uniqueTopicTags.length >= 2) {
    points += 10;
  } else {
    blockers.push('MISSING_NICHE_HASHTAGS');
    fixesVi.push('Thêm ít nhất 2 hashtag đúng ngách ngoài #ad/#affiliate.');
    fixesEn.push('Add at least 2 niche topic hashtags beyond #ad/#affiliate.');
  }

  return points;
}

function evaluateHookFirstAndDisclosure(
  input: ViralReadinessInput,
  blockers: string[],
  fixesVi: string[],
  fixesEn: string[],
): number {
  let points = 0;

  const startsWithAd =
    LEADING_AD_PATTERN.test(input.title) || LEADING_AD_PATTERN.test(input.caption);
  if (startsWithAd) {
    blockers.push('AD_AT_CHAR_ZERO');
    fixesVi.push('Đưa câu hook lên đầu tiên; không đặt #ad ở ký tự đầu của tiêu đề/caption.');
    fixesEn.push('Lead with the hook first; never place #ad at character 0 of title/caption.');
  } else {
    points += 10;
  }

  const hasSyntheticFlag = Boolean(input.containsSyntheticMedia || input.isAigc);
  const hasCommercialDisclosure =
    Boolean(input.brandContentToggle) ||
    STANDALONE_AD_PATTERN.test(input.caption) ||
    STANDALONE_AD_PATTERN.test(input.title) ||
    input.hashtags.some((t) => normalizeKeyword(t) === 'ad');

  if (hasSyntheticFlag && hasCommercialDisclosure) {
    points += 10;
  } else {
    blockers.push('MISSING_DISCLOSURE');
    fixesVi.push('Bật khai báo AI (AIGC/Synthetic Media) và gắn nhãn thương mại (#ad / Brand Content).');
    fixesEn.push('Enable synthetic media disclosure (AIGC/containsSyntheticMedia) and commercial #ad/Brand Content flag.');
  }

  return points;
}

function evaluatePlatformCleanliness(
  input: ViralReadinessInput,
  blockers: string[],
  fixesVi: string[],
  fixesEn: string[],
): number {
  let points = 0;

  const isSocialUrlRestricted =
    input.platform === 'tiktok' || input.platform === 'instagram';
  const hasRawUrl =
    isSocialUrlRestricted &&
    (RAW_URL_PATTERN.test(input.caption) || RAW_URL_PATTERN.test(input.title));

  if (hasRawUrl) {
    blockers.push('RAW_URL_IN_SOCIAL_CAPTION');
    fixesVi.push('Xóa toàn bộ đường link http/https khỏi caption TikTok/Instagram và dùng mã giảm giá trong bio.');
    fixesEn.push('Remove raw http/https URLs from TikTok/Instagram captions and direct viewers to vanity code in bio.');
  } else {
    points += 10;
  }

  const hasExplicitMarker = (input.watermarkMarkers ?? []).some(
    (marker) => marker.trim().length > 0,
  );
  const hasWatermark =
    hasExplicitMarker || WATERMARK_PATTERN.test(`${input.title} ${input.caption}`);

  if (hasWatermark) {
    blockers.push('CROSS_PLATFORM_WATERMARK');
    fixesVi.push('Gỡ bỏ dấu watermark/nhãn nền tảng khác (TikTok, CapCut, Kwai) trước khi đăng.');
    fixesEn.push('Remove cross-platform watermark markers (TikTok, CapCut, Kwai) before publishing.');
  } else {
    points += 10;
  }

  return points;
}

function evaluateChannelCadenceHealth(
  input: ViralReadinessInput,
  blockers: string[],
  fixesVi: string[],
  fixesEn: string[],
): number {
  if (!Number.isFinite(input.targetPublishAtSec)) {
    blockers.push('INVALID_TARGET_PUBLISH_TIMESTAMP');
    fixesVi.push('Cung cấp thời điểm đăng hợp lệ (Unix timestamp) trước khi kiểm tra lịch đăng.');
    fixesEn.push('Provide a valid finite targetPublishAtSec timestamp before cadence checks.');
    return 0;
  }

  const pastPosts = input.recentChannelPublishTimestampsSec.filter(
    (ts) => Number.isFinite(ts) && ts <= input.targetPublishAtSec,
  );

  const trailing24hCount = pastPosts.filter(
    (ts) => input.targetPublishAtSec - ts < TRAILING_WINDOW_SEC,
  ).length;
  const mostRecentPost = pastPosts.length > 0 ? Math.max(...pastPosts) : null;
  const gapSec = mostRecentPost !== null ? input.targetPublishAtSec - mostRecentPost : Infinity;

  // Including the candidate post itself, total posts in trailing 24h must be <= MAX_POSTS_PER_24H.
  const withinDailyCap = trailing24hCount < MAX_POSTS_PER_24H;
  const respectsCooldown = gapSec >= CHANNEL_COOLDOWN_SEC;

  if (!respectsCooldown) {
    blockers.push('CADENCE_COOLDOWN_VIOLATION');
    fixesVi.push('Giãn cách tối thiểu 4 giờ giữa các lần đăng trên cùng một kênh.');
    fixesEn.push('Maintain at least a 4-hour cooldown gap since the last post on this channel.');
  }

  if (!withinDailyCap) {
    blockers.push('DAILY_POST_CAP_EXCEEDED');
    fixesVi.push('Giới hạn tối đa 3 video trong 24 giờ trên cùng kênh để tránh bị bóp reach.');
    fixesEn.push('Keep channel volume to <= 3 posts per trailing 24 hours to avoid spam throttling.');
  }

  if (withinDailyCap && respectsCooldown) return 15;
  if (withinDailyCap || respectsCooldown) return 5;
  return 0;
}

/**
 * Evaluates a pre-publish video metadata & cadence payload across all 5 viral
 * readiness gates and returns a 0–100 score plus bilingual remediation steps.
 */
export function evaluatePrePublishViralReadiness(
  input: ViralReadinessInput,
): ViralReadinessResult {
  const hardBlockers: string[] = [];
  const fixesVi: string[] = [];
  const fixesEn: string[] = [];

  const aspectAndDuration = evaluateAspectAndDuration(
    input,
    hardBlockers,
    fixesVi,
    fixesEn,
  );
  const triModalSeoAlignment = evaluateTriModalSeoAlignment(
    input,
    hardBlockers,
    fixesVi,
    fixesEn,
  );
  const hookFirstAndDisclosure = evaluateHookFirstAndDisclosure(
    input,
    hardBlockers,
    fixesVi,
    fixesEn,
  );
  const platformCleanliness = evaluatePlatformCleanliness(
    input,
    hardBlockers,
    fixesVi,
    fixesEn,
  );
  const channelCadenceHealth = evaluateChannelCadenceHealth(
    input,
    hardBlockers,
    fixesVi,
    fixesEn,
  );

  const score =
    aspectAndDuration +
    triModalSeoAlignment +
    hookFirstAndDisclosure +
    platformCleanliness +
    channelCadenceHealth;

  return {
    score,
    passed: score >= PASSING_SCORE_THRESHOLD && hardBlockers.length === 0,
    hardBlockers,
    fixesVi,
    fixesEn,
    dimensions: {
      aspectAndDuration,
      triModalSeoAlignment,
      hookFirstAndDisclosure,
      platformCleanliness,
      channelCadenceHealth,
    },
  };
}
