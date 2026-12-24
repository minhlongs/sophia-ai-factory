/**
 * Clean-room Dead-Air & Vietnamese/English Filler Trimmer EDL Polisher (`Tree-14A`).
 * Pure deterministic tree-layer domain engine: zero DB, DOM, forest, or land imports.
 *
 * @module tree/video/opus-smoothness/deadair-filler-trimmer
 */

export interface TimedSpeechToken {
  readonly text: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface DeadAirTrimmerOptions {
  /** Silent gaps above this threshold are compressed. Default: 350ms. */
  maxPauseMs?: number;
  /** Target natural breath kept after compressing a long pause. Default: 120ms. */
  compressedBreathMs?: number;
  /** Minimum consonant padding preserved on cut boundaries. Floor: 40ms. */
  consonantPadMs?: number;
  /** Jump-cut compression >= this threshold emits a B-Roll bridge marker. Default: 600ms. */
  brollJumpCutThresholdMs?: number;
  /** Strip standalone VI/EN hesitation fillers. Default: true. */
  stripFillers?: boolean;
  locale?: 'vi' | 'en';
}

export interface KeepWindow {
  readonly sourceStartMs: number;
  readonly sourceEndMs: number;
  readonly timelineStartMs: number;
  readonly timelineEndMs: number;
}

export interface DeadAirTrimResult {
  readonly keepWindows: readonly KeepWindow[];
  readonly brollBridgeMarkersMs: readonly number[];
  readonly removedSilenceMs: number;
  readonly removedFillerCount: number;
  readonly originalDurationMs: number;
  readonly polishedDurationMs: number;
}

const UNAMBIGUOUS_FILLERS = new Set([
  'ờ',
  'ừm',
  'ờm',
  'kiểu như',
  'uh',
  'um',
  'erm',
  'uhh',
  'umm',
]);

const SENTENCE_END_RE = /[.!?…]\s*$/u;
const OUTER_FILLER_PUNCT_RE = /^[\s,.;:…!—–-]+|[\s,.;:…!—–-]+$/gu;
const HESITATION_PUNCT_RE = /[,…]\s*$/u;

function normalizeFillerCandidate(raw: string): string {
  return raw.normalize('NFC').trim().replace(OUTER_FILLER_PUNCT_RE, '').toLowerCase();
}

function isIsolatedVietnameseA(
  tokens: readonly TimedSpeechToken[],
  index: number,
  rawText: string,
): boolean {
  const trimmed = rawText.normalize('NFC').trim();
  if (trimmed.endsWith('?')) return false;
  if (index === 0) return true;

  const prev = tokens[index - 1];
  const curr = tokens[index];
  const next = tokens[index + 1];
  const gapBefore = curr.startMs - prev.endMs;
  const gapAfter = next ? next.startMs - curr.endMs : 0;

  if (SENTENCE_END_RE.test(prev.text.trim())) return true;
  if (HESITATION_PUNCT_RE.test(trimmed)) return true;
  if (gapBefore >= 180 || gapAfter >= 180) return true;
  return false;
}

interface KeptEntry {
  token: TimedSpeechToken;
  hadFillerBefore: boolean;
}

function filterFillerTokens(
  tokens: readonly TimedSpeechToken[],
  stripFillers: boolean,
): { kept: KeptEntry[]; removedFillerCount: number } {
  if (!stripFillers) {
    return {
      kept: tokens.map((token) => ({ token, hadFillerBefore: false })),
      removedFillerCount: 0,
    };
  }

  const kept: KeptEntry[] = [];
  let removedFillerCount = 0;
  let pendingFillerGap = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const curr = tokens[i];
    const norm = normalizeFillerCandidate(curr.text);
    const next = tokens[i + 1];
    const nextNorm = next ? normalizeFillerCandidate(next.text) : '';

    if (
      norm === 'kiểu' &&
      next &&
      nextNorm === 'như' &&
      !SENTENCE_END_RE.test(curr.text.trim()) &&
      next.startMs - curr.endMs < 350
    ) {
      removedFillerCount += 1;
      pendingFillerGap = true;
      i += 1;
      continue;
    }

    if (UNAMBIGUOUS_FILLERS.has(norm)) {
      removedFillerCount += 1;
      pendingFillerGap = true;
      continue;
    }

    if (norm === 'à' && isIsolatedVietnameseA(tokens, i, curr.text)) {
      removedFillerCount += 1;
      pendingFillerGap = true;
      continue;
    }

    kept.push({ token: curr, hadFillerBefore: pendingFillerGap });
    pendingFillerGap = false;
  }

  return { kept, removedFillerCount };
}

interface RawKeepWindow {
  sourceStartMs: number;
  sourceEndMs: number;
  removedJumpMs: number;
}

function buildRawKeepWindows(
  kept: readonly KeptEntry[],
  originalDurationMs: number,
  maxPauseMs: number,
  compressedBreathMs: number,
  consonantPadMs: number,
): RawKeepWindow[] {
  const rawWindows: RawKeepWindow[] = [];
  const halfBreathTail = Math.max(consonantPadMs, Math.floor(compressedBreathMs / 2));
  const halfBreathLead = Math.max(consonantPadMs, compressedBreathMs - halfBreathTail);

  let winStart = Math.max(0, kept[0].token.startMs - consonantPadMs);
  let winEnd = kept[0].token.endMs;
  let pendingJumpRemoved = 0;

  for (let i = 1; i < kept.length; i += 1) {
    const curr = kept[i].token;
    const gapMs = Math.max(0, curr.startMs - winEnd);
    const isShortFillerCut = kept[i].hadFillerBefore && gapMs <= maxPauseMs;

    if (gapMs > maxPauseMs || kept[i].hadFillerBefore) {
      const targetTail = isShortFillerCut ? consonantPadMs : halfBreathTail;
      const targetLead = isShortFillerCut ? consonantPadMs : halfBreathLead;
      const maxSplitPad = Math.floor(gapMs / 2);
      const actualTail = Math.min(targetTail, maxSplitPad);
      const actualLead = Math.min(targetLead, gapMs - actualTail);

      const closedEnd = Math.min(originalDurationMs, winEnd + actualTail);
      const nextStart = Math.max(closedEnd, curr.startMs - actualLead);

      rawWindows.push({ sourceStartMs: winStart, sourceEndMs: closedEnd, removedJumpMs: pendingJumpRemoved });
      winStart = nextStart;
      winEnd = Math.max(nextStart, curr.endMs);
      pendingJumpRemoved = Math.max(0, nextStart - closedEnd);
    } else {
      winEnd = Math.max(winEnd, curr.endMs);
    }
  }

  rawWindows.push({
    sourceStartMs: winStart,
    sourceEndMs: Math.min(originalDurationMs, winEnd + consonantPadMs),
    removedJumpMs: pendingJumpRemoved,
  });
  return rawWindows;
}

export function trimDeadAirAndFillerWords(
  segments: readonly TimedSpeechToken[],
  options?: DeadAirTrimmerOptions,
): DeadAirTrimResult {
  const maxPauseMs = Math.max(0, options?.maxPauseMs ?? 350);
  const compressedBreathMs = Math.max(0, options?.compressedBreathMs ?? 120);
  const consonantPadMs = Math.max(40, options?.consonantPadMs ?? 40);
  const brollThresholdMs = Math.max(100, options?.brollJumpCutThresholdMs ?? 600);
  const stripFillers = options?.stripFillers ?? true;

  const valid = segments
    .filter((s) => Number.isFinite(s.startMs) && Number.isFinite(s.endMs))
    .map((s) => ({
      text: s.text,
      startMs: Math.max(0, Math.round(s.startMs)),
      endMs: Math.max(0, Math.round(s.endMs)),
    }))
    .filter((s) => s.endMs > s.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  if (valid.length === 0) {
    return {
      keepWindows: [],
      brollBridgeMarkersMs: [],
      removedSilenceMs: 0,
      removedFillerCount: 0,
      originalDurationMs: 0,
      polishedDurationMs: 0,
    };
  }

  const originalDurationMs = valid.reduce((max, t) => Math.max(max, t.endMs), 0);
  const { kept, removedFillerCount } = filterFillerTokens(valid, stripFillers);

  if (kept.length === 0) {
    return {
      keepWindows: [],
      brollBridgeMarkersMs: [],
      removedSilenceMs: originalDurationMs,
      removedFillerCount,
      originalDurationMs,
      polishedDurationMs: 0,
    };
  }

  const rawWindows = buildRawKeepWindows(
    kept,
    originalDurationMs,
    maxPauseMs,
    compressedBreathMs,
    consonantPadMs,
  );

  const keepWindows: KeepWindow[] = [];
  const brollBridgeMarkersMs: number[] = [];
  let timelineCursor = 0;

  for (const w of rawWindows) {
    const duration = Math.max(0, w.sourceEndMs - w.sourceStartMs);
    if (w.removedJumpMs >= brollThresholdMs && timelineCursor > 0) {
      brollBridgeMarkersMs.push(timelineCursor);
    }
    keepWindows.push({
      sourceStartMs: w.sourceStartMs,
      sourceEndMs: w.sourceEndMs,
      timelineStartMs: timelineCursor,
      timelineEndMs: timelineCursor + duration,
    });
    timelineCursor += duration;
  }

  const polishedDurationMs = timelineCursor;
  return {
    keepWindows,
    brollBridgeMarkersMs,
    removedSilenceMs: Math.max(0, originalDurationMs - polishedDurationMs),
    removedFillerCount,
    originalDurationMs,
    polishedDurationMs,
  };
}
