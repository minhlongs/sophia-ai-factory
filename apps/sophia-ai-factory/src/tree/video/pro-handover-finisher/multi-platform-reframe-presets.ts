/**
 * Multi-Platform AI Reframe Presets (`9:16`, `16:9`, `1:1`, `4:5` + Dual-Zone 60/40)
 *
 * Computes pixel-exact crop/target rectangles, platform safe caption bands,
 * and validated FFmpeg filter strings. Delegates `9:16` + `split_60_40_ui_kol`
 * to Sophia's `computeDualZoneSplit9x16Layout` engine.
 *
 * Layer: tree (pure domain logic — imports sibling tree modules only)
 * @module tree/video/pro-handover-finisher/multi-platform-reframe-presets
 */

import {
  computeDualZoneSplit9x16Layout,
  type DualZoneSplitLayout,
  type PixelRect,
  type SpeakerRegionPreset,
} from '@/tree/reframe/dual-zone-split-reframer';
import {
  PRO_ASPECT_DIMENSIONS,
  type ProHandoverAspectRatio,
} from './handover-nle-xml-builder';

export type ReframeLayoutMode = 'auto_speaker_center' | 'split_60_40_ui_kol';

export interface MultiPlatformReframeInput {
  readonly sourceWidth?: number;
  readonly sourceHeight?: number;
  readonly targetAspect: ProHandoverAspectRatio;
  readonly layoutMode: ReframeLayoutMode;
  readonly uiFocalX?: number;
  readonly uiFocalY?: number;
  readonly speakerRegion?: SpeakerRegionPreset;
}

export interface CaptionSafeBand {
  readonly topY: number;
  readonly bottomY: number;
  readonly centerY: number;
  readonly maxWidthPx: number;
}

export interface MultiPlatformReframePreset {
  readonly targetAspect: ProHandoverAspectRatio;
  readonly layoutMode: ReframeLayoutMode;
  readonly resolvedLayoutMode: ReframeLayoutMode;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
  readonly outputWidth: number;
  readonly outputHeight: number;
  readonly primarySourceCrop: PixelRect;
  readonly primaryTargetRect: PixelRect;
  readonly dualZoneSplit: DualZoneSplitLayout | null;
  readonly captionSafeBand: CaptionSafeBand;
  readonly ffmpegFilter: string;
  readonly platformLabels: {
    readonly vi: string;
    readonly en: string;
  };
}

export const PRO_ASPECT_PRESET_LIST: ReadonlyArray<{
  readonly aspect: ProHandoverAspectRatio;
  readonly labelVi: string;
  readonly labelEn: string;
}> = [
  { aspect: '9:16', labelVi: '9:16 Shorts/TikTok', labelEn: '9:16 Shorts/TikTok' },
  { aspect: '16:9', labelVi: '16:9 YouTube', labelEn: '16:9 YouTube' },
  { aspect: '1:1', labelVi: '1:1 X/LinkedIn', labelEn: '1:1 X/LinkedIn' },
  { aspect: '4:5', labelVi: '4:5 IG/FB Feed', labelEn: '4:5 IG/FB Feed' },
];

const DEFAULT_SOURCE_WIDTH = 1920;
const DEFAULT_SOURCE_HEIGHT = 1080;
const MIN_SOURCE_WIDTH = 320;
const MIN_SOURCE_HEIGHT = 240;

const SAFE_CAPTION_BANDS: Readonly<Record<ProHandoverAspectRatio, CaptionSafeBand>> = {
  '9:16': { topY: 1320, bottomY: 1520, centerY: 1420, maxWidthPx: 880 },
  '16:9': { topY: 840, bottomY: 980, centerY: 910, maxWidthPx: 1440 },
  '1:1': { topY: 810, bottomY: 960, centerY: 885, maxWidthPx: 880 },
  '4:5': { topY: 1020, bottomY: 1200, centerY: 1110, maxWidthPx: 880 },
};

const PLATFORM_LABELS: Readonly<
  Record<ProHandoverAspectRatio, { readonly vi: string; readonly en: string }>
> = {
  '9:16': { vi: 'Shorts / TikTok / Reels', en: 'Shorts / TikTok / Reels' },
  '16:9': { vi: 'YouTube Ngang 16:9', en: 'YouTube Landscape 16:9' },
  '1:1': { vi: 'X / LinkedIn Vuông 1:1', en: 'X / LinkedIn Square 1:1' },
  '4:5': { vi: 'IG / FB Feed Dọc 4:5', en: 'IG / FB Feed Portrait 4:5' },
};

function clampUnit(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function computeAspectCrop(
  sourceWidth: number,
  sourceHeight: number,
  outputWidth: number,
  outputHeight: number,
  focalX: number,
  focalY: number,
): PixelRect {
  const targetRatio = outputWidth / outputHeight;
  let cropWidth = Math.round(sourceHeight * targetRatio);
  let cropHeight = sourceHeight;

  if (cropWidth > sourceWidth) {
    cropWidth = sourceWidth;
    cropHeight = Math.round(sourceWidth / targetRatio);
  }

  cropWidth = clampInt(cropWidth, 1, sourceWidth);
  cropHeight = clampInt(cropHeight, 1, sourceHeight);

  const centerX = focalX * sourceWidth;
  const centerY = focalY * sourceHeight;
  const x = clampInt(centerX - cropWidth / 2, 0, sourceWidth - cropWidth);
  const y = clampInt(centerY - cropHeight / 2, 0, sourceHeight - cropHeight);

  return { x, y, width: cropWidth, height: cropHeight };
}

/**
 * Compute pixel-exact multi-platform reframe coordinates, safe caption band,
 * and validated FFmpeg filtergraph for `9:16`, `16:9`, `1:1`, or `4:5`.
 */
export function computeMultiPlatformReframePreset(
  input: MultiPlatformReframeInput,
): MultiPlatformReframePreset {
  const sourceWidth = Math.floor(input.sourceWidth ?? DEFAULT_SOURCE_WIDTH);
  const sourceHeight = Math.floor(input.sourceHeight ?? DEFAULT_SOURCE_HEIGHT);

  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    sourceWidth < MIN_SOURCE_WIDTH ||
    sourceHeight < MIN_SOURCE_HEIGHT
  ) {
    throw new RangeError(
      `Invalid source dimensions: expected finite sourceWidth >= ${MIN_SOURCE_WIDTH} and sourceHeight >= ${MIN_SOURCE_HEIGHT}`,
    );
  }

  const focalX = clampUnit(input.uiFocalX, 0.5);
  const focalY = clampUnit(input.uiFocalY, 0.45);
  const { width: outputWidth, height: outputHeight } = PRO_ASPECT_DIMENSIONS[input.targetAspect];
  const platformLabels = PLATFORM_LABELS[input.targetAspect];

  if (input.targetAspect === '9:16' && input.layoutMode === 'split_60_40_ui_kol') {
    const dualZone = computeDualZoneSplit9x16Layout({
      sourceWidth,
      sourceHeight,
      uiFocalX: focalX,
      uiFocalY: focalY,
      speakerRegion: input.speakerRegion,
    });
    const top = dualZone.topUiSourceCrop;
    const bot = dualZone.bottomSpeakerSourceCrop;
    const ffmpegFilter =
      `[0:v]split=2[top_src][bot_src];` +
      `[top_src]crop=${top.width}:${top.height}:${top.x}:${top.y},scale=${dualZone.topUiTargetRect.width}:${dualZone.topUiTargetRect.height}[top];` +
      `[bot_src]crop=${bot.width}:${bot.height}:${bot.x}:${bot.y},scale=${dualZone.bottomSpeakerTargetRect.width}:${dualZone.bottomSpeakerTargetRect.height}[bot];` +
      `[top][bot]vstack=inputs=2`;

    return {
      targetAspect: input.targetAspect,
      layoutMode: input.layoutMode,
      resolvedLayoutMode: 'split_60_40_ui_kol',
      sourceWidth,
      sourceHeight,
      outputWidth: dualZone.outputWidth,
      outputHeight: dualZone.outputHeight,
      primarySourceCrop: dualZone.topUiSourceCrop,
      primaryTargetRect: dualZone.topUiTargetRect,
      dualZoneSplit: dualZone,
      captionSafeBand: dualZone.seamCaptionSafeBand,
      ffmpegFilter,
      platformLabels,
    };
  }

  const crop = computeAspectCrop(
    sourceWidth,
    sourceHeight,
    outputWidth,
    outputHeight,
    focalX,
    focalY,
  );
  const ffmpegFilter = `crop=${crop.width}:${crop.height}:${crop.x}:${crop.y},scale=${outputWidth}:${outputHeight}`;

  return {
    targetAspect: input.targetAspect,
    layoutMode: input.layoutMode,
    resolvedLayoutMode: 'auto_speaker_center',
    sourceWidth,
    sourceHeight,
    outputWidth,
    outputHeight,
    primarySourceCrop: crop,
    primaryTargetRect: { x: 0, y: 0, width: outputWidth, height: outputHeight },
    dualZoneSplit: null,
    captionSafeBand: SAFE_CAPTION_BANDS[input.targetAspect],
    ffmpegFilter,
    platformLabels,
  };
}
