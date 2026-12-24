/**
 * Clean-room Kinetic Caption & Contextual Micro-Emoji Compiler (`Tree-14A`).
 * Pure deterministic tree-layer domain engine: zero DB, DOM, forest, or land imports.
 *
 * @module tree/video/opus-smoothness/animated-caption-style-compiler
 */

import type { TimedSpeechToken } from './deadair-filler-trimmer';

export type OpusCaptionPresetId =
  | 'opus_emerald_bounce'
  | 'hormozi_gold_punch'
  | 'split_seam_cinema'
  | 'minimal_founder_pill';

export type CaptionSalienceKind = 'metric_money' | 'action_coupon' | 'pain_stop' | 'normal';

export interface OpusCaptionPresetSpec {
  readonly id: OpusCaptionPresetId;
  readonly labelVi: string;
  readonly labelEn: string;
  readonly descriptionVi: string;
  readonly descriptionEn: string;
  readonly animationMode: 'spring_pop' | 'punch_scale' | 'cinema_slide' | 'soft_pill';
  readonly defaultMaxWords: number;
  readonly defaultMaxChars: number;
  readonly badgeClassName: string;
}

export interface CompiledCaptionToken {
  readonly text: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly salience: CaptionSalienceKind;
}

export interface CompiledCaptionPhrase {
  readonly index: number;
  readonly text: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly tokens: readonly CompiledCaptionToken[];
  readonly emphasisKind: CaptionSalienceKind;
  readonly microEmoji: string | null;
}

export interface CompileCaptionOptions {
  preset?: OpusCaptionPresetId;
  maxWordsPerPhrase?: number;
  maxCharsPerLine?: number;
  enableAutoEmoji?: boolean;
  vanityCoupon?: string | null;
}

export interface CompiledCaptionTrack {
  readonly preset: OpusCaptionPresetSpec;
  readonly phrases: readonly CompiledCaptionPhrase[];
  readonly emojiCount: number;
}

export const OPUS_CAPTION_PRESETS: Readonly<Record<OpusCaptionPresetId, OpusCaptionPresetSpec>> = {
  opus_emerald_bounce: {
    id: 'opus_emerald_bounce',
    labelVi: 'Emerald Bounce',
    labelEn: 'Emerald Bounce',
    descriptionVi: 'Nhấn xanh ngọc bật nảy theo từng cụm 3–4 từ.',
    descriptionEn: 'Emerald spring-highlight synced to snappy 3–4 word beats.',
    animationMode: 'spring_pop',
    defaultMaxWords: 4,
    defaultMaxChars: 24,
    badgeClassName: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
  hormozi_gold_punch: {
    id: 'hormozi_gold_punch',
    labelVi: 'Gold Punch',
    labelEn: 'Gold Punch',
    descriptionVi: 'Chữ đậm tương phản cao nhấn mạnh số tiền và ROI.',
    descriptionEn: 'High-contrast bold punch highlighting revenue numbers and ROI.',
    animationMode: 'punch_scale',
    defaultMaxWords: 3,
    defaultMaxChars: 22,
    badgeClassName: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  split_seam_cinema: {
    id: 'split_seam_cinema',
    labelVi: 'Split-Seam Cinema',
    labelEn: 'Split-Seam Cinema',
    descriptionVi: 'Tối ưu đường chia 60/40 cho video review UI dọc 9:16.',
    descriptionEn: 'Tuned for the 60/40 split seam on 9:16 vertical UI demos.',
    animationMode: 'cinema_slide',
    defaultMaxWords: 4,
    defaultMaxChars: 24,
    badgeClassName: 'bg-primary/15 text-primary border-primary/30',
  },
  minimal_founder_pill: {
    id: 'minimal_founder_pill',
    labelVi: 'Minimal Founder Pill',
    labelEn: 'Minimal Founder Pill',
    descriptionVi: 'Viên thuốc gọn sạch, đọc nhanh không che giao diện.',
    descriptionEn: 'Clean frosted pill caption that keeps SaaS UI unobstructed.',
    animationMode: 'soft_pill',
    defaultMaxWords: 4,
    defaultMaxChars: 24,
    badgeClassName: 'bg-muted text-foreground border-border',
  },
};

const METRIC_MONEY_RE =
  /(\$|%|\d+([.,]\d+)?x?|(?<![\p{L}\p{N}_])(giây|phút|triệu|tỷ|usd|usdt|roi|sec|min)(?![\p{L}\p{N}_]))/iu;
const ACTION_COUPON_RE =
  /(?<![\p{L}\p{N}_])(ghim|pinned|coupon|mã|code|bio|link)(?![\p{L}\p{N}_])/iu;
const UPPERCASE_CODE_RE = /^[A-Z]{2,}[A-Z0-9_-]*\d+[A-Z0-9_-]*$/u;
const PAIN_STOP_RE =
  /(?<![\p{L}\p{N}_])(dừng|đừng|lỗ|tốn|đốt|mất|sai|stop|burn|waste|lose|mistake|slow)(?![\p{L}\p{N}_])/iu;
const STRONG_BREAK_RE = /[.!?…]\s*$/u;

function classifyTokenSalience(rawText: string, vanityCoupon?: string | null): CaptionSalienceKind {
  const clean = rawText.normalize('NFC').trim().replace(/^[^\p{L}\p{N}$%]+|[^\p{L}\p{N}$%]+$/gu, '');
  if (!clean) return 'normal';

  const coupon = vanityCoupon?.trim();
  if (coupon && clean.toLowerCase() === coupon.normalize('NFC').toLowerCase()) {
    return 'action_coupon';
  }
  if (UPPERCASE_CODE_RE.test(clean) || ACTION_COUPON_RE.test(clean)) {
    return 'action_coupon';
  }
  if (METRIC_MONEY_RE.test(clean)) {
    return 'metric_money';
  }
  if (PAIN_STOP_RE.test(clean)) {
    return 'pain_stop';
  }
  return 'normal';
}

function pickPhraseEmphasis(tokens: readonly CompiledCaptionToken[]): CaptionSalienceKind {
  if (tokens.some((t) => t.salience === 'action_coupon')) return 'action_coupon';
  if (tokens.some((t) => t.salience === 'metric_money')) return 'metric_money';
  if (tokens.some((t) => t.salience === 'pain_stop')) return 'pain_stop';
  return 'normal';
}

function selectContextualEmoji(phraseText: string, emphasis: CaptionSalienceKind): string | null {
  const lower = phraseText.normalize('NFC').toLowerCase();
  if (emphasis === 'pain_stop') return '🔥';
  if (
    /(\$|(?<![\p{L}\p{N}_])(triệu|tỷ|usd|usdt|giá|coupon|mã|code)(?![\p{L}\p{N}_]))/u.test(lower) ||
    emphasis === 'action_coupon'
  ) {
    return '💰';
  }
  if (/(%|\d+x|(?<![\p{L}\p{N}_])(roi|tăng|growth)(?![\p{L}\p{N}_]))/u.test(lower)) return '📈';
  if (/(?<![\p{L}\p{N}_])(giây|phút|nhanh|live|sec|min|fast)(?![\p{L}\p{N}_])/u.test(lower)) {
    return '⚡';
  }
  if (/(?<![\p{L}\p{N}_])(thật|xong|verified|done|check|proof)(?![\p{L}\p{N}_])/u.test(lower)) {
    return '✅';
  }
  return null;
}

export function compileOpusAnimatedCaptionPhrases(
  tokens: readonly TimedSpeechToken[],
  options?: CompileCaptionOptions,
): CompiledCaptionTrack {
  const preset = OPUS_CAPTION_PRESETS[options?.preset ?? 'opus_emerald_bounce'];
  const maxWords = Math.max(2, Math.min(5, options?.maxWordsPerPhrase ?? preset.defaultMaxWords));
  const maxChars = Math.max(12, Math.min(24, options?.maxCharsPerLine ?? preset.defaultMaxChars));
  const enableAutoEmoji = options?.enableAutoEmoji !== false;

  const normalizedTokens = tokens
    .filter((t) => t.text.trim().length > 0 && Number.isFinite(t.startMs) && Number.isFinite(t.endMs))
    .map((t) => ({
      text: t.text.normalize('NFC').trim(),
      startMs: Math.max(0, Math.round(t.startMs)),
      endMs: Math.max(0, Math.round(t.endMs)),
      salience: classifyTokenSalience(t.text, options?.vanityCoupon),
    }));

  const rawGroups: CompiledCaptionToken[][] = [];
  let bucket: CompiledCaptionToken[] = [];

  for (let i = 0; i < normalizedTokens.length; i += 1) {
    const token = normalizedTokens[i];
    const prev = bucket[bucket.length - 1];
    const projectedText = bucket.length === 0 ? token.text : `${bucket.map((b) => b.text).join(' ')} ${token.text}`;
    const longPauseBreak = prev !== undefined && token.startMs - prev.endMs > 450;
    const exceedsLine = bucket.length > 0 && (bucket.length >= maxWords || projectedText.length > maxChars);

    if (longPauseBreak || exceedsLine) {
      rawGroups.push(bucket);
      bucket = [];
    }

    bucket.push(token);

    if (STRONG_BREAK_RE.test(token.text)) {
      rawGroups.push(bucket);
      bucket = [];
    }
  }
  if (bucket.length > 0) rawGroups.push(bucket);

  const maxEmojis = rawGroups.length >= 2 ? Math.floor(rawGroups.length / 2) : 0;
  let emojiCount = 0;
  let prevHadEmoji = false;

  const phrases: CompiledCaptionPhrase[] = rawGroups.map((group, index) => {
    const text = group.map((g) => g.text).join(' ');
    const emphasisKind = pickPhraseEmphasis(group);
    let microEmoji: string | null = null;

    if (enableAutoEmoji && !prevHadEmoji && emojiCount < maxEmojis) {
      const candidate = selectContextualEmoji(text, emphasisKind);
      if (candidate) {
        microEmoji = candidate;
        emojiCount += 1;
        prevHadEmoji = true;
      }
    } else {
      prevHadEmoji = false;
    }

    return {
      index,
      text,
      startMs: group[0].startMs,
      endMs: group[group.length - 1].endMs,
      tokens: group,
      emphasisKind,
      microEmoji,
    };
  });

  return { preset, phrases, emojiCount };
}
