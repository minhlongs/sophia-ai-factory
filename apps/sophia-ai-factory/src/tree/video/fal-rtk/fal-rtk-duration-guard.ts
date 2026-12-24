/**
 * Sophia FAL-RTK — Duration Step-Cliff & Audio Tax Cost Guard
 *
 * Prevents fractional-second billing cliffs (e.g., 4.4s snapping to 6s on Veo 3.1
 * or 5.5s snapping to 5s / 7.3s snapping to 5s on Kling/Seedance) and blocks
 * accidental native model audio taxes (+50% on Veo 3.1, BGM on Vidu) when an
 * external voiceover track is used.
 *
 * Exact integer test inputs (4, 5, 6, 8, 10) are preserved 100% unchanged.
 *
 * Layer: tree (pure deterministic TS)
 * @module tree/video/fal-rtk/fal-rtk-duration-guard
 */

import type {
  FalRtkBillingOptimizeOptions,
  FalRtkBillingOptimizeResult,
} from './fal-rtk-types';

const VEO_4S_GRACE_MAX = 4.8;
const VEO_6S_GRACE_MAX = 6.5;
const SHORT_CLIP_5S_GRACE_MAX = 5.8;
const KLING_RETENTION_5S_MAX = 7.5;
const INLINE_SPOKEN_DIALOGUE_PATTERN =
  /(?:speaking\s+directly\s+to\s+camera|says\s*:|speaks\s*:)[\s\S]*["“][^"”]{3,}["”]/i;

interface ParsedDuration {
  readonly sec: number;
  readonly wasString: boolean;
}

export function hasIntentionalInlineDialogue(prompt: unknown): boolean {
  return typeof prompt === 'string' && INLINE_SPOKEN_DIALOGUE_PATTERN.test(prompt);
}

function parseDurationValue(raw: unknown): ParsedDuration | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { sec: raw, wasString: false };
  }
  if (typeof raw === 'string') {
    const match = raw.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)s?$/);
    if (!match) return null;
    const sec = Number(match[1]);
    return Number.isFinite(sec) ? { sec, wasString: true } : null;
  }
  return null;
}

/**
 * Snaps Veo 3.1 duration to 4 | 6 | 8 seconds with fractional grace-band clamping.
 * - Fractional 4.01..4.8s -> 4s (-33% cost)
 * - Fractional 6.01..6.5s -> 6s (-25% cost)
 * - Exact integers (3->4, 4->4, 5->6, 6->6, 8->8) remain 100% unchanged.
 */
export function snapVeoDurationRtk(
  durationSec: number,
  opts?: Pick<FalRtkBillingOptimizeOptions, 'rtkGraceSnap'>,
): 4 | 6 | 8 {
  if (!Number.isFinite(durationSec) || durationSec <= 4) return 4;
  const useGrace = opts?.rtkGraceSnap !== false;
  const isFractional = !Number.isInteger(durationSec);
  if (useGrace && isFractional && durationSec <= VEO_4S_GRACE_MAX) return 4;
  if (durationSec <= 6) return 6;
  if (useGrace && isFractional && durationSec <= VEO_6S_GRACE_MAX) return 6;
  return 8;
}

/**
 * Snaps Kling v2.* duration to 5 | 10 seconds with optional retention-cut clamping.
 * - <= 7s -> 5s
 * - When preferRetentionCut === true and rtkGraceSnap !== false: <= 7.5s -> 5s (-50% cost)
 * - Exact integers (5->5, 9->10, 10->10) remain 100% unchanged.
 */
export function snapKlingDurationRtk(
  durationSec: number,
  opts?: Pick<FalRtkBillingOptimizeOptions, 'rtkGraceSnap' | 'preferRetentionCut'>,
): 5 | 10 {
  if (!Number.isFinite(durationSec) || durationSec <= 7) return 5;
  if (opts?.rtkGraceSnap !== false && opts?.preferRetentionCut === true && durationSec <= KLING_RETENTION_5S_MAX) {
    return 5;
  }
  return 10;
}

/**
 * Snaps Seedance Pro duration (2..12s) with fractional 5.01..5.8s -> 5s grace clamping.
 * Exact integers (e.g. 5, 6, 8) remain 100% unchanged.
 */
export function snapSeedanceDurationRtk(
  durationSec: number,
  opts?: Pick<FalRtkBillingOptimizeOptions, 'rtkGraceSnap'>,
): number {
  if (!Number.isFinite(durationSec)) return 5;
  const useGrace = opts?.rtkGraceSnap !== false;
  if (useGrace && !Number.isInteger(durationSec) && durationSec > 5 && durationSec <= SHORT_CLIP_5S_GRACE_MAX) {
    return 5;
  }
  return Math.min(12, Math.max(2, Math.round(durationSec)));
}

function optimizeVeoBilling(
  slug: string,
  next: Record<string, unknown>,
  parsed: ParsedDuration | null,
  opts?: FalRtkBillingOptimizeOptions,
): FalRtkBillingOptimizeResult {
  let durationClamped = false;
  let optimizedDurationSec = parsed?.sec;

  if (parsed && !slug.includes('extend-video')) {
    const snapped = snapVeoDurationRtk(parsed.sec, opts);
    optimizedDurationSec = snapped;
    if (snapped !== parsed.sec) {
      next.duration = `${snapped}s`;
      durationClamped = true;
    }
  }

  const keepNativeAudio =
    opts?.allowNativeModelAudio === true ||
    (opts?.allowNativeModelAudio !== false &&
      next.generate_audio === true &&
      hasIntentionalInlineDialogue(next.prompt));

  const audioTaxBlocked = !keepNativeAudio && next.generate_audio === true;
  if (!keepNativeAudio && next.generate_audio !== false) {
    next.generate_audio = false;
  }

  return { payload: next, originalDurationSec: parsed?.sec, optimizedDurationSec, durationClamped, audioTaxBlocked };
}

function optimizeViduBilling(
  next: Record<string, unknown>,
  parsed: ParsedDuration | null,
  opts?: FalRtkBillingOptimizeOptions,
): FalRtkBillingOptimizeResult {
  const blockBgm = opts?.allowNativeModelAudio !== true;
  const audioTaxBlocked = blockBgm && next.bgm === true;
  if (blockBgm && next.bgm !== false) next.bgm = false;
  return { payload: next, originalDurationSec: parsed?.sec, optimizedDurationSec: parsed?.sec, durationClamped: false, audioTaxBlocked };
}

function optimizeSnappedDurationBilling(
  next: Record<string, unknown>,
  parsed: ParsedDuration | null,
  snapFn: (sec: number) => number,
): FalRtkBillingOptimizeResult {
  if (!parsed) return { payload: next, durationClamped: false, audioTaxBlocked: false };
  const snapped = snapFn(parsed.sec);
  const durationClamped = snapped !== parsed.sec;
  if (durationClamped) next.duration = parsed.wasString ? String(snapped) : snapped;
  return { payload: next, originalDurationSec: parsed.sec, optimizedDurationSec: snapped, durationClamped, audioTaxBlocked: false };
}

export function optimizeFalVideoBillingParams(
  modelId: string,
  payload: Record<string, unknown>,
  opts?: FalRtkBillingOptimizeOptions,
): FalRtkBillingOptimizeResult {
  const slug = modelId.trim().toLowerCase();
  const next: Record<string, unknown> = { ...payload };
  const parsed = parseDurationValue(next.duration);

  if (slug.startsWith('fal-ai/veo3')) return optimizeVeoBilling(slug, next, parsed, opts);
  if (slug.startsWith('fal-ai/vidu')) return optimizeViduBilling(next, parsed, opts);
  if (slug.startsWith('fal-ai/kling-video/v2.')) {
    return optimizeSnappedDurationBilling(next, parsed, (sec) => snapKlingDurationRtk(sec, opts));
  }
  if (slug.startsWith('fal-ai/bytedance/seedance')) {
    return optimizeSnappedDurationBilling(next, parsed, (sec) => snapSeedanceDurationRtk(sec, opts));
  }
  return { payload: next, originalDurationSec: parsed?.sec, optimizedDurationSec: parsed?.sec, durationClamped: false, audioTaxBlocked: false };
}
