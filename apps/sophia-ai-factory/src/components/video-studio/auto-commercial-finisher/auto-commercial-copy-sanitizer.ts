/**
 * Copy Sanitization, Safe-Zone Caption Timing & 1.85x Zoom Keyframe Helpers.
 *
 * Strips raw URLs, `/api/track/...` paths, and `"Commission possible."` so zero
 * forbidden strings ever render inside video frames or CTA toasts.
 *
 * @module components/video-studio/auto-commercial-finisher/auto-commercial-copy-sanitizer
 */

import type { FlowCanvasSegment, FlowCaptionWord, FlowFocalKeyframe } from '@/seed/video/flow-nle';

const CAPTION_QUIET_BUFFER_MS = 100;
const RAW_URL_PATTERN = /https?:\/\/[^\s)]+/gi;
const TRACK_PATH_PATTERN = /\/api\/track\/[^\s)]+/gi;
const COMMISSION_DISCLAIMER_PATTERN = /commission\s+possible\.?/gi;
const BRACKETED_TAG_PATTERN = /\[[^\]]*\]/g;

export interface CommercialWordTiming {
  readonly word: string;
  readonly startSec: number;
  readonly endSec: number;
}

export function sanitizeCommercialCopy(raw: string): string {
  return raw
    .replace(BRACKETED_TAG_PATTERN, ' ')
    .replace(RAW_URL_PATTERN, ' ')
    .replace(TRACK_PATH_PATTERN, ' ')
    .replace(COMMISSION_DISCLAIMER_PATTERN, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidHttpUrl(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveHttpsUrl(url: string | undefined, fallback: string): string {
  if (!url) return fallback;
  try {
    return new URL(url).protocol === 'https:' ? url : fallback;
  } catch {
    return fallback;
  }
}

function estimateWordWeight(word: string): number {
  const cleaned = word.replace(/[^a-zA-Z0-9À-ỹ]/g, '');
  return Math.max(2, Math.min(12, cleaned.length));
}

function isEmphasisWord(word: string, coupon?: string): boolean {
  if (/[0-9%$xX]/.test(word)) return true;
  if (coupon && word.toUpperCase().includes(coupon.toUpperCase())) return true;
  return /^(free|miễn|save|tiết|fast|nhanh|pro|roi|code|mã)$/i.test(word);
}

/**
 * Maps character-aligned ElevenLabs word timings 1:1 with exact millisecond precision
 * (`0ms` drift), stripping bracketed tags/URLs and clamping at `narrationEndMs` so
 * captions never collide with the final CTA toast window.
 */
export function buildExactTimedCaptionWords(
  wordTimings: readonly CommercialWordTiming[],
  narrationEndMs: number,
  coupon?: string,
): FlowCaptionWord[] {
  if (narrationEndMs <= 0 || wordTimings.length === 0) return [];
  const words: FlowCaptionWord[] = [];
  for (const entry of wordTimings) {
    if (!Number.isFinite(entry.startSec) || !Number.isFinite(entry.endSec) || entry.endSec <= 0) continue;
    const cleaned = sanitizeCommercialCopy(entry.word);
    if (!cleaned) continue;
    const startMs = Math.max(0, Math.round(entry.startSec * 1000));
    if (startMs >= narrationEndMs) continue;
    const rawEndMs = Math.max(startMs + 1, Math.round(entry.endSec * 1000));
    const endMs = Math.min(narrationEndMs, rawEndMs);
    if (endMs <= 0 || endMs < startMs) continue;
    words.push({
      word: cleaned,
      startMs,
      endMs,
      emphasis: isEmphasisWord(cleaned, coupon),
    });
  }
  return words;
}

/**
 * Distributes sanitized words by syllable/character weight across `0..narrationEndMs`,
 * keeping the final CTA toast window strictly caption-quiet to prevent overlap.
 */
export function buildSafeTimedCaptionWords(
  scriptText: string | undefined,
  narrationEndMs: number,
  coupon?: string,
): FlowCaptionWord[] {
  const clean = sanitizeCommercialCopy(scriptText ?? '');
  if (!clean || narrationEndMs <= 400) return [];

  const tokens = clean.split(' ').filter((t) => t.length > 0);
  if (tokens.length === 0) return [];

  const weights = tokens.map(estimateWordWeight);
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const usableWindowMs = Math.max(400, narrationEndMs - CAPTION_QUIET_BUFFER_MS);

  let cursorMs = 120;
  return tokens.map((word, index) => {
    const shareMs = Math.max(120, Math.round((weights[index]! / totalWeight) * usableWindowMs));
    const startMs = Math.min(narrationEndMs - 80, cursorMs);
    const endMs =
      index === tokens.length - 1
        ? narrationEndMs
        : Math.min(narrationEndMs, Math.max(startMs + 80, startMs + shareMs));
    cursorMs = endMs;
    return { word, startMs, endMs, emphasis: isEmphasisWord(word, coupon) };
  });
}

export function buildThreeCrispZoomKeyframes(
  demoStartMs: number,
  demoEndMs: number,
): readonly FlowFocalKeyframe[] {
  const span = Math.max(1_500, demoEndMs - demoStartMs);
  return [
    { atMs: Math.round(demoStartMs + span * 0.2), normX: 0.42, normY: 0.34, zoom: 1.85, holdMs: 1_200, label: 'Workflow Setup', sfx: 'soft_whoosh' },
    { atMs: Math.round(demoStartMs + span * 0.52), normX: 0.64, normY: 0.5, zoom: 1.85, holdMs: 1_200, label: '1-Click Trigger', sfx: 'ui_click' },
    { atMs: Math.round(demoStartMs + span * 0.8), normX: 0.5, normY: 0.44, zoom: 1.85, holdMs: 1_200, label: 'Live Output', sfx: 'ui_click' },
  ];
}

export function buildDemoCanvasSegments(
  demoStartMs: number,
  demoEndMs: number,
  demoVideoCandidate: string | undefined,
  realScreenshots: readonly string[],
  zoomKeyframes: readonly FlowFocalKeyframe[],
): FlowCanvasSegment[] {
  if (!demoVideoCandidate && realScreenshots.length > 1) {
    const span = demoEndMs - demoStartMs;
    const cut1 = Math.round(demoStartMs + span / 3);
    const cut2 = Math.round(demoStartMs + (span * 2) / 3);
    const bounds: readonly [number, number, 0 | 1 | 2][] = [
      [demoStartMs, cut1, 0],
      [cut1, cut2, 1],
      [cut2, demoEndMs, 2],
    ];
    return bounds.map(([startMs, endMs, stepIndex]) => {
      const resolvedIndex = (stepIndex < realScreenshots.length ? stepIndex : 0) as 0 | 1 | 2;
      return {
        startMs,
        endMs,
        kind: 'guided_micro_demo',
        mediaUrl: realScreenshots[resolvedIndex],
        stepIndex: resolvedIndex,
        focalKeyframes: zoomKeyframes[stepIndex] ? [zoomKeyframes[stepIndex]] : [],
      };
    });
  }
  return [
    {
      startMs: demoStartMs,
      endMs: demoEndMs,
      kind: 'guided_micro_demo',
      mediaUrl: demoVideoCandidate ?? realScreenshots[0],
      stepIndex: realScreenshots.length === 1 ? 0 : 1,
      focalKeyframes: zoomKeyframes,
    },
  ];
}
