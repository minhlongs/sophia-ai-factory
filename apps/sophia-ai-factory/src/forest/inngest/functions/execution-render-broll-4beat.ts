/**
 * Sun Tzu 5-Beat B-Roll & Motion Pro Single-KOL Continuity Helpers.
 *
 * Produces structured viral beats at 0 bytes on Sophia R2:
 *  - `standard_4beat` (default, <= $0.45/video BYOK): 2 flux/schnell editorial stills
 *    + 2 pixel-sharp stateless HMAC-signed Edge PNG cards via `/api/render/card`.
 *  - `motion_pro_i2v` (5 crisp beats, ~21-25s total): locks 1 canonical creator portrait
 *    (`kolIngredientUrl`) across ALL animated beats via Google Flow Ingredients Veo 3.1
 *    with failover to Chinese HD Cinema Router (Hailuo-02 Pro / Seedance Pro / Vidu Ref2V),
 *    injects real harvested SaaS `<video>` demos when available, and dynamically sizes CTA hold (3.5s–10s) to cover narration.
 *
 * Layer: forest (Inngest worker helper)
 * @module forest/inngest/functions/execution-render-broll-4beat
 */

import { FalImageProvider } from '@/seed/ai/providers/fal-image-provider';
import { getPlatformConfig } from '@/seed/db/platform-config-repo';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import {
  resolvePublicAppOrigin,
  signRenderCardUrl,
} from '@/seed/security/render-card-signature';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import { resolveOptionalProVideoByokBundle } from '@/tree/byok/pro-video-provider-catalog';
import { captureLiveSaasScrollingMp4 } from '@/tree/video/cloud-nle-byok';
import {
  MODERN_TECH_UGC_PORTRAIT_PROMPT,
  RECOMMENDED_DEAI_FLUX_MODEL,
  ULTRA_LOW_BUDGET_FLUX_MODEL,
} from '@/tree/video/commercial-spine';
import { generateFluxUltraRawImage } from '@/tree/video/flagship-2026-radar';
import {
  planSunTzu4BeatBroll,
  type SunTzuBrollMode,
  type SunTzuVisualBeat,
} from '@/tree/video/render/suntzu-4beat-broll-planner';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import { fetchZeroKeyLiveSaasScreenshotUrl } from '@/land/factory/url-to-revenue/zero-key-ui-screenshot';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import { submitFalSlideshowBrollJob } from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';
import {
  VEO31_FAST_I2V_MODEL,
  VEO31_MIN_BUDGET_CENTS,
  submitCardFallbackBeat,
  submitContinuityAnimatedBeatJob,
  type MotionProBeatJob,
} from './execution-render-broll-cinema-submitter';
import { synthesizeOptionalMmaudioFoleyTrack } from './execution-render-foley-enrichment';

export { VEO31_FAST_I2V_MODEL, VEO31_MIN_BUDGET_CENTS, type MotionProBeatJob };

export interface SunTzuBrollDispatchMetadata {
  productName?: string;
  productUrl?: string;
  niche?: 'saas_global' | 'crypto_global' | 'ecommerce_vn';
  vanityCoupon?: string | null;
  trackedUrl?: string;
  proofCard?: ScriptProofCard | null;
  disclosureText?: string;
  locale?: 'en' | 'vi';
  brollMode?: SunTzuBrollMode;
  aspectRatio?: '9:16' | '16:9';
  creatorAvatarUrl?: string;
  veo31NativeDialogue?: boolean;
  heygenMode?: 'avatar_iv' | 'hyperframes_agent';
  talkingHeadMode?: 'auto_heygen' | 'fal_3key_economy';
  enableMmaudioFoley?: boolean;
  userId?: string;
}

export interface ResolvedSunTzuBeatAsset {
  beat: SunTzuVisualBeat;
  url: string;
}

const LIVE_SCROLL_CAPTURE_TIMEOUT_MS = 25_000;

export async function resolveWorkspaceBrollMode(
  tenantId: string,
  explicitMode?: SunTzuBrollMode,
): Promise<SunTzuBrollMode> {
  if (explicitMode === 'motion_pro_i2v' || explicitMode === 'standard_4beat') {
    return explicitMode;
  }
  const saved = await getPlatformConfig(`suntzu_broll_mode:${tenantId}`).catch(() => null);
  return saved === 'standard_4beat' ? 'standard_4beat' : 'motion_pro_i2v';
}

interface FluxBeatImageContext {
  falApiKey: string;
  tenantId: string;
  useFluxUltraPrimary: boolean;
  aspectRatio: '9:16' | '16:9';
}

async function tryGenerateFluxUltraPrimary(
  prompt: string,
  ctx: FluxBeatImageContext,
): Promise<{ assetRef: string } | null> {
  if (!ctx.useFluxUltraPrimary) return null;
  try {
    const ultra = await generateFluxUltraRawImage({
      apiKey: ctx.falApiKey,
      prompt,
      aspectRatio: ctx.aspectRatio,
      userId: ctx.tenantId,
    });
    if (ultra.ok && isSafePublicHttpsUrl(ultra.value.imageUrl)) {
      return { assetRef: ultra.value.imageUrl };
    }
    if (!ultra.ok) {
      logger.warn('executionRenderBroll: Flux 1.1 Pro Ultra Raw failed, falling back to Flux Dev', {
        code: ultra.error.code,
        error: ultra.error.message,
      });
    }
  } catch (err) {
    logger.warn('executionRenderBroll: Flux 1.1 Pro Ultra Raw threw, falling back to Flux Dev', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return null;
}

async function generateImageWithFluxFallback(
  primaryProvider: FalImageProvider,
  fallbackProvider: FalImageProvider | null,
  prompt: string,
  ctx: FluxBeatImageContext,
): Promise<{ assetRef: string }> {
  const ultraResult = await tryGenerateFluxUltraPrimary(prompt, ctx);
  if (ultraResult) return ultraResult;
  try {
    return await primaryProvider.generate({ prompt, aspectRatio: ctx.aspectRatio });
  } catch (err) {
    if (!fallbackProvider) throw err;
    logger.warn('executionRenderBroll: Flux Dev image generation failed, falling back to Flux Schnell', {
      error: err instanceof Error ? err.message : String(err),
    });
    return fallbackProvider.generate({ prompt, aspectRatio: ctx.aspectRatio });
  }
}

async function resolveLockedKolIngredientUrl(
  brollMode: SunTzuBrollMode,
  creatorAvatarUrl: string | undefined,
  imageProvider: FalImageProvider,
  fallbackProvider: FalImageProvider | null,
  imageCtx: FluxBeatImageContext,
  veo31NativeDialogue?: boolean,
): Promise<string | undefined> {
  if (brollMode !== 'motion_pro_i2v') return undefined;
  const trimmedAvatar = creatorAvatarUrl?.trim();
  if (trimmedAvatar && isSafePublicHttpsUrl(trimmedAvatar)) {
    return trimmedAvatar;
  }
  // Silent B-Roll beats strictly forbid faces; never burn a paid Flux portrait
  // unless Veo 3.1 native spoken dialogue is explicitly enabled.
  if (veo31NativeDialogue !== true) {
    return undefined;
  }
  try {
    const generated = await generateImageWithFluxFallback(
      imageProvider,
      fallbackProvider,
      MODERN_TECH_UGC_PORTRAIT_PROMPT,
      imageCtx,
    );
    return isSafePublicHttpsUrl(generated.assetRef) ? generated.assetRef : undefined;
  } catch {
    return undefined;
  }
}

async function tryCaptureLiveSaasScrollDemoUrl(params: {
  brollMode: SunTzuBrollMode;
  tenantId: string;
  userId?: string;
  productUrl?: string;
  existingDemoUrls?: readonly string[];
}): Promise<string | null> {
  if (params.brollMode !== 'motion_pro_i2v') return null;
  const hasHarvestedDemo = Boolean(
    params.existingDemoUrls?.some((u) => isSafePublicHttpsUrl(u)),
  );
  if (hasHarvestedDemo) return null;
  const trimmedProductUrl = params.productUrl?.trim();
  if (!trimmedProductUrl || !isSafePublicHttpsUrl(trimmedProductUrl)) return null;
  const cleanUserId = params.userId?.trim();
  if (!cleanUserId) return null;

  try {
    const bundle = await resolveOptionalProVideoByokBundle({
      userId: cleanUserId,
      tenantId: params.tenantId,
    });
    if (!bundle.liveScrollCapture) return null;
    const captured = await captureLiveSaasScrollingMp4({
      provider: bundle.liveScrollCapture.provider,
      apiKey: bundle.liveScrollCapture.apiKey,
      productUrl: trimmedProductUrl,
      durationSec: 6,
      userId: cleanUserId,
      timeoutMs: LIVE_SCROLL_CAPTURE_TIMEOUT_MS,
    });
    if (captured.ok && isSafePublicHttpsUrl(captured.value.videoUrl)) {
      return captured.value.videoUrl;
    }
    if (!captured.ok) {
      logger.warn('executionRenderBroll: optional live SaaS scroll capture failed, falling back to macro B-Roll', {
        provider: bundle.liveScrollCapture.provider,
        code: captured.error.code,
      });
    }
  } catch (err) {
    logger.warn('executionRenderBroll: optional live SaaS scroll capture threw, falling back to macro B-Roll', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
  return null;
}

async function resolveBeatAssetUrl(
  beat: SunTzuVisualBeat,
  imageProvider: FalImageProvider,
  fallbackProvider: FalImageProvider | null,
  publicOrigin: string | null,
  imageCtx: FluxBeatImageContext,
): Promise<string | null> {
  if (beat.kind === 'demo_video' && beat.directVideoUrl && isSafePublicHttpsUrl(beat.directVideoUrl)) {
    return beat.directVideoUrl;
  }
  if (beat.realUiImageUrl && isSafePublicHttpsUrl(beat.realUiImageUrl)) {
    return beat.realUiImageUrl;
  }
  if (beat.kind === 'data_card' && beat.cardFields && publicOrigin) {
    const signedUrl = await signRenderCardUrl(publicOrigin, beat.cardFields);
    if (signedUrl) return signedUrl;
  }
  // Silent B-Roll beats (generateAudio: false) NEVER receive the speaker's portrait (`kolIngredientUrl`).
  // Each animated beat gets its own dedicated non-face documentary visual from `beat.prompt`.
  const generated = await generateImageWithFluxFallback(
    imageProvider,
    fallbackProvider,
    beat.prompt,
    imageCtx,
  );
  return isSafePublicHttpsUrl(generated.assetRef) ? generated.assetRef : null;
}

function collectResolvedBeats(
  beats: SunTzuVisualBeat[],
  settled: PromiseSettledResult<string | null>[],
): { resolvedBeats: ResolvedSunTzuBeatAsset[]; firstError: string } {
  const resolvedBeats: ResolvedSunTzuBeatAsset[] = [];
  let firstError = '';
  for (let i = 0; i < settled.length; i += 1) {
    const res = settled[i];
    if (res.status === 'fulfilled' && res.value) {
      resolvedBeats.push({ beat: beats[i], url: res.value });
    } else if (res.status === 'rejected' && !firstError) {
      const msg = res.reason instanceof Error ? res.reason.message : String(res.reason);
      firstError = msg.slice(0, 160);
    }
  }
  return { resolvedBeats, firstError };
}

async function harvestMissingLiveScreenshotUrl(
  dispatchMeta?: SunTzuBrollDispatchMetadata,
): Promise<string | null> {
  if (dispatchMeta?.proofCard?.liveScreenshotUrl?.trim()) return null;
  const rawProductUrl = dispatchMeta?.productUrl?.trim();
  if (!rawProductUrl || !isSafePublicHttpsUrl(rawProductUrl)) return null;
  const harvested = await fetchZeroKeyLiveSaasScreenshotUrl({
    productUrl: rawProductUrl,
    viewport: dispatchMeta?.aspectRatio === '16:9' ? 'desktop_16x9' : 'mobile_9x16',
    timeoutMs: 10_000,
  }).catch(() => null);
  return harvested && isSafePublicHttpsUrl(harvested) ? harvested : null;
}

function buildEnrichedProofCard(
  dispatchMeta: SunTzuBrollDispatchMetadata | undefined,
  liveScrollDemoUrl: string | null,
  workerLiveScreenshotUrl: string | null,
): ScriptProofCard | null | undefined {
  if (!liveScrollDemoUrl && !workerLiveScreenshotUrl) {
    return dispatchMeta?.proofCard;
  }
  const existing = dispatchMeta?.proofCard;
  const existingFeatures = existing?.featureImageUrls ?? [];
  return {
    ...(existing ?? {}),
    title: existing?.title ?? dispatchMeta?.productName ?? 'Partner SaaS',
    proofBullets: existing?.proofBullets ?? [],
    ...(liveScrollDemoUrl
      ? { demoVideoUrls: [liveScrollDemoUrl, ...(existing?.demoVideoUrls ?? [])] }
      : {}),
    ...(workerLiveScreenshotUrl
      ? {
          liveScreenshotUrl: workerLiveScreenshotUrl,
          featureImageUrls: [
            workerLiveScreenshotUrl,
            ...existingFeatures.filter((url) => url.trim() !== workerLiveScreenshotUrl),
          ],
        }
      : {}),
  };
}

function resolveSafeCreatorAvatarUrl(
  kolIngredientUrl: string | undefined,
  dispatchAvatarUrl: string | undefined,
): string | undefined {
  if (kolIngredientUrl) return kolIngredientUrl;
  const trimmed = dispatchAvatarUrl?.trim();
  return trimmed && isSafePublicHttpsUrl(trimmed) ? trimmed : undefined;
}

export async function prepareSunTzu4BeatAssets(params: {
  tenantId: string;
  runId: string;
  scriptBody: string;
  falApiKey: string;
  brollMode: SunTzuBrollMode;
  maxRenderCostCents?: number;
  userId?: string;
  dispatchMeta?: SunTzuBrollDispatchMetadata;
}): Promise<
  | { ok: true; resolvedBeats: ResolvedSunTzuBeatAsset[]; kolIngredientUrl?: string }
  | { ok: false; reason: string }
> {
  const aspectRatio: '9:16' | '16:9' = params.dispatchMeta?.aspectRatio === '16:9' ? '16:9' : '9:16';
  const useFluxDev =
    params.brollMode === 'motion_pro_i2v' &&
    (params.maxRenderCostCents ?? 250) >= VEO31_MIN_BUDGET_CENTS;
  const imageCtx: FluxBeatImageContext = {
    falApiKey: params.falApiKey,
    tenantId: params.tenantId,
    useFluxUltraPrimary: useFluxDev,
    aspectRatio,
  };
  const imageProvider = new FalImageProvider({
    apiKey: params.falApiKey,
    model: useFluxDev ? RECOMMENDED_DEAI_FLUX_MODEL : ULTRA_LOW_BUDGET_FLUX_MODEL,
    baseUrl: 'https://fal.run/',
    keyRef: params.tenantId,
  });
  const fallbackImageProvider = useFluxDev
    ? new FalImageProvider({
        apiKey: params.falApiKey,
        model: ULTRA_LOW_BUDGET_FLUX_MODEL,
        baseUrl: 'https://fal.run/',
        keyRef: params.tenantId,
      })
    : null;

  const [kolIngredientUrl, liveScrollDemoUrl, workerLiveScreenshotUrl] = await Promise.all([
    resolveLockedKolIngredientUrl(
      params.brollMode,
      params.dispatchMeta?.creatorAvatarUrl,
      imageProvider,
      fallbackImageProvider,
      imageCtx,
      params.dispatchMeta?.veo31NativeDialogue === true,
    ),
    tryCaptureLiveSaasScrollDemoUrl({
      brollMode: params.brollMode,
      tenantId: params.tenantId,
      userId: params.userId ?? params.dispatchMeta?.userId,
      productUrl: params.dispatchMeta?.productUrl,
      existingDemoUrls: params.dispatchMeta?.proofCard?.demoVideoUrls,
    }),
    harvestMissingLiveScreenshotUrl(params.dispatchMeta),
  ]);

  const enrichedProofCard = buildEnrichedProofCard(
    params.dispatchMeta,
    liveScrollDemoUrl,
    workerLiveScreenshotUrl,
  );
  const resolvedCreatorAvatarUrl = resolveSafeCreatorAvatarUrl(
    kolIngredientUrl,
    params.dispatchMeta?.creatorAvatarUrl,
  );

  const plan = planSunTzu4BeatBroll({
    runId: params.runId,
    scriptBody: params.scriptBody,
    ...params.dispatchMeta,
    ...(enrichedProofCard !== undefined ? { proofCard: enrichedProofCard } : {}),
    creatorAvatarUrl: resolvedCreatorAvatarUrl,
    brollMode: params.brollMode,
    aspectRatio,
  });

  const publicOrigin = resolvePublicAppOrigin();
  const settled = await Promise.allSettled(
    plan.beats.map((beat) =>
      resolveBeatAssetUrl(beat, imageProvider, fallbackImageProvider, publicOrigin, imageCtx),
    ),
  );
  const { resolvedBeats, firstError } = collectResolvedBeats(plan.beats, settled);
  if (resolvedBeats.length < 2) {
    return {
      ok: false,
      reason: firstError
        ? `AUTO_BROLL_IMAGE_GENERATION_FAILED: ${firstError}`
        : 'AUTO_BROLL_IMAGE_GENERATION_FAILED',
    };
  }
  return { ok: true, resolvedBeats, ...(kolIngredientUrl ? { kolIngredientUrl } : {}) };
}

/**
 * Submits all Motion Pro beats in parallel without blocking:
 *  - Harvested or live-captured SaaS `<video>` demo beats: completed immediately (0s wait)
 *  - Animated non-face macro beats: Veo 3.1 Ingredients -> CN HD Cinema Router -> Veo 3.1 Fast I2V -> Wan 2.2
 *    using each beat's dedicated non-face visual (`url`), never the silent speaker portrait
 *  - Optional Veo 3.1 native spoken dialogue (`veo31NativeDialogue: true`, `generate_audio: true`)
 *  - Legacy card beats (when present): single-visual-track `fal-ai/ffmpeg-api/compose` MP4 dynamically sized 3.5s–10s for CTA
 */
export async function submitMotionProBeatJobs(params: {
  resolvedBeats: ResolvedSunTzuBeatAsset[];
  brollDurationSec: number;
  falApiKey: string;
  runId?: string;
  maxRenderCostCents?: number;
  userId?: string;
  kolIngredientUrl?: string;
  veo31NativeDialogue?: boolean;
  productName?: string;
  locale?: 'en' | 'vi';
  aspectRatio?: '9:16' | '16:9';
}): Promise<MotionProBeatJob[]> {
  const avgBeatDurationSec = Math.max(
    2.5,
    Math.round((params.brollDurationSec / Math.max(1, params.resolvedBeats.length)) * 10) / 10,
  );
  const useVeo31 = (params.maxRenderCostCents ?? VEO31_MIN_BUDGET_CENTS) >= VEO31_MIN_BUDGET_CENTS;
  const priorDurationSec = params.resolvedBeats
    .slice(0, Math.max(0, params.resolvedBeats.length - 1))
    .reduce((sum, { beat }) => {
      const target = beat.targetDurationSec ?? Math.min(avgBeatDurationSec, 4);
      if (beat.kind === 'demo_video') return sum + target;
      if (beat.animateInMotionPro) return sum + Math.max(target, 4);
      return sum + Math.min(target, 4);
    }, 0);

  return Promise.all(
    params.resolvedBeats.map(({ beat, url }, index) => {
      const isFinalBeat = index === params.resolvedBeats.length - 1;
      const targetDurationSec = beat.targetDurationSec ?? Math.min(avgBeatDurationSec, 4);
      if (beat.kind === 'demo_video') {
        return Promise.resolve<MotionProBeatJob>({
          index,
          imageUrl: url,
          durationSec: targetDurationSec,
          kind: 'completed',
          videoUrl: url,
        });
      }
      if (beat.animateInMotionPro) {
        return submitContinuityAnimatedBeatJob({
          index,
          beat,
          beatImageUrl: url,
          ...(params.kolIngredientUrl ? { kolIngredientUrl: params.kolIngredientUrl } : {}),
          ...(params.veo31NativeDialogue ? { veo31NativeDialogue: true } : {}),
          ...(params.productName ? { productName: params.productName } : {}),
          ...(params.locale ? { locale: params.locale } : {}),
          ...(params.aspectRatio ? { aspectRatio: params.aspectRatio } : {}),
          durationSec: targetDurationSec,
          falApiKey: params.falApiKey,
          runId: params.runId ?? 'suntzu-broll',
          userId: params.userId,
          useVeo31,
        });
      }
      const cardDurationSec =
        isFinalBeat || beat.role === 'cta_coupon_card'
          ? Math.max(
              3.5,
              Math.min(10, Math.ceil((params.brollDurationSec - priorDurationSec + 0.4) * 10) / 10),
            )
          : Math.min(targetDurationSec, 4);
      return submitCardFallbackBeat(
        index,
        url,
        cardDurationSec,
        params.falApiKey,
      );
    }),
  );
}

/**
 * Fast single-call `standard_4beat` slideshow B-Roll submitter (<= $0.45/video BYOK).
 */
export async function generateAndSubmitSunTzu4BeatBroll(params: {
  tenantId: string;
  runId: string;
  scriptBody: string;
  falApiKey: string;
  brollDurationSec: number;
  voiceoverUrl?: string;
  dispatchMeta?: SunTzuBrollDispatchMetadata;
}): Promise<
  | {
      kind: 'completed';
      outputVideoUrl: string;
      brollMode: SunTzuBrollMode;
      foleyAudioUrl?: string;
      foleyMixDb?: number;
    }
  | {
      kind: 'queued';
      statusUrl: string;
      responseUrl: string;
      brollMode: SunTzuBrollMode;
      foleyAudioUrl?: string;
      foleyMixDb?: number;
    }
  | { kind: 'failed'; reason: string }
> {
  const brollMode = await resolveWorkspaceBrollMode(
    params.tenantId,
    params.dispatchMeta?.brollMode,
  );
  const [prepared, foleyTrack] = await Promise.all([
    prepareSunTzu4BeatAssets({
      tenantId: params.tenantId,
      runId: params.runId,
      scriptBody: params.scriptBody,
      falApiKey: params.falApiKey,
      brollMode,
      dispatchMeta: params.dispatchMeta,
    }),
    params.dispatchMeta?.enableMmaudioFoley === true
      ? synthesizeOptionalMmaudioFoleyTrack({
          falApiKey: params.falApiKey,
          durationSec: Math.min(30, params.brollDurationSec),
          niche: params.dispatchMeta.niche,
          userId: params.dispatchMeta.userId,
        })
      : Promise.resolve(null),
  ]);
  if (!prepared.ok) {
    return { kind: 'failed', reason: prepared.reason };
  }

  const foleyFields = foleyTrack
    ? { foleyAudioUrl: foleyTrack.audioUrl, foleyMixDb: foleyTrack.recommendedMixDb }
    : {};
  const outcome = await submitFalSlideshowBrollJob({
    imageUrls: prepared.resolvedBeats.map((b) => b.url),
    beatWeights: prepared.resolvedBeats.map((b) => b.beat.spokenTextWeight ?? 1),
    apiKey: params.falApiKey,
    durationSec: params.brollDurationSec,
    ...(params.voiceoverUrl ? { audioUrl: params.voiceoverUrl } : {}),
    tenantId: params.tenantId,
  });
  if (outcome.kind === 'completed') {
    return { kind: 'completed', outputVideoUrl: outcome.outputVideoUrl, brollMode, ...foleyFields };
  }
  if (outcome.kind === 'queued') {
    return {
      kind: 'queued',
      statusUrl: outcome.statusUrl,
      responseUrl: outcome.responseUrl,
      brollMode,
      ...foleyFields,
    };
  }
  return { kind: 'failed', reason: outcome.reason };
}
