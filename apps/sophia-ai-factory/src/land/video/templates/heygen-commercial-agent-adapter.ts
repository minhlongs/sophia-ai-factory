/**
 * HeyGen v3 Commercial Video Agent (Hyperframes) Adapter with Curated UGC Fallback.
 * Routes via `POST /v3/video-agents` (`Hyperframes`) with `limit=50` modern tech UGC
 * casting, falling back to `createHeyGenVideo` (`heygen_v3_curated_ugc_portrait`) on
 * `VIDEO_AGENT_PLAN_UNSUPPORTED` or non-auth 4xx/404 degradation.
 * Layer: land/video/templates
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import type { HeyGenAgentError } from '@/tree/video/heygen-agent';
import {
  createHeyGenVideo,
  getCachedDefaultHeyGenLook,
  resolveDefaultHeyGenLook,
} from './heygen-helpers';

export type HeyGenCommercialVideoMode =
  | 'heygen_v3_video_agent_hyperframes'
  | 'heygen_v3_curated_ugc_portrait';

export interface CreateHeyGenCommercialVideoParams {
  readonly apiKey: string;
  readonly userId?: string;
  readonly productName: string;
  readonly productDomain: string;
  readonly script: string;
  readonly proofBullets?: readonly string[];
  readonly pricingSignal?: string;
  readonly vanityCoupon?: string | null;
  readonly assetUrls?: readonly string[];
  readonly locale?: 'en' | 'vi';
  readonly avatarId?: string;
  readonly voiceId?: string;
  readonly audioUrl?: string;
  readonly preferHyperframesAgent?: boolean;
  readonly aspectRatio?: '9:16' | '16:9';
  readonly callbackUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface HeyGenCommercialVideoResult {
  readonly videoId: string;
  readonly mode: HeyGenCommercialVideoMode;
  readonly avatarId?: string;
  readonly previewImageUrl?: string;
  readonly styleId?: string;
  readonly fallbackReason?: string;
}

interface ResolvedCastingContext {
  readonly avatarId?: string;
  readonly voiceId?: string;
  readonly previewImageUrl?: string;
}

function extractSpokenHook(script: string, productName: string): string {
  const normalized = script.replace(/\s+/g, ' ').trim();
  if (!normalized) return `Meet ${productName}.`;
  const candidate = normalized.match(/^[^.!?\n]+[.!?]?/)?.[0]?.trim() || normalized;
  return candidate.length <= 240 ? candidate : `${candidate.slice(0, 237).trimEnd()}...`;
}

function deriveProofBulletsFromScript(script: string): string[] {
  return script
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12)
    .slice(1, 5);
}

function shouldFallbackFromVideoAgent(error: HeyGenAgentError): boolean {
  if (error.code === 'VIDEO_AGENT_PLAN_UNSUPPORTED') return true;
  if (error.code !== 'HEYGEN_HTTP_ERROR') return false;
  const status = error.status ?? 0;
  return status >= 400 && status < 500 && status !== 401 && status !== 429;
}

async function resolveCommercialCasting(
  params: CreateHeyGenCommercialVideoParams,
  aspectRatio: '9:16' | '16:9',
): Promise<ResolvedCastingContext> {
  const pinnedAvatarId = params.avatarId?.trim();
  const pinnedVoiceId = params.voiceId?.trim();
  const look = pinnedAvatarId
    ? null
    : (getCachedDefaultHeyGenLook(aspectRatio) ??
      (await resolveDefaultHeyGenLook(params.apiKey, aspectRatio)));
  return {
    avatarId: pinnedAvatarId || look?.avatarId,
    voiceId: pinnedVoiceId || look?.voiceId,
    previewImageUrl: look?.previewImageUrl,
  };
}

async function trySubmitHyperframesVideoAgent(
  params: CreateHeyGenCommercialVideoParams,
  casting: ResolvedCastingContext,
  aspectRatio: '9:16' | '16:9',
): Promise<{ result?: HeyGenCommercialVideoResult; fallbackReason?: string }> {
  const {
    compileHeyGenHyperframesPrompt,
    listHeyGenVideoAgentStyles,
    submitHeyGenVideoAgentJob,
  } = await import('@/tree/video/heygen-agent');
  const proofBullets = params.proofBullets?.length
    ? params.proofBullets
    : deriveProofBulletsFromScript(params.script);
  const prompt = compileHeyGenHyperframesPrompt({
    productName: params.productName,
    productDomain: params.productDomain,
    spokenHook: extractSpokenHook(params.script, params.productName),
    proofBullets,
    pricingSignal: params.pricingSignal,
    vanityCoupon: params.vanityCoupon,
    locale: params.locale ?? 'en',
  });
  const styleId = await listHeyGenVideoAgentStyles({
    apiKey: params.apiKey,
    userId: params.userId,
    fetchImpl: params.fetchImpl,
  });
  const submission = await submitHeyGenVideoAgentJob({
    apiKey: params.apiKey,
    userId: params.userId,
    prompt,
    avatarId: casting.avatarId,
    voiceId: casting.voiceId,
    styleId,
    orientation: aspectRatio === '9:16' ? 'portrait' : 'landscape',
    assetUrls: params.assetUrls,
    callbackUrl: params.callbackUrl,
    fetchImpl: params.fetchImpl,
  });
  if (submission.ok) {
    return {
      result: {
        videoId: submission.value.videoId,
        mode: 'heygen_v3_video_agent_hyperframes',
        ...(casting.avatarId ? { avatarId: casting.avatarId } : {}),
        ...(casting.previewImageUrl ? { previewImageUrl: casting.previewImageUrl } : {}),
        ...(styleId ? { styleId } : {}),
      },
    };
  }
  if (!shouldFallbackFromVideoAgent(submission.error)) {
    throw new Error(`${submission.error.code}: ${submission.error.message}`);
  }
  logger.warn('[HeyGenCommercialAdapter] Video Agent unavailable — falling back to curated UGC portrait', {
    code: submission.error.code,
    status: submission.error.status,
    aspectRatio,
  });
  return { fallbackReason: submission.error.code };
}

/** Submits a HeyGen v3 commercial video via Hyperframes Video Agent with curated UGC fallback. */
export async function createHeyGenCommercialVideoWithAgentFallback(
  params: CreateHeyGenCommercialVideoParams,
): Promise<HeyGenCommercialVideoResult> {
  const safeCallbackUrl = params.callbackUrl?.trim() ? assertSafePublicHttpsUrl(params.callbackUrl).toString() : undefined;
  const aspectRatio = params.aspectRatio ?? '9:16';
  const casting = await resolveCommercialCasting(params, aspectRatio);
  let fallbackReason: string | undefined;
  if (params.preferHyperframesAgent !== false) {
    const attempt = await trySubmitHyperframesVideoAgent({ ...params, callbackUrl: safeCallbackUrl }, casting, aspectRatio);
    if (attempt.result) return attempt.result;
    fallbackReason = attempt.fallbackReason;
  }
  const created = await createHeyGenVideo({
    script: params.script,
    title: params.productName,
    apiKey: params.apiKey,
    userId: params.userId,
    avatarId: casting.avatarId,
    voiceId: casting.voiceId,
    audioUrl: params.audioUrl,
    callbackUrl: safeCallbackUrl,
    aspectRatio,
  });
  return {
    videoId: created.videoId,
    mode: 'heygen_v3_curated_ugc_portrait',
    ...(casting.avatarId ? { avatarId: casting.avatarId } : {}),
    ...(casting.previewImageUrl ? { previewImageUrl: casting.previewImageUrl } : {}),
    ...(fallbackReason ? { fallbackReason } : {}),
  };
}
