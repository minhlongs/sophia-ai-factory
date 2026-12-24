/**
 * Clean-room 0–99 Predictive Virality & Affiliate Conversion Index (`Tree-14A`).
 * Pure deterministic tree-layer domain engine: zero DB, DOM, forest, or land imports.
 *
 * @module tree/video/opus-smoothness/virality-conversion-score99
 */

export type OpusScoreLocale = 'vi' | 'en';
export type OpusScoreTier = 'S+' | 'A' | 'B' | 'C';

export type OpusAutoFixAction =
  | 'trim_dead_air'
  | 'strip_filler_words'
  | 'sharpen_opening_hook'
  | 'inject_broll_jumpcut_bridge'
  | 'lock_coupon_cta';

export interface OpusConversionScoreInput {
  hookText: string;
  fullTranscript: string;
  durationSec: number;
  cutIntervalsSec?: readonly number[];
  maxPauseMs?: number;
  fillerWordCount?: number;
  hasLiveUiProof?: boolean;
  vanityCoupon?: string | null;
  clipPrompt?: string | null;
  locale?: OpusScoreLocale;
}

export interface OpusConversionScoreAxes {
  hookPower: number;
  narrativeFlow: number;
  pacingSmoothness: number;
  valueAndCouponClarity: number;
  promptRelevance: number;
}

export interface OpusConversionScoreResult {
  score: number;
  tier: OpusScoreTier;
  axes: OpusConversionScoreAxes;
  wordsPerMinute: number;
  summaryVi: string;
  summaryEn: string;
  autoFixes: readonly OpusAutoFixAction[];
}

const SLOW_GREETING_RE =
  /(?<![\p{L}\p{N}_])(hello\s+everyone|hi\s+everyone|hey\s+guys|welcome\s+back|xin\s+chào\s+các\s+bạn|chào\s+mọi\s+người|bạn\s+có\s+tin\s+không|hôm\s+nay\s+mình\s+sẽ)(?![\p{L}\p{N}_])/iu;
const QUANTIFIED_HOOK_RE =
  /(\d+([.,]\d+)?\s*(%|x|k|m|s|giây|phút|ngày|triệu|tỷ|usd|usdt|sec|min|hr)?|\$\d+)/iu;
const CURIOSITY_STOP_RE =
  /(\?|(?<![\p{L}\p{N}_])(dừng|đừng|bí\s+mật|sự\s+thật|tại\s+sao|sai\s+lầm|thay\s+vì|stop|don't|never|secret|truth|why|mistake|instead)(?![\p{L}\p{N}_]))/iu;
const PROOF_ACT_RE =
  /(?<![\p{L}\p{N}_])(xem|thực\s+tế|kết\s+quả|demo|màn\s+hình|chạy\s+thật|bảng\s+giá|proof|live|result|screen|dashboard|output|works)(?![\p{L}\p{N}_])/iu;
const PAYOFF_ACT_RE =
  /(?<![\p{L}\p{N}_])(link|ghim|mã|code|coupon|bắt\s+đầu|thử\s+ngay|tiết\s+kiệm|nhận\s+ngay|save|pinned|comment|below|try|start|claim)(?![\p{L}\p{N}_])/iu;
const VALUE_SPEC_RE =
  /(\$\d+|\d+%|(?<![\p{L}\p{N}_])(roi|tiết\s+kiệm|tự\s+động|pricing|plan|workflow|dashboard|bảng\s+giá|chi\s+phí|hoa\s+hồng|commission|convert)(?![\p{L}\p{N}_]))/iu;
const DANGLING_END_RE =
  /(,|\.\.\.|…|(?<![\p{L}\p{N}_])(và|nhưng|vì|nên|hoặc|thì|nếu|mà|and|but|because|so|or|the|with|to)(?![\p{L}\p{N}_]))\s*$/iu;
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'about',
  'của', 'và', 'cho', 'với', 'những', 'đoạn', 'cắt', 'video', 'clip', 'một', 'các',
]);

function clamp99(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(99, Math.round(value)));
}

function splitWords(text: string): string[] {
  return text.normalize('NFC').trim().split(/\s+/).filter(Boolean);
}

function extractKeywords(text: string): string[] {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s$%]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function scoreHookPower(hookText: string, fullTranscript: string): number {
  const source = hookText.trim() || splitWords(fullTranscript).slice(0, 12).join(' ');
  const words = splitWords(source);
  if (words.length === 0) return 15;
  const openingWindow = words.slice(0, 12).join(' ');
  let score = 54;
  if (QUANTIFIED_HOOK_RE.test(openingWindow)) score += 18;
  if (CURIOSITY_STOP_RE.test(openingWindow)) score += 16;
  if (words.length >= 4 && words.length <= 12) score += 10;
  else if (words.length > 18) score -= 12;
  if (SLOW_GREETING_RE.test(openingWindow)) score -= 28;
  return clamp99(score);
}

function scoreNarrativeFlow(fullTranscript: string, durationSec: number): number {
  const trimmed = fullTranscript.trim();
  if (!trimmed) return 15;
  let score = 56;
  if (durationSec >= 18 && durationSec <= 28) score += 24;
  else if (durationSec >= 14 && durationSec <= 45) score += 8;
  else score -= 20;

  if (splitWords(trimmed).length >= 12) score += 6;
  if (PROOF_ACT_RE.test(trimmed)) score += 6;
  if (PAYOFF_ACT_RE.test(trimmed)) score += 6;
  if (DANGLING_END_RE.test(trimmed)) score -= 16;
  return clamp99(score);
}

function scoreWpmCadence(wpm: number): number {
  if (wpm >= 145 && wpm <= 195) return 20;
  if ((wpm >= 120 && wpm < 145) || (wpm > 195 && wpm <= 220)) return 8;
  return -14;
}

function scoreCutRhythm(cutIntervalsSec?: readonly number[]): { delta: number; avgCutSec: number | null } {
  if (!cutIntervalsSec || cutIntervalsSec.length === 0) return { delta: 4, avgCutSec: null };
  const validCuts = cutIntervalsSec.filter((n) => Number.isFinite(n) && n > 0);
  if (validCuts.length === 0) return { delta: 0, avgCutSec: null };
  const avgCutSec = validCuts.reduce((a, b) => a + b, 0) / validCuts.length;
  if (avgCutSec >= 2.0 && avgCutSec <= 3.8) return { delta: 12, avgCutSec };
  if (avgCutSec >= 1.2 && avgCutSec <= 5.5) return { delta: 4, avgCutSec };
  return { delta: -10, avgCutSec };
}

function scorePauseDelta(maxPauseMs?: number): number {
  if (maxPauseMs === undefined) return 5;
  if (maxPauseMs <= 350) return 9;
  if (maxPauseMs <= 600) return -6;
  return -16;
}

function scoreFillerDelta(fillerWordCount?: number): number {
  const fillers = fillerWordCount ?? 0;
  if (fillers === 0) return 6;
  if (fillers <= 2) return -6;
  return -16;
}

function scorePacingSmoothness(
  wpm: number,
  cutIntervalsSec?: readonly number[],
  maxPauseMs?: number,
  fillerWordCount?: number,
): { axis: number; avgCutSec: number | null } {
  const { delta: cutDelta, avgCutSec } = scoreCutRhythm(cutIntervalsSec);
  const total =
    52 +
    scoreWpmCadence(wpm) +
    cutDelta +
    scorePauseDelta(maxPauseMs) +
    scoreFillerDelta(fillerWordCount);
  return { axis: clamp99(total), avgCutSec };
}

function scoreValueAndCouponClarity(
  fullTranscript: string,
  hasLiveUiProof?: boolean,
  vanityCoupon?: string | null,
): number {
  let score = 46;
  if (hasLiveUiProof === true) score += 22;
  else if (hasLiveUiProof === false) score -= 8;

  if (VALUE_SPEC_RE.test(fullTranscript)) score += 12;

  const coupon = vanityCoupon?.trim();
  if (coupon) {
    const lowerFull = fullTranscript.normalize('NFC').toLowerCase();
    const lowerCoupon = coupon.normalize('NFC').toLowerCase();
    const closingStart = Math.floor(lowerFull.length * 0.6);
    const closingBeat = lowerFull.slice(closingStart);
    if (closingBeat.includes(lowerCoupon)) score += 19;
    else if (lowerFull.includes(lowerCoupon)) score += 8;
    else score -= 14;
  } else if (PAYOFF_ACT_RE.test(fullTranscript)) {
    score += 8;
  }
  return clamp99(score);
}

function scorePromptRelevance(fullTranscript: string, clipPrompt?: string | null): number {
  const prompt = clipPrompt?.trim();
  if (!prompt) return 88;
  const promptKeys = Array.from(new Set(extractKeywords(prompt)));
  if (promptKeys.length === 0) return 88;
  const transcriptKeys = new Set(extractKeywords(fullTranscript));
  const matched = promptKeys.filter((k) => transcriptKeys.has(k)).length;
  const overlapRatio = matched / promptKeys.length;
  const exactPhraseBonus = fullTranscript
    .normalize('NFC')
    .toLowerCase()
    .includes(prompt.normalize('NFC').toLowerCase())
    ? 12
    : 0;
  return clamp99(20 + overlapRatio * 72 + exactPhraseBonus);
}

function resolveTier(score: number): OpusScoreTier {
  if (score >= 90) return 'S+';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  return 'C';
}

export function evaluateOpusConversionScore99(
  input: OpusConversionScoreInput,
): OpusConversionScoreResult {
  const safeDuration = Number.isFinite(input.durationSec) && input.durationSec > 0 ? input.durationSec : 0;
  const wordCount = splitWords(input.fullTranscript).length;
  const wordsPerMinute = safeDuration > 0 ? Math.round((wordCount / safeDuration) * 60) : 0;

  const hookPower = scoreHookPower(input.hookText, input.fullTranscript);
  const narrativeFlow = scoreNarrativeFlow(input.fullTranscript, safeDuration);
  const { axis: pacingSmoothness, avgCutSec } = scorePacingSmoothness(
    wordsPerMinute,
    input.cutIntervalsSec,
    input.maxPauseMs,
    input.fillerWordCount,
  );
  const valueAndCouponClarity = scoreValueAndCouponClarity(
    input.fullTranscript,
    input.hasLiveUiProof,
    input.vanityCoupon,
  );
  const promptRelevance = scorePromptRelevance(input.fullTranscript, input.clipPrompt);

  const axes: OpusConversionScoreAxes = {
    hookPower,
    narrativeFlow,
    pacingSmoothness,
    valueAndCouponClarity,
    promptRelevance,
  };

  const score = clamp99(
    hookPower * 0.3 +
      narrativeFlow * 0.2 +
      pacingSmoothness * 0.2 +
      valueAndCouponClarity * 0.2 +
      promptRelevance * 0.1,
  );
  const tier = resolveTier(score);

  const fixes = new Set<OpusAutoFixAction>();
  if ((input.maxPauseMs ?? 0) > 350) fixes.add('trim_dead_air');
  if ((input.fillerWordCount ?? 0) > 0) fixes.add('strip_filler_words');
  if (hookPower < 80) fixes.add('sharpen_opening_hook');
  if (
    (avgCutSec !== null && avgCutSec > 3.8) ||
    narrativeFlow < 80 ||
    (pacingSmoothness < 80 && !fixes.has('trim_dead_air') && !fixes.has('strip_filler_words'))
  ) {
    fixes.add('inject_broll_jumpcut_bridge');
  }
  if (valueAndCouponClarity < 80) fixes.add('lock_coupon_cta');
  if (promptRelevance < 80 && fixes.size === 0) fixes.add('sharpen_opening_hook');

  const autoFixes = Array.from(fixes);
  const summaryVi =
    autoFixes.length === 0
      ? `Đạt ${score}/99 (Hạng ${tier}) — Nhịp nói ${wordsPerMinute} WPM mượt, hook sắc và CTA mã giảm giá rõ ràng.`
      : `Đạt ${score}/99 (Hạng ${tier}, ${wordsPerMinute} WPM) — Đề xuất ${autoFixes.length} thao tác tối ưu để nâng tỷ lệ giữ chân và chuyển đổi.`;
  const summaryEn =
    autoFixes.length === 0
      ? `Scored ${score}/99 (Tier ${tier}) — Smooth ${wordsPerMinute} WPM cadence, sharp opening hook, and locked coupon CTA.`
      : `Scored ${score}/99 (Tier ${tier}, ${wordsPerMinute} WPM) — ${autoFixes.length} auto-fix action(s) recommended to boost retention and conversion.`;

  return { score, tier, axes, wordsPerMinute, summaryVi, summaryEn, autoFixes };
}
