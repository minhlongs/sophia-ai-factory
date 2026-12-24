/**
 * @file repurpose-actions.ts
 * @description Server Action for Saliency-Based Video Aspect Repurposing (Single & Dual-Zone 60/40 Split)
 * @layer land
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import {
  calculateSaliencyCrop,
  computeDualZoneSplit9x16Layout,
  evaluateSaliencyHookScore,
  type DualZoneSplitLayout,
  type PixelRect,
  type SpeakerRegionPreset,
} from '@/tree/repurposing/saliency-cropper-fsm';
import {
  RepurposeTargetFormatSchema,
  type RepurposeTargetFormat,
} from '@/seed/types/growth-triad-v4-types';

export type RepurposeLayoutMode = 'single_saliency_9x16' | 'dual_split_60_40';

const VALID_LAYOUT_MODES = new Set<string>(['single_saliency_9x16', 'dual_split_60_40']);
const VALID_SPEAKER_REGIONS = new Set<string>(['bottom_right', 'bottom_left', 'center_face']);

export interface DispatchRepurposeParams {
  sourceVideoId: string;
  sourceWidth: number;
  sourceHeight: number;
  focalPointX: number;
  focalPointY: number;
  targetFormat: RepurposeTargetFormat;
  motionVariance: number;
  contrastRatio: number;
  layoutMode?: RepurposeLayoutMode;
  speakerRegion?: SpeakerRegionPreset;
  customSpeakerBox?: PixelRect;
}

function isNormalizedUnit(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function validateRepurposeParams(
  params: DispatchRepurposeParams
): { ok: true; sourceVideoId: string; layoutMode: RepurposeLayoutMode } | { ok: false; error: string } {
  const sourceVideoId = typeof params.sourceVideoId === 'string' ? params.sourceVideoId.trim() : '';
  if (!sourceVideoId) return { ok: false, error: 'INVALID_SOURCE_VIDEO_ID' };
  if (!RepurposeTargetFormatSchema.safeParse(params.targetFormat).success) {
    return { ok: false, error: 'INVALID_TARGET_FORMAT' };
  }

  const layoutMode: RepurposeLayoutMode = params.layoutMode ?? 'single_saliency_9x16';
  if (!VALID_LAYOUT_MODES.has(layoutMode)) return { ok: false, error: 'INVALID_LAYOUT_MODE' };
  if (params.speakerRegion !== undefined && !VALID_SPEAKER_REGIONS.has(params.speakerRegion)) {
    return { ok: false, error: 'INVALID_SPEAKER_REGION' };
  }

  const minW = layoutMode === 'dual_split_60_40' ? 320 : 1;
  const minH = layoutMode === 'dual_split_60_40' ? 240 : 1;
  const dimsValid =
    Number.isFinite(params.sourceWidth) &&
    Number.isFinite(params.sourceHeight) &&
    params.sourceWidth >= minW &&
    params.sourceHeight >= minH;
  if (!dimsValid) return { ok: false, error: 'INVALID_DIMENSIONS' };

  if (!isNormalizedUnit(params.focalPointX) || !isNormalizedUnit(params.focalPointY)) {
    return { ok: false, error: 'INVALID_FOCAL_POINT' };
  }

  const metricsValid =
    Number.isFinite(params.motionVariance) &&
    Number.isFinite(params.contrastRatio) &&
    params.motionVariance >= 0 &&
    params.contrastRatio >= 0;
  if (!metricsValid) return { ok: false, error: 'INVALID_SALIENCY_METRICS' };

  return { ok: true, sourceVideoId, layoutMode };
}

export async function dispatchRepurposeAction(params: DispatchRepurposeParams) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false as const, error: 'UNAUTHORIZED' };
  }

  const validation = validateRepurposeParams(params);
  if (!validation.ok) {
    return { success: false as const, error: validation.error };
  }
  const { sourceVideoId, layoutMode } = validation;

  let dualZoneLayout: DualZoneSplitLayout | undefined;
  if (layoutMode === 'dual_split_60_40') {
    try {
      dualZoneLayout = computeDualZoneSplit9x16Layout({
        sourceWidth: params.sourceWidth,
        sourceHeight: params.sourceHeight,
        uiFocalX: params.focalPointX,
        uiFocalY: params.focalPointY,
        speakerRegion: params.speakerRegion,
        customSpeakerBox: params.customSpeakerBox,
      });
    } catch {
      return { success: false as const, error: 'INVALID_DUAL_ZONE_LAYOUT' };
    }
  }

  const cropBox = calculateSaliencyCrop({
    sourceWidth: params.sourceWidth,
    sourceHeight: params.sourceHeight,
    focalPointX: params.focalPointX,
    focalPointY: params.focalPointY,
    targetFormat: params.targetFormat,
  });

  const saliencyScore = evaluateSaliencyHookScore(
    params.motionVariance,
    params.contrastRatio
  );

  const now = Date.now();
  const recordId = `rep_${now}_${Math.random().toString(36).substring(2, 9)}`;
  const db = createServerClient();
  const persistedCropPayload = dualZoneLayout
    ? { ...cropBox, layoutMode, dualZoneLayout }
    : cropBox;

  await db
    .prepare(
      `INSERT INTO viral_repurpose_records (
         id, user_id, source_video_id, target_format,
         saliency_hook_score, focal_x, focal_y, crop_box_json,
         status, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      recordId,
      user.id,
      sourceVideoId,
      params.targetFormat,
      saliencyScore,
      params.focalPointX,
      params.focalPointY,
      JSON.stringify(persistedCropPayload),
      'PENDING',
      now
    )
    .run();

  await inngest.send({
    name: 'viral.repurpose.dispatched',
    data: {
      userId: user.id,
      recordId,
      sourceVideoId,
      targetFormat: params.targetFormat,
      saliencyScore,
      layoutMode,
    },
  });

  return {
    success: true as const,
    recordId,
    cropBox,
    saliencyScore,
    layoutMode,
    ...(dualZoneLayout ? { dualZoneLayout } : {}),
  };
}
