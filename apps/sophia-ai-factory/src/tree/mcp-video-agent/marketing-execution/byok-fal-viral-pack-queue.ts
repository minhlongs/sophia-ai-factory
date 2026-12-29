/**
 * Stateless Worker-RAM Viral Pack Queue Engine (BYOK fal.ai)
 *
 * Implements `submit_viral_pack` and `poll_viral_pack` modes for `sophia_execute_marketing_campaign`:
 * - `submit_viral_pack`: runs 3 ElevenLabs v3 TTS segments (with guaranteed `wordTimings`) +
 *   Flux 5400K daylight KOL portrait concurrently, then dispatches 5 async `queue.fal.run` jobs
 *   (`kol_hook`, `kol_cta`, `broll_1`, `broll_2`, `foley`) without blocking to poll (< 12s).
 * - `poll_viral_pack`: validates every `statusUrl`/`responseUrl` strictly against `https://queue.fal.run`,
 *   performs a single non-blocking poll (`maxWaitMs: 0`), validates output CDN URLs with
 *   `isAllowedFalMediaUrl`, and self-heals failed async jobs via secondary failover models.
 *
 * Layer: tree (imports seed + sibling tree/video modules only)
 * @module tree/mcp-video-agent/marketing-execution/byok-fal-viral-pack-queue
 */

import { stripElevenLabsAudioTags, type WordTiming } from '@/seed/ai/elevenlabs-ugc-helpers';
import { buildZaiCostReceipt, type ZaiCostReceipt } from '@/seed/config/cost-receipt';
import { sanitizeGenerativeMediaPrompt } from '@/seed/ai/generative-prompt-sanitizer';
import {
  lintAndUpgradePortraitPrompt,
  lintAndUpgradeSilentBrollPrompt,
} from '@/seed/ai/pre-spend-veo-and-portrait-linter';
import {
  computeAdaptiveRecastSpeedSegments,
  interpolateCurrencyAndNumericWordTimings,
  lintAndCompileAgencyCinematographyPrompt,
  lintPhysicalTechCinemaBrollPrompt,
  type AdaptiveRecastSpeedPlan,
  type RawWordTimingToken,
  type RecastTimelineEvent,
} from '../agency-director';
import { recordFailure, recordSuccess, shouldAllowRequest } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { synthesizeFalUnifiedTts } from '@/tree/video/audio/fal-unified-tts-client';
import {
  FAL_KLING_AVATAR_V2_PRO_MODEL,
  FAL_KLING_AVATAR_V2_STANDARD_MODEL,
  FAL_OMNIHUMAN_V2_MODEL,
  submitFalTalkingHeadWithFailover,
} from '@/tree/video/realism/fal-talking-head-client';
import {
  assertAllowedFalQueueApiUrl,
  isAllowedFalMediaUrl,
  pollFalQueueStatus,
  submitFalQueueJob,
} from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  FAL_MMAUDIO_V2_MODEL,
  submitMmaudioFoleyJob,
} from '@/tree/video/realism/mmaudio-foley-client';
import {
  FAL_VEO31_FAST_FLF2V_MODEL,
  submitFlf2vPortalBridgeJob,
} from '@/tree/video/realism/flf2v-portal-bridge-client';
import {
  buildDefaultMuse2ContinuityLock,
  FAL_MUSE_VIDEO2_REF2V_MODEL,
  submitSmartLocaleActingHook,
  type Muse2ContinuityLock,
} from '@/tree/video/realism/muse-video2-acting-hook-client';
import type {
  SynthesizeByokFalMediaInput,
  ViralPackJobKey,
  ViralPackPollJobInput,
} from './marketing-execution-schemas';
import {
  buildSharedSpineTalkingHeadJobTasks,
  DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY,
  hasSharedSpineTtsSuccess,
  runWithBoundedConcurrency,
  type SharedSpineTtsResults,
} from './byok-fal-shared-spine-helpers';

const FAL_FLUX_DEV_MODEL = 'fal-ai/flux/dev';
const FAL_FLUX_SCHNELL_MODEL = 'fal-ai/flux/schnell';
const FAL_VEO31_FAST_MODEL = 'fal-ai/veo3.1/fast';
const FAL_WAN_V22_T2V_MODEL = 'fal-ai/wan/v2.2-a14b/text-to-video';

const TTS_SEGMENT_TIMEOUT_MS = 14_000;
const FLUX_PORTRAIT_TIMEOUT_MS = 12_000;

const DEFAULT_KOL_PORTRAIT_PROMPT =
  'Vertical 9:16 medium-wide waist-up iPhone 16 Pro 24mm f/1.78 creator shot filmed from 1.35 meters camera distance, authentic 29-year-old North American tech founder seated at a clean matte desk in bright 5400K natural window daylight, head occupying 22 to 26 percent of vertical frame height in upper-center third with generous headroom above hair, full shoulders, chest, and desk edge visible in lower half, plain solid dark crew-neck shirt, natural skin pores, friendly direct eye contact, strictly NO extreme close-up mugshot, NO neon purple lighting, NO on-screen text, NO logos, NO subtitles, NO watermarks';

// Kept <= 18 words so FAL-RTK talking-head word clamp preserves all anti-subtitle constraints verbatim.
const KOL_HOOK_MOTION_PROMPT =
  'Tech founder speaking waist-up, subtle nods, strictly NO subtitles, NO captions, NO yellow text, NO lower-third graphics';

const KOL_TRUST_MOTION_PROMPT =
  'Calm tech founder sharing mid-review insight, micro-expressions, strictly NO subtitles, NO captions, NO yellow text, NO lower-third graphics';

const KOL_CTA_MOTION_PROMPT =
  'Confident tech founder closing recommendation, eye contact, strictly NO subtitles, NO captions, NO yellow text, NO lower-third graphics';

export interface ViralPackTtsSegmentResult {
  readonly ok: boolean;
  readonly audioUrl: string | null;
  readonly durationSec: number;
  readonly modelId: string;
  readonly usedFallbackModel: boolean;
  readonly wordTimings: readonly WordTiming[];
  readonly recastSpeedPlan?: AdaptiveRecastSpeedPlan;
  readonly error?: string;
}

export interface ViralPackTtsSegments {
  readonly hook: ViralPackTtsSegmentResult;
  readonly hook2?: ViralPackTtsSegmentResult;
  readonly hook3?: ViralPackTtsSegmentResult;
  readonly body: ViralPackTtsSegmentResult;
  readonly short2Body?: ViralPackTtsSegmentResult;
  readonly short3Body?: ViralPackTtsSegmentResult;
  readonly mechanism?: ViralPackTtsSegmentResult;
  readonly trust?: ViralPackTtsSegmentResult;
  readonly proof?: ViralPackTtsSegmentResult;
  readonly cta: ViralPackTtsSegmentResult;
  readonly longChapters?: readonly ViralPackTtsSegmentResult[];
}

export type ViralPackJobStatus = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface ViralPackJobDescriptor {
  readonly jobKey: ViralPackJobKey;
  readonly modelId: string;
  readonly status: ViralPackJobStatus;
  readonly requestId?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
  readonly mediaUrl?: string;
  readonly fallbackImageUrl?: string;
  readonly fallbackAudioUrl?: string;
  readonly fallbackPrompt?: string;
  readonly fallbackDurationSec?: number;
  readonly failoverUsed?: boolean;
  readonly outcomeUncertain?: boolean;
  readonly statusCode?: number;
  readonly error?: string;
}

export interface ViralPackSubmitResult {
  readonly status: 'VIRAL_PACK_QUEUED' | 'UPSTREAM_ERROR';
  readonly maskedKey: string;
  readonly operationId?: string;
  readonly costReceipt?: ZaiCostReceipt;
  readonly portraitUrl: string | null;
  readonly portraitModel: string | null;
  readonly ttsSegments: ViralPackTtsSegments;
  readonly jobs: readonly ViralPackJobDescriptor[];
  readonly message?: string;
}

export interface ViralPackPollResult {
  readonly status: 'VIRAL_PACK_PENDING' | 'VIRAL_PACK_COMPLETED' | 'UPSTREAM_ERROR';
  readonly maskedKey: string;
  readonly operationId?: string;
  readonly costReceipt?: ZaiCostReceipt;
  readonly jobs: readonly ViralPackJobDescriptor[];
  readonly message?: string;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function roundMs(sec: number): number {
  return Math.round(sec * 1000) / 1000;
}

const SPOKEN_NUMERIC_OR_CURRENCY_RE = /[$€£¥₫%]|\d+(?:[.,]\d+)?(?:x|k|m|\/mo|\/yr)?/i;

function computeSpokenPhonemeWeight(word: string): number {
  if (!SPOKEN_NUMERIC_OR_CURRENCY_RE.test(word)) {
    return Math.max(1, word.length);
  }
  const digitCount = (word.match(/\d/g) ?? []).length;
  const symbolUnitCount = (word.match(/[$€£¥₫%]|\/mo|\/yr|\./gi) ?? []).length;
  return Math.max(word.length * 2, Math.round(digitCount * 3.5 + symbolUnitCount * 6));
}

const RECAST_GAP_MIN_SEC = 0.4;
const RECAST_IDLE_THRESHOLD_SEC = 1.2;

function appendGapEventIfSignificant(
  events: RecastTimelineEvent[],
  startSec: number,
  endSec: number,
): void {
  const gapSec = endSec - startSec;
  if (gapSec < RECAST_GAP_MIN_SEC) return;
  events.push({
    kind: gapSec > RECAST_IDLE_THRESHOLD_SEC ? 'idle' : 'wait',
    startSec,
    endSec,
  });
}

function appendReadHoldTokenEvent(events: RecastTimelineEvent[], token: WordTiming): void {
  if (token.endSec <= token.startSec) return;
  const prev = events[events.length - 1];
  if (prev && prev.kind === 'read_hold' && token.startSec - prev.endSec < RECAST_GAP_MIN_SEC) {
    prev.endSec = token.endSec;
    return;
  }
  events.push({
    kind: 'read_hold',
    startSec: token.startSec,
    endSec: token.endSec,
  });
}

function deriveRecastEventsFromWordTimings(
  timings: readonly WordTiming[],
  safeDuration: number,
): RecastTimelineEvent[] {
  const derivedEvents: RecastTimelineEvent[] = [];
  let cursor = 0;
  for (const token of timings) {
    appendGapEventIfSignificant(derivedEvents, cursor, token.startSec);
    appendReadHoldTokenEvent(derivedEvents, token);
    cursor = Math.max(cursor, token.endSec);
  }
  appendGapEventIfSignificant(derivedEvents, cursor, safeDuration);
  return derivedEvents;
}

/**
 * Builds an adaptive Playwright-Recast speed plan for a slot's timeline events
 * or spoken word timings (`4x` idle dead-air, `2x` wait/scroll, `1x` action/read_hold).
 */
export function buildRecastSpeedPlanForSlot(params: {
  readonly wordTimings?: readonly WordTiming[];
  readonly events?: readonly RecastTimelineEvent[];
  readonly totalDurationSec: number;
}): AdaptiveRecastSpeedPlan {
  const safeDuration =
    Number.isFinite(params.totalDurationSec) && params.totalDurationSec > 0
      ? params.totalDurationSec
      : 1;

  if (params.events && params.events.length > 0) {
    return computeAdaptiveRecastSpeedSegments(params.events, safeDuration);
  }

  const timings = params.wordTimings ?? [];
  if (timings.length === 0) {
    return computeAdaptiveRecastSpeedSegments(
      [{ kind: 'read_hold', startSec: 0, endSec: safeDuration }],
      safeDuration,
    );
  }

  const derivedEvents = deriveRecastEventsFromWordTimings(timings, safeDuration);
  return computeAdaptiveRecastSpeedSegments(derivedEvents, safeDuration);
}

/**
 * Deterministically builds proportional word timings across `0..durationSec`
 * whenever an upstream TTS fallback (e.g. MiniMax) omits native timestamps.
 * Numeric and currency tokens (`$180/mo`, `80.5%`, `3.2x`) receive boosted
 * spoken-phoneme weights and are interpolated via `interpolateCurrencyAndNumericWordTimings`.
 */
export function buildProportionalWordTimings(text: string, durationSec: number): WordTiming[] {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 1;
  const words = stripElevenLabsAudioTags(text).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [{ word: '...', startSec: 0, endSec: roundMs(safeDuration) }];
  }

  const weights = words.map(computeSpokenPhonemeWeight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const rawTokens: RawWordTimingToken[] = [];
  let cursor = 0;

  for (let i = 0; i < words.length; i += 1) {
    const startSec = roundMs(cursor);
    const slice = (weights[i] / totalWeight) * safeDuration;
    cursor = i === words.length - 1 ? safeDuration : cursor + slice;
    const endSec = roundMs(Math.max(startSec, cursor));
    if (SPOKEN_NUMERIC_OR_CURRENCY_RE.test(words[i])) {
      rawTokens.push({ word: words[i], startSec: null, endSec: null });
    } else {
      rawTokens.push({ word: words[i], startSec, endSec });
    }
  }

  const interpolated = interpolateCurrencyAndNumericWordTimings(rawTokens, safeDuration);
  const clamped: WordTiming[] = interpolated.words.map((token, idx) => {
    const startSec = roundMs(Math.max(0, Math.min(safeDuration, token.startSec)));
    const endSec =
      idx === interpolated.words.length - 1
        ? roundMs(safeDuration)
        : roundMs(Math.max(startSec, Math.min(safeDuration, token.endSec)));
    return { word: token.word, startSec, endSec };
  });

  // Enforce strict monotonic 0..durationSec invariant after final clamp
  for (let i = 1; i < clamped.length; i += 1) {
    if (clamped[i].startSec < clamped[i - 1].endSec) {
      clamped[i] = {
        ...clamped[i],
        startSec: clamped[i - 1].endSec,
        endSec: Math.max(clamped[i - 1].endSec, clamped[i].endSec),
      };
    }
  }

  return clamped;
}

async function synthesizeSegmentTts(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly text: string;
  readonly speakerGender: 'male' | 'female';
  readonly fetchImpl: typeof fetch;
}): Promise<ViralPackTtsSegmentResult> {
  const res = await synthesizeFalUnifiedTts({
    apiKey: params.falKey,
    text: params.text,
    locale: 'en',
    targetGender: params.speakerGender,
    withTimestamps: true,
    userId: params.ownerId,
    timeoutMs: TTS_SEGMENT_TIMEOUT_MS,
    fetchImpl: params.fetchImpl,
  });

  if (!res.ok) {
    return {
      ok: false,
      audioUrl: null,
      durationSec: 0,
      modelId: 'fal-ai/elevenlabs/tts/eleven-v3',
      usedFallbackModel: false,
      wordTimings: [],
      error: `${res.error.code}: ${res.error.message}`,
    };
  }

  const rawTimings = res.value.wordTimings;
  const safeDuration = Math.max(0.1, res.value.durationSec);
  const wordTimings: WordTiming[] =
    rawTimings && rawTimings.length > 0
      ? interpolateCurrencyAndNumericWordTimings(rawTimings, safeDuration).words.map((w) => {
          const startSec = roundMs(Math.max(0, Math.min(safeDuration, w.startSec)));
          const endSec = roundMs(Math.max(startSec, Math.min(safeDuration, w.endSec)));
          return { word: w.word, startSec, endSec };
        })
      : buildProportionalWordTimings(params.text, safeDuration);

  const recastSpeedPlan = buildRecastSpeedPlanForSlot({
    wordTimings,
    totalDurationSec: res.value.durationSec,
  });

  return {
    ok: true,
    audioUrl: res.value.audioUrl,
    durationSec: res.value.durationSec,
    modelId: res.value.modelId,
    usedFallbackModel: res.value.usedFallbackModel,
    wordTimings,
    recastSpeedPlan,
  };
}

const FAL_PORTRAIT_BREAKER_KEY = 'fal-ai';

function finalizeSubmittedJobDescriptor(params: {
  readonly jobKey: ViralPackJobKey;
  readonly modelId: string;
  readonly requestId?: string;
  readonly statusUrl?: string;
  readonly responseUrl?: string;
  readonly immediateUrl?: string;
  readonly fallbackImageUrl?: string;
  readonly fallbackAudioUrl?: string;
  readonly fallbackPrompt?: string;
  readonly fallbackDurationSec?: number;
  readonly failoverUsed?: boolean;
}): ViralPackJobDescriptor {
  const base = {
    jobKey: params.jobKey,
    modelId: params.modelId,
    ...(params.requestId ? { requestId: params.requestId } : {}),
    ...(params.statusUrl ? { statusUrl: params.statusUrl } : {}),
    ...(params.responseUrl ? { responseUrl: params.responseUrl } : {}),
    ...(params.fallbackImageUrl ? { fallbackImageUrl: params.fallbackImageUrl } : {}),
    ...(params.fallbackAudioUrl ? { fallbackAudioUrl: params.fallbackAudioUrl } : {}),
    ...(params.fallbackPrompt ? { fallbackPrompt: params.fallbackPrompt } : {}),
    ...(params.fallbackDurationSec !== undefined
      ? { fallbackDurationSec: params.fallbackDurationSec }
      : {}),
    ...(params.failoverUsed !== undefined ? { failoverUsed: params.failoverUsed } : {}),
  };

  if (params.immediateUrl) {
    return { ...base, status: 'COMPLETED', mediaUrl: params.immediateUrl };
  }
  if (!params.statusUrl) {
    return {
      ...base,
      status: 'FAILED',
      error: 'FAL_INVALID_QUEUE_RESPONSE: missing both allowlisted mediaUrl and statusUrl',
    };
  }
  return { ...base, status: 'PENDING' };
}

async function postFluxPortraitModel(params: {
  readonly fetchImpl: typeof fetch;
  readonly falKey: string;
  readonly ownerId: string;
  readonly modelId: string;
  readonly payload: Record<string, unknown>;
  readonly timeoutMs: number;
}): Promise<string | null> {
  const keyRef = params.ownerId.trim() || undefined;
  if (!shouldAllowRequest(FAL_PORTRAIT_BREAKER_KEY, keyRef)) {
    return null;
  }

  const targetUrl = assertAllowedFalQueueApiUrl(
    `https://fal.run/${params.modelId}`,
    'flux_portrait_url',
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);
  try {
    const res = await params.fetchImpl(targetUrl, {
      method: 'POST',
      headers: {
        Authorization: `Key ${params.falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params.payload),
      redirect: 'manual',
      signal: controller.signal,
    });
    if (res.status < 200 || res.status >= 300) {
      await res.body?.cancel().catch(() => undefined);
      if (res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) {
        recordFailure(FAL_PORTRAIT_BREAKER_KEY, classifyHttpStatus(res.status), keyRef);
      }
      return null;
    }
    recordSuccess(FAL_PORTRAIT_BREAKER_KEY, keyRef);
    const json = asRecord(await res.json().catch(() => null));
    if (!json || !Array.isArray(json.images) || json.images.length === 0) return null;
    const first = asRecord(json.images[0]);
    const candidate = typeof first?.url === 'string' ? first.url.trim() : '';
    return candidate && isAllowedFalMediaUrl(candidate) ? candidate : null;
  } catch (err) {
    recordFailure(FAL_PORTRAIT_BREAKER_KEY, classifyError(err), keyRef);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveKolPortrait(params: {
  readonly fetchImpl: typeof fetch;
  readonly falKey: string;
  readonly ownerId: string;
  readonly providedUrl?: string;
  readonly prompt?: string;
}): Promise<{ readonly portraitUrl: string | null; readonly portraitModel: string | null }> {
  if (params.providedUrl) {
    return { portraitUrl: params.providedUrl, portraitModel: 'provided' };
  }

  const prompt = params.prompt ?? DEFAULT_KOL_PORTRAIT_PROMPT;
  const devUrl = await postFluxPortraitModel({
    fetchImpl: params.fetchImpl,
    falKey: params.falKey,
    ownerId: params.ownerId,
    modelId: FAL_FLUX_DEV_MODEL,
    payload: {
      prompt,
      image_size: 'portrait_16_9',
      num_inference_steps: 24,
      guidance_scale: 3.5,
      enable_safety_checker: true,
    },
    timeoutMs: FLUX_PORTRAIT_TIMEOUT_MS,
  });
  if (devUrl) {
    return { portraitUrl: devUrl, portraitModel: FAL_FLUX_DEV_MODEL };
  }

  const schnellUrl = await postFluxPortraitModel({
    fetchImpl: params.fetchImpl,
    falKey: params.falKey,
    ownerId: params.ownerId,
    modelId: FAL_FLUX_SCHNELL_MODEL,
    payload: {
      prompt,
      image_size: 'portrait_16_9',
      num_inference_steps: 4,
      num_images: 1,
      enable_safety_checker: true,
    },
    timeoutMs: FLUX_PORTRAIT_TIMEOUT_MS,
  });
  if (schnellUrl) {
    return { portraitUrl: schnellUrl, portraitModel: FAL_FLUX_SCHNELL_MODEL };
  }

  return { portraitUrl: null, portraitModel: null };
}

const MUSE2_MICRO_EXPRESSION_DIRECTION =
  'subtle natural micro-expressions, plain unobstructed shirt in lower frame, strictly NO subtitles, NO captions, NO on-screen text';

async function submitTalkingHeadQueueJob(params: {
  readonly jobKey: 'kol_hook' | 'kol_hook_2' | 'kol_hook_3' | 'kol_trust' | 'kol_cta';
  readonly falKey: string;
  readonly ownerId: string;
  readonly portraitUrl: string | null;
  readonly tts: ViralPackTtsSegmentResult;
  readonly qualityTier: 'flagship' | 'cost_optimized';
  readonly kolEngine: 'muse_v2' | 'kling_v2';
  readonly spokenText: string;
  readonly prompt: string;
  readonly continuityLock: Muse2ContinuityLock;
}): Promise<ViralPackJobDescriptor> {
  const defaultKlingModel =
    params.qualityTier === 'cost_optimized'
      ? FAL_KLING_AVATAR_V2_STANDARD_MODEL
      : FAL_KLING_AVATAR_V2_PRO_MODEL;
  const primaryModel = params.kolEngine === 'muse_v2' ? FAL_MUSE_VIDEO2_REF2V_MODEL : defaultKlingModel;

  if (!params.portraitUrl || !params.tts.ok || !params.tts.audioUrl) {
    return {
      jobKey: params.jobKey,
      modelId: primaryModel,
      status: 'FAILED',
      error: !params.portraitUrl
        ? 'Missing KOL portrait URL for talking-head submission.'
        : 'Missing TTS audio URL for talking-head submission.',
    };
  }

  const mappedQualityTier = params.qualityTier === 'flagship' ? 'premium' : 'cost_optimized';

  if (params.kolEngine === 'muse_v2') {
    const museDurationSec = Math.min(8, Math.max(4, Math.round(params.tts.durationSec)));
    const museRes = await submitSmartLocaleActingHook({
      apiKey: params.falKey,
      locale: 'en',
      aspectRatio: '9:16',
      portraitImageUrl: params.portraitUrl,
      referenceAudioUrls: [params.tts.audioUrl],
      voiceRefTag: '@Audio1',
      spokenDialogue: params.spokenText,
      microExpressionDirection: MUSE2_MICRO_EXPRESSION_DIRECTION,
      continuityLock: params.continuityLock,
      klingFallbackPrompt: params.prompt,
      durationSec: museDurationSec,
      allowExtendedDuration: true,
      subjectType: 'fictional_synthetic_persona',
      fallbackTtsAudioUrl: params.tts.audioUrl,
      qualityTier: mappedQualityTier,
      userId: params.ownerId,
    });

    if (!museRes.ok) {
      return {
        jobKey: params.jobKey,
        modelId: FAL_MUSE_VIDEO2_REF2V_MODEL,
        status: 'FAILED',
        fallbackImageUrl: params.portraitUrl,
        fallbackAudioUrl: params.tts.audioUrl,
        fallbackPrompt: params.prompt,
        fallbackDurationSec: params.tts.durationSec,
        outcomeUncertain: museRes.error.outcomeUncertain,
        statusCode: museRes.error.statusCode,
        error: `${museRes.error.code}: ${museRes.error.message}`,
      };
    }

    const immediateUrl =
      museRes.value.videoUrl && isAllowedFalMediaUrl(museRes.value.videoUrl)
        ? museRes.value.videoUrl
        : undefined;

    return finalizeSubmittedJobDescriptor({
      jobKey: params.jobKey,
      modelId: museRes.value.modelId,
      requestId: museRes.value.jobId,
      statusUrl: museRes.value.statusUrl,
      responseUrl: museRes.value.responseUrl,
      immediateUrl,
      fallbackImageUrl: params.portraitUrl,
      fallbackAudioUrl: params.tts.audioUrl,
      fallbackPrompt: params.prompt,
      fallbackDurationSec: params.tts.durationSec,
      failoverUsed: museRes.value.modelId !== FAL_MUSE_VIDEO2_REF2V_MODEL,
    });
  }

  const res = await submitFalTalkingHeadWithFailover({
    apiKey: params.falKey,
    imageUrl: params.portraitUrl,
    audioUrl: params.tts.audioUrl,
    durationSec: params.tts.durationSec,
    qualityTier: mappedQualityTier,
    userId: params.ownerId,
    prompt: params.prompt,
  });

  if (!res.ok) {
    return {
      jobKey: params.jobKey,
      modelId: defaultKlingModel,
      status: 'FAILED',
      fallbackImageUrl: params.portraitUrl,
      fallbackAudioUrl: params.tts.audioUrl,
      fallbackPrompt: params.prompt,
      fallbackDurationSec: params.tts.durationSec,
      outcomeUncertain: res.error.outcomeUncertain,
      statusCode: res.error.statusCode,
      error: `${res.error.code}: ${res.error.message}`,
    };
  }

  const immediateUrl =
    res.value.videoUrl && isAllowedFalMediaUrl(res.value.videoUrl) ? res.value.videoUrl : undefined;

  return finalizeSubmittedJobDescriptor({
    jobKey: params.jobKey,
    modelId: res.value.modelId,
    requestId: res.value.jobId,
    statusUrl: res.value.statusUrl,
    responseUrl: res.value.responseUrl,
    immediateUrl,
    fallbackImageUrl: params.portraitUrl,
    fallbackAudioUrl: params.tts.audioUrl,
    fallbackPrompt: params.prompt,
    fallbackDurationSec: params.tts.durationSec,
    failoverUsed: res.value.modelId !== defaultKlingModel,
  });
}

function shouldAbortSecondaryPaidFailover(err: {
  readonly code: string;
  readonly statusCode?: number;
  readonly outcomeUncertain?: boolean;
}): boolean {
  return (
    err.outcomeUncertain === true ||
    err.code === 'UNKNOWN_REMOTE_STATE' ||
    err.statusCode === 400 ||
    err.statusCode === 401 ||
    err.statusCode === 403 ||
    err.statusCode === 422 ||
    err.code === 'CIRCUIT_BREAKER_OPEN' ||
    err.code === 'INVALID_MODEL_ID'
  );
}

async function submitBrollQueueJob(params: {
  readonly jobKey: 'broll_1' | 'broll_2';
  readonly falKey: string;
  readonly ownerId: string;
  readonly prompt: string;
}): Promise<ViralPackJobDescriptor> {
  const primary = await submitFalQueueJob({
    apiKey: params.falKey,
    modelId: FAL_VEO31_FAST_MODEL,
    payload: {
      prompt: params.prompt,
      aspect_ratio: '9:16',
      duration: '4s',
      resolution: '1080p',
      generate_audio: false,
    },
    userId: params.ownerId,
    skipRtk: true,
  });

  if (primary.ok) {
    return finalizeSubmittedJobDescriptor({
      jobKey: params.jobKey,
      modelId: FAL_VEO31_FAST_MODEL,
      requestId: primary.value.requestId,
      statusUrl: primary.value.statusUrl,
      responseUrl: primary.value.responseUrl,
      immediateUrl: extractSafeMediaUrlFromPoll(primary.value.raw),
      fallbackPrompt: params.prompt,
      failoverUsed: false,
    });
  }

  if (shouldAbortSecondaryPaidFailover(primary.error)) {
    return {
      jobKey: params.jobKey,
      modelId: FAL_VEO31_FAST_MODEL,
      status: 'FAILED',
      fallbackPrompt: params.prompt,
      failoverUsed: false,
      outcomeUncertain: primary.error.outcomeUncertain,
      statusCode: primary.error.statusCode,
      error: `${primary.error.code}: ${primary.error.message}`,
    };
  }

  const fallback = await submitFalQueueJob({
    apiKey: params.falKey,
    modelId: FAL_WAN_V22_T2V_MODEL,
    payload: {
      prompt: params.prompt,
      aspect_ratio: '9:16',
    },
    userId: params.ownerId,
    skipRtk: true,
  });

  if (!fallback.ok) {
    return {
      jobKey: params.jobKey,
      modelId: FAL_WAN_V22_T2V_MODEL,
      status: 'FAILED',
      fallbackPrompt: params.prompt,
      failoverUsed: true,
      outcomeUncertain: fallback.error.outcomeUncertain,
      statusCode: fallback.error.statusCode,
      error: `${fallback.error.code}: ${fallback.error.message}`,
    };
  }

  return finalizeSubmittedJobDescriptor({
    jobKey: params.jobKey,
    modelId: FAL_WAN_V22_T2V_MODEL,
    requestId: fallback.value.requestId,
    statusUrl: fallback.value.statusUrl,
    responseUrl: fallback.value.responseUrl,
    immediateUrl: extractSafeMediaUrlFromPoll(fallback.value.raw),
    fallbackPrompt: params.prompt,
    failoverUsed: true,
  });
}

async function submitFoleyQueueJob(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly prompt: string;
  readonly durationSec: number;
  readonly videoUrl?: string;
}): Promise<ViralPackJobDescriptor> {
  const mode = params.videoUrl ? 'video-to-audio' : 'text-to-audio';
  const res = await submitMmaudioFoleyJob({
    apiKey: params.falKey,
    mode,
    ...(params.videoUrl ? { videoUrl: params.videoUrl } : {}),
    prompt: params.prompt,
    durationSec: params.durationSec,
    userId: params.ownerId,
  });

  if (!res.ok) {
    return {
      jobKey: 'foley',
      modelId: mode === 'video-to-audio' ? FAL_MMAUDIO_V2_MODEL : 'fal-ai/mmaudio-v2/text-to-audio',
      status: 'FAILED',
      fallbackPrompt: params.prompt,
      fallbackDurationSec: params.durationSec,
      error: `${res.error.code}: ${res.error.message}`,
    };
  }

  const candidateImmediate = res.value.videoWithFoleyUrl ?? res.value.audioUrl;
  const immediateUrl =
    candidateImmediate && isAllowedFalMediaUrl(candidateImmediate) ? candidateImmediate : undefined;

  return finalizeSubmittedJobDescriptor({
    jobKey: 'foley',
    modelId: res.value.modelId,
    requestId: res.value.jobId,
    statusUrl: res.value.statusUrl,
    responseUrl: res.value.responseUrl,
    immediateUrl,
    fallbackPrompt: params.prompt,
    fallbackDurationSec: params.durationSec,
  });
}

async function submitFlf2vBridgeQueueJob(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly firstFrameUrl: string;
  readonly lastFrameUrl: string;
  readonly prompt?: string;
}): Promise<ViralPackJobDescriptor> {
  const res = await submitFlf2vPortalBridgeJob({
    apiKey: params.falKey,
    firstFrameUrl: params.firstFrameUrl,
    lastFrameUrl: params.lastFrameUrl,
    prompt: params.prompt,
    durationSec: 4,
    aspectRatio: '16:9',
    userId: params.ownerId,
  });

  if (!res.ok) {
    return {
      jobKey: 'flf2v_bridge',
      modelId: FAL_VEO31_FAST_FLF2V_MODEL,
      status: 'FAILED',
      outcomeUncertain: res.error.outcomeUncertain,
      statusCode: res.error.statusCode,
      error: `${res.error.code}: ${res.error.message}`,
    };
  }

  const immediateUrl =
    res.value.videoUrl && isAllowedFalMediaUrl(res.value.videoUrl) ? res.value.videoUrl : undefined;

  return finalizeSubmittedJobDescriptor({
    jobKey: 'flf2v_bridge',
    modelId: res.value.modelId,
    requestId: res.value.jobId,
    statusUrl: res.value.statusUrl,
    responseUrl: res.value.responseUrl,
    immediateUrl,
  });
}

function assertStrictQueueFalRunUrl(rawUrl: string, label: string): string {
  const safeUrl = assertAllowedFalQueueApiUrl(rawUrl, label);
  const parsed = new URL(safeUrl);
  if (parsed.hostname.toLowerCase() !== 'queue.fal.run') {
    throw new Error(`FAL_SSRF_BLOCKED: ${label} must target https://queue.fal.run exclusively`);
  }
  return safeUrl;
}

function extractSafeMediaUrlFromPoll(val: Record<string, unknown>): string | undefined {
  const videoObj = asRecord(val.video);
  const audioObj = asRecord(val.audio);
  const outputObj = asRecord(val.output);
  const candidate =
    (typeof videoObj?.url === 'string' ? videoObj.url : null) ??
    (typeof val.video_url === 'string' ? val.video_url : null) ??
    (typeof audioObj?.url === 'string' ? audioObj.url : null) ??
    (typeof val.audio_url === 'string' ? val.audio_url : null) ??
    (typeof outputObj?.video_url === 'string' ? outputObj.video_url : null) ??
    (typeof outputObj?.url === 'string' ? outputObj.url : null);

  if (!candidate) return undefined;
  const trimmed = candidate.trim();
  return trimmed && isAllowedFalMediaUrl(trimmed) ? trimmed : undefined;
}

interface SecondaryFailoverSpec {
  readonly modelId: string;
  readonly payload: Record<string, unknown>;
  readonly skipRtk: boolean;
}

function resolveSecondaryFailoverSpec(job: ViralPackPollJobInput): SecondaryFailoverSpec | null {
  if (job.modelId.startsWith('meta/muse-video-2')) {
    if (!job.fallbackImageUrl || !job.fallbackAudioUrl) return null;
    return {
      modelId: FAL_KLING_AVATAR_V2_STANDARD_MODEL,
      payload: {
        image_url: job.fallbackImageUrl,
        audio_url: job.fallbackAudioUrl,
        ...(job.fallbackPrompt?.trim() ? { prompt: job.fallbackPrompt.trim() } : {}),
      },
      skipRtk: false,
    };
  }

  if (
    job.modelId === FAL_KLING_AVATAR_V2_STANDARD_MODEL ||
    job.modelId === FAL_KLING_AVATAR_V2_PRO_MODEL
  ) {
    if (!job.fallbackImageUrl || !job.fallbackAudioUrl) return null;
    return {
      modelId: FAL_OMNIHUMAN_V2_MODEL,
      payload: {
        image_url: job.fallbackImageUrl,
        audio_url: job.fallbackAudioUrl,
        ...(job.fallbackPrompt?.trim() ? { prompt: job.fallbackPrompt.trim() } : {}),
      },
      skipRtk: false,
    };
  }

  if (job.modelId === FAL_VEO31_FAST_MODEL && job.fallbackPrompt?.trim()) {
    return {
      modelId: FAL_WAN_V22_T2V_MODEL,
      payload: {
        prompt: job.fallbackPrompt.trim(),
        aspect_ratio: '9:16',
      },
      skipRtk: true,
    };
  }

  return null;
}

async function trySelfHealingFailover(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly job: ViralPackPollJobInput;
  readonly originalError: string;
}): Promise<ViralPackJobDescriptor> {
  const spec = resolveSecondaryFailoverSpec(params.job);
  if (!spec) {
    return {
      jobKey: params.job.jobKey,
      modelId: params.job.modelId,
      status: 'FAILED',
      error: params.originalError,
    };
  }

  const submitted = await submitFalQueueJob({
    apiKey: params.falKey,
    modelId: spec.modelId,
    payload: spec.payload,
    userId: params.ownerId,
    skipRtk: spec.skipRtk,
  });

  if (!submitted.ok) {
    return {
      jobKey: params.job.jobKey,
      modelId: spec.modelId,
      status: 'FAILED',
      failoverUsed: true,
      error: `${submitted.error.code}: ${submitted.error.message}`,
    };
  }

  return finalizeSubmittedJobDescriptor({
    jobKey: params.job.jobKey,
    modelId: spec.modelId,
    requestId: submitted.value.requestId,
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    immediateUrl: extractSafeMediaUrlFromPoll(submitted.value.raw),
    failoverUsed: true,
  });
}

function validateStrictPollUrls(job: ViralPackPollJobInput):
  | { readonly ok: true; readonly safeStatusUrl: string; readonly safeResponseUrl?: string }
  | { readonly ok: false; readonly error: string } {
  try {
    return {
      ok: true,
      safeStatusUrl: assertStrictQueueFalRunUrl(job.statusUrl, 'status_url'),
      safeResponseUrl: job.responseUrl
        ? assertStrictQueueFalRunUrl(job.responseUrl, 'response_url')
        : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function isTransientPollError(code: string, statusCode?: number): boolean {
  if (code === 'FAL_POLL_TIMEOUT' || code === 'NETWORK_ERROR' || code === 'HTTP_429') return true;
  if (statusCode !== undefined && (statusCode === 429 || statusCode >= 500)) return true;
  return /^HTTP_5\d\d$/.test(code);
}

function buildPendingDescriptor(
  job: ViralPackPollJobInput,
  safeStatusUrl: string,
  safeResponseUrl?: string,
  transientError?: string,
): ViralPackJobDescriptor {
  return {
    jobKey: job.jobKey,
    modelId: job.modelId,
    status: 'PENDING',
    statusUrl: safeStatusUrl,
    responseUrl: safeResponseUrl,
    ...(job.fallbackImageUrl ? { fallbackImageUrl: job.fallbackImageUrl } : {}),
    ...(job.fallbackAudioUrl ? { fallbackAudioUrl: job.fallbackAudioUrl } : {}),
    ...(job.fallbackPrompt ? { fallbackPrompt: job.fallbackPrompt } : {}),
    ...(job.fallbackDurationSec !== undefined
      ? { fallbackDurationSec: job.fallbackDurationSec }
      : {}),
    ...(transientError ? { error: transientError } : {}),
  };
}

async function pollSingleViralPackJob(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly job: ViralPackPollJobInput;
}): Promise<ViralPackJobDescriptor> {
  const { falKey, ownerId, job } = params;

  const validated = validateStrictPollUrls(job);
  if (!validated.ok) {
    return { jobKey: job.jobKey, modelId: job.modelId, status: 'FAILED', error: validated.error };
  }
  const { safeStatusUrl, safeResponseUrl } = validated;

  const polled = await pollFalQueueStatus({
    apiKey: falKey,
    statusUrl: safeStatusUrl,
    responseUrl: safeResponseUrl,
    userId: ownerId,
    maxWaitMs: 0,
    pollIntervalMs: 250,
  });

  if (polled.ok) {
    const mediaUrl = extractSafeMediaUrlFromPoll(polled.value);
    return mediaUrl
      ? {
          jobKey: job.jobKey,
          modelId: job.modelId,
          status: 'COMPLETED',
          statusUrl: safeStatusUrl,
          responseUrl: safeResponseUrl,
          mediaUrl,
        }
      : {
          jobKey: job.jobKey,
          modelId: job.modelId,
          status: 'FAILED',
          statusUrl: safeStatusUrl,
          responseUrl: safeResponseUrl,
          error: 'FAL_INVALID_MEDIA_URL: completed job returned missing or disallowed media URL',
        };
  }

  if (polled.error.code === 'FAL_POLL_TIMEOUT') {
    return buildPendingDescriptor(job, safeStatusUrl, safeResponseUrl);
  }

  const errorText = `${polled.error.code}: ${polled.error.message}`;
  if (isTransientPollError(polled.error.code, polled.error.statusCode)) {
    return buildPendingDescriptor(job, safeStatusUrl, safeResponseUrl, errorText);
  }

  if (polled.error.code === 'FAL_JOB_FAILED') {
    return trySelfHealingFailover({ falKey, ownerId, job, originalError: errorText });
  }

  return {
    jobKey: job.jobKey,
    modelId: job.modelId,
    status: 'FAILED',
    statusUrl: safeStatusUrl,
    responseUrl: safeResponseUrl,
    error: errorText,
  };
}

function resolveViralPackInputs(
  brandName: string,
  defaultVoiceoverText: string,
  request: SynthesizeByokFalMediaInput,
  continuityLock: Muse2ContinuityLock,
) {
  const protectedPhrases = brandName.trim() ? [brandName.trim()] : [];
  const rawPortraitPrompt = request.kolPortraitPrompt ?? DEFAULT_KOL_PORTRAIT_PROMPT;
  const rawBrollPrompt1 =
    request.brollPrompt1 ??
    `Cinematic 9:16 vertical product showcase of ${brandName} workspace on a sunlit modern desk, subtle camera push-in, bright natural daylight, crisp focus, no garbled text`;
  const rawBrollPrompt2 =
    request.brollPrompt2 ??
    `Overhead 9:16 vertical shot of a tech creator reviewing ${brandName} growth metrics on a matte laptop in bright 5400K window light, smooth handheld motion, realistic textures, no garbled text`;

  const sanitizedPortraitPrompt = sanitizeGenerativeMediaPrompt({
    prompt: rawPortraitPrompt,
    protectedPhrases,
  }).sanitizedPrompt;
  const sanitizedBrollPrompt1 = sanitizeGenerativeMediaPrompt({
    prompt: rawBrollPrompt1,
    protectedPhrases,
  }).sanitizedPrompt;
  const sanitizedBrollPrompt2 = sanitizeGenerativeMediaPrompt({
    prompt: rawBrollPrompt2,
    protectedPhrases,
  }).sanitizedPrompt;

  return {
    speakerGender: request.speakerGender ?? 'male',
    talkingHeadTier: request.talkingHeadTier ?? 'cost_optimized',
    hookText: (request.hookText ?? defaultVoiceoverText.slice(0, 220)).trim(),
    bodyText: (request.bodyText ?? defaultVoiceoverText).trim(),
    ctaText: (
      request.ctaText ?? `Try ${brandName} with the verified partner link below to get started today.`
    ).trim(),
    kolPortraitPrompt: lintAndUpgradePortraitPrompt({
      prompt: sanitizedPortraitPrompt,
      continuityLock,
    }).upgradedPrompt,
    brollPrompt1: lintAndUpgradeSilentBrollPrompt({
      prompt: lintAndCompileAgencyCinematographyPrompt(
        lintPhysicalTechCinemaBrollPrompt(sanitizedBrollPrompt1).cleanedPrompt,
      ).compiledPrompt,
    }).upgradedPrompt,
    brollPrompt2: lintAndUpgradeSilentBrollPrompt({
      prompt: lintAndCompileAgencyCinematographyPrompt(
        lintPhysicalTechCinemaBrollPrompt(sanitizedBrollPrompt2).cleanedPrompt,
      ).compiledPrompt,
    }).upgradedPrompt,
    foleyPrompt:
      request.foleyPrompt ??
      'Subtle warm home office room tone with soft distant keyboard taps and natural studio ambience, quiet background foley',
  };
}

function buildViralPackJobTasks(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly portraitUrl: string | null;
  readonly resolved: ReturnType<typeof resolveViralPackInputs>;
  readonly request: SynthesizeByokFalMediaInput;
  readonly hookTts: ViralPackTtsSegmentResult;
  readonly trustTts: ViralPackTtsSegmentResult | undefined;
  readonly trustText: string | undefined;
  readonly ctaTts: ViralPackTtsSegmentResult;
  readonly sharedSpine: SharedSpineTtsResults;
  readonly foleyDurationSec: number;
  readonly continuityLock: Muse2ContinuityLock;
}): Array<() => Promise<ViralPackJobDescriptor>> {
  const {
    falKey,
    ownerId,
    portraitUrl,
    resolved,
    request,
    hookTts,
    trustTts,
    trustText,
    ctaTts,
    continuityLock,
  } = params;
  const kolEngine = request.kolEngine ?? 'muse_v2';
  const submitKol = (
    jobKey: 'kol_hook' | 'kol_hook_2' | 'kol_hook_3' | 'kol_trust' | 'kol_cta',
    tts: ViralPackTtsSegmentResult,
    spokenText: string,
    prompt: string,
  ) =>
    submitTalkingHeadQueueJob({
      jobKey,
      falKey,
      ownerId,
      portraitUrl,
      tts,
      qualityTier: resolved.talkingHeadTier,
      kolEngine,
      spokenText,
      prompt,
      continuityLock,
    });

  const jobTasks: Array<() => Promise<ViralPackJobDescriptor>> = [
    () => submitKol('kol_hook', hookTts, resolved.hookText, KOL_HOOK_MOTION_PROMPT),
    ...buildSharedSpineTalkingHeadJobTasks({
      hook2Text: request.hook2Text,
      hook3Text: request.hook3Text,
      spine: params.sharedSpine,
      submit: (jobKey, tts, spokenText) => submitKol(jobKey, tts, spokenText, KOL_HOOK_MOTION_PROMPT),
    }),
  ];

  if (trustTts && trustText) {
    jobTasks.push(() => submitKol('kol_trust', trustTts, trustText, KOL_TRUST_MOTION_PROMPT));
  }
  jobTasks.push(() => submitKol('kol_cta', ctaTts, resolved.ctaText, KOL_CTA_MOTION_PROMPT));

  if (request.skipCinemaBroll !== true) {
    jobTasks.push(
      () => submitBrollQueueJob({ jobKey: 'broll_1', falKey, ownerId, prompt: resolved.brollPrompt1 }),
      () => submitBrollQueueJob({ jobKey: 'broll_2', falKey, ownerId, prompt: resolved.brollPrompt2 }),
    );
  }
  jobTasks.push(
    () =>
      submitFoleyQueueJob({
        falKey,
        ownerId,
        prompt: resolved.foleyPrompt,
        durationSec: params.foleyDurationSec,
        videoUrl: request.foleyVideoUrl,
      }),
  );
  if (
    request.enableFlf2vBridge === true &&
    request.flf2vFirstFrameUrl &&
    request.uiProofFirstFrameUrl
  ) {
    const firstFrameUrl = request.flf2vFirstFrameUrl;
    const lastFrameUrl = request.uiProofFirstFrameUrl;
    jobTasks.push(() =>
      submitFlf2vBridgeQueueJob({
        falKey,
        ownerId,
        firstFrameUrl,
        lastFrameUrl,
      }),
    );
  }
  return jobTasks;
}

interface InitialPackAssetsResult {
  readonly hookTts: ViralPackTtsSegmentResult;
  readonly explicitBodyTts?: ViralPackTtsSegmentResult;
  readonly mechanismTts?: ViralPackTtsSegmentResult;
  readonly trustTts?: ViralPackTtsSegmentResult;
  readonly proofTts?: ViralPackTtsSegmentResult;
  readonly ctaTts: ViralPackTtsSegmentResult;
  readonly sharedSpine: SharedSpineTtsResults;
  readonly portrait: { readonly portraitUrl: string | null; readonly portraitModel: string | null };
}

async function synthesizeInitialPackAssetsBounded(params: {
  readonly falKey: string;
  readonly ownerId: string;
  readonly fetchImpl: typeof fetch;
  readonly resolved: ReturnType<typeof resolveViralPackInputs>;
  readonly request: SynthesizeByokFalMediaInput;
  readonly mechanismText?: string;
  readonly trustText?: string;
  readonly proofText?: string;
}): Promise<InitialPackAssetsResult> {
  const { falKey, ownerId, fetchImpl, resolved, request, mechanismText, trustText, proofText } =
    params;
  const reuseMechanismAsBody = !request.bodyText?.trim() && Boolean(mechanismText);
  const ttsCtx = { falKey, ownerId, speakerGender: resolved.speakerGender, fetchImpl };
  const cleanChapters = (request.longChaptersText ?? []).map((c) => c.trim()).filter(Boolean);

  let hookTts!: ViralPackTtsSegmentResult;
  let explicitBodyTts: ViralPackTtsSegmentResult | undefined;
  let mechanismTts: ViralPackTtsSegmentResult | undefined;
  let trustTts: ViralPackTtsSegmentResult | undefined;
  let proofTts: ViralPackTtsSegmentResult | undefined;
  let ctaTts!: ViralPackTtsSegmentResult;
  let hook2: ViralPackTtsSegmentResult | undefined;
  let hook3: ViralPackTtsSegmentResult | undefined;
  let short2Body: ViralPackTtsSegmentResult | undefined;
  let short3Body: ViralPackTtsSegmentResult | undefined;
  const longChapters = cleanChapters.length > 0 ? new Array<ViralPackTtsSegmentResult>(cleanChapters.length) : undefined;
  let portrait: { readonly portraitUrl: string | null; readonly portraitModel: string | null } = {
    portraitUrl: null,
    portraitModel: null,
  };

  const tasks: Array<() => Promise<void>> = [
    async () => { hookTts = await synthesizeSegmentTts({ ...ttsCtx, text: resolved.hookText }); },
    async () => { ctaTts = await synthesizeSegmentTts({ ...ttsCtx, text: resolved.ctaText }); },
    async () => {
      portrait = await resolveKolPortrait({
        fetchImpl,
        falKey,
        ownerId,
        providedUrl: request.kolPortraitUrl,
        prompt: resolved.kolPortraitPrompt,
      });
    },
  ];
  const pushOpt = (text: string | undefined, assign: (seg: ViralPackTtsSegmentResult) => void) => {
    const clean = text?.trim();
    if (clean) tasks.push(async () => { assign(await synthesizeSegmentTts({ ...ttsCtx, text: clean })); });
  };
  if (!reuseMechanismAsBody) pushOpt(resolved.bodyText, (s) => { explicitBodyTts = s; });
  pushOpt(mechanismText, (s) => { mechanismTts = s; });
  pushOpt(trustText, (s) => { trustTts = s; });
  pushOpt(proofText, (s) => { proofTts = s; });
  pushOpt(request.hook2Text, (s) => { hook2 = s; });
  pushOpt(request.hook3Text, (s) => { hook3 = s; });
  pushOpt(request.short2BodyText, (s) => { short2Body = s; });
  pushOpt(request.short3BodyText, (s) => { short3Body = s; });
  if (longChapters) {
    cleanChapters.forEach((chapterText, idx) => {
      tasks.push(async () => { longChapters[idx] = await synthesizeSegmentTts({ ...ttsCtx, text: chapterText }); });
    });
  }

  await runWithBoundedConcurrency(tasks, DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY);

  return {
    hookTts,
    explicitBodyTts,
    mechanismTts,
    trustTts,
    proofTts,
    ctaTts,
    sharedSpine: {
      ...(hook2 ? { hook2 } : {}),
      ...(hook3 ? { hook3 } : {}),
      ...(short2Body ? { short2Body } : {}),
      ...(short3Body ? { short3Body } : {}),
      ...(longChapters && longChapters.length > 0 ? { longChapters } : {}),
    },
    portrait,
  };
}

function buildViralPackSubmitCostReceipt(
  operationId: string,
  jobs: readonly ViralPackJobDescriptor[],
  anySucceeded: boolean,
): ZaiCostReceipt {
  const anyUncertain = jobs.some((j) => j.outcomeUncertain === true);
  if (anyUncertain && !anySucceeded) {
    const uncertainCount = jobs.filter((j) => j.outcomeUncertain === true).length;
    return buildZaiCostReceipt({
      operationId,
      role: 'charge',
      status: 'uncertain',
      actualSource: 'unknown',
      estimatedCents: Math.max(1, uncertainCount * 35),
      settledCents: null,
      note: 'One or more fal.ai POST requests ended in UNKNOWN_REMOTE_STATE; do not auto-resubmit.',
    });
  }
  if (!anySucceeded && !anyUncertain) {
    return buildZaiCostReceipt({
      operationId,
      role: 'none',
      status: 'settled',
      actualSource: 'refused',
      estimatedCents: 0,
      settledCents: 0,
      note: 'Pre-work refusal or zero queued jobs; 0 cents charged.',
    });
  }
  const queuedCount = jobs.filter((j) => j.status !== 'FAILED').length;
  return buildZaiCostReceipt({
    operationId,
    role: 'charge',
    status: anyUncertain ? 'uncertain' : 'computed',
    actualSource: anyUncertain ? 'unknown' : 'catalog_rate',
    estimatedCents: Math.max(1, queuedCount * 35),
    note: anyUncertain
      ? 'Partial pack queued with uncertain job(s); verify remote state before retry.'
      : 'Viral pack submitted to fal.ai queue.',
  });
}

async function submitBrollOnlyInWorkerRam(params: {
  readonly falKey: string;
  readonly maskedKey: string;
  readonly ownerId: string;
  readonly operationId: string;
  readonly resolved: ReturnType<typeof resolveViralPackInputs>;
  readonly request: SynthesizeByokFalMediaInput;
}): Promise<ViralPackSubmitResult> {
  const { falKey, maskedKey, ownerId, operationId, resolved, request } = params;
  const skippedSeg: ViralPackTtsSegmentResult = {
    ok: false,
    audioUrl: null,
    durationSec: 0,
    modelId: 'skipped_broll_only',
    usedFallbackModel: false,
    wordTimings: [],
  };
  if (request.skipCinemaBroll === true) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      operationId,
      costReceipt: buildZaiCostReceipt({
        operationId,
        role: 'none',
        status: 'settled',
        actualSource: 'refused',
        estimatedCents: 0,
        settledCents: 0,
        note: 'Invalid flag combination: brollOnly with skipCinemaBroll.',
      }),
      portraitUrl: null,
      portraitModel: null,
      ttsSegments: { hook: skippedSeg, body: skippedSeg, cta: skippedSeg },
      jobs: [],
      message: 'brollOnly=true cannot be combined with skipCinemaBroll=true.',
    };
  }
  const brollJobs = await runWithBoundedConcurrency(
    [
      () => submitBrollQueueJob({ jobKey: 'broll_1', falKey, ownerId, prompt: resolved.brollPrompt1 }),
      () => submitBrollQueueJob({ jobKey: 'broll_2', falKey, ownerId, prompt: resolved.brollPrompt2 }),
    ],
    DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY,
  );
  const anyBrollQueued = brollJobs.some((j) => j.status !== 'FAILED');
  return {
    status: anyBrollQueued ? 'VIRAL_PACK_QUEUED' : 'UPSTREAM_ERROR',
    maskedKey,
    operationId,
    costReceipt: buildViralPackSubmitCostReceipt(operationId, brollJobs, anyBrollQueued),
    portraitUrl: null,
    portraitModel: null,
    ttsSegments: { hook: skippedSeg, body: skippedSeg, cta: skippedSeg },
    jobs: brollJobs,
  };
}

function resolveReshootKolText(
  targetKey: ViralPackJobKey,
  resolved: ReturnType<typeof resolveViralPackInputs>,
  request: SynthesizeByokFalMediaInput,
): { readonly spokenText: string; readonly motionPrompt: string } {
  const textByKey: Partial<Record<ViralPackJobKey, string>> = {
    kol_cta: resolved.ctaText,
    kol_trust: request.trustText?.trim() || resolved.bodyText,
    kol_hook_2: request.hook2Text?.trim() || resolved.hookText,
    kol_hook_3: request.hook3Text?.trim() || resolved.hookText,
  };
  const motionByKey: Partial<Record<ViralPackJobKey, string>> = {
    kol_cta: KOL_CTA_MOTION_PROMPT,
    kol_trust: KOL_TRUST_MOTION_PROMPT,
  };
  return {
    spokenText: textByKey[targetKey] ?? resolved.hookText,
    motionPrompt: motionByKey[targetKey] ?? KOL_HOOK_MOTION_PROMPT,
  };
}

function buildReshootTtsSegments(
  targetKey: ViralPackJobKey,
  segTts: ViralPackTtsSegmentResult | null,
  skippedSeg: ViralPackTtsSegmentResult,
): ViralPackSubmitResult['ttsSegments'] {
  if (!segTts) return { hook: skippedSeg, body: skippedSeg, cta: skippedSeg };
  return {
    hook: targetKey === 'kol_hook' ? segTts : skippedSeg,
    ...(targetKey === 'kol_hook_2' ? { hook2: segTts } : {}),
    ...(targetKey === 'kol_hook_3' ? { hook3: segTts } : {}),
    body: skippedSeg,
    ...(targetKey === 'kol_trust' ? { trust: segTts } : {}),
    cta: targetKey === 'kol_cta' ? segTts : skippedSeg,
  };
}

async function submitSingleStemReshootInWorkerRam(params: {
  readonly targetKey: ViralPackJobKey;
  readonly falKey: string;
  readonly maskedKey: string;
  readonly ownerId: string;
  readonly operationId: string;
  readonly resolved: ReturnType<typeof resolveViralPackInputs>;
  readonly request: SynthesizeByokFalMediaInput;
  readonly continuityLock: ReturnType<typeof buildDefaultMuse2ContinuityLock>;
  readonly fetchImpl: typeof fetch;
}): Promise<ViralPackSubmitResult> {
  const { targetKey, falKey, maskedKey, ownerId, operationId, resolved, request, continuityLock, fetchImpl } =
    params;
  const skippedSeg: ViralPackTtsSegmentResult = {
    ok: false,
    audioUrl: null,
    durationSec: 0,
    modelId: 'skipped_partial_reshoot',
    usedFallbackModel: false,
    wordTimings: [],
  };
  let portraitOut: { readonly portraitUrl: string | null; readonly portraitModel: string | null } = {
    portraitUrl: null,
    portraitModel: null,
  };
  let reshootTts: ViralPackTtsSegmentResult | null = null;
  let singleJob: ViralPackJobDescriptor;

  if (targetKey === 'broll_1' || targetKey === 'broll_2') {
    const prompt = targetKey === 'broll_1' ? resolved.brollPrompt1 : resolved.brollPrompt2;
    singleJob = await submitBrollQueueJob({ jobKey: targetKey, falKey, ownerId, prompt });
  } else if (targetKey === 'foley') {
    singleJob = await submitFoleyQueueJob({
      falKey,
      ownerId,
      prompt: resolved.foleyPrompt,
      durationSec: 5,
      videoUrl: request.foleyVideoUrl,
    });
  } else if (targetKey === 'flf2v_bridge') {
    singleJob =
      request.flf2vFirstFrameUrl && request.uiProofFirstFrameUrl
        ? await submitFlf2vBridgeQueueJob({
            falKey,
            ownerId,
            firstFrameUrl: request.flf2vFirstFrameUrl,
            lastFrameUrl: request.uiProofFirstFrameUrl,
          })
        : {
            jobKey: 'flf2v_bridge',
            modelId: FAL_VEO31_FAST_FLF2V_MODEL,
            status: 'FAILED',
            error: 'MISSING_FLF2V_FRAMES: flf2vFirstFrameUrl and uiProofFirstFrameUrl are required.',
          };
  } else {
    const { spokenText, motionPrompt } = resolveReshootKolText(targetKey, resolved, request);
    const [segTts, resolvedPortrait] = await Promise.all([
      synthesizeSegmentTts({ falKey, ownerId, text: spokenText, speakerGender: resolved.speakerGender, fetchImpl }),
      resolveKolPortrait({
        fetchImpl,
        falKey,
        ownerId,
        providedUrl: request.kolPortraitUrl,
        prompt: resolved.kolPortraitPrompt,
      }),
    ]);
    portraitOut = resolvedPortrait;
    reshootTts = segTts;
    singleJob = await submitTalkingHeadQueueJob({
      jobKey: targetKey,
      falKey,
      ownerId,
      portraitUrl: resolvedPortrait.portraitUrl,
      tts: segTts,
      qualityTier: resolved.talkingHeadTier,
      kolEngine: request.kolEngine ?? 'muse_v2',
      spokenText,
      prompt: motionPrompt,
      continuityLock,
    });
  }

  const singleOk = singleJob.status !== 'FAILED';
  return {
    status: singleOk ? 'VIRAL_PACK_QUEUED' : 'UPSTREAM_ERROR',
    maskedKey,
    operationId,
    costReceipt: buildViralPackSubmitCostReceipt(operationId, [singleJob], singleOk),
    portraitUrl: portraitOut.portraitUrl,
    portraitModel: portraitOut.portraitModel,
    ttsSegments: buildReshootTtsSegments(targetKey, reshootTts, skippedSeg),
    jobs: [singleJob],
  };
}

export async function submitViralPackInWorkerRam(params: {
  readonly falKey: string;
  readonly maskedKey: string;
  readonly ownerId: string;
  readonly campaignId?: string;
  readonly brandName: string;
  readonly defaultVoiceoverText: string;
  readonly request: SynthesizeByokFalMediaInput;
  readonly fetchImpl: typeof fetch;
}): Promise<ViralPackSubmitResult> {
  const { falKey, maskedKey, ownerId, campaignId, brandName, defaultVoiceoverText, request, fetchImpl } =
    params;
  const operationId = `op_viral_pack_${campaignId ?? request.syncCampaignId ?? Date.now()}`;
  const continuityLock = buildDefaultMuse2ContinuityLock(
    campaignId ?? request.syncCampaignId ?? brandName,
  );
  const resolved = resolveViralPackInputs(brandName, defaultVoiceoverText, request, continuityLock);

  if (request.brollOnly === true) {
    return submitBrollOnlyInWorkerRam({ falKey, maskedKey, ownerId, operationId, resolved, request });
  }

  if (request.reshootOnlyJobKey) {
    return submitSingleStemReshootInWorkerRam({
      targetKey: request.reshootOnlyJobKey,
      falKey,
      maskedKey,
      ownerId,
      operationId,
      resolved,
      request,
      continuityLock,
      fetchImpl,
    });
  }

  const mechanismText = request.mechanismText?.trim() || undefined;
  const trustText = request.trustText?.trim() || undefined;
  const proofText = request.proofText?.trim() || undefined;

  const {
    hookTts,
    explicitBodyTts,
    mechanismTts,
    trustTts,
    proofTts,
    ctaTts,
    sharedSpine,
    portrait,
  } = await synthesizeInitialPackAssetsBounded({
    falKey,
    ownerId,
    fetchImpl,
    resolved,
    request,
    mechanismText,
    trustText,
    proofText,
  });

  const bodyTts = explicitBodyTts ?? mechanismTts ?? hookTts;
  const activeMidDurationSec =
    (mechanismTts ? mechanismTts.durationSec : bodyTts.durationSec) +
    (trustTts?.durationSec ?? 0) +
    (proofTts?.durationSec ?? 0);
  const foleyDurationSec = Math.min(
    30,
    Math.max(5, Math.round(hookTts.durationSec + activeMidDurationSec + ctaTts.durationSec)),
  );

  const jobs = await runWithBoundedConcurrency(
    buildViralPackJobTasks({
      falKey,
      ownerId,
      portraitUrl: portrait.portraitUrl,
      resolved,
      request,
      hookTts,
      trustTts,
      trustText,
      ctaTts,
      sharedSpine,
      foleyDurationSec,
      continuityLock,
    }),
    DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY,
  );

  const anySucceeded =
    [hookTts, bodyTts, mechanismTts, trustTts, proofTts, ctaTts].some((seg) => seg?.ok) ||
    hasSharedSpineTtsSuccess(sharedSpine) ||
    jobs.some((j) => j.status !== 'FAILED');

  return {
    status: anySucceeded ? 'VIRAL_PACK_QUEUED' : 'UPSTREAM_ERROR',
    maskedKey,
    operationId,
    costReceipt: buildViralPackSubmitCostReceipt(operationId, jobs, anySucceeded),
    portraitUrl: portrait.portraitUrl,
    portraitModel: portrait.portraitModel,
    ttsSegments: {
      hook: hookTts,
      ...(sharedSpine.hook2 ? { hook2: sharedSpine.hook2 } : {}),
      ...(sharedSpine.hook3 ? { hook3: sharedSpine.hook3 } : {}),
      body: bodyTts,
      ...(sharedSpine.short2Body ? { short2Body: sharedSpine.short2Body } : {}),
      ...(sharedSpine.short3Body ? { short3Body: sharedSpine.short3Body } : {}),
      ...(mechanismTts ? { mechanism: mechanismTts } : {}),
      ...(trustTts ? { trust: trustTts } : {}),
      ...(proofTts ? { proof: proofTts } : {}),
      cta: ctaTts,
      ...(sharedSpine.longChapters ? { longChapters: sharedSpine.longChapters } : {}),
    },
    jobs,
  };
}

async function maybeUpgradeFoleyToVideoSynced(params: {
  readonly jobs: readonly ViralPackJobDescriptor[];
  readonly falKey: string;
  readonly ownerId: string;
  readonly request: SynthesizeByokFalMediaInput;
}): Promise<{
  readonly finalJobs: ViralPackJobDescriptor[];
  readonly dispatchedFoleyUpgrade: ViralPackJobDescriptor | null;
}> {
  const finalJobs: ViralPackJobDescriptor[] = [...params.jobs];
  if (params.request.upgradeFoleyToVideoSynced !== true) {
    return { finalJobs, dispatchedFoleyUpgrade: null };
  }
  const completedBroll1 = finalJobs.find(
    (j) => j.jobKey === 'broll_1' && j.status === 'COMPLETED' && Boolean(j.mediaUrl),
  );
  const alreadyVideoSynced = finalJobs.some(
    (j) => j.jobKey === 'foley' && j.modelId === FAL_MMAUDIO_V2_MODEL,
  );
  if (!completedBroll1?.mediaUrl || alreadyVideoSynced) {
    return { finalJobs, dispatchedFoleyUpgrade: null };
  }
  const upgradedFoley = await submitFoleyQueueJob({
    falKey: params.falKey,
    ownerId: params.ownerId,
    prompt:
      params.request.foleyPrompt ??
      'Subtle tactile studio desk room tone and soft mechanical keyboard clicks synced to physical B-roll motion, quiet background foley',
    durationSec: 5,
    videoUrl: completedBroll1.mediaUrl,
  });
  const existingIdx = finalJobs.findIndex((j) => j.jobKey === 'foley');
  const preserveCompletedPhase1 =
    upgradedFoley.status === 'FAILED' && existingIdx >= 0 && finalJobs[existingIdx]?.status === 'COMPLETED';
  if (!preserveCompletedPhase1) {
    if (existingIdx >= 0) finalJobs[existingIdx] = upgradedFoley;
    else finalJobs.push(upgradedFoley);
  }
  return {
    finalJobs,
    dispatchedFoleyUpgrade: upgradedFoley.status !== 'FAILED' ? upgradedFoley : null,
  };
}

export async function pollViralPackInWorkerRam(params: {
  readonly falKey: string;
  readonly maskedKey: string;
  readonly ownerId: string;
  readonly request: SynthesizeByokFalMediaInput;
}): Promise<ViralPackPollResult> {
  const { falKey, maskedKey, ownerId, request } = params;
  const operationId = `op_viral_pack_${request.syncCampaignId ?? 'poll'}`;
  const pollJobs = request.pollJobs;
  if (!pollJobs || pollJobs.length === 0) {
    return {
      status: 'UPSTREAM_ERROR',
      maskedKey,
      operationId,
      costReceipt: buildZaiCostReceipt({
        operationId,
        role: 'observation',
        status: 'settled',
        actualSource: 'refused',
        estimatedCents: 0,
        settledCents: 0,
        note: 'pollJobs missing.',
      }),
      jobs: [],
      message: 'pollJobs is required for poll_viral_pack mode.',
    };
  }

  const jobs = await runWithBoundedConcurrency(
    pollJobs.map((job) => () => pollSingleViralPackJob({ falKey, ownerId, job })),
    DEFAULT_CF_WORKER_SUBREQUEST_CONCURRENCY,
  );

  const { finalJobs, dispatchedFoleyUpgrade } = await maybeUpgradeFoleyToVideoSynced({
    jobs,
    falKey,
    ownerId,
    request,
  });

  const anyPending = finalJobs.some((j) => j.status === 'PENDING');
  const anyCompleted = finalJobs.some((j) => j.status === 'COMPLETED');
  let status: ViralPackPollResult['status'] = 'UPSTREAM_ERROR';
  if (anyPending) {
    status = 'VIRAL_PACK_PENDING';
  } else if (anyCompleted) {
    status = 'VIRAL_PACK_COMPLETED';
  }

  return {
    status,
    maskedKey,
    operationId,
    costReceipt: dispatchedFoleyUpgrade
      ? buildViralPackSubmitCostReceipt(operationId, [dispatchedFoleyUpgrade], true)
      : buildZaiCostReceipt({
          operationId,
          role: 'observation',
          status: 'settled',
          actualSource: 'catalog_rate',
          estimatedCents: 0,
          settledCents: 0,
          note: 'Status poll observation; 0 additional BYOK charge.',
        }),
    jobs: finalJobs,
  };
}
