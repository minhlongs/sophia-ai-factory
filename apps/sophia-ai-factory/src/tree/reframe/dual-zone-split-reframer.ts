/**
 * @file dual-zone-split-reframer.ts
 * @description Pure deterministic 16:9 -> 9:16 (60% UI / 40% Speaker) dual-zone split-screen crop calculator
 * @layer tree
 */

export type SpeakerRegionPreset = 'bottom_right' | 'bottom_left' | 'center_face';

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DualZoneSplitLayoutInput {
  sourceWidth: number;
  sourceHeight: number;
  uiFocalX: number;
  uiFocalY: number;
  speakerRegion?: SpeakerRegionPreset;
  customSpeakerBox?: PixelRect;
}

export interface SeamCaptionSafeBand {
  centerY: number;
  topY: number;
  bottomY: number;
  maxWidthPx: number;
}

export interface DualZoneSplitLayout {
  outputWidth: 1080;
  outputHeight: 1920;
  topUiSourceCrop: PixelRect;
  topUiTargetRect: PixelRect;
  bottomSpeakerSourceCrop: PixelRect;
  bottomSpeakerTargetRect: PixelRect;
  seamCaptionSafeBand: SeamCaptionSafeBand;
  speakerRegion: SpeakerRegionPreset | 'custom';
}

const OUTPUT_WIDTH = 1080 as const;
const OUTPUT_HEIGHT = 1920 as const;
const TOP_UI_HEIGHT = 1152; // 60% of 1920
const BOTTOM_SPEAKER_HEIGHT = 768; // 40% of 1920
const TOP_UI_ASPECT = OUTPUT_WIDTH / TOP_UI_HEIGHT; // 0.9375
const BOTTOM_SPEAKER_ASPECT = OUTPUT_WIDTH / BOTTOM_SPEAKER_HEIGHT; // 1.40625
const MIN_SOURCE_WIDTH = 320;
const MIN_SOURCE_HEIGHT = 240;
const VALID_SPEAKER_REGIONS: ReadonlySet<string> = new Set<SpeakerRegionPreset>([
  'bottom_right',
  'bottom_left',
  'center_face',
]);

function validateSpeakerRegion(region: string): SpeakerRegionPreset {
  if (!VALID_SPEAKER_REGIONS.has(region)) {
    throw new RangeError(
      `Invalid speakerRegion: expected one of bottom_right, bottom_left, center_face`
    );
  }
  return region as SpeakerRegionPreset;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.max(0, Math.min(1, value));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function validateSourceDimensions(sourceWidth: number, sourceHeight: number): void {
  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    sourceWidth < MIN_SOURCE_WIDTH ||
    sourceHeight < MIN_SOURCE_HEIGHT
  ) {
    throw new RangeError(
      `Invalid source dimensions: expected finite sourceWidth >= ${MIN_SOURCE_WIDTH} and sourceHeight >= ${MIN_SOURCE_HEIGHT}`
    );
  }
}

function computeTopUiCrop(
  sourceWidth: number,
  sourceHeight: number,
  focalX: number,
  focalY: number
): PixelRect {
  let cropHeight = sourceHeight;
  let cropWidth = Math.round(sourceHeight * TOP_UI_ASPECT);

  if (cropWidth > sourceWidth) {
    cropWidth = sourceWidth;
    cropHeight = Math.round(sourceWidth / TOP_UI_ASPECT);
  }

  cropWidth = clampInt(cropWidth, 1, sourceWidth);
  cropHeight = clampInt(cropHeight, 1, sourceHeight);

  const centerX = focalX * sourceWidth;
  const centerY = focalY * sourceHeight;
  const x = clampInt(centerX - cropWidth / 2, 0, sourceWidth - cropWidth);
  const y = clampInt(centerY - cropHeight / 2, 0, sourceHeight - cropHeight);

  return { x, y, width: cropWidth, height: cropHeight };
}

function computeBottomSpeakerCrop(
  sourceWidth: number,
  sourceHeight: number,
  region: SpeakerRegionPreset,
  customBox?: PixelRect
): { crop: PixelRect; resolvedRegion: SpeakerRegionPreset | 'custom' } {
  if (customBox) {
    const { x, y, width, height } = customBox;
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      width <= 0 ||
      height <= 0
    ) {
      throw new RangeError('Invalid customSpeakerBox: coordinates must be finite and dimensions positive');
    }
    const clampedW = clampInt(width, 1, sourceWidth);
    const clampedH = clampInt(height, 1, sourceHeight);
    const clampedX = clampInt(x, 0, sourceWidth - clampedW);
    const clampedY = clampInt(y, 0, sourceHeight - clampedH);
    return {
      crop: { x: clampedX, y: clampedY, width: clampedW, height: clampedH },
      resolvedRegion: 'custom',
    };
  }

  const heightScale = region === 'center_face' ? 0.65 : 0.42;
  let cropHeight = Math.round(sourceHeight * heightScale);
  let cropWidth = Math.round(cropHeight * BOTTOM_SPEAKER_ASPECT);

  if (cropWidth > sourceWidth) {
    cropWidth = sourceWidth;
    cropHeight = Math.round(cropWidth / BOTTOM_SPEAKER_ASPECT);
  }

  cropWidth = clampInt(cropWidth, 1, sourceWidth);
  cropHeight = clampInt(cropHeight, 1, sourceHeight);

  let x = 0;
  let y = sourceHeight - cropHeight;

  if (region === 'bottom_right') {
    x = sourceWidth - cropWidth;
  } else if (region === 'center_face') {
    x = Math.round((sourceWidth - cropWidth) / 2);
    y = Math.round((sourceHeight - cropHeight) / 2);
  }

  return {
    crop: {
      x: clampInt(x, 0, sourceWidth - cropWidth),
      y: clampInt(y, 0, sourceHeight - cropHeight),
      width: cropWidth,
      height: cropHeight,
    },
    resolvedRegion: region,
  };
}

/**
 * Computes pixel-clamped 16:9 -> 9:16 dual-zone split layout:
 * Top 60% (1080x1152) active UI crop + Bottom 40% (1080x768) speaker crop + safe seam subtitle band.
 */
export function computeDualZoneSplit9x16Layout(
  input: DualZoneSplitLayoutInput
): DualZoneSplitLayout {
  const sourceWidth = Math.floor(input.sourceWidth);
  const sourceHeight = Math.floor(input.sourceHeight);
  validateSourceDimensions(sourceWidth, sourceHeight);

  const uiFocalX = clampUnit(input.uiFocalX);
  const uiFocalY = clampUnit(input.uiFocalY);
  const region = validateSpeakerRegion(input.speakerRegion ?? 'bottom_right');

  const topUiSourceCrop = computeTopUiCrop(sourceWidth, sourceHeight, uiFocalX, uiFocalY);
  const { crop: bottomSpeakerSourceCrop, resolvedRegion } = computeBottomSpeakerCrop(
    sourceWidth,
    sourceHeight,
    region,
    input.customSpeakerBox
  );

  return {
    outputWidth: OUTPUT_WIDTH,
    outputHeight: OUTPUT_HEIGHT,
    topUiSourceCrop,
    topUiTargetRect: { x: 0, y: 0, width: OUTPUT_WIDTH, height: TOP_UI_HEIGHT },
    bottomSpeakerSourceCrop,
    bottomSpeakerTargetRect: {
      x: 0,
      y: TOP_UI_HEIGHT,
      width: OUTPUT_WIDTH,
      height: BOTTOM_SPEAKER_HEIGHT,
    },
    seamCaptionSafeBand: {
      centerY: TOP_UI_HEIGHT,
      topY: 1088,
      bottomY: 1216,
      maxWidthPx: 880,
    },
    speakerRegion: resolvedRegion,
  };
}

export const calculateDualZoneSplitCrop = computeDualZoneSplit9x16Layout;
