/**
 * FFrames Zero-Jitter Caption Track Types & Strict Timing Validator
 *
 * Ported & adapted idiomatically to TypeScript from dmtrKovalenko/fframes v1.5.0 (MIT License).
 * Original project: https://github.com/dmtrKovalenko/fframes
 *
 * Guarantees:
 * - Exact field-path validation for cue and word timing intervals.
 * - Hard ban on synthetic uniform word-splitting (downgraded to phrase-level cues).
 * - Re-exports zero-jitter layout & deduplicated SVG state compiler.
 *
 * Layer: tree (pure TypeScript — zero Node child_process)
 * @module tree/video/fframes-port/fframes-zero-jitter-captions
 */

export {
  compileZeroJitterCaptionStates,
  estimateCaptionTextWidthPx,
  getFframesSafeCaptionRect,
  layoutZeroJitterCaptionCue,
  renderZeroJitterCaptionStateSvg,
  type PlacedCaptionWord,
  type ZeroJitterCaptionCueLayout,
  type ZeroJitterCaptionLayoutOptions,
  type ZeroJitterCaptionState,
} from './fframes-zero-jitter-caption-layout';

export type FframesCaptionTimingSource =
  | 'word_timestamps'
  | 'aligned'
  | 'phrase_only'
  | 'synthetic_uniform';

export type FframesCaptionAspect = '9:16' | '16:9';
export type FframesCaptionFontFamily = 'Google Sans Flex' | 'DM Sans' | 'JetBrains Mono';

export interface FframesCaptionWord {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

export interface FframesCaptionCue {
  readonly id?: string;
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly words?: readonly FframesCaptionWord[];
  readonly sourceTimingKind?: FframesCaptionTimingSource;
}

export interface FframesCaptionTrack {
  readonly cues: readonly FframesCaptionCue[];
}

export interface FframesCaptionRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface FframesCaptionValidationError {
  readonly path: string;
  readonly code:
    | 'INVALID_TRACK'
    | 'INVALID_CUE'
    | 'EMPTY_TEXT'
    | 'INVALID_START'
    | 'INVALID_END'
    | 'CUE_ORDER'
    | 'WORD_OUT_OF_CUE_BOUNDS'
    | 'WORD_ORDER_OR_OVERLAP';
  readonly message: string;
}

export type FframesCaptionParseResult =
  | {
      readonly ok: true;
      readonly track: FframesCaptionTrack;
      readonly downgradedSyntheticCueIndices: readonly number[];
    }
  | {
      readonly ok: false;
      readonly errors: readonly FframesCaptionValidationError[];
    };

const TIMING_EPSILON = 1e-4;

function isFiniteNonNegative(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

/**
 * Detects whether a word array exhibits fabricated uniform equal-duration splits
 * despite varying word lengths.
 */
export function isUniformSyntheticWordSplit(words: readonly FframesCaptionWord[]): boolean {
  if (words.length < 4) return false;
  const durations = words.map((w) => w.end - w.start);
  const mean = durations.reduce((sum, d) => sum + d, 0) / durations.length;
  if (mean <= 0) return false;
  const maxRelDev = Math.max(...durations.map((d) => Math.abs(d - mean) / mean));
  const lengths = words.map((w) => w.text.trim().length);
  return maxRelDev < 0.01 && Math.max(...lengths) - Math.min(...lengths) >= 3;
}

function validateWordBounds(
  wPath: string,
  ws: number,
  we: number,
  cueStart: number,
  cueEnd: number,
  prevWordEnd: number,
  errors: FframesCaptionValidationError[],
): void {
  if (ws < cueStart - TIMING_EPSILON) {
    errors.push({ path: `${wPath}.start`, code: 'WORD_OUT_OF_CUE_BOUNDS', message: 'Word starts before cue.' });
  }
  if (we > cueEnd + TIMING_EPSILON) {
    errors.push({ path: `${wPath}.end`, code: 'WORD_OUT_OF_CUE_BOUNDS', message: 'Word ends after cue.' });
  }
  if (ws < prevWordEnd - TIMING_EPSILON) {
    errors.push({ path: `${wPath}.start`, code: 'WORD_ORDER_OR_OVERLAP', message: 'Word overlaps or precedes previous word end.' });
  }
}

function validateCueWords(
  rawWords: readonly unknown[],
  cuePath: string,
  cueStart: number | null,
  cueEnd: number | null,
  errors: FframesCaptionValidationError[],
): FframesCaptionWord[] {
  const validWords: FframesCaptionWord[] = [];
  let prevWordEnd = -Infinity;

  for (let j = 0; j < rawWords.length; j += 1) {
    const w = rawWords[j] as Record<string, unknown> | undefined;
    const wPath = `${cuePath}.words[${j}]`;
    const wText = w && typeof w.text === 'string' ? w.text.trim() : '';
    if (!wText) errors.push({ path: `${wPath}.text`, code: 'EMPTY_TEXT', message: 'Word text must be non-empty.' });

    const wStartValid = isFiniteNonNegative(w?.start);
    const wEndValid = isFiniteNonNegative(w?.end);
    if (!wStartValid) errors.push({ path: `${wPath}.start`, code: 'INVALID_START', message: 'Word start must be >= 0.' });
    if (!wEndValid || (wStartValid && (w!.end as number) <= (w!.start as number))) {
      errors.push({ path: `${wPath}.end`, code: 'INVALID_END', message: 'Word end must be > word start.' });
    }
    if (wStartValid && wEndValid && cueStart !== null && cueEnd !== null) {
      const ws = w!.start as number;
      const we = w!.end as number;
      validateWordBounds(wPath, ws, we, cueStart, cueEnd, prevWordEnd, errors);
      prevWordEnd = we;
      validWords.push({ text: wText, start: ws, end: we });
    }
  }
  return validWords;
}

function buildNormalizedCue(
  cue: Record<string, unknown>,
  text: string,
  start: number,
  end: number,
  validWords: FframesCaptionWord[],
): { cue: FframesCaptionCue; downgraded: boolean } {
  const sourceKind = cue.sourceTimingKind as FframesCaptionTimingSource | undefined;
  const isSyntheticUniform = sourceKind === 'synthetic_uniform';
  const hasWords = !isSyntheticUniform && validWords.length > 0;
  const fallbackKind: FframesCaptionTimingSource = hasWords ? 'word_timestamps' : 'phrase_only';
  return {
    cue: {
      id: typeof cue.id === 'string' ? cue.id : undefined,
      text,
      start,
      end,
      words: hasWords ? validWords : undefined,
      sourceTimingKind: isSyntheticUniform ? 'phrase_only' : (sourceKind ?? fallbackKind),
    },
    downgraded: isSyntheticUniform,
  };
}

function validateCueTimingHeader(
  cuePath: string,
  text: string,
  start: unknown,
  end: unknown,
  prevCueStart: number,
  errors: FframesCaptionValidationError[],
): { start: number | null; end: number | null } {
  const startOk = isFiniteNonNegative(start);
  const endOk = isFiniteNonNegative(end);
  if (!text) errors.push({ path: `${cuePath}.text`, code: 'EMPTY_TEXT', message: 'Cue text must be non-empty.' });
  if (!startOk) errors.push({ path: `${cuePath}.start`, code: 'INVALID_START', message: 'Cue start must be >= 0.' });
  if (!endOk || (startOk && end <= start)) {
    errors.push({ path: `${cuePath}.end`, code: 'INVALID_END', message: 'Cue end must be > cue start.' });
  }
  if (startOk && start < prevCueStart - TIMING_EPSILON) {
    errors.push({ path: `${cuePath}.start`, code: 'CUE_ORDER', message: 'Cues must be ordered by start.' });
  }
  return { start: startOk ? start : null, end: endOk ? end : null };
}

function validateSingleCue(
  rawCue: unknown,
  index: number,
  prevCueStart: number,
  errors: FframesCaptionValidationError[],
): { cue: FframesCaptionCue | null; nextPrevStart: number; downgraded: boolean } {
  const cuePath = `cues[${index}]`;
  if (!rawCue || typeof rawCue !== 'object') {
    errors.push({ path: cuePath, code: 'INVALID_CUE', message: 'Cue must be an object.' });
    return { cue: null, nextPrevStart: prevCueStart, downgraded: false };
  }
  const cue = rawCue as Record<string, unknown>;
  const text = typeof cue.text === 'string' ? cue.text.trim() : '';
  const { start, end } = validateCueTimingHeader(cuePath, text, cue.start, cue.end, prevCueStart, errors);
  const rawWords = Array.isArray(cue.words) ? cue.words : [];
  const validWords = rawWords.length > 0 ? validateCueWords(rawWords, cuePath, start, end, errors) : [];
  const nextPrevStart = start ?? prevCueStart;

  if (start === null || end === null || !text) {
    return { cue: null, nextPrevStart, downgraded: false };
  }
  const normalized = buildNormalizedCue(cue, text, start, end, validWords);
  return { cue: normalized.cue, nextPrevStart, downgraded: normalized.downgraded };
}

/**
 * Validates a caption track with exact field-path errors and enforces the hard ban
 * on fabricated uniform word-splitting (`sourceTimingKind === 'synthetic_uniform'`).
 */
export function parseAndValidateFframesCaptionTrack(input: unknown): FframesCaptionParseResult {
  const errors: FframesCaptionValidationError[] = [];
  if (!input || typeof input !== 'object' || !Array.isArray((input as { cues?: unknown }).cues)) {
    return {
      ok: false,
      errors: [{ path: 'cues', code: 'INVALID_TRACK', message: 'Track must contain a cues array.' }],
    };
  }

  const rawCues = (input as { cues: unknown[] }).cues;
  const normalizedCues: FframesCaptionCue[] = [];
  const downgradedSyntheticCueIndices: number[] = [];
  let prevCueStart = -Infinity;

  for (let i = 0; i < rawCues.length; i += 1) {
    const res = validateSingleCue(rawCues[i], i, prevCueStart, errors);
    prevCueStart = res.nextPrevStart;
    if (res.downgraded) downgradedSyntheticCueIndices.push(i);
    if (res.cue) normalizedCues.push(res.cue);
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, track: { cues: normalizedCues }, downgradedSyntheticCueIndices };
}
