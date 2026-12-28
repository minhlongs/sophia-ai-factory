/**
 * Capability-Exact Pre-Flight Route & Estimate Planner + Opt-In Local VieNeu TTS Seam
 *
 * Clean-room MIT port adapted from:
 * - mrgoonie/multix-cli@c3048e48 (v1.45.0, MIT License),
 *   `src/routing/route-plan.ts` & `src/providers/vieneu/`
 *
 * Invariants:
 * 1. All pricing is derived strictly from `@/seed/config/fal-pricing` (zero duplicated rates).
 * 2. Every excluded model is recorded explicitly in `excludedRoutes` with a machine-readable reason
 *    (never silently downgrading capabilities).
 * 3. `1-Key FAL_KEY` remains the 100% default; `ZAI_LOCAL_VIENEU_URL` is strictly opt-in for `vi`
 *    locale `$0.00` local Vietnamese neural TTS (`timingSource: 'phoneme_interpolated'`).
 * 4. If `maxCostUsd` is exceeded, returns `withinBudget: false`, `exitCode: 2`, `code: 'MAX_COST_EXCEEDED'`
 *    before any network call or Exit-7 spend gate prompt.
 *
 * Layer: tree (imports seed only)
 * @module tree/mcp-video-agent/marketing-execution/viral-pack-route-and-estimate
 */

import {
  DEFAULT_FAL_PRICING,
  estimateFalMediaCostCents,
  isDoubleBilledMuse2EditEndpoint,
  MUSE_VIDEO2_DOUBLE_BILL_BLOCKED_MODELS,
} from '@/seed/config/fal-pricing';
import { buildZaiCostReceipt, type ZaiCostReceipt } from '@/seed/config/cost-receipt';
import { GLOBAL_VIDEO_LOCALES, type GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import { ZAI_EXIT_CODES, type ZaiExitCode } from '@/seed/types/zai-result-envelope';

export type ViralPackPresentationMode = 'kol_and_screen' | 'screen_only';
export type ViralPackQualityTier = 'flagship' | 'cost_optimized';
export type ViralPackRouteSlot =
  | 'kol_portrait'
  | 'tts_voiceover'
  | 'kol_hook'
  | 'kol_cta'
  | 'broll_1'
  | 'broll_2'
  | 'foley';

export interface SelectedRouteSlot {
  readonly slot: ViralPackRouteSlot;
  readonly modelId: string;
  readonly provider: 'fal' | 'local_vieneu';
  readonly durationSec?: number;
  readonly estimatedCents: number;
  readonly timingSource?: 'fal_elevenlabs_v3_native' | 'phoneme_interpolated';
}

export interface ExcludedRoute {
  readonly modelId: string;
  readonly slot: ViralPackRouteSlot;
  readonly reason: string;
}

export interface PlanViralPackRouteInput {
  readonly locale?: string;
  readonly presentationMode?: ViralPackPresentationMode;
  readonly qualityTier?: ViralPackQualityTier;
  readonly maxCostUsd?: number;
  readonly localVieNeuUrlConfigured?: boolean;
  readonly includeCinemaBroll?: boolean;
  readonly durationsSec?: {
    readonly ttsVoiceoverSec?: number;
    readonly kolHookSec?: number;
    readonly kolCtaSec?: number;
    readonly broll1Sec?: number;
    readonly broll2Sec?: number;
    readonly foleySec?: number;
  };
}

export interface ViralPackRouteAndEstimateResult {
  readonly ok: boolean;
  readonly withinBudget: boolean;
  readonly exitCode: ZaiExitCode;
  readonly code: 'ESTIMATE_OK' | 'MAX_COST_EXCEEDED';
  readonly locale: GlobalVideoLocale;
  readonly presentationMode: ViralPackPresentationMode;
  readonly qualityTier: ViralPackQualityTier;
  readonly selectedRoutes: readonly SelectedRouteSlot[];
  readonly excludedRoutes: readonly ExcludedRoute[];
  readonly estimatedTotalCents: number;
  readonly estimatedTotalUsd: number;
  readonly maxCostUsd: number | null;
  readonly costReceipt: ZaiCostReceipt;
}

const FAL_FLUX_DEV = 'fal-ai/flux/dev';
const FAL_ELEVENLABS_V3 = 'fal-ai/elevenlabs/tts/eleven-v3';
const LOCAL_VIENEU_TTS = 'vieneu-v3-turbo-local';
const FAL_MUSE_V2_REF2V = 'meta/muse-video-2/reference-to-video';
const FAL_KLING_PRO = 'fal-ai/kling-video/ai-avatar/v2/pro';
const FAL_KLING_STD = 'fal-ai/kling-video/ai-avatar/v2/standard';
const FAL_VEO31_FAST = 'fal-ai/veo3.1/fast';
const FAL_MMAUDIO_T2A = 'fal-ai/mmaudio-v2/text-to-audio';

function normalizeLocale(raw?: string): GlobalVideoLocale {
  const clean = (raw ?? 'en').trim().toLowerCase().slice(0, 2);
  return (GLOBAL_VIDEO_LOCALES as readonly string[]).includes(clean)
    ? (clean as GlobalVideoLocale)
    : 'en';
}

function positiveSec(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : fallback;
}

function appendTtsRoute(
  selectedRoutes: SelectedRouteSlot[],
  excludedRoutes: ExcludedRoute[],
  locale: GlobalVideoLocale,
  localVieNeuUrlConfigured: boolean,
  ttsSec: number,
): void {
  if (locale === 'vi' && localVieNeuUrlConfigured) {
    selectedRoutes.push({
      slot: 'tts_voiceover',
      modelId: LOCAL_VIENEU_TTS,
      provider: 'local_vieneu',
      durationSec: ttsSec,
      estimatedCents: 0,
      timingSource: 'phoneme_interpolated',
    });
    excludedRoutes.push({
      modelId: FAL_ELEVENLABS_V3,
      slot: 'tts_voiceover',
      reason: 'LOCAL_VIENEU_TTS_CONFIGURED',
    });
    return;
  }

  selectedRoutes.push({
    slot: 'tts_voiceover',
    modelId: FAL_ELEVENLABS_V3,
    provider: 'fal',
    durationSec: ttsSec,
    estimatedCents: estimateFalMediaCostCents(FAL_ELEVENLABS_V3, ttsSec) ?? 0,
    timingSource: 'fal_elevenlabs_v3_native',
  });
  if (locale !== 'vi' && localVieNeuUrlConfigured) {
    excludedRoutes.push({
      modelId: LOCAL_VIENEU_TTS,
      slot: 'tts_voiceover',
      reason: 'VIENEU_VIETNAMESE_ONLY_LOCALE',
    });
  }
}

function appendAvatarRoutes(
  selectedRoutes: SelectedRouteSlot[],
  excludedRoutes: ExcludedRoute[],
  params: {
    readonly locale: GlobalVideoLocale;
    readonly presentationMode: ViralPackPresentationMode;
    readonly qualityTier: ViralPackQualityTier;
    readonly hookSec: number;
    readonly ctaSec: number;
  },
): void {
  if (params.presentationMode === 'screen_only') {
    excludedRoutes.push(
      { modelId: FAL_FLUX_DEV, slot: 'kol_portrait', reason: 'SCREEN_ONLY_MODE_EXCLUDES_AVATAR' },
      { modelId: FAL_MUSE_V2_REF2V, slot: 'kol_hook', reason: 'SCREEN_ONLY_MODE_EXCLUDES_AVATAR' },
      { modelId: FAL_KLING_STD, slot: 'kol_cta', reason: 'SCREEN_ONLY_MODE_EXCLUDES_AVATAR' },
    );
    return;
  }

  selectedRoutes.push({
    slot: 'kol_portrait',
    modelId: FAL_FLUX_DEV,
    provider: 'fal',
    estimatedCents: DEFAULT_FAL_PRICING[FAL_FLUX_DEV] ?? 3,
  });

  const avatarModel =
    params.locale === 'en' && params.qualityTier === 'flagship'
      ? FAL_MUSE_V2_REF2V
      : params.qualityTier === 'flagship'
        ? FAL_KLING_PRO
        : FAL_KLING_STD;

  if (params.locale === 'vi') {
    excludedRoutes.push({
      modelId: FAL_MUSE_V2_REF2V,
      slot: 'kol_hook',
      reason: 'VIETNAMESE_6_TONE_REQUIRES_AUDIO_DRIVEN_KLING',
    });
  }

  selectedRoutes.push(
    {
      slot: 'kol_hook',
      modelId: avatarModel,
      provider: 'fal',
      durationSec: params.hookSec,
      estimatedCents: estimateFalMediaCostCents(avatarModel, params.hookSec) ?? 0,
    },
    {
      slot: 'kol_cta',
      modelId: avatarModel,
      provider: 'fal',
      durationSec: params.ctaSec,
      estimatedCents: estimateFalMediaCostCents(avatarModel, params.ctaSec) ?? 0,
    },
  );
}

function appendBrollRoutes(
  selectedRoutes: SelectedRouteSlot[],
  excludedRoutes: ExcludedRoute[],
  includeCinemaBroll: boolean,
  broll1Sec: number,
  broll2Sec: number,
): void {
  if (!includeCinemaBroll) {
    excludedRoutes.push(
      { modelId: FAL_VEO31_FAST, slot: 'broll_1', reason: 'SKIP_CINEMA_BROLL_REQUESTED' },
      { modelId: FAL_VEO31_FAST, slot: 'broll_2', reason: 'SKIP_CINEMA_BROLL_REQUESTED' },
    );
    return;
  }

  selectedRoutes.push(
    {
      slot: 'broll_1',
      modelId: FAL_VEO31_FAST,
      provider: 'fal',
      durationSec: broll1Sec,
      estimatedCents: estimateFalMediaCostCents(FAL_VEO31_FAST, broll1Sec) ?? 0,
    },
    {
      slot: 'broll_2',
      modelId: FAL_VEO31_FAST,
      provider: 'fal',
      durationSec: broll2Sec,
      estimatedCents: estimateFalMediaCostCents(FAL_VEO31_FAST, broll2Sec) ?? 0,
    },
  );
}

/**
 * Pure, offline `$0.00` pre-flight route planner and cost estimator backed exclusively
 * by `@/seed/config/fal-pricing`.
 */
export function planViralPackRouteAndEstimate(
  input: PlanViralPackRouteInput = {},
): ViralPackRouteAndEstimateResult {
  const locale = normalizeLocale(input.locale);
  const presentationMode: ViralPackPresentationMode = input.presentationMode ?? 'kol_and_screen';
  const qualityTier: ViralPackQualityTier = input.qualityTier ?? 'cost_optimized';
  const d = input.durationsSec ?? {};

  const selectedRoutes: SelectedRouteSlot[] = [];
  const excludedRoutes: ExcludedRoute[] = MUSE_VIDEO2_DOUBLE_BILL_BLOCKED_MODELS.filter(
    isDoubleBilledMuse2EditEndpoint,
  ).map((modelId) => ({
    modelId,
    slot: 'kol_hook' as const,
    reason: 'DOUBLE_BILL_EDIT_ENDPOINT_BLOCKED',
  }));

  appendTtsRoute(
    selectedRoutes,
    excludedRoutes,
    locale,
    input.localVieNeuUrlConfigured === true,
    positiveSec(d.ttsVoiceoverSec, 20),
  );
  appendAvatarRoutes(selectedRoutes, excludedRoutes, {
    locale,
    presentationMode,
    qualityTier,
    hookSec: positiveSec(d.kolHookSec, 5),
    ctaSec: positiveSec(d.kolCtaSec, 5),
  });
  appendBrollRoutes(
    selectedRoutes,
    excludedRoutes,
    input.includeCinemaBroll !== false,
    positiveSec(d.broll1Sec, 4),
    positiveSec(d.broll2Sec, 4),
  );

  const foleySec = positiveSec(d.foleySec, 15);
  selectedRoutes.push({
    slot: 'foley',
    modelId: FAL_MMAUDIO_T2A,
    provider: 'fal',
    durationSec: foleySec,
    estimatedCents: estimateFalMediaCostCents(FAL_MMAUDIO_T2A, foleySec) ?? 0,
  });

  const estimatedTotalCents = selectedRoutes.reduce((acc, r) => acc + r.estimatedCents, 0);
  const estimatedTotalUsd = Math.round(estimatedTotalCents) / 100;
  const maxCostCents =
    typeof input.maxCostUsd === 'number' && Number.isFinite(input.maxCostUsd) && input.maxCostUsd >= 0
      ? Math.round(input.maxCostUsd * 100)
      : null;

  const withinBudget = maxCostCents === null || estimatedTotalCents <= maxCostCents;
  const costReceipt = buildZaiCostReceipt({
    operationId: `estimate_${locale}_${presentationMode}_${qualityTier}`,
    role: 'none',
    status: 'computed',
    actualSource: withinBudget ? 'catalog_rate' : 'refused',
    estimatedCents: estimatedTotalCents,
    settledCents: 0,
    note: withinBudget
      ? 'Offline pre-flight route estimate ($0.00 spent).'
      : `Estimated $${estimatedTotalUsd.toFixed(2)} exceeds --max-cost $${(input.maxCostUsd ?? 0).toFixed(2)}.`,
  });

  return {
    ok: withinBudget,
    withinBudget,
    exitCode: withinBudget ? ZAI_EXIT_CODES.OK : ZAI_EXIT_CODES.USAGE_OR_BUDGET_REFUSED,
    code: withinBudget ? 'ESTIMATE_OK' : 'MAX_COST_EXCEEDED',
    locale,
    presentationMode,
    qualityTier,
    selectedRoutes,
    excludedRoutes,
    estimatedTotalCents,
    estimatedTotalUsd,
    maxCostUsd: maxCostCents !== null ? Math.round(maxCostCents) / 100 : null,
    costReceipt,
  };
}
