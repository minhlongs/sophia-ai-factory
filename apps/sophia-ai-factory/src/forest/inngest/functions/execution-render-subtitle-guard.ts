/**
 * Subtitle Burn Guard & Adaptive B-Roll Duration Helpers.
 *
 * - Skips redundant paid Whisper ASR (`fal-ai/workflow-utilities/auto-subtitle`)
 *   ONLY when physical subtitles are already burned into the MP4
 *   (`subtitlesAlreadyBurned === true`, unless `forceCloudAutoSubtitle === true`).
 *   Persisted `wordTimings` metadata alone never skips physical caption burning.
 * - Estimates compact fallback B-Roll duration from spoken script word count
 *   when live audio metadata cannot be probed, avoiding frozen dead-air padding.
 *
 * Layer: forest (Inngest worker helper)
 * @module forest/inngest/functions/execution-render-subtitle-guard
 */

const MIN_ADAPTIVE_BROLL_SEC = 16;
const MAX_ADAPTIVE_BROLL_SEC = 48;
const LONG_SCRIPT_WORD_THRESHOLD = 115;
const WORDS_PER_MINUTE = 150;

export function shouldSkipCloudAutoSubtitle(dispatchJson: string | null | undefined): boolean {
  if (!dispatchJson) return false;
  try {
    const raw: unknown = JSON.parse(dispatchJson);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    const parsed = raw as Record<string, unknown>;
    if (parsed.forceCloudAutoSubtitle === true) return false;
    return parsed.subtitlesAlreadyBurned === true;
  } catch {
    return false;
  }
}

export function estimateAdaptiveBrollDurationSec(
  scriptBody: string | null | undefined,
  fallbackSec = MAX_ADAPTIVE_BROLL_SEC,
): number {
  const trimmed = typeof scriptBody === 'string' ? scriptBody.trim() : '';
  if (!trimmed) return fallbackSec;
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  if (wordCount === 0 || wordCount >= LONG_SCRIPT_WORD_THRESHOLD) {
    return fallbackSec;
  }
  const upperBound = Math.min(MAX_ADAPTIVE_BROLL_SEC, fallbackSec);
  const estimated = Math.round((wordCount / WORDS_PER_MINUTE) * 60);
  return Math.max(MIN_ADAPTIVE_BROLL_SEC, Math.min(upperBound, estimated));
}
