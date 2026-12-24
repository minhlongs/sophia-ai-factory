/**
 * @file reframer-actions.ts
 * @description Server Actions for 3-Regime Hysteresis Saliency Video Re-Framing, Dual-Zone Split & Kinetic Subtitles
 * @layer land
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import {
  computeDualZoneSplit9x16Layout,
  computeHysteresisCropWindows,
  generateKineticSubtitleTokens,
  groupKineticTokensIntoShortPhrases,
  type DualZoneSplitLayout,
  type KineticSubtitlePhrase,
  type PixelRect,
  type ReframeSmoothingOptions,
  type SpeakerRegionPreset,
} from '@/tree/reframe/saliency-reframer-engine';
import {
  AspectRatioSchema,
  type AspectRatio,
  type KeyframeFocalPoint,
  type ReframeJobOutput,
} from '@/seed/types/growth-triad-v7-types';

export type ReframeLayoutMode = 'single_saliency_9x16' | 'dual_split_60_40';

const VALID_LAYOUT_MODES = new Set<string>(['single_saliency_9x16', 'dual_split_60_40']);
const VALID_SPEAKER_REGIONS = new Set<string>(['bottom_right', 'bottom_left', 'center_face']);

export interface ProcessVideoReframeParams {
  videoId: string;
  sourceAspect: AspectRatio;
  targetAspect: AspectRatio;
  keyframes: KeyframeFocalPoint[];
  transcript: Array<{ text: string; startSec: number; endSec: number }>;
  layoutMode?: ReframeLayoutMode;
  smoothingOptions?: ReframeSmoothingOptions;
  sourceWidth?: number;
  sourceHeight?: number;
  speakerRegion?: SpeakerRegionPreset;
  customSpeakerBox?: PixelRect;
}

export type ProcessVideoReframeResult =
  | {
      success: true;
      output: ReframeJobOutput;
      sceneCutCount: number;
      phrases: KineticSubtitlePhrase[];
      layoutMode: ReframeLayoutMode;
      dualZoneLayout?: DualZoneSplitLayout;
    }
  | { success: false; error: string };

function isNormalizedUnit(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function areValidKeyframes(keyframes: unknown): keyframes is KeyframeFocalPoint[] {
  if (!Array.isArray(keyframes)) return false;
  return keyframes.every(
    (kf) =>
      kf !== null &&
      typeof kf === 'object' &&
      Number.isFinite(kf.timestampSec) &&
      kf.timestampSec >= 0 &&
      isNormalizedUnit(kf.focalX) &&
      isNormalizedUnit(kf.focalY)
  );
}

function isValidTranscript(
  transcript: unknown
): transcript is Array<{ text: string; startSec: number; endSec: number }> {
  if (!Array.isArray(transcript)) return false;
  return transcript.every(
    (seg) =>
      seg !== null &&
      typeof seg === 'object' &&
      typeof seg.text === 'string' &&
      Number.isFinite(seg.startSec) &&
      Number.isFinite(seg.endSec) &&
      seg.startSec >= 0 &&
      seg.endSec >= seg.startSec
  );
}

function areValidDimensions(
  width: number,
  height: number,
  layoutMode: ReframeLayoutMode
): boolean {
  const minW = layoutMode === 'dual_split_60_40' ? 320 : 1;
  const minH = layoutMode === 'dual_split_60_40' ? 240 : 1;
  return Number.isFinite(width) && Number.isFinite(height) && width >= minW && height >= minH;
}

function validateReframeParams(params: ProcessVideoReframeParams):
  | {
      ok: true;
      videoId: string;
      layoutMode: ReframeLayoutMode;
      resolvedWidth: number;
      resolvedHeight: number;
    }
  | { ok: false; error: string } {
  const videoId = typeof params.videoId === 'string' ? params.videoId.trim() : '';
  if (!videoId) return { ok: false, error: 'INVALID_VIDEO_ID' };

  const aspectsValid =
    AspectRatioSchema.safeParse(params.sourceAspect).success &&
    AspectRatioSchema.safeParse(params.targetAspect).success;
  if (!aspectsValid) return { ok: false, error: 'INVALID_ASPECT_RATIO' };
  if (!areValidKeyframes(params.keyframes)) return { ok: false, error: 'INVALID_KEYFRAMES' };
  if (!isValidTranscript(params.transcript)) return { ok: false, error: 'INVALID_TRANSCRIPT' };

  const layoutMode: ReframeLayoutMode = params.layoutMode ?? 'single_saliency_9x16';
  if (!VALID_LAYOUT_MODES.has(layoutMode)) return { ok: false, error: 'INVALID_LAYOUT_MODE' };
  if (params.speakerRegion !== undefined && !VALID_SPEAKER_REGIONS.has(params.speakerRegion)) {
    return { ok: false, error: 'INVALID_SPEAKER_REGION' };
  }

  const resolvedWidth = params.sourceWidth ?? 1920;
  const resolvedHeight = params.sourceHeight ?? 1080;
  const shouldCheckDims =
    layoutMode === 'dual_split_60_40' ||
    params.sourceWidth !== undefined ||
    params.sourceHeight !== undefined;
  if (shouldCheckDims && !areValidDimensions(resolvedWidth, resolvedHeight, layoutMode)) {
    return { ok: false, error: 'INVALID_DIMENSIONS' };
  }

  return { ok: true, videoId, layoutMode, resolvedWidth, resolvedHeight };
}

export async function processVideoReframeAction(
  params: ProcessVideoReframeParams
): Promise<ProcessVideoReframeResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'UNAUTHORIZED' };
  }

  const validation = validateReframeParams(params);
  if (!validation.ok) {
    return { success: false, error: validation.error };
  }
  const { videoId, layoutMode, resolvedWidth, resolvedHeight } = validation;

  let dualZoneLayout: DualZoneSplitLayout | undefined;
  if (layoutMode === 'dual_split_60_40') {
    try {
      dualZoneLayout = computeDualZoneSplit9x16Layout({
        sourceWidth: resolvedWidth,
        sourceHeight: resolvedHeight,
        uiFocalX: params.keyframes[0]?.focalX ?? 0.5,
        uiFocalY: params.keyframes[0]?.focalY ?? 0.5,
        speakerRegion: params.speakerRegion,
        customSpeakerBox: params.customSpeakerBox,
      });
    } catch {
      return { success: false, error: 'INVALID_DUAL_ZONE_LAYOUT' };
    }
  }

  const { cropWindows, jitterScore, sceneCutCount } = computeHysteresisCropWindows(
    params.keyframes,
    params.sourceAspect,
    params.targetAspect,
    params.smoothingOptions
  );

  const tokens = generateKineticSubtitleTokens(params.transcript);
  const phrases = groupKineticTokensIntoShortPhrases(tokens);

  const output: ReframeJobOutput = {
    videoId,
    sourceAspect: params.sourceAspect,
    targetAspect: params.targetAspect,
    cropWindows,
    tokens,
    jitterScore,
  };

  const db = createServerClient();
  const now = Date.now();
  const jobId = `reframe_${now}_${Math.random().toString(36).substring(2, 7)}`;

  await db
    .prepare(
      `INSERT INTO reframe_render_jobs (
         id, video_id, source_aspect, target_aspect,
         jitter_score, crop_windows_json, kinetic_tokens_json,
         status, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?)`
    )
    .bind(
      jobId,
      videoId,
      params.sourceAspect,
      params.targetAspect,
      jitterScore,
      JSON.stringify(cropWindows),
      JSON.stringify(tokens),
      now,
      now
    )
    .run();

  await inngest.send({
    name: 'reframe.aspect.rendered',
    data: {
      videoId,
      targetAspect: params.targetAspect,
      jitterScore,
      sceneCutCount,
      tokenCount: tokens.length,
      phraseCount: phrases.length,
      layoutMode,
    },
  });

  return {
    success: true,
    output,
    sceneCutCount,
    phrases,
    layoutMode,
    ...(dualZoneLayout ? { dualZoneLayout } : {}),
  };
}
