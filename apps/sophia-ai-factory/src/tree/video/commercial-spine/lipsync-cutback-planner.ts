/**
 * 100% Lip-Sync Continuity & Zero-Static-Slide 5-Beat Planner
 *
 * Enforces two hard commercial video invariants:
 * 1. `ZERO_STATIC_CARDS`: Never emit static PNG / `data_card` beats.
 * 2. `NO_SILENT_SPEAKER_FACE`: Any silent B-Roll clip (`generate_audio: false`)
 *    must depict hands/hardware/macro desk perspective with strictly NO human face,
 *    NO portrait, and NO talking head.
 *
 * Layer: tree (imports seed only)
 * @module tree/video/commercial-spine/lipsync-cutback-planner
 */

import {
  MODERN_TECH_UGC_PORTRAIT_PROMPT,
  assertNoSilentFaceInBrollPrompt,
  buildDiverseDaylightDocumentaryBrollPrompt,
} from './daylight-iphone-optics';

export { MODERN_TECH_UGC_PORTRAIT_PROMPT, assertNoSilentFaceInBrollPrompt };

export type CommercialBeatKind = 'lipsync_aroll' | 'moving_product_broll';
export type LipSyncEngineHint = 'omnihuman_v15' | 'kling_avatar_v2' | 'heygen' | 'veo31_native_dialogue';
export type CommercialBeatRole = 'hook' | 'saas_demo_broll' | 'trust_cutback' | 'macro_product_broll' | 'cta';

export interface CommercialTimelineBeat {
  readonly index: number;
  readonly role: CommercialBeatRole;
  readonly kind: CommercialBeatKind;
  readonly startSec: number;
  readonly endSec: number;
  readonly durationSec: number;
  readonly requiresLipSyncAudioSlice: boolean;
  readonly lipSyncEngineHint?: LipSyncEngineHint;
  readonly brollPrompt?: string;
  readonly label: string;
}

export interface PlanCommercial5BeatInput {
  productName: string;
  actionSummary?: string;
  totalDurationSec?: number;
  preferredLipSyncEngine?: LipSyncEngineHint;
  hasHarvestedProductVideo?: boolean;
}

export interface Commercial5BeatTimeline {
  readonly beats: readonly CommercialTimelineBeat[];
  readonly totalDurationSec: number;
  readonly invariants: { readonly zeroStaticCards: true; readonly noSilentSpeakerFace: true };
}

export const DEFAULT_5BEAT_TOTAL_SEC = 21.5;

const BASE_5BEAT_TEMPLATE = [
  { role: 'hook' as const, kind: 'lipsync_aroll' as const, startSec: 0, endSec: 4.5, label: 'Hook Lip-Sync A-Roll' },
  { role: 'saas_demo_broll' as const, kind: 'moving_product_broll' as const, startSec: 4.5, endSec: 11.0, label: 'Live Product UI Scroll B-Roll' },
  { role: 'trust_cutback' as const, kind: 'lipsync_aroll' as const, startSec: 11.0, endSec: 14.5, label: 'Creator Trust Cutback A-Roll' },
  { role: 'macro_product_broll' as const, kind: 'moving_product_broll' as const, startSec: 14.5, endSec: 17.5, label: 'Macro Product-in-Action B-Roll' },
  { role: 'cta' as const, kind: 'lipsync_aroll' as const, startSec: 17.5, endSec: 21.5, label: 'CTA Lip-Sync A-Roll' },
] as const;

function roundTenths(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Builds an anti-face daylight documentary product-in-action B-Roll prompt for silent
 * I2V/T2V fallback clips, cycling across 4 distinct real-world archetypes by `beatIndex`.
 */
export function buildNonFaceMacroBrollPrompt(
  productName: string,
  actionSummary: string,
  beatIndex = 0,
): string {
  return buildDiverseDaylightDocumentaryBrollPrompt({
    productName,
    actionSummary,
    beatIndex,
  });
}

/**
 * Plans a 5-beat commercial timeline with 100% lip-sync continuity on every creator
 * appearance and zero static `data_card` PNG slides.
 */
export function planCommercial5BeatTimeline(
  input: PlanCommercial5BeatInput,
): Commercial5BeatTimeline {
  const lipSyncEngine: LipSyncEngineHint = input.preferredLipSyncEngine ?? 'omnihuman_v15';
  const requestedTotal =
    typeof input.totalDurationSec === 'number' && Number.isFinite(input.totalDurationSec) && input.totalDurationSec > 0
      ? Math.max(12, Math.min(60, input.totalDurationSec))
      : DEFAULT_5BEAT_TOTAL_SEC;
  const scale = requestedTotal / DEFAULT_5BEAT_TOTAL_SEC;

  const actionSummary = input.actionSummary?.trim() || 'real-time workflow execution and live dashboard results';
  let brollBeatIndex = 0;

  const beats: CommercialTimelineBeat[] = BASE_5BEAT_TEMPLATE.map((tpl, index) => {
    const startSec = roundTenths(tpl.startSec * scale);
    const endSec = index === BASE_5BEAT_TEMPLATE.length - 1
      ? roundTenths(requestedTotal)
      : roundTenths(tpl.endSec * scale);
    const durationSec = roundTenths(Math.max(0.5, endSec - startSec));

    if (tpl.kind === 'lipsync_aroll') {
      return {
        index,
        role: tpl.role,
        kind: 'lipsync_aroll',
        startSec,
        endSec,
        durationSec,
        requiresLipSyncAudioSlice: true,
        lipSyncEngineHint: lipSyncEngine,
        label: tpl.label,
      };
    }

    const beatAction =
      tpl.role === 'saas_demo_broll' && input.hasHarvestedProductVideo
        ? `live SaaS interface scroll and captured product motion for ${actionSummary}`
        : actionSummary;
    const currentBrollIdx = brollBeatIndex++;

    return {
      index,
      role: tpl.role,
      kind: 'moving_product_broll',
      startSec,
      endSec,
      durationSec,
      requiresLipSyncAudioSlice: false,
      brollPrompt: buildNonFaceMacroBrollPrompt(input.productName, beatAction, currentBrollIdx),
      label: tpl.label,
    };
  });

  return {
    beats,
    totalDurationSec: roundTenths(requestedTotal),
    invariants: {
      zeroStaticCards: true,
      noSilentSpeakerFace: true,
    },
  };
}
