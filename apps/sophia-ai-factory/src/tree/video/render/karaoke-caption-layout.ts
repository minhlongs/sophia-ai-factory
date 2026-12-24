/**
 * Clean-Room Karaoke Caption Layout & Word Aligner
 *
 * Distributes narration words proportionally across a segment time window and
 * computes paginated karaoke highlight windows for 9:16 short-form captions.
 *
 * Layer: tree (pure domain layout — imports seed types only)
 * @module tree/video/render/karaoke-caption-layout
 */

import type { WordCaptionTimestamp } from '@/seed/types/persona-profile';

export interface ActiveKaraokeWindow {
  words: WordCaptionTimestamp[];
  activeIndex: number;
}

const DEFAULT_MAX_WORDS = 4;

function computeWordWeight(word: string): number {
  const alnumLen = word.replace(/[^\p{L}\p{N}]/gu, '').length;
  return Math.max(1, alnumLen);
}

/**
 * Aligns words from `text` across `[startMs, endMs]` proportionally by character weight.
 * Produces contiguous, non-overlapping timestamps covering the full segment interval.
 */
export function alignWordsToSegment(
  text: string,
  startMs: number,
  endMs: number,
): WordCaptionTimestamp[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return [];
  }

  const safeStart = Math.round(startMs);
  const safeEnd = Math.round(endMs);
  const totalDuration = safeEnd - safeStart;
  const weights = words.map(computeWordWeight);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  const result: WordCaptionTimestamp[] = [];
  let accumulatedWeight = 0;
  let cursorMs = safeStart;

  for (let i = 0; i < words.length; i += 1) {
    accumulatedWeight += weights[i]!;
    const isLast = i === words.length - 1;
    const wordEnd = isLast
      ? safeEnd
      : Math.max(cursorMs, Math.min(safeEnd, safeStart + Math.round((accumulatedWeight / totalWeight) * totalDuration)));

    result.push({
      word: words[i]!,
      startMs: cursorMs,
      endMs: wordEnd,
    });
    cursorMs = wordEnd;
  }

  return result;
}

/**
 * Returns the active karaoke word page (up to `maxWords` words) and the index
 * of the currently spoken word at `currentMs`, or `{ words: [], activeIndex: -1 }`
 * when `currentMs` falls outside all caption intervals.
 */
export function getActiveKaraokeWindow(
  captions: readonly WordCaptionTimestamp[],
  currentMs: number,
  maxWords = DEFAULT_MAX_WORDS,
): ActiveKaraokeWindow {
  if (captions.length === 0 || !Number.isFinite(currentMs)) {
    return { words: [], activeIndex: -1 };
  }

  const pageSize = Math.max(1, Math.floor(maxWords));
  let globalActiveIndex = -1;

  for (let i = 0; i < captions.length; i += 1) {
    const entry = captions[i]!;
    const isLast = i === captions.length - 1;
    const withinRange = isLast
      ? currentMs >= entry.startMs && currentMs <= entry.endMs
      : currentMs >= entry.startMs && currentMs < entry.endMs;
    if (withinRange) {
      globalActiveIndex = i;
      break;
    }
  }

  if (globalActiveIndex === -1) {
    return { words: [], activeIndex: -1 };
  }

  const windowStart = Math.floor(globalActiveIndex / pageSize) * pageSize;
  const words = captions.slice(windowStart, windowStart + pageSize);
  return {
    words,
    activeIndex: globalActiveIndex - windowStart,
  };
}
