import { TELEGRAM_MAX_MESSAGE_LENGTH } from './types';

function findNaturalCutIndex(remaining: string, maxLength: number): number {
  const window = remaining.slice(0, maxLength);
  const minBoundary = maxLength * 0.3;

  const doubleNewline = window.lastIndexOf('\n\n');
  if (doubleNewline >= minBoundary) return doubleNewline + 2;

  const singleNewline = window.lastIndexOf('\n');
  if (singleNewline >= minBoundary) return singleNewline + 1;

  const space = window.lastIndexOf(' ');
  if (space >= minBoundary) return space + 1;

  return maxLength;
}

function adjustCutIndexForSafety(remaining: string, cutIndex: number): number {
  let safeIndex = cutIndex;

  // Guard against surrogate pair splitting (high surrogate code unit)
  if (safeIndex > 0) {
    const prevCode = remaining.charCodeAt(safeIndex - 1);
    if (prevCode >= 0xd800 && prevCode <= 0xdbff) {
      safeIndex -= 1;
    }
  }

  // Guard against severed escape sequences (odd trailing backslashes)
  let backslashCount = 0;
  for (let i = safeIndex - 1; i >= 0 && remaining[i] === '\\'; i--) {
    backslashCount++;
  }
  if (backslashCount % 2 === 1) {
    safeIndex -= 1;
  }

  return safeIndex;
}

/**
 * Splits an already-escaped or formatted MarkdownV2 string into chunks conforming to Telegram limits.
 * Guarantees that:
 * 1. No chunk exceeds maxLength (default 4096).
 * 2. Cuts prefer natural boundaries: paragraph (\n\n) -> newline (\n) -> space ( ).
 * 3. Never splits between a backslash and the escaped character (odd trailing backslash guard).
 * 4. Never splits inside a UTF-16 surrogate pair (emoji guard).
 */
export function splitTelegramMarkdownV2(
  text: string,
  maxLength: number = TELEGRAM_MAX_MESSAGE_LENGTH,
): string[] {
  if (text.length <= maxLength) {
    return [text];
  }

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    const naturalCut = findNaturalCutIndex(remaining, maxLength);
    const cutIndex = adjustCutIndexForSafety(remaining, naturalCut);

    const currentChunk = remaining.slice(0, cutIndex).trimEnd();
    if (currentChunk.length > 0) {
      chunks.push(currentChunk);
    }
    remaining = remaining.slice(cutIndex).trimStart();
  }

  return chunks;
}
