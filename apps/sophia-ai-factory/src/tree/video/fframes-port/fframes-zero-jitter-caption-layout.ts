/**
 * FFrames Zero-Jitter Bottom-Anchored Caption Layout & Deduplicated SVG Compiler
 *
 * Ported & adapted idiomatically to TypeScript from dmtrKovalenko/fframes v1.5.0 (MIT License).
 * Original project: https://github.com/dmtrKovalenko/fframes
 *
 * Guarantees the 0.00px layout-jitter invariant: word (x, y, width, height, baselineY)
 * coordinates are computed once per cue and reused verbatim across every active-word state.
 *
 * Layer: tree (pure TypeScript — zero Node child_process)
 * @module tree/video/fframes-port/fframes-zero-jitter-caption-layout
 */

import type {
  FframesCaptionAspect,
  FframesCaptionCue,
  FframesCaptionFontFamily,
  FframesCaptionRect,
  FframesCaptionWord,
} from './fframes-zero-jitter-captions';

export interface ZeroJitterCaptionLayoutOptions {
  readonly aspect: FframesCaptionAspect;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly fontFamily?: FframesCaptionFontFamily;
  readonly fontSizePx?: number;
  readonly maxWordsPerLine?: number;
  readonly maxLines?: number;
  readonly wordGapPx?: number;
  readonly lineHeightMultiplier?: number;
  readonly customRect?: FframesCaptionRect;
}

export interface PlacedCaptionWord {
  readonly index: number;
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly lineIndex: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly baselineY: number;
}

export interface ZeroJitterCaptionCueLayout {
  readonly cueText: string;
  readonly cueStart: number;
  readonly cueEnd: number;
  readonly rect: FframesCaptionRect;
  readonly fontFamily: FframesCaptionFontFamily;
  readonly fontSizePx: number;
  readonly lineHeightPx: number;
  readonly words: readonly PlacedCaptionWord[];
  readonly lineCount: number;
  readonly isPhraseOnly: boolean;
}

export interface ZeroJitterCaptionState {
  readonly stateIndex: number;
  readonly activeWordIndex: number;
  readonly startSec: number;
  readonly endSec: number;
  readonly svg: string;
}

const MAX_WORDS_PER_LINE_CAP = 8;
const MAX_LINES_CAP = 3;
const NARROW_CHARS = new Set(['i', 'I', 'l', '1', '|', '.', ',', ':', ';', '!', "'", '`', 'j', 't', 'f', 'r']);
const WIDE_CHARS = new Set(['m', 'w', 'M', 'W', '@', '%', '#', '&', 'Q', 'O', 'G', 'D', 'H']);
const FONT_SCALE: Record<FframesCaptionFontFamily, number> = {
  'Google Sans Flex': 0.56,
  'DM Sans': 0.57,
  'JetBrains Mono': 0.60,
};

function roundPx(value: number): number {
  return Math.round(value * 100) / 100;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Portrait 9:16 safe zone: x 8%..92%, y 12%..78%.
 * Landscape 16:9 safe zone: x 10%..90%, y 72%..90%.
 */
export function getFframesSafeCaptionRect(
  aspect: FframesCaptionAspect,
  canvasWidth: number,
  canvasHeight: number,
): FframesCaptionRect {
  if (aspect === '9:16') {
    return {
      x: roundPx(canvasWidth * 0.08),
      y: roundPx(canvasHeight * 0.12),
      width: roundPx(canvasWidth * 0.84),
      height: roundPx(canvasHeight * 0.66),
    };
  }
  return {
    x: roundPx(canvasWidth * 0.10),
    y: roundPx(canvasHeight * 0.72),
    width: roundPx(canvasWidth * 0.80),
    height: roundPx(canvasHeight * 0.18),
  };
}

export function estimateCaptionTextWidthPx(
  text: string,
  fontSizePx: number,
  fontFamily: FframesCaptionFontFamily = 'Google Sans Flex',
): number {
  const baseScale = FONT_SCALE[fontFamily];
  if (fontFamily === 'JetBrains Mono') {
    return roundPx(text.length * fontSizePx * baseScale);
  }
  let units = 0;
  for (const ch of text) {
    if (ch === ' ') units += 0.32;
    else if (NARROW_CHARS.has(ch)) units += 0.34;
    else if (WIDE_CHARS.has(ch)) units += 0.82;
    else if (ch >= 'A' && ch <= 'Z') units += 0.68;
    else if (ch >= '0' && ch <= '9') units += 0.58;
    else units += baseScale;
  }
  return roundPx(units * fontSizePx);
}

interface WrappedCaptionLine {
  readonly words: Array<{ index: number; word: FframesCaptionWord; width: number }>;
  readonly totalWidth: number;
}

function wrapCaptionWordsIntoLines(
  sourceWords: readonly FframesCaptionWord[],
  params: {
    fontSizePx: number;
    fontFamily: FframesCaptionFontFamily;
    wordGapPx: number;
    maxWidth: number;
    maxWordsPerLine: number;
    maxLines: number;
  },
): WrappedCaptionLine[] {
  const lines: WrappedCaptionLine[] = [];
  let currentLine: Array<{ index: number; word: FframesCaptionWord; width: number }> = [];
  let currentWidth = 0;

  for (let i = 0; i < sourceWords.length; i += 1) {
    const word = sourceWords[i]!;
    const wPx = estimateCaptionTextWidthPx(word.text, params.fontSizePx, params.fontFamily);
    const projected = currentLine.length === 0 ? wPx : currentWidth + params.wordGapPx + wPx;
    const exceedsLine =
      currentLine.length > 0 && (projected > params.maxWidth || currentLine.length >= params.maxWordsPerLine);

    if (exceedsLine) {
      if (lines.length + 1 >= params.maxLines) break;
      lines.push({ words: currentLine, totalWidth: roundPx(currentWidth) });
      currentLine = [{ index: i, word, width: wPx }];
      currentWidth = wPx;
    } else {
      currentLine.push({ index: i, word, width: wPx });
      currentWidth = projected;
    }
  }
  if (currentLine.length > 0 && lines.length < params.maxLines) {
    lines.push({ words: currentLine, totalWidth: roundPx(currentWidth) });
  }
  return lines;
}

/**
 * Computes immutable bottom-anchored word coordinates ONCE per cue (0.00px layout jitter).
 */
export function layoutZeroJitterCaptionCue(
  cue: FframesCaptionCue,
  options: ZeroJitterCaptionLayoutOptions,
): ZeroJitterCaptionCueLayout {
  const fontFamily: FframesCaptionFontFamily = options.fontFamily ?? 'Google Sans Flex';
  const fontSizePx = options.fontSizePx ?? (options.canvasWidth >= 2160 ? 72 : 42);
  const maxWordsPerLine = Math.min(MAX_WORDS_PER_LINE_CAP, Math.max(1, options.maxWordsPerLine ?? 6));
  const maxLines = Math.min(MAX_LINES_CAP, Math.max(1, options.maxLines ?? 3));
  const wordGapPx = options.wordGapPx ?? roundPx(fontSizePx * 0.34);
  const lineHeightPx = roundPx(fontSizePx * (options.lineHeightMultiplier ?? 1.32));
  const rect = options.customRect ?? getFframesSafeCaptionRect(options.aspect, options.canvasWidth, options.canvasHeight);

  const isPhraseOnly = !cue.words || cue.words.length === 0;
  const sourceWords: readonly FframesCaptionWord[] = isPhraseOnly
    ? cue.text.trim().split(/\s+/).filter(Boolean).map((token) => ({ text: token, start: cue.start, end: cue.end }))
    : cue.words;

  const lines = wrapCaptionWordsIntoLines(sourceWords, {
    fontSizePx,
    fontFamily,
    wordGapPx,
    maxWidth: rect.width,
    maxWordsPerLine,
    maxLines,
  });

  const blockTopY = roundPx(rect.y + rect.height - lines.length * lineHeightPx);
  const placedWords: PlacedCaptionWord[] = [];

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    const line = lines[lineIdx]!;
    let cursorX = roundPx(rect.x + Math.max(0, (rect.width - line.totalWidth) / 2));
    const lineTopY = roundPx(blockTopY + lineIdx * lineHeightPx);
    const baselineY = roundPx(lineTopY + fontSizePx * 0.88);

    for (const item of line.words) {
      placedWords.push({
        index: item.index,
        text: item.word.text,
        start: item.word.start,
        end: item.word.end,
        lineIndex: lineIdx,
        x: roundPx(cursorX),
        y: lineTopY,
        width: item.width,
        height: roundPx(fontSizePx * 1.15),
        baselineY,
      });
      cursorX = roundPx(cursorX + item.width + wordGapPx);
    }
  }

  return {
    cueText: cue.text,
    cueStart: cue.start,
    cueEnd: cue.end,
    rect,
    fontFamily,
    fontSizePx,
    lineHeightPx,
    words: placedWords,
    lineCount: lines.length,
    isPhraseOnly,
  };
}

export function renderZeroJitterCaptionStateSvg(
  layout: ZeroJitterCaptionCueLayout,
  activeWordIndex: number,
  canvasWidth: number,
  canvasHeight: number,
): string {
  const pillPadX = roundPx(layout.fontSizePx * 0.18);
  const pillPadY = roundPx(layout.fontSizePx * 0.10);
  const strokeWidth = roundPx(Math.max(4, layout.fontSizePx * 0.11));
  const elements: string[] = [];

  for (const w of layout.words) {
    const isActive = !layout.isPhraseOnly && w.index === activeWordIndex;
    const isSpoken = !layout.isPhraseOnly && activeWordIndex >= 0 && w.index < activeWordIndex;
    const fill = layout.isPhraseOnly ? '#ffffff' : isActive ? '#ffd166' : isSpoken ? '#ffffff' : '#aeb4c0';

    if (isActive) {
      const pillX = roundPx(w.x - pillPadX);
      const pillY = roundPx(w.y - pillPadY);
      const pillW = roundPx(w.width + pillPadX * 2);
      const pillH = roundPx(w.height + pillPadY * 2);
      const underlineY = roundPx(w.baselineY + Math.max(6, layout.fontSizePx * 0.12));
      elements.push(
        `<rect data-role="active-pill" data-word-index="${w.index}" x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="10" fill="#1b1f2a"/>`,
      );
      elements.push(
        `<rect data-role="active-underline" data-word-index="${w.index}" x="${w.x}" y="${underlineY}" width="${w.width}" height="5" rx="2.5" fill="#ffd166"/>`,
      );
    }

    elements.push(
      `<text data-word-index="${w.index}" x="${w.x}" y="${w.baselineY}" font-family="${escapeXml(layout.fontFamily)}, sans-serif" font-size="${layout.fontSizePx}" font-weight="700" fill="${fill}" stroke="#000000" stroke-width="${strokeWidth}" stroke-linejoin="round" paint-order="stroke fill">${escapeXml(w.text)}</text>`,
    );
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}">`,
    ...elements,
    '</svg>',
  ].join('\n');
}

export function compileZeroJitterCaptionStates(
  cue: FframesCaptionCue,
  options: ZeroJitterCaptionLayoutOptions,
): readonly ZeroJitterCaptionState[] {
  const layout = layoutZeroJitterCaptionCue(cue, options);
  if (layout.isPhraseOnly || layout.words.length === 0) {
    return [
      {
        stateIndex: 0,
        activeWordIndex: -1,
        startSec: cue.start,
        endSec: cue.end,
        svg: renderZeroJitterCaptionStateSvg(layout, -1, options.canvasWidth, options.canvasHeight),
      },
    ];
  }
  return layout.words.map((word, stateIndex) => ({
    stateIndex,
    activeWordIndex: word.index,
    startSec: word.start,
    endSec: word.end,
    svg: renderZeroJitterCaptionStateSvg(layout, word.index, options.canvasWidth, options.canvasHeight),
  }));
}
