/**
 * Hybrid 20/80 A-Roll Script Extractor (Node 4)
 *
 * Splits a 60-second KOL narration (~130-150 words) so HeyGen only renders the
 * 10-14 second talking-head A-Roll (Hook 0-3.5s + Payoff/CTA 48-60s, max 30 words),
 * cutting HeyGen BYOK credit consumption by ~78% while B-Roll SaaS UI covers the middle 48s.
 *
 * Layer: tree/video/render (pure deterministic TS)
 * @module tree/video/render/hybrid-aroll-extractor
 */

export const HYBRID_AROLL_MAX_WORDS = 30;
export const HYBRID_AROLL_HOOK_MAX_WORDS = 16;
export const HYBRID_AROLL_CTA_MAX_WORDS = 14;
export const RTK_HOOK_ONLY_AROLL_MAX_WORDS = 14;
const ESTIMATED_WPM = 150;

export interface HybridARollOptions {
  readonly hookOnlyMode?: boolean;
  readonly maxHookWords?: number;
}

export interface HybridARollExtraction {
  readonly aRollScript: string;
  readonly bRollScript: string;
  readonly hookSegment: string;
  readonly ctaSegment: string;
  readonly originalWordCount: number;
  readonly aRollWordCount: number;
  readonly estimatedARollDurationSec: number;
  readonly creditSavingsRatio: number;
}

function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function clampWords(text: string, maxWords: number): string {
  const words = splitWords(text);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ');
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * RTK Hook-Only A-Roll Extractor: clamps talking-head avatar rendering to the
 * opening 12-14 word Hook (~4.2s-4.8s, cutting Avatar cost by ~60% vs 30-word dual
 * segment) so Real SaaS UI proof appears by second 4.2 and closing CTA plays over
 * the $0.00 Edge Vanity Coupon Card.
 */
export function extractRtkHookOnlyARollScript(
  fullScript: string,
  maxHookWords: number = RTK_HOOK_ONLY_AROLL_MAX_WORDS,
): HybridARollExtraction {
  const trimmed = fullScript.trim();
  const originalWords = splitWords(trimmed);
  const originalWordCount = originalWords.length;

  if (originalWordCount === 0) {
    return {
      aRollScript: '',
      bRollScript: '',
      hookSegment: '',
      ctaSegment: '',
      originalWordCount: 0,
      aRollWordCount: 0,
      estimatedARollDurationSec: 0,
      creditSavingsRatio: 0,
    };
  }

  const resolvedCap = Number.isFinite(maxHookWords) ? maxHookWords : RTK_HOOK_ONLY_AROLL_MAX_WORDS;
  const safeCap = Math.max(1, Math.min(HYBRID_AROLL_HOOK_MAX_WORDS, Math.round(resolvedCap)));
  const sentences = splitSentences(trimmed);

  let hookSegment: string;
  let bRollScript: string;

  if (sentences.length > 1) {
    const rawHook = sentences[0] ?? originalWords.slice(0, safeCap).join(' ');
    hookSegment = clampWords(rawHook, safeCap);
    bRollScript = sentences.slice(1).join(' ');
  } else if (originalWordCount > 8) {
    const normalized = trimmed.replace(/\s+/g, ' ');
    const clauseMatch = /^(.+?[,;—–:])\s+(.+)$/.exec(normalized);
    const clauseWords = clauseMatch?.[1] ? splitWords(clauseMatch[1]) : [];
    const remainderText = clauseMatch?.[2]?.trim() ?? '';
    if (
      clauseWords.length >= 3 &&
      clauseWords.length <= safeCap &&
      splitWords(remainderText).length >= 2
    ) {
      hookSegment = clauseMatch![1]!.trim();
      bRollScript = remainderText;
    } else {
      const splitWordCount = Math.min(
        safeCap,
        Math.max(3, Math.min(10, Math.ceil(originalWordCount * 0.35))),
      );
      hookSegment = originalWords.slice(0, splitWordCount).join(' ');
      bRollScript = originalWords.slice(splitWordCount).join(' ');
    }
  } else {
    hookSegment = clampWords(trimmed, safeCap);
    bRollScript = originalWords.slice(splitWords(hookSegment).length).join(' ');
  }

  const aRollWordCount = splitWords(hookSegment).length;
  const estimatedARollDurationSec = Math.max(1, Math.round((aRollWordCount / ESTIMATED_WPM) * 600) / 10);
  const creditSavingsRatio =
    originalWordCount > 0
      ? Math.round((1 - aRollWordCount / originalWordCount) * 1000) / 1000
      : 0;

  return {
    aRollScript: hookSegment,
    bRollScript,
    hookSegment,
    ctaSegment: '',
    originalWordCount,
    aRollWordCount,
    estimatedARollDurationSec,
    creditSavingsRatio,
  };
}

/**
 * Extracts only the opening Hook + closing CTA/Payoff segments (<= 30 words)
 * for HeyGen A-Roll rendering in Hybrid 20/80 mode.
 * When `options.hookOnlyMode === true`, delegates to `extractRtkHookOnlyARollScript`.
 */
export function extractHybridARollScript(
  fullScript: string,
  options?: HybridARollOptions,
): HybridARollExtraction {
  if (options?.hookOnlyMode) {
    return extractRtkHookOnlyARollScript(fullScript, options.maxHookWords);
  }
  const trimmed = fullScript.trim();
  const originalWords = splitWords(trimmed);
  const originalWordCount = originalWords.length;

  if (originalWordCount === 0) {
    return {
      aRollScript: '',
      bRollScript: '',
      hookSegment: '',
      ctaSegment: '',
      originalWordCount: 0,
      aRollWordCount: 0,
      estimatedARollDurationSec: 0,
      creditSavingsRatio: 0,
    };
  }

  if (originalWordCount <= HYBRID_AROLL_MAX_WORDS) {
    const durationSec = Math.max(1, Math.round((originalWordCount / ESTIMATED_WPM) * 60));
    return {
      aRollScript: trimmed,
      bRollScript: '',
      hookSegment: trimmed,
      ctaSegment: '',
      originalWordCount,
      aRollWordCount: originalWordCount,
      estimatedARollDurationSec: durationSec,
      creditSavingsRatio: 0,
    };
  }

  const sentences = splitSentences(trimmed);
  const rawHook = sentences[0] ?? originalWords.slice(0, HYBRID_AROLL_HOOK_MAX_WORDS).join(' ');
  const rawCta =
    sentences.length > 1
      ? sentences[sentences.length - 1] ?? ''
      : originalWords.slice(-HYBRID_AROLL_CTA_MAX_WORDS).join(' ');

  const hookSegment = clampWords(rawHook, HYBRID_AROLL_HOOK_MAX_WORDS);
  const remainingBudget = Math.max(0, HYBRID_AROLL_MAX_WORDS - splitWords(hookSegment).length);
  const ctaSegment =
    remainingBudget > 0 && rawCta !== rawHook
      ? clampWords(rawCta, Math.min(HYBRID_AROLL_CTA_MAX_WORDS, remainingBudget))
      : '';

  const aRollScript = ctaSegment ? `${hookSegment} ${ctaSegment}` : hookSegment;
  const bRollScript = sentences.length > 1 ? sentences.slice(1).join(' ') : '';
  const aRollWordCount = splitWords(aRollScript).length;
  const estimatedARollDurationSec = Math.max(1, Math.round((aRollWordCount / ESTIMATED_WPM) * 60));
  const creditSavingsRatio =
    originalWordCount > 0
      ? Math.round((1 - aRollWordCount / originalWordCount) * 1000) / 1000
      : 0;

  return {
    aRollScript,
    bRollScript,
    hookSegment,
    ctaSegment,
    originalWordCount,
    aRollWordCount,
    estimatedARollDurationSec,
    creditSavingsRatio,
  };
}
