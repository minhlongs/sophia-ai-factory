/**
 * Zero-Clipping Safe-Zone Karaoke Word Layout (VN + EN) for 1080x1920 Shorts/TikTok.
 *
 * Layer: seed/video/flow-nle (pure deterministic layout math, zero DOM deps)
 * @module seed/video/flow-nle/flow-safe-karaoke-layout
 */

import type { FlowCaptionWord, FlowKolLayoutMode } from './flow-project-ir';

export const FLOW_SAFE_ZONE = {
  left: 96,
  right: 984,
  maxWidth: 888,
  defaultMaxLineWidth: 840,
  topBadgeY: 128,
  captionYFullscreen: 1320,
  captionYSplit: 1110,
  bottomChromeHeight: 340,
  maxCaptionBottomY: 1580,
} as const;

export interface FlowKaraokePositionedWord {
  readonly word: string;
  readonly startMs: number;
  readonly endMs: number;
  readonly isActive: boolean;
  readonly emphasis: boolean;
  readonly widthPx: number;
}

export interface FlowKaraokeLine {
  readonly words: readonly FlowKaraokePositionedWord[];
  readonly totalWidthPx: number;
}

export interface FlowKaraokeLayoutResult {
  readonly lines: readonly FlowKaraokeLine[];
  readonly activeWordIndexInWindow: number;
  readonly fontScale: number;
  readonly anchorY: number;
  readonly maxLineWidth: number;
  readonly horizontalCenterX: number;
}

export interface FlowKaraokeLayoutOptions {
  readonly kolMode?: FlowKolLayoutMode;
  readonly pillPaddingX?: number;
  readonly wordGapPx?: number;
}

const DEFAULT_PILL_PADDING_X = 14;
const DEFAULT_WORD_GAP_PX = 14;
const MIN_FONT_SCALE = 0.4;
const MAX_LINES = 2;

function findActiveWordIndex(words: readonly FlowCaptionWord[], atMs: number): number {
  const exact = words.findIndex((w) => atMs >= w.startMs && atMs < w.endMs);
  if (exact !== -1) return exact;
  if (atMs < words[0].startMs) return 0;
  if (atMs >= words[words.length - 1].endMs) return words.length - 1;

  for (let i = words.length - 1; i >= 0; i--) {
    if (atMs >= words[i].startMs) return i;
  }
  return 0;
}

function selectActivePhraseWindow(
  words: readonly FlowCaptionWord[],
  atMs: number,
): { readonly windowWords: readonly FlowCaptionWord[]; readonly activeIndexInWindow: number } {
  if (words.length === 0) return { windowWords: [], activeIndexInWindow: -1 };

  const activeIdx = findActiveWordIndex(words, atMs);
  const pageSize = 4;
  let pageStart = Math.floor(activeIdx / pageSize) * pageSize;
  let pageEnd = Math.min(words.length, pageStart + pageSize);

  if (words.length - pageEnd === 1) pageEnd = words.length;
  else if (pageEnd - pageStart === 1 && pageStart >= pageSize) pageStart -= pageSize;

  return {
    windowWords: words.slice(pageStart, pageEnd),
    activeIndexInWindow: activeIdx - pageStart,
  };
}

function greedyWrapWords(
  windowWords: readonly FlowCaptionWord[],
  activeIdx: number,
  rawWidths: readonly number[],
  scale: number,
  maxLineWidth: number,
  pillPadX: number,
  wordGapPx: number,
): { readonly lines: FlowKaraokeLine[]; readonly overflows: boolean } {
  const lines: FlowKaraokeLine[] = [];
  let currentWords: FlowKaraokePositionedWord[] = [];
  let currentWidth = 0;
  let overflows = false;

  for (let i = 0; i < windowWords.length; i++) {
    const w = windowWords[i];
    const widthPx = rawWidths[i] * scale + pillPadX * 2;
    const gap = currentWords.length > 0 ? wordGapPx : 0;

    if (currentWords.length > 0 && currentWidth + gap + widthPx > maxLineWidth) {
      lines.push({ words: currentWords, totalWidthPx: Number(currentWidth.toFixed(2)) });
      currentWords = [];
      currentWidth = 0;
    }

    currentWidth += (currentWords.length > 0 ? wordGapPx : 0) + widthPx;
    if (currentWidth > maxLineWidth + 0.01) overflows = true;

    currentWords.push({
      word: w.word,
      startMs: w.startMs,
      endMs: w.endMs,
      isActive: i === activeIdx,
      emphasis: Boolean(w.emphasis),
      widthPx: Number(widthPx.toFixed(2)),
    });
  }

  if (currentWords.length > 0) {
    lines.push({ words: currentWords, totalWidthPx: Number(currentWidth.toFixed(2)) });
  }
  if (lines.length > MAX_LINES) overflows = true;

  return { lines, overflows };
}

function fitWindowWithinTwoLines(
  windowWords: readonly FlowCaptionWord[],
  activeIdx: number,
  rawWidths: readonly number[],
  safeMaxWidth: number,
  pillPadX: number,
  wordGapPx: number,
): { readonly lines: FlowKaraokeLine[]; readonly activeIndex: number; readonly fontScale: number } {
  let wordsSlice = windowWords;
  let widthsSlice = rawWidths;
  let currActive = activeIdx;
  const availableForText = Math.max(24, safeMaxWidth - pillPadX * 2);

  while (wordsSlice.length > 0) {
    let fontScale = Math.min(1, availableForText / Math.max(...widthsSlice));
    let wrapped = greedyWrapWords(wordsSlice, currActive, widthsSlice, fontScale, safeMaxWidth, pillPadX, wordGapPx);

    while (wrapped.overflows && fontScale > MIN_FONT_SCALE) {
      fontScale = Math.max(MIN_FONT_SCALE, Number((fontScale * 0.88).toFixed(4)));
      wrapped = greedyWrapWords(wordsSlice, currActive, widthsSlice, fontScale, safeMaxWidth, pillPadX, wordGapPx);
    }

    if (!wrapped.overflows || wordsSlice.length === 1) {
      return { lines: wrapped.lines, activeIndex: currActive, fontScale: Number(fontScale.toFixed(4)) };
    }

    // Trim farthest word from active token so the active phrase always fits in <= 2 safe lines.
    const distStart = currActive;
    const distEnd = wordsSlice.length - 1 - currActive;
    if (distStart > distEnd) {
      wordsSlice = wordsSlice.slice(1);
      widthsSlice = widthsSlice.slice(1);
      currActive -= 1;
    } else {
      wordsSlice = wordsSlice.slice(0, -1);
      widthsSlice = widthsSlice.slice(0, -1);
    }
  }

  return { lines: [], activeIndex: -1, fontScale: 1 };
}

/**
 * Selects the active 3-5 word karaoke phrase window at `atMs` and wraps it across
 * 1-2 lines strictly inside the TikTok/YouTube Shorts safe zone (`<= maxLineWidth`).
 */
export function layoutSafeKaraokeLines(
  words: readonly FlowCaptionWord[],
  atMs: number,
  measureWidth: (text: string) => number,
  maxLineWidth = FLOW_SAFE_ZONE.defaultMaxLineWidth,
  options?: FlowKaraokeLayoutOptions,
): FlowKaraokeLayoutResult {
  const safeMaxWidth = Math.min(Math.max(120, maxLineWidth), FLOW_SAFE_ZONE.maxWidth);
  const pillPadX = Math.max(0, Math.min(options?.pillPaddingX ?? DEFAULT_PILL_PADDING_X, Math.floor(safeMaxWidth * 0.15)));
  const wordGapPx = Math.max(0, options?.wordGapPx ?? DEFAULT_WORD_GAP_PX);
  const anchorY =
    options?.kolMode === 'split_bottom_40'
      ? FLOW_SAFE_ZONE.captionYSplit
      : FLOW_SAFE_ZONE.captionYFullscreen;
  const horizontalCenterX = (FLOW_SAFE_ZONE.left + FLOW_SAFE_ZONE.right) / 2;
  const safeMs = Number.isFinite(atMs) ? Math.max(0, atMs) : 0;

  const { windowWords, activeIndexInWindow } = selectActivePhraseWindow(words, safeMs);
  if (windowWords.length === 0) {
    return { lines: [], activeWordIndexInWindow: -1, fontScale: 1, anchorY, maxLineWidth: safeMaxWidth, horizontalCenterX };
  }

  const rawWidths = windowWords.map((w) => Math.max(1, measureWidth(w.word)));
  const fitted = fitWindowWithinTwoLines(windowWords, activeIndexInWindow, rawWidths, safeMaxWidth, pillPadX, wordGapPx);

  return {
    lines: fitted.lines,
    activeWordIndexInWindow: fitted.activeIndex,
    fontScale: fitted.fontScale,
    anchorY,
    maxLineWidth: safeMaxWidth,
    horizontalCenterX,
  };
}
