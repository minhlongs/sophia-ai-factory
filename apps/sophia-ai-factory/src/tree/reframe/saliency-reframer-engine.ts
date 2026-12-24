/**
 * @file saliency-reframer-engine.ts
 * @description Pure algorithmic engine for 3-Regime Hysteresis Saliency Re-Framing & Unicode Kinetic Subtitles
 * @layer tree
 */

import type {
  AspectRatio,
  KeyframeFocalPoint,
  CropWindow,
  KineticSubtitleToken,
} from '@/seed/types/growth-triad-v7-types';

export {
  computeDualZoneSplit9x16Layout,
  calculateDualZoneSplitCrop,
  type DualZoneSplitLayout,
  type DualZoneSplitLayoutInput,
  type PixelRect,
  type SeamCaptionSafeBand,
  type SpeakerRegionPreset,
} from './dual-zone-split-reframer';

export interface ReframeSmoothingOptions {
  alpha?: number;
  deadzone?: number;
  hardCutThreshold?: number;
}

export interface SmoothedCropResult {
  cropWindows: CropWindow[];
  jitterScore: number;
  sceneCutCount: number;
}

export interface KineticSubtitlePhrase {
  text: string;
  startSec: number;
  endSec: number;
  tokens: KineticSubtitleToken[];
  hasEmphasis: boolean;
}

export const DEFAULT_REFRAME_SMOOTHING_OPTIONS: Required<ReframeSmoothingOptions> = {
  alpha: 0.85,
  deadzone: 0.08,
  hardCutThreshold: 0.35,
};

const HYSTERESIS_PRESET_OPTIONS: Required<ReframeSmoothingOptions> = {
  alpha: 0.82,
  deadzone: 0.08,
  hardCutThreshold: 0.35,
};

const ASPECT_RATIOS: Record<AspectRatio, number> = {
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '1:1': 1.0,
  '4:5': 4 / 5,
};

const PAUSE_BREAK_THRESHOLD_SEC = 0.28;
const SENTENCE_END_REGEX = /[.!?…]["'”’)\]]*$/;
const CONVERSION_METRIC_REGEX = /\d+%|\$\d+/;

function clampUnit(value: number, fallback = 0.5): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function resolveSmoothingOptions(
  alphaOrOptions: number | ReframeSmoothingOptions
): Required<ReframeSmoothingOptions> {
  const raw =
    typeof alphaOrOptions === 'number'
      ? { ...DEFAULT_REFRAME_SMOOTHING_OPTIONS, alpha: alphaOrOptions }
      : { ...DEFAULT_REFRAME_SMOOTHING_OPTIONS, ...alphaOrOptions };

  const alpha = clampUnit(raw.alpha, DEFAULT_REFRAME_SMOOTHING_OPTIONS.alpha);
  const deadzone = clampUnit(raw.deadzone, DEFAULT_REFRAME_SMOOTHING_OPTIONS.deadzone);
  const hardCutThreshold = Math.max(
    deadzone,
    clampUnit(raw.hardCutThreshold, DEFAULT_REFRAME_SMOOTHING_OPTIONS.hardCutThreshold)
  );
  return { alpha, deadzone, hardCutThreshold };
}

function stepHysteresisAxis(
  current: number,
  target: number,
  options: Required<ReframeSmoothingOptions>
): { value: number; isHardCut: boolean } {
  const delta = Math.abs(target - current);
  if (delta < options.deadzone) {
    return { value: current, isHardCut: false };
  }
  if (delta > options.hardCutThreshold) {
    return { value: target, isHardCut: true };
  }
  return {
    value: options.alpha * current + (1 - options.alpha) * target,
    isHardCut: false,
  };
}

function computeAspectCropDimensions(
  sourceAspect: AspectRatio,
  targetAspect: AspectRatio
): { cropWidth: number; cropHeight: number } {
  const srcRatio = ASPECT_RATIOS[sourceAspect];
  const tgtRatio = ASPECT_RATIOS[targetAspect];
  if (tgtRatio < srcRatio) {
    return { cropWidth: Math.min(1.0, tgtRatio / srcRatio), cropHeight: 1.0 };
  }
  if (tgtRatio > srcRatio) {
    return { cropWidth: 1.0, cropHeight: Math.min(1.0, srcRatio / tgtRatio) };
  }
  return { cropWidth: 1.0, cropHeight: 1.0 };
}

function isActiveAxisCut(
  cropWidth: number,
  cropHeight: number,
  isHardCutX: boolean,
  isHardCutY: boolean
): boolean {
  if (cropWidth < 1 && isHardCutX) return true;
  if (cropHeight < 1 && isHardCutY) return true;
  return cropWidth === 1 && cropHeight === 1 && (isHardCutX || isHardCutY);
}

/**
 * Computes 3-Regime Hysteresis + Hard-Cut smoothed crop windows for multi-aspect conversion
 */
export function computeSmoothedCropWindows(
  keyframes: KeyframeFocalPoint[],
  sourceAspect: AspectRatio = '16:9',
  targetAspect: AspectRatio = '9:16',
  alphaOrOptions: number | ReframeSmoothingOptions = DEFAULT_REFRAME_SMOOTHING_OPTIONS.alpha
): SmoothedCropResult {
  if (keyframes.length === 0) {
    return { cropWindows: [], jitterScore: 0, sceneCutCount: 0 };
  }

  const options = resolveSmoothingOptions(alphaOrOptions);
  const { cropWidth, cropHeight } = computeAspectCropDimensions(sourceAspect, targetAspect);

  let smoothedX = clampUnit(keyframes[0].focalX);
  let smoothedY = clampUnit(keyframes[0].focalY);
  const halfW = cropWidth / 2;
  const halfH = cropHeight / 2;
  const cropWindows: CropWindow[] = [];
  let totalJitterDelta = 0;
  let sceneCutCount = 0;
  let prevCenterX = Math.max(halfW, Math.min(1 - halfW, smoothedX));
  let prevCenterY = Math.max(halfH, Math.min(1 - halfH, smoothedY));

  for (let i = 0; i < keyframes.length; i++) {
    const kf = keyframes[i];
    const targetX = clampUnit(kf.focalX, smoothedX);
    const targetY = clampUnit(kf.focalY, smoothedY);
    let isSceneCut = false;

    if (i > 0) {
      const stepX = stepHysteresisAxis(smoothedX, targetX, options);
      const stepY = stepHysteresisAxis(smoothedY, targetY, options);
      smoothedX = stepX.value;
      smoothedY = stepY.value;
      isSceneCut = isActiveAxisCut(cropWidth, cropHeight, stepX.isHardCut, stepY.isHardCut);
    }

    const clampedCenterX = Math.max(halfW, Math.min(1 - halfW, smoothedX));
    const clampedCenterY = Math.max(halfH, Math.min(1 - halfH, smoothedY));
    const cropX = clampedCenterX - halfW;
    const cropY = clampedCenterY - halfH;

    if (i > 0) {
      sceneCutCount += isSceneCut ? 1 : 0;
      totalJitterDelta += isSceneCut
        ? 0
        : Math.abs(clampedCenterX - prevCenterX) + Math.abs(clampedCenterY - prevCenterY);
    }
    prevCenterX = clampedCenterX;
    prevCenterY = clampedCenterY;

    cropWindows.push({
      timestampSec: kf.timestampSec,
      cropX: Number(cropX.toFixed(4)),
      cropY: Number(cropY.toFixed(4)),
      cropWidth: Number(cropWidth.toFixed(4)),
      cropHeight: Number(cropHeight.toFixed(4)),
    });
  }

  const rawJitter = keyframes.length > 1 ? totalJitterDelta / (keyframes.length - 1) : 0;
  const jitterScore = Number(Math.max(0, Math.min(1, rawJitter)).toFixed(4));

  return { cropWindows, jitterScore, sceneCutCount };
}

/**
 * Production 3-Regime Hysteresis + Hard-Cut preset ({ alpha: 0.82, deadzone: 0.08, hardCutThreshold: 0.35 })
 */
export function computeHysteresisCropWindows(
  keyframes: KeyframeFocalPoint[],
  sourceAspect: AspectRatio = '16:9',
  targetAspect: AspectRatio = '9:16',
  options?: ReframeSmoothingOptions
): SmoothedCropResult {
  return computeSmoothedCropWindows(keyframes, sourceAspect, targetAspect, {
    ...HYSTERESIS_PRESET_OPTIONS,
    ...options,
  });
}

/**
 * Generates Unicode-safe kinetic subtitle tokens with word timing and emphasis styling
 */
export function generateKineticSubtitleTokens(
  rawTranscript: Array<{ text: string; startSec: number; endSec: number }>
): KineticSubtitleToken[] {
  const tokens: KineticSubtitleToken[] = [];

  for (const segment of rawTranscript) {
    const words = segment.text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;

    const durationPerWord = (segment.endSec - segment.startSec) / words.length;

    words.forEach((word, idx) => {
      const cleanWord = word.replace(/[^\p{L}\p{N}]/gu, '');
      const isAllCaps =
        cleanWord.length > 1 &&
        cleanWord === cleanWord.toUpperCase() &&
        cleanWord !== cleanWord.toLowerCase();
      const isEmphasis =
        cleanWord.length >= 6 || isAllCaps || CONVERSION_METRIC_REGEX.test(word);

      tokens.push({
        word,
        startSec: Number((segment.startSec + idx * durationPerWord).toFixed(2)),
        endSec: Number((segment.startSec + (idx + 1) * durationPerWord).toFixed(2)),
        emphasis: isEmphasis,
        highlightColor: isEmphasis ? '#fbbf24' : '#ffffff',
      });
    });
  }

  return tokens;
}

/**
 * Groups kinetic subtitle tokens into natural 3-4 word lower-third phrases,
 * breaking early on sentence-ending punctuation ([.!?…]) or pauses > 280ms.
 */
export function groupKineticTokensIntoShortPhrases(
  tokens: KineticSubtitleToken[],
  maxWordsPerPhrase = 4
): KineticSubtitlePhrase[] {
  if (tokens.length === 0) return [];
  const limit = Number.isFinite(maxWordsPerPhrase)
    ? Math.max(1, Math.floor(maxWordsPerPhrase))
    : 4;
  const phrases: KineticSubtitlePhrase[] = [];
  let bucket: KineticSubtitleToken[] = [];

  const flush = () => {
    if (bucket.length === 0) return;
    phrases.push({
      text: bucket.map((t) => t.word).join(' '),
      startSec: bucket[0].startSec,
      endSec: bucket[bucket.length - 1].endSec,
      tokens: bucket,
      hasEmphasis: bucket.some((t) => t.emphasis),
    });
    bucket = [];
  };

  for (const token of tokens) {
    if (
      bucket.length > 0 &&
      token.startSec - bucket[bucket.length - 1].endSec > PAUSE_BREAK_THRESHOLD_SEC
    ) {
      flush();
    }
    bucket.push(token);
    if (SENTENCE_END_REGEX.test(token.word) || bucket.length >= limit) {
      flush();
    }
  }

  flush();
  return phrases;
}
