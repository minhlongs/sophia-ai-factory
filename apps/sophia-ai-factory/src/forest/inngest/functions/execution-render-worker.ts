/**
 * Execution Render Worker — turns a `render_queued` run into verified media.
 *
 * Flow: pre-side-effect re-verification → single provider submit (bound to the
 * run via provider_job_id) → sleep/poll loop → guarded media download →
 * tenant-scoped R2 store → SHA-256 checksum from the stored bytes →
 * `recordVerifiedArtifact` (run → `rendered`).
 *
 * Idempotency: submit binds exactly one provider job id; replays poll the
 * bound job; artifact insert is ON CONFLICT DO NOTHING; run transitions are
 * CAS. Submit-then-crash before binding can theoretically double-submit (the
 * provider API offers no idempotency key); the window is one step with no
 * other awaits, and duplicates converge on the first recorded job id.
 *
 * Layer: forest (durable job)
 * @module forest/inngest/functions/execution-render-worker
 */

import { inngest } from '@/seed/inngest/client';
import type { DurableStepAdapter } from '@/seed/workflows/durable-workflow-types';
import { getD1 } from '@/seed/db/client';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import {
  isGlobalVideoLocale,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { parseMp3DurationSeconds } from '@/seed/audio/mp3-duration';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  assertSafePublicHttpsUrl,
  isSafePublicHttpsUrl,
} from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import { getHeyGenKey } from '@/tree/credentials/get-provider-key';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import { getCampaignApprovalById } from '@/tree/affiliate/approval/campaign-approval-repo';
import {
  claimRenderSubmissionAttempt,
  computeTtsReserveCents,
  getExecutionRun,
  recordRenderSubmission,
  recordVerifiedArtifact,
  transitionRun,
  type ExecutionRunRecord,
} from '@/tree/affiliate/execution';
import { verifyRenderReady, type RenderReadyErrorCode } from '@/tree/affiliate/execution/render-verify';
import { recordROI } from '@/tree/roi/tracker';
import { extractHybridARollScript } from '@/tree/video/render/hybrid-aroll-extractor';
import { sanitizeCommercialNarrationAndCta } from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
import { resolveFastAdaptivePollSleep } from '@/tree/video/flagship-2026-radar';
import { isAllowedFalMediaUrl } from '@/tree/video/realism';
import { getPersonaById } from '@/land/personas';
import {
  COMMERCIAL_SMARTPHONE_FPS,
  pollFalComposeStatusOnce,
  submitFalAutoSubtitleJob,
  submitFalComposeJob,
  submitFalMergeVideosJob,
} from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';
import { resolveDefaultHeyGenLook } from '@/land/video/templates/heygen-helpers';
import {
  generateAndSubmitSunTzu4BeatBroll,
  resolveWorkspaceBrollMode,
  type SunTzuBrollDispatchMetadata,
} from './execution-render-broll-4beat';
import {
  estimateAdaptiveBrollDurationSec,
  shouldSkipCloudAutoSubtitle,
} from './execution-render-subtitle-guard';
import { runDurableMotionPro4BeatBroll } from './execution-render-broll-motion-steps';
import { tryRunShotstackCloudNleFinisher } from './execution-render-shotstack-finisher';
import {
  resolveOrSynthesizePortraitUrl,
  runFalTalkingHeadARollFallback,
} from './execution-render-fal-talking-head';
import {
  downloadVerifiedFalBytes,
  heyGenRenderAdapter,
  type RenderAdapter,
} from '@/land/video/render/render-adapter';
import {
  resolveRenderAssetHttpsUrl,
  uploadRenderAssetToVideoBucket,
} from '@/land/video/storage/r2-render-asset-url';
import {
  isOperatorR2FallbackEnabled,
  verifyExternalMediaUrlZeroCogs,
} from '@/land/video/storage/byok-media-staging';
import { storeVerifiedMedia } from '@/land/video/storage/verified-media-store';

const MAX_POLLS = 40;
const POLL_SLEEP = '45s';
const MAX_FAL_POLLS = 44;
const HYBRID_RENDER_MODE = 'TIER_1_5_HYBRID_20_80';
const HYBRID_COST_GUARD_THRESHOLD_CENTS = 45;

type LoadResult =
  | {
      ok: true;
      scriptBody: string;
      approvalId: string;
      campaignId: string;
      existingJobId: string | null;
      isHybridMode: boolean;
      needsAutoBroll: boolean;
      useFalTalkingHead: boolean;
      maxRenderCostCents: number;
      aspectRatio?: '9:16' | '16:9';
      personaId?: string;
      userId?: string;
      arollDurationSec?: number;
      arollAudioUrl?: string;
      creatorAvatarUrl?: string;
      locale?: 'en' | 'vi';
      videoLanguage?: GlobalVideoLocale;
      speakerGender?: 'male' | 'female';
    }
  | {
      ok: false;
      code:
        | RenderReadyErrorCode
        | 'BAD_EVENT'
        | 'RUN_NOT_FOUND'
        | 'DB_UNAVAILABLE'
        | 'HYBRID_COMPOSER_PREREQUISITE_MISSING'
        | 'HYBRID_AROLL_AUDIO_REQUIRED';
      message: string;
      state?: string;
    };

interface RunRenderExtras {
  voiceoverR2Key: string | null;
  voiceoverAudioUrl: string | null;
  brollR2Key: string | null;
  arollVoiceoverR2Key: string | null;
  arollVoiceoverAudioUrl: string | null;
  renderMode: string | null;
}

interface DispatchRenderExtras {
  userId: string | null;
  renderMode: string | null;
  brollScreenR2Key: string | null;
  voiceoverR2Key: string | null;
  voiceoverAudioUrl: string | null;
  arollVoiceoverR2Key: string | null;
  arollVoiceoverAudioUrl: string | null;
  brollDurationSec: number | null;
  arollDurationSec: number | null;
  scriptBody: string | null;
  videoLanguage?: GlobalVideoLocale;
  speakerGender?: 'male' | 'female';
  brollMeta?: SunTzuBrollDispatchMetadata;
}

export interface ResolvedHybridContext {
  isHybridMode: boolean;
  isExplicitHybrid: boolean;
  userId: string | null;
  brollScreenR2Key: string | null;
  voiceoverR2Key: string | null;
  voiceoverAudioUrl: string | null;
  arollVoiceoverR2Key: string | null;
  arollVoiceoverAudioUrl: string | null;
  brollDurationSec: number | null;
  arollDurationSec: number | null;
  scriptBody: string | null;
  videoLanguage?: GlobalVideoLocale;
  speakerGender?: 'male' | 'female';
  brollMeta?: SunTzuBrollDispatchMetadata;
}

async function resolveByokKey(userId: string, tenantId?: string): Promise<string | null> {
  const cleanUserId = userId.trim();
  if (!cleanUserId) return null;
  try {
    const legacy = await getHeyGenKey({ userId: cleanUserId, fallbackToPlatform: false });
    if (legacy?.key?.trim()) {
      return legacy.key.trim();
    }
  } catch {
    // Fall through to canonical user_api_keys BYOK store
  }
  const owners = tenantId && tenantId.trim() && tenantId.trim() !== cleanUserId
    ? [cleanUserId, tenantId.trim()]
    : [cleanUserId];
  for (const owner of owners) {
    try {
      const result = await lookupUserApiKey(owner, 'heygen', tenantId);
      if (result.status === 'FOUND' && result.key.trim()) {
        return result.key.trim();
      }
    } catch {
      // Try next candidate owner
    }
  }
  return null;
}

async function resolveFalByokKey(userId: string | null, tenantId: string): Promise<string | null> {
  const cleanUserId = userId?.trim();
  if (!cleanUserId) return null;
  try {
    const result = await lookupUserApiKey(cleanUserId, 'fal-ai', tenantId);
    if (result.status === 'FOUND' && result.key.trim()) {
      return result.key.trim();
    }
    return null;
  } catch {
    return null;
  }
}

function readOptionalTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function readOptionalPositiveNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

const EMPTY_RUN_RENDER_EXTRAS: RunRenderExtras = {
  voiceoverR2Key: null,
  voiceoverAudioUrl: null,
  brollR2Key: null,
  arollVoiceoverR2Key: null,
  arollVoiceoverAudioUrl: null,
  renderMode: null,
};

async function loadRunRenderExtras(
  db: D1Database,
  tenantId: string,
  runId: string,
): Promise<RunRenderExtras> {
  try {
    const row = await db
      .prepare(
        `SELECT voiceover_r2_key, voiceover_audio_url, broll_r2_key,
                aroll_voiceover_r2_key, aroll_voiceover_audio_url, render_mode
           FROM affiliate_execution_runs
          WHERE tenant_id = ? AND id = ?
          LIMIT 1`,
      )
      .bind(tenantId, runId)
      .first<{
        voiceover_r2_key?: string | null;
        voiceover_audio_url?: string | null;
        broll_r2_key?: string | null;
        aroll_voiceover_r2_key?: string | null;
        aroll_voiceover_audio_url?: string | null;
        render_mode?: string | null;
      }>();
    return {
      voiceoverR2Key: readOptionalTrimmedString(row?.voiceover_r2_key),
      voiceoverAudioUrl: readOptionalTrimmedString(row?.voiceover_audio_url),
      brollR2Key: readOptionalTrimmedString(row?.broll_r2_key),
      arollVoiceoverR2Key: readOptionalTrimmedString(row?.aroll_voiceover_r2_key),
      arollVoiceoverAudioUrl: readOptionalTrimmedString(row?.aroll_voiceover_audio_url),
      renderMode: readOptionalTrimmedString(row?.render_mode),
    };
  } catch {
    try {
      const legacyRow = await db
        .prepare(
          `SELECT voiceover_r2_key, voiceover_audio_url, render_mode
             FROM affiliate_execution_runs
            WHERE tenant_id = ? AND id = ?
            LIMIT 1`,
        )
        .bind(tenantId, runId)
        .first<{
          voiceover_r2_key?: string | null;
          voiceover_audio_url?: string | null;
          render_mode?: string | null;
        }>();
      return {
        ...EMPTY_RUN_RENDER_EXTRAS,
        voiceoverR2Key: readOptionalTrimmedString(legacyRow?.voiceover_r2_key),
        voiceoverAudioUrl: readOptionalTrimmedString(legacyRow?.voiceover_audio_url),
        renderMode: readOptionalTrimmedString(legacyRow?.render_mode),
      };
    } catch {
      return { ...EMPTY_RUN_RENDER_EXTRAS };
    }
  }
}

const EMPTY_DISPATCH_RENDER_EXTRAS: DispatchRenderExtras = {
  userId: null,
  renderMode: null,
  brollScreenR2Key: null,
  voiceoverR2Key: null,
  voiceoverAudioUrl: null,
  arollVoiceoverR2Key: null,
  arollVoiceoverAudioUrl: null,
  brollDurationSec: null,
  arollDurationSec: null,
  scriptBody: null,
};

function parseDispatchBrollMeta(
  parsed: Record<string, unknown>,
  payloadParsed: Record<string, unknown> | null,
): SunTzuBrollDispatchMetadata {
  const rawNiche = readOptionalTrimmedString(parsed.niche);
  const niche =
    rawNiche === 'saas_global' || rawNiche === 'crypto_global' || rawNiche === 'ecommerce_vn'
      ? rawNiche
      : undefined;
  const rawLocale = readOptionalTrimmedString(parsed.locale);
  const locale = rawLocale === 'vi' || rawLocale === 'en' ? rawLocale : undefined;
  const rawBrollMode = readOptionalTrimmedString(parsed.brollMode);
  const brollMode =
    rawBrollMode === 'motion_pro_i2v' || rawBrollMode === 'standard_4beat'
      ? rawBrollMode
      : undefined;
  const rawHeygenMode = readOptionalTrimmedString(parsed.heygenMode);
  const heygenMode =
    rawHeygenMode === 'hyperframes_agent' || rawHeygenMode === 'avatar_iv'
      ? rawHeygenMode
      : undefined;
  const rawTalkingHeadMode = readOptionalTrimmedString(parsed.talkingHeadMode);
  const talkingHeadMode =
    rawTalkingHeadMode === 'fal_3key_economy' || rawTalkingHeadMode === 'auto_heygen'
      ? rawTalkingHeadMode
      : undefined;
  const rawAspectRatio =
    readOptionalTrimmedString(parsed.aspectRatio) ??
    readOptionalTrimmedString(payloadParsed?.aspectRatio);
  const aspectRatio =
    rawAspectRatio === '16:9' || rawAspectRatio === '9:16' ? rawAspectRatio : undefined;
  return {
    productName: readOptionalTrimmedString(parsed.productName) ?? undefined,
    productUrl: readOptionalTrimmedString(parsed.productUrl) ?? undefined,
    niche,
    vanityCoupon: readOptionalTrimmedString(parsed.vanityCoupon),
    trackedUrl: readOptionalTrimmedString(parsed.trackedUrl) ?? undefined,
    proofCard: (parsed.proofCard as ScriptProofCard | null | undefined) ?? undefined,
    disclosureText: readOptionalTrimmedString(payloadParsed?.disclosureText) ?? undefined,
    locale,
    brollMode,
    ...(aspectRatio ? { aspectRatio } : {}),
    ...(heygenMode ? { heygenMode } : {}),
    ...(talkingHeadMode ? { talkingHeadMode } : {}),
    ...(parsed.enableMmaudioFoley === true ? { enableMmaudioFoley: true } : {}),
    ...(parsed.veo31NativeDialogue === true ? { veo31NativeDialogue: true } : {}),
  };
}

async function loadDispatchRenderExtras(
  db: D1Database,
  tenantId: string,
  approvalId: string | null,
): Promise<DispatchRenderExtras> {
  if (!approvalId) {
    return { ...EMPTY_DISPATCH_RENDER_EXTRAS };
  }
  const approval = await getCampaignApprovalById(db, tenantId, approvalId);
  if (!approval?.dispatchJson) {
    return { ...EMPTY_DISPATCH_RENDER_EXTRAS };
  }
  try {
    const parsed = JSON.parse(approval.dispatchJson) as Record<string, unknown>;
    const payloadParsed = approval.payloadJson
      ? (JSON.parse(approval.payloadJson) as Record<string, unknown>)
      : null;
    const rawVideoLanguage = readOptionalTrimmedString(parsed.videoLanguage);
    const videoLanguage = isGlobalVideoLocale(rawVideoLanguage) ? rawVideoLanguage : undefined;
    const rawSpeakerGender = readOptionalTrimmedString(parsed.speakerGender);
    const speakerGender =
      rawSpeakerGender === 'male' || rawSpeakerGender === 'female'
        ? rawSpeakerGender
        : undefined;
    return {
      userId: readOptionalTrimmedString(parsed.userId),
      renderMode: readOptionalTrimmedString(parsed.renderMode),
      brollScreenR2Key:
        readOptionalTrimmedString(parsed.brollScreenR2Key) ??
        readOptionalTrimmedString(parsed.brollAssetUrl) ??
        readOptionalTrimmedString(parsed.brollUrl),
      voiceoverR2Key: readOptionalTrimmedString(parsed.voiceoverR2Key),
      voiceoverAudioUrl: readOptionalTrimmedString(parsed.voiceoverAudioUrl),
      arollVoiceoverR2Key: readOptionalTrimmedString(parsed.arollVoiceoverR2Key),
      arollVoiceoverAudioUrl: readOptionalTrimmedString(parsed.arollVoiceoverAudioUrl),
      brollDurationSec: readOptionalPositiveNumber(parsed.brollDurationSec),
      arollDurationSec: readOptionalPositiveNumber(parsed.arollDurationSec),
      scriptBody: readOptionalTrimmedString(payloadParsed?.scriptBody),
      ...(videoLanguage ? { videoLanguage } : {}),
      ...(speakerGender ? { speakerGender } : {}),
      brollMeta: parseDispatchBrollMeta(parsed, payloadParsed),
    };
  } catch {
    return { ...EMPTY_DISPATCH_RENDER_EXTRAS };
  }
}

async function resolveHybridContext(
  db: D1Database,
  tenantId: string,
  run: ExecutionRunRecord,
): Promise<ResolvedHybridContext> {
  const [runExtras, dispatchExtras] = await Promise.all([
    loadRunRenderExtras(db, tenantId, run.id),
    loadDispatchRenderExtras(db, tenantId, run.approvalId),
  ]);
  const isExplicitHybrid =
    runExtras.renderMode === HYBRID_RENDER_MODE || dispatchExtras.renderMode === HYBRID_RENDER_MODE;
  const isHybridMode =
    isExplicitHybrid ||
    dispatchExtras.brollMeta?.talkingHeadMode === 'fal_3key_economy' ||
    run.reservedCostCents <= HYBRID_COST_GUARD_THRESHOLD_CENTS;
  return {
    isHybridMode,
    isExplicitHybrid,
    userId: dispatchExtras.userId,
    brollScreenR2Key: runExtras.brollR2Key ?? dispatchExtras.brollScreenR2Key,
    voiceoverR2Key: runExtras.voiceoverR2Key ?? dispatchExtras.voiceoverR2Key,
    voiceoverAudioUrl: runExtras.voiceoverAudioUrl ?? dispatchExtras.voiceoverAudioUrl,
    arollVoiceoverR2Key: runExtras.arollVoiceoverR2Key ?? dispatchExtras.arollVoiceoverR2Key,
    arollVoiceoverAudioUrl: runExtras.arollVoiceoverAudioUrl ?? dispatchExtras.arollVoiceoverAudioUrl,
    brollDurationSec: dispatchExtras.brollDurationSec,
    arollDurationSec: dispatchExtras.arollDurationSec,
    scriptBody: dispatchExtras.scriptBody,
    ...(dispatchExtras.videoLanguage ? { videoLanguage: dispatchExtras.videoLanguage } : {}),
    ...(dispatchExtras.speakerGender ? { speakerGender: dispatchExtras.speakerGender } : {}),
    brollMeta: dispatchExtras.brollMeta,
  };
}

async function verifyHybridPrerequisites(
  tenantId: string,
  ctx: ResolvedHybridContext,
): Promise<{ ok: true; falApiKey: string; brollScreenR2Key: string | null } | { ok: false; message: string }> {
  const falApiKey = await resolveFalByokKey(ctx.userId, tenantId);
  if (!falApiKey) {
    return {
      ok: false,
      message:
        'Hybrid 12s/48s render requires a BYOK fal.ai API key before calling HeyGen (refusing full 60s fallback)',
    };
  }
  return { ok: true, falApiKey, brollScreenR2Key: ctx.brollScreenR2Key };
}

async function verifyHybridComposePrerequisites(
  tenantId: string,
  ctx: ResolvedHybridContext,
): Promise<{ ok: true; falApiKey: string; brollScreenR2Key: string } | { ok: false; message: string }> {
  const base = await verifyHybridPrerequisites(tenantId, ctx);
  if (!base.ok) return base;
  if (!base.brollScreenR2Key) {
    return {
      ok: false,
      message:
        'Hybrid 12s/48s render requires a B-Roll screen asset before calling HeyGen (refusing full 60s fallback)',
    };
  }
  return { ok: true, falApiKey: base.falApiKey, brollScreenR2Key: base.brollScreenR2Key };
}

async function resolveVoiceoverAudioUrl(
  tenantId: string,
  ctx: Pick<ResolvedHybridContext, 'voiceoverAudioUrl' | 'voiceoverR2Key'>,
): Promise<string | undefined> {
  if (ctx.voiceoverR2Key) {
    return resolveRenderAssetHttpsUrl({
      r2Key: ctx.voiceoverR2Key,
      tenantId,
    });
  }
  if (ctx.voiceoverAudioUrl && ctx.voiceoverAudioUrl.startsWith('https://')) {
    return ctx.voiceoverAudioUrl;
  }
  return undefined;
}

async function resolveHybridARollAudioUrl(
  tenantId: string,
  ctx: Pick<
    ResolvedHybridContext,
    | 'isExplicitHybrid'
    | 'arollVoiceoverAudioUrl'
    | 'arollVoiceoverR2Key'
    | 'voiceoverAudioUrl'
    | 'voiceoverR2Key'
  >,
): Promise<string | undefined> {
  if (ctx.arollVoiceoverR2Key) {
    return resolveRenderAssetHttpsUrl({
      r2Key: ctx.arollVoiceoverR2Key,
      tenantId,
    });
  }
  if (ctx.arollVoiceoverAudioUrl && ctx.arollVoiceoverAudioUrl.startsWith('https://')) {
    return ctx.arollVoiceoverAudioUrl;
  }
  if (!ctx.isExplicitHybrid) {
    return resolveVoiceoverAudioUrl(tenantId, ctx);
  }
  return undefined;
}

function hasHybridARollAudioSource(
  ctx: Pick<
    ResolvedHybridContext,
    | 'isExplicitHybrid'
    | 'arollVoiceoverAudioUrl'
    | 'arollVoiceoverR2Key'
    | 'voiceoverAudioUrl'
    | 'voiceoverR2Key'
  >,
): boolean {
  if (
    ctx.arollVoiceoverR2Key ||
    (ctx.arollVoiceoverAudioUrl && ctx.arollVoiceoverAudioUrl.startsWith('https://'))
  ) {
    return true;
  }
  if (!ctx.isExplicitHybrid) {
    return Boolean(
      ctx.voiceoverR2Key ||
        (ctx.voiceoverAudioUrl && ctx.voiceoverAudioUrl.startsWith('https://')),
    );
  }
  return false;
}

async function recordRenderRoiCost(params: {
  tenantId: string;
  runId: string;
  campaignId: string;
  costCents: number;
  channel?: string | null;
}): Promise<boolean> {
  const trimmedCampaignId = params.campaignId.trim();
  try {
    await recordROI({
      workspaceId: params.tenantId,
      entityType: trimmedCampaignId ? 'campaign' : 'asset',
      entityId: trimmedCampaignId || params.runId,
      revenueCents: 0,
      costCents: Math.max(0, Math.round(params.costCents)),
      channel: params.channel?.trim() || undefined,
      recordedAt: Date.now(),
      idempotencyKey: `render_${params.runId}`,
    });
    return true;
  } catch (err) {
    logger.warn('executionRenderWorker: ROI render cost write failed', {
      runId: params.runId,
      campaignId: params.campaignId,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

async function failRun(
  db: D1Database,
  tenantId: string,
  runId: string,
  reason: string,
  options: { preservePreRenderTtsLiability?: boolean } = {},
): Promise<void> {
  let actualCostCents: number | undefined;
  if (options.preservePreRenderTtsLiability) {
    const current = await getExecutionRun(db, tenantId, runId);
    if (current && current.providerJobId === null && current.actualCostCents === null) {
      const ttsCost = computeTtsReserveCents(current.reservedCostCents);
      if (ttsCost > 0) actualCostCents = ttsCost;
    }
  }
  const res = await transitionRun(db, tenantId, runId, 'render_queued', 'failed', {
    failureReason: reason,
    ...(actualCostCents !== undefined ? { actualCostCents } : {}),
  });
  if (!res.ok) {
    logger.warn('executionRenderWorker: could not record run failure', {
      runId,
      reason,
      error: String(res.error),
    });
    return;
  }
  if (actualCostCents !== undefined && actualCostCents > 0) {
    await recordRenderRoiCost({
      tenantId,
      runId,
      campaignId: res.value.campaignId,
      costCents: actualCostCents,
      channel: res.value.channelId,
    });
  }
}

async function validateHybridLoadPreconditions(
  db: D1Database,
  tenantId: string,
  hybridCtx: ResolvedHybridContext,
  personaId?: string,
): Promise<Extract<LoadResult, { ok: false }> | null> {
  if (!hybridCtx.isHybridMode) return null;
  const prereq = await verifyHybridPrerequisites(tenantId, hybridCtx);
  if (!prereq.ok) {
    return {
      ok: false,
      code: 'HYBRID_COMPOSER_PREREQUISITE_MISSING',
      message: prereq.message,
    };
  }
  const personaParams = await resolveSubmitPersonaParams(db, tenantId, personaId);
  if (personaParams?.strictCustomAvatar && !hasHybridARollAudioSource(hybridCtx)) {
    return {
      ok: false,
      code: 'HYBRID_AROLL_AUDIO_REQUIRED',
      message:
        'Hybrid production mode requires ElevenLabs A-Roll voiceover audio before calling HeyGen',
    };
  }
  return null;
}

async function resolvePortraitARollStrategy(params: {
  adapter: RenderAdapter;
  runId: string;
  apiKey: string;
  usedFallbackProvider: boolean;
  preferFalTalkingHead: boolean;
  canUseFalTalkingHead: boolean;
  personaId?: string;
  aspectRatio?: '9:16' | '16:9' | '1:1';
}): Promise<{ useFalTalkingHead: boolean; creatorAvatarUrl?: string }> {
  if (params.usedFallbackProvider || (params.preferFalTalkingHead && params.canUseFalTalkingHead)) {
    return { useFalTalkingHead: true };
  }
  const shouldCheckPortraitLook =
    params.adapter === heyGenRenderAdapter &&
    params.canUseFalTalkingHead &&
    !params.personaId &&
    (params.aspectRatio ?? '9:16') === '9:16';
  if (!shouldCheckPortraitLook) {
    return { useFalTalkingHead: false };
  }
  const portraitLook = await resolveDefaultHeyGenLook(params.apiKey, '9:16');
  if (!portraitLook) {
    logger.info(
      'executionRenderWorker: HeyGen returned 0 verified 9:16 portrait looks — routing A-Roll to FAL full-bleed 9:16 talking-head engine',
      { runId: params.runId },
    );
    return { useFalTalkingHead: true };
  }
  const preview = portraitLook.previewImageUrl;
  return {
    useFalTalkingHead: false,
    ...(preview && isSafePublicHttpsUrl(preview) ? { creatorAvatarUrl: preview } : {}),
  };
}

function buildRenderKeyResolvers(
  tenantId: string,
  preferFalTalkingHead: boolean,
  canUseFalTalkingHead: boolean,
): {
  resolveApiKey: (uid: string) => Promise<string | null>;
  resolveFallbackApiKey?: (uid: string) => Promise<string | null>;
} {
  if (preferFalTalkingHead && canUseFalTalkingHead) {
    return { resolveApiKey: (uid) => resolveFalByokKey(uid, tenantId) };
  }
  return {
    resolveApiKey: (uid) => resolveByokKey(uid, tenantId),
    ...(canUseFalTalkingHead
      ? { resolveFallbackApiKey: (uid: string) => resolveFalByokKey(uid, tenantId) }
      : {}),
  };
}

async function loadAndVerify(
  tenantId: string,
  runId: string,
  adapter: RenderAdapter,
): Promise<LoadResult> {
  if (!tenantId || !runId) {
    return { ok: false, code: 'BAD_EVENT', message: 'tenantId and runId required' };
  }
  const db = await getD1();
  if (!db) return { ok: false, code: 'DB_UNAVAILABLE', message: 'Database not available' };
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) return { ok: false, code: 'RUN_NOT_FOUND', message: `Run ${runId} not found` };
  if (run.state !== 'render_queued') {
    return {
      ok: false,
      code: 'RUN_NOT_RENDER_QUEUED',
      message: `Run is ${run.state}`,
      state: run.state,
    };
  }
  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  const preferFalTalkingHead = hybridCtx.brollMeta?.talkingHeadMode === 'fal_3key_economy';
  const canUseFalTalkingHead =
    hybridCtx.isHybridMode && hasHybridARollAudioSource(hybridCtx);
  if (preferFalTalkingHead && !canUseFalTalkingHead) {
    return {
      ok: false,
      code: 'HYBRID_AROLL_AUDIO_REQUIRED',
      message:
        '3-Key fal.ai talking-head mode requires ElevenLabs A-Roll voiceover audio (refusing HeyGen fallback)',
    };
  }
  const ready = await verifyRenderReady({
    db,
    tenantId,
    run,
    ...buildRenderKeyResolvers(tenantId, preferFalTalkingHead, canUseFalTalkingHead),
  });
  if (!ready.ok) {
    return { ok: false, code: ready.code, message: ready.message };
  }
  const hybridFailure = await validateHybridLoadPreconditions(db, tenantId, hybridCtx, ready.personaId);
  if (hybridFailure) return hybridFailure;

  const { useFalTalkingHead, creatorAvatarUrl } = await resolvePortraitARollStrategy({
    adapter,
    runId,
    apiKey: ready.apiKey,
    usedFallbackProvider: Boolean(ready.usedFallbackProvider),
    preferFalTalkingHead,
    canUseFalTalkingHead,
    personaId: ready.personaId,
    aspectRatio: ready.aspectRatio,
  });

  const arollAudioUrl = useFalTalkingHead
    ? await resolveHybridARollAudioUrl(tenantId, hybridCtx)
    : undefined;
  return buildVerifiedLoadResult({
    run,
    ready,
    hybridCtx,
    useFalTalkingHead,
    arollAudioUrl,
    creatorAvatarUrl,
  });
}

function buildVerifiedLoadResult(params: {
  run: ExecutionRunRecord;
  ready: {
    scriptBody: string;
    approvalId: string;
    maxRenderCostCents?: number;
    personaId?: string;
    aspectRatio?: '9:16' | '16:9' | '1:1';
  };
  hybridCtx: ResolvedHybridContext;
  useFalTalkingHead: boolean;
  arollAudioUrl?: string;
  creatorAvatarUrl?: string;
}): Extract<LoadResult, { ok: true }> {
  const { run, ready, hybridCtx, useFalTalkingHead, arollAudioUrl, creatorAvatarUrl } = params;
  const resolvedAspectRatio: '9:16' | '16:9' | undefined =
    ready.aspectRatio === '16:9' || hybridCtx.brollMeta?.aspectRatio === '16:9'
      ? '16:9'
      : ready.aspectRatio === '9:16' || hybridCtx.brollMeta?.aspectRatio === '9:16'
        ? '9:16'
        : undefined;
  // Secrets never leave the step: only non-secret context is returned.
  return {
    ok: true,
    scriptBody: ready.scriptBody,
    approvalId: ready.approvalId,
    campaignId: run.campaignId,
    existingJobId: run.providerJobId,
    isHybridMode: hybridCtx.isHybridMode,
    needsAutoBroll: hybridCtx.isHybridMode && !hybridCtx.brollScreenR2Key,
    useFalTalkingHead,
    maxRenderCostCents: ready.maxRenderCostCents ?? 250,
    ...(resolvedAspectRatio ? { aspectRatio: resolvedAspectRatio } : {}),
    ...(ready.personaId ? { personaId: ready.personaId } : {}),
    ...(hybridCtx.userId ? { userId: hybridCtx.userId } : {}),
    ...(hybridCtx.arollDurationSec ? { arollDurationSec: hybridCtx.arollDurationSec } : {}),
    ...(arollAudioUrl ? { arollAudioUrl } : {}),
    ...(creatorAvatarUrl ? { creatorAvatarUrl } : {}),
    ...(hybridCtx.brollMeta?.locale ? { locale: hybridCtx.brollMeta.locale } : {}),
    ...(hybridCtx.videoLanguage ? { videoLanguage: hybridCtx.videoLanguage } : {}),
    ...(hybridCtx.speakerGender ? { speakerGender: hybridCtx.speakerGender } : {}),
  };
}

async function recordPreconditionFailure(
  verified: Extract<LoadResult, { ok: false }>,
  tenantId: string,
  runId: string,
): Promise<{ status: 'BLOCKED' | 'FAILED'; reason: string }> {
  const recordable =
    verified.code !== 'BAD_EVENT' &&
    verified.code !== 'RUN_NOT_FOUND' &&
    verified.code !== 'RUN_NOT_RENDER_QUEUED' &&
    verified.code !== 'DB_UNAVAILABLE' &&
    tenantId &&
    runId;
  if (verified.code === 'KILL_SWITCH_ACTIVE' && tenantId && runId) {
    const db = await getD1();
    if (db) {
      const res = await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', {
        failureReason: verified.message,
      });
      if (!res.ok) {
        logger.warn('executionRenderWorker: could not record run block', { runId });
      }
    }
    return { status: 'BLOCKED', reason: verified.code };
  }
  if (recordable) {
    const db = await getD1();
    if (db) {
      await failRun(db, tenantId, runId, `${verified.code}: ${verified.message}`, {
        preservePreRenderTtsLiability: true,
      });
    }
  }
  return { status: 'FAILED', reason: verified.code };
}

async function recordTerminalAndThrow(
  db: D1Database,
  tenantId: string,
  runId: string,
  code: string,
  message: string,
): Promise<never> {
  if (code === 'KILL_SWITCH_ACTIVE') {
    const res = await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', {
      failureReason: message,
    });
    if (!res.ok) logger.warn('executionRenderWorker: could not record run block', { runId });
    throw new Error(`RENDER_BLOCKED: ${message}`);
  }
  await failRun(db, tenantId, runId, `${code}: ${message}`, {
    preservePreRenderTtsLiability: true,
  });
  throw new Error(`${code}: ${message}`);
}

type SubmitStepResult =
  | { kind: 'submitted'; providerJobId: string; replayed: boolean }
  | { kind: 'blocked_uncertain'; reason: 'UNCERTAIN_OUTCOME' };

async function resolveSubmitPersonaParams(
  db: NonNullable<Awaited<ReturnType<typeof getD1>>>,
  tenantId: string,
  personaId?: string | null,
): Promise<{ personaId: string; avatarId?: string; strictCustomAvatar: boolean } | undefined> {
  if (!personaId) return undefined;
  const persona = await getPersonaById(db, tenantId, personaId);
  return {
    personaId,
    avatarId: persona?.heygenAvatarLookId ?? undefined,
    strictCustomAvatar: persona ? persona.productionMode : true,
  };
}

async function assertHybridPrerequisitesOrThrow(
  db: NonNullable<Awaited<ReturnType<typeof getD1>>>,
  tenantId: string,
  run: ExecutionRunRecord,
) {
  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  if (!hybridCtx.isHybridMode) return hybridCtx;
  const prereq = await verifyHybridComposePrerequisites(tenantId, hybridCtx);
  if (!prereq.ok) {
    throw await recordTerminalAndThrow(
      db,
      tenantId,
      run.id,
      'HYBRID_COMPOSER_PREREQUISITE_MISSING',
      prereq.message,
    );
  }
  return hybridCtx;
}

function sanitizeSpokenTtsScript(
  rawScript: string,
  hybridCtx: ResolvedHybridContext,
): string {
  const sanitized = sanitizeCommercialNarrationAndCta({
    rawScript,
    productName: hybridCtx.brollMeta?.productName ?? 'Partner SaaS',
    vanityCoupon: hybridCtx.brollMeta?.vanityCoupon ?? null,
    locale: hybridCtx.brollMeta?.locale === 'vi' ? 'vi' : 'en',
  });
  return sanitized.spokenScript || rawScript;
}

async function resolveSubmitAudioAndScript(params: {
  db: NonNullable<Awaited<ReturnType<typeof getD1>>>;
  tenantId: string;
  runId: string;
  scriptBody: string;
  hybridCtx: ResolvedHybridContext;
  strictCustomAvatar?: boolean;
}): Promise<{ audioUrl?: string; submitScriptBody: string }> {
  const { db, tenantId, runId, scriptBody, hybridCtx, strictCustomAvatar } = params;
  if (!hybridCtx.isHybridMode) {
    return {
      audioUrl: await resolveVoiceoverAudioUrl(tenantId, hybridCtx),
      submitScriptBody: sanitizeSpokenTtsScript(scriptBody, hybridCtx),
    };
  }
  const audioUrl = await resolveHybridARollAudioUrl(tenantId, hybridCtx);
  if (strictCustomAvatar && !audioUrl) {
    throw await recordTerminalAndThrow(
      db,
      tenantId,
      runId,
      'HYBRID_AROLL_AUDIO_REQUIRED',
      'Hybrid production mode requires ElevenLabs A-Roll voiceover audio before calling HeyGen',
    );
  }
  const extracted = extractHybridARollScript(scriptBody);
  const rawHook = extracted.hookSegment || extracted.aRollScript;
  return {
    audioUrl,
    submitScriptBody: sanitizeSpokenTtsScript(rawHook, hybridCtx),
  };
}

function buildHyperframesSubmitExtras(
  brollMeta?: SunTzuBrollDispatchMetadata,
): Partial<Parameters<RenderAdapter['submit']>[0]> | undefined {
  if (brollMeta?.heygenMode !== 'hyperframes_agent') return undefined;
  const assetUrls = [
    brollMeta.proofCard?.liveScreenshotUrl,
    ...(brollMeta.proofCard?.featureImageUrls ?? []),
    brollMeta.proofCard?.ogImageUrl,
  ].filter((u): u is string => typeof u === 'string' && isSafePublicHttpsUrl(u));
  let productDomain: string | undefined;
  if (brollMeta.productUrl) {
    try {
      productDomain = new URL(brollMeta.productUrl).hostname.replace(/^www\./i, '');
    } catch {
      productDomain = undefined;
    }
  }
  return {
    preferHyperframesAgent: true,
    ...(brollMeta.productName ? { productName: brollMeta.productName } : {}),
    ...(productDomain ? { productDomain } : {}),
    ...(brollMeta.proofCard?.proofBullets?.length
      ? { proofBullets: brollMeta.proofCard.proofBullets }
      : {}),
    ...(brollMeta.proofCard?.pricingTier ? { pricingSignal: brollMeta.proofCard.pricingTier } : {}),
    ...(brollMeta.vanityCoupon !== undefined ? { vanityCoupon: brollMeta.vanityCoupon } : {}),
    ...(assetUrls.length > 0 ? { assetUrls } : {}),
    ...(brollMeta.locale ? { locale: brollMeta.locale } : {}),
  };
}

function isDeterministicSubmitRejection(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.startsWith('PERSONA_AVATAR_MISSING') ||
    msg.startsWith('HEYGEN_AUDIO_URL_INVALID') ||
    /^HeyGen createVideo 4\d\d\b/.test(msg)
  );
}

async function submitWithDeterministicErrorCapture(
  db: NonNullable<Awaited<ReturnType<typeof getD1>>>,
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  input: Parameters<RenderAdapter['submit']>[0],
): Promise<{ providerJobId: string }> {
  try {
    return await adapter.submit(input);
  } catch (err) {
    if (isDeterministicSubmitRejection(err)) {
      const msg = err instanceof Error ? err.message : String(err);
      throw await recordTerminalAndThrow(db, tenantId, runId, 'PROVIDER_SUBMIT_REJECTED', msg);
    }
    throw err;
  }
}

async function submitRenderStep(
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  existingJobId: string | null,
): Promise<SubmitStepResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run || run.state !== 'render_queued') {
    throw new Error(`RUN_NOT_RENDER_QUEUED: ${run?.state ?? 'missing'}`);
  }
  const boundJobId = run.providerJobId ?? existingJobId;
  if (boundJobId) {
    return { kind: 'submitted', providerJobId: boundJobId, replayed: true };
  }
  const ready = await verifyRenderReady({
    db,
    tenantId,
    run,
    resolveApiKey: (uid) => resolveByokKey(uid, tenantId),
  });
  if (!ready.ok) {
    throw await recordTerminalAndThrow(db, tenantId, runId, ready.code, ready.message);
  }

  const hybridCtx = await assertHybridPrerequisitesOrThrow(db, tenantId, run);
  const personaParams = await resolveSubmitPersonaParams(db, tenantId, ready.personaId);
  const { audioUrl, submitScriptBody } = await resolveSubmitAudioAndScript({
    db,
    tenantId,
    runId,
    scriptBody: ready.scriptBody,
    hybridCtx,
    strictCustomAvatar: personaParams?.strictCustomAvatar,
  });

  const claimed = await claimRenderSubmissionAttempt(db, tenantId, runId);
  if (!claimed.ok) {
    if (claimed.error === 'UNCERTAIN_PRIOR_SUBMIT') {
      await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', {
        failureReason: 'UNCERTAIN_OUTCOME: prior render submission attempt did not record provider_job_id',
      });
      return { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' };
    }
    throw new Error(claimed.error);
  }
  if (claimed.value.replayed && claimed.value.providerJobId) {
    return { kind: 'submitted', providerJobId: claimed.value.providerJobId, replayed: true };
  }

  const hyperframesExtras = buildHyperframesSubmitExtras(hybridCtx.brollMeta);
  const { providerJobId } = await submitWithDeterministicErrorCapture(db, adapter, tenantId, runId, {
    scriptBody: submitScriptBody,
    title: run.campaignId,
    apiKey: ready.apiKey,
    ...(audioUrl ? { audioUrl } : {}),
    ...(personaParams ?? {}),
    ...(hyperframesExtras ?? {}),
    aspectRatio: ready.aspectRatio ?? '9:16',
  });
  const recorded = await recordRenderSubmission(db, tenantId, runId, providerJobId);
  if (!recorded.ok) throw new Error(recorded.error);
  return {
    kind: 'submitted',
    providerJobId: recorded.value.providerJobId ?? providerJobId,
    replayed: recorded.value.replayed ?? false,
  };
}

type CheckResult =
  | { done: true; converged: true }
  | { done: true; completed: true; mediaUrl: string; durationSec?: number }
  | { done: true; failed: true; errorMessage: string }
  | { done: false };

async function checkRenderStep(
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  providerJobId: string,
): Promise<CheckResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) throw new Error('RUN_NOT_FOUND');
  // Rendered by a concurrent worker while we slept: converge, no double work.
  if (run.state === 'rendered') return { done: true, converged: true };
  if (run.state !== 'render_queued') {
    throw new Error(`RUN_NOT_RENDER_QUEUED: ${run.state}`);
  }
  const ready = await verifyRenderReady({
    db,
    tenantId,
    run,
    resolveApiKey: (uid) => resolveByokKey(uid, tenantId),
  });
  if (!ready.ok) {
    throw await recordTerminalAndThrow(db, tenantId, runId, ready.code, ready.message);
  }
  const status = await adapter.fetchStatus(providerJobId, ready.apiKey);
  if (status.status === 'completed' && status.mediaUrl) {
    return { done: true, completed: true, mediaUrl: status.mediaUrl, durationSec: status.durationSec };
  }
  if (status.status === 'failed') {
    return { done: true, failed: true, errorMessage: status.errorMessage ?? 'provider reported failure' };
  }
  return { done: false };
}

type StoredRenderSummary = {
  runId: string;
  state: string;
  artifactId: string | null;
  byteSize: number;
  checksumSha256: string;
  campaignId: string;
  settledCostCents: number;
  channelId: string | null;
};

async function persistVerifiedArtifactSummary(
  db: D1Database,
  tenantId: string,
  runId: string,
  saved: { storageKey: string; byteSize: number; checksumSha256: string },
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const recorded = await recordVerifiedArtifact(db, tenantId, runId, {
    id: `art_${runId}`,
    storageKey: saved.storageKey,
    mediaType: 'video/mp4',
    byteSize: saved.byteSize,
    checksumSha256: saved.checksumSha256,
    isFixture: false,
    verifiedAtMs: Date.now(),
    durationSec,
  });
  if (!recorded.ok) throw new Error(recorded.error);
  const settledCostCents = recorded.value.actualCostCents ?? recorded.value.reservedCostCents;
  return {
    runId,
    state: recorded.value.state,
    artifactId: recorded.value.artifactId,
    byteSize: saved.byteSize,
    checksumSha256: saved.checksumSha256,
    campaignId: recorded.value.campaignId,
    settledCostCents,
    channelId: recorded.value.channelId,
  };
}

async function persistVerifiedBytes(
  db: D1Database,
  tenantId: string,
  runId: string,
  bytes: Uint8Array,
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const saved = await storeVerifiedMedia(tenantId, runId, bytes);
  return persistVerifiedArtifactSummary(db, tenantId, runId, saved, durationSec);
}

async function resolveRunUserId(db: D1Database, tenantId: string, runId: string): Promise<string | null> {
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run?.approvalId) return null;
  const extras = await loadDispatchRenderExtras(db, tenantId, run.approvalId);
  return extras.userId;
}

async function verifyAndStoreStep(
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  mediaUrl: string,
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  if (!isOperatorR2FallbackEnabled()) {
    const userId = await resolveRunUserId(db, tenantId, runId);
    const verified = await verifyExternalMediaUrlZeroCogs({
      tenantId,
      runId,
      mediaUrl,
      userId,
      downloadForCustomerS3: (url) => adapter.downloadBytes(url),
    });
    return persistVerifiedArtifactSummary(db, tenantId, runId, verified, durationSec);
  }
  const bytes = await adapter.downloadBytes(mediaUrl);
  return persistVerifiedBytes(db, tenantId, runId, bytes, durationSec);
}

type HybridComposeSubmitStepResult =
  | { kind: 'completed'; outputVideoUrl: string; totalDurationSec: number }
  | { kind: 'queued'; statusUrl: string; responseUrl: string; totalDurationSec: number }
  | { kind: 'failed'; reason: string };

async function probeAudioDurationSeconds(audioUrl: string): Promise<number | null> {
  try {
    const res = await fetchRejectRedirects(audioUrl, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
    const parsed = parseMp3DurationSeconds(await res.arrayBuffer());
    return parsed !== null && parsed >= 3 && parsed <= 120 ? parsed : null;
  } catch {
    return null;
  }
}

function estimateHybridBrollOnlyDurationSec(rawScript: string): number | null {
  const brollOnlyText =
    extractHybridARollScript(rawScript, { hookOnlyMode: true }).bRollScript.trim() || rawScript;
  const wordCount = brollOnlyText.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 0) return null;
  return Math.max(6, Math.min(48, Math.round((wordCount / 145) * 60)));
}

export async function resolveExactBrollDurationSec(
  hybridCtx: ResolvedHybridContext,
  scriptBodyOverride?: string,
): Promise<number> {
  const directAudioUrl =
    hybridCtx.voiceoverAudioUrl ??
    (hybridCtx.voiceoverR2Key?.startsWith('https://') ? hybridCtx.voiceoverR2Key : null);
  if (directAudioUrl && isSafePublicHttpsUrl(directAudioUrl)) {
    const probed = await probeAudioDurationSeconds(directAudioUrl);
    if (probed !== null) {
      return Math.round((probed + 0.25) * 100) / 100;
    }
  }
  if (
    typeof hybridCtx.brollDurationSec === 'number' &&
    Number.isFinite(hybridCtx.brollDurationSec) &&
    hybridCtx.brollDurationSec > 0
  ) {
    return hybridCtx.brollDurationSec;
  }
  const rawScript = (scriptBodyOverride ?? hybridCtx.scriptBody ?? '').trim();
  if (hybridCtx.isHybridMode && rawScript) {
    const hybridSec = estimateHybridBrollOnlyDurationSec(rawScript);
    if (hybridSec !== null) return hybridSec;
  }
  return estimateAdaptiveBrollDurationSec(
    scriptBodyOverride ?? hybridCtx.scriptBody,
    AUTO_BROLL_DURATION_SEC,
  );
}

async function submitHybridVideoStitch(params: {
  runId: string;
  tenantId: string;
  arollHttpsUrl: string;
  brollScreenR2Key: string;
  falApiKey: string;
  hybridCtx: ResolvedHybridContext;
  arollDurationSec: number | undefined;
  brollDurationSec: number;
  brollAudioEmbedded: boolean;
}) {
  if (params.brollAudioEmbedded) {
    const brollHttpsUrl = params.brollScreenR2Key.startsWith('https://')
      ? assertSafePublicHttpsUrl(params.brollScreenR2Key).toString()
      : await resolveRenderAssetHttpsUrl({
          r2Key: params.brollScreenR2Key,
          tenantId: params.tenantId,
        });
    return submitFalMergeVideosJob({
      videoUrls: [params.arollHttpsUrl, brollHttpsUrl],
      falApiKey: params.falApiKey,
      targetFps: COMMERCIAL_SMARTPHONE_FPS,
      resolution:
        params.hybridCtx.brollMeta?.aspectRatio === '16:9'
          ? { width: 1920, height: 1080 }
          : { width: 1080, height: 1920 },
    });
  }
  const hasDuration =
    typeof params.arollDurationSec === 'number' &&
    Number.isFinite(params.arollDurationSec) &&
    params.arollDurationSec > 0;
  return submitFalComposeJob(
    {
      jobId: params.runId,
      tenantId: params.tenantId,
      visualR2Key: params.arollHttpsUrl,
      audioR2Key:
        params.hybridCtx.voiceoverR2Key ?? params.hybridCtx.voiceoverAudioUrl ?? undefined,
      hybridTracks: {
        arollHookR2Key: params.arollHttpsUrl,
        brollScreenR2Key: params.brollScreenR2Key,
        ...(hasDuration ? { arollDurationSec: params.arollDurationSec } : {}),
        brollDurationSec: params.brollDurationSec,
      },
    },
    params.falApiKey,
  );
}

async function stageARollAndSubmitFalComposeStep(
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  arollMediaUrl: string,
  arollDurationSec: number | undefined,
  brollAudioEmbedded: boolean,
): Promise<HybridComposeSubmitStepResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) throw new Error('RUN_NOT_FOUND');

  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  const prereq = await verifyHybridComposePrerequisites(tenantId, hybridCtx);
  if (!prereq.ok) {
    return { kind: 'failed', reason: `HYBRID_COMPOSER_PREREQUISITE_MISSING: ${prereq.message}` };
  }

  let arollHttpsUrl: string;
  if (!isOperatorR2FallbackEnabled() && isSafePublicHttpsUrl(arollMediaUrl)) {
    arollHttpsUrl = assertSafePublicHttpsUrl(arollMediaUrl).toString();
  } else {
    const arollBytes = isAllowedFalMediaUrl(arollMediaUrl)
      ? await downloadVerifiedFalBytes(arollMediaUrl)
      : await adapter.downloadBytes(arollMediaUrl);
    const stagedARoll = await uploadRenderAssetToVideoBucket({
      tenantId,
      runId,
      filename: 'aroll-hook.mp4',
      bytes: arollBytes,
      contentType: 'video/mp4',
    });
    arollHttpsUrl = stagedARoll.httpsUrl;
  }

  const resolvedArollSec =
    typeof arollDurationSec === 'number' && Number.isFinite(arollDurationSec) && arollDurationSec > 0
      ? arollDurationSec
      : (hybridCtx.arollDurationSec ?? 12);
  const brollDurationSec = await resolveExactBrollDurationSec(hybridCtx);
  const totalDurationSec = Math.round((resolvedArollSec + brollDurationSec) * 100) / 100;

  const outcome = await submitHybridVideoStitch({
    runId,
    tenantId,
    arollHttpsUrl,
    brollScreenR2Key: prereq.brollScreenR2Key,
    falApiKey: prereq.falApiKey,
    hybridCtx,
    arollDurationSec,
    brollDurationSec,
    brollAudioEmbedded,
  });

  if (outcome.kind === 'completed') {
    return { kind: 'completed', outputVideoUrl: outcome.outputVideoUrl, totalDurationSec };
  }
  if (outcome.kind === 'queued') {
    return {
      kind: 'queued',
      statusUrl: outcome.statusUrl,
      responseUrl: outcome.responseUrl,
      totalDurationSec,
    };
  }
  return { kind: 'failed', reason: outcome.reason };
}

const AUTO_BROLL_DURATION_SEC = 48;

type AutoBrollSubmitStepResult =
  | { kind: 'ready'; brollAudioEmbedded: false }
  | {
      kind: 'motion_pro';
      brollDurationSec: number;
      voiceoverUrl?: string;
      userId?: string;
      dispatchMeta?: SunTzuBrollDispatchMetadata;
    }
  | { kind: 'completed'; outputVideoUrl: string; brollAudioEmbedded: boolean }
  | { kind: 'queued'; statusUrl: string; responseUrl: string; brollAudioEmbedded: boolean }
  | { kind: 'failed'; reason: string };

function mergeBrollDispatchMeta(
  base?: SunTzuBrollDispatchMetadata,
  creatorAvatarUrl?: string,
): SunTzuBrollDispatchMetadata | undefined {
  if (!base && !creatorAvatarUrl) return undefined;
  return {
    ...base,
    ...(creatorAvatarUrl ? { creatorAvatarUrl } : {}),
  };
}

async function generateAndSubmitBrollSlideshowStep(
  tenantId: string,
  runId: string,
  scriptBody: string,
  creatorAvatarUrl?: string,
): Promise<AutoBrollSubmitStepResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) return { kind: 'failed', reason: 'RUN_NOT_FOUND' };

  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  if (hybridCtx.brollScreenR2Key) {
    return { kind: 'ready', brollAudioEmbedded: false };
  }
  const falApiKey = await resolveFalByokKey(hybridCtx.userId, tenantId);
  if (!falApiKey) {
    return { kind: 'failed', reason: 'FAL_API_KEY_MISSING' };
  }

  const dispatchMeta = mergeBrollDispatchMeta(hybridCtx.brollMeta, creatorAvatarUrl);

  const [brollDurationSec, voiceoverUrl, brollMode] = await Promise.all([
    resolveExactBrollDurationSec(hybridCtx, scriptBody),
    resolveVoiceoverAudioUrl(tenantId, hybridCtx),
    resolveWorkspaceBrollMode(tenantId, dispatchMeta?.brollMode),
  ]);
  if (brollMode === 'motion_pro_i2v') {
    return {
      kind: 'motion_pro',
      brollDurationSec,
      ...(voiceoverUrl ? { voiceoverUrl } : {}),
      ...(hybridCtx.userId ? { userId: hybridCtx.userId } : {}),
      ...(dispatchMeta ? { dispatchMeta } : {}),
    };
  }

  const brollAudioEmbedded = Boolean(voiceoverUrl);
  const brollOutcome = await generateAndSubmitSunTzu4BeatBroll({
    tenantId,
    runId,
    scriptBody,
    falApiKey,
    brollDurationSec,
    voiceoverUrl,
    dispatchMeta,
  });
  if (brollOutcome.kind === 'completed') {
    return { kind: 'completed', outputVideoUrl: brollOutcome.outputVideoUrl, brollAudioEmbedded };
  }
  if (brollOutcome.kind === 'queued') {
    return {
      kind: 'queued',
      statusUrl: brollOutcome.statusUrl,
      responseUrl: brollOutcome.responseUrl,
      brollAudioEmbedded,
    };
  }
  return { kind: 'failed', reason: brollOutcome.reason };
}

async function storeAutoBrollScreenStep(
  tenantId: string,
  runId: string,
  brollVideoUrl: string,
): Promise<{ ok: true; brollR2Key: string } | { ok: false; reason: string }> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  try {
    let brollRef: string;
    if (!isOperatorR2FallbackEnabled()) {
      brollRef = assertSafePublicHttpsUrl(brollVideoUrl).toString();
    } else {
      const bytes = await downloadVerifiedFalBytes(brollVideoUrl);
      const uploaded = await uploadRenderAssetToVideoBucket({
        tenantId,
        runId,
        filename: 'broll-screen.mp4',
        bytes,
        contentType: 'video/mp4',
      });
      brollRef = uploaded.r2Key;
    }
    await db
      .prepare(
        `UPDATE affiliate_execution_runs
            SET broll_r2_key = ?, updated_at = ?
          WHERE tenant_id = ? AND id = ?`,
      )
      .bind(brollRef, Date.now(), tenantId, runId)
      .run();
    return { ok: true, brollR2Key: brollRef };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

async function failAutoBrollPrerequisite(
  tenantId: string,
  runId: string,
  detail: string,
): Promise<{ ok: false; response: { status: 'FAILED'; reason: 'HYBRID_COMPOSER_PREREQUISITE_MISSING' } }> {
  const db = await getD1();
  if (db) {
    await failRun(db, tenantId, runId, `HYBRID_COMPOSER_PREREQUISITE_MISSING: ${detail}`, {
      preservePreRenderTtsLiability: true,
    });
  }
  return {
    ok: false,
    response: { status: 'FAILED', reason: 'HYBRID_COMPOSER_PREREQUISITE_MISSING' },
  };
}

async function resolveRunFalKey(tenantId: string, runId: string): Promise<string | null> {
  const db = await getD1();
  if (!db) return null;
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) return null;
  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  return resolveFalByokKey(hybridCtx.userId, tenantId);
}

async function runAutoGenerateBrollScreen(params: {
  renderStep: RenderStep;
  tenantId: string;
  runId: string;
  scriptBody: string;
  maxRenderCostCents: number;
  creatorAvatarUrl?: string;
}): Promise<
  | { ok: true; brollAudioEmbedded: boolean }
  | { ok: false; detail: string }
> {
  const { renderStep, tenantId, runId, scriptBody, maxRenderCostCents, creatorAvatarUrl } = params;
  const submitted = await renderStep.run('auto-generate-broll-screen', async () =>
    generateAndSubmitBrollSlideshowStep(tenantId, runId, scriptBody, creatorAvatarUrl),
  );
  if (submitted.kind === 'ready') return { ok: true, brollAudioEmbedded: false };
  if (submitted.kind === 'failed') {
    return { ok: false, detail: `auto B-Roll failed: ${submitted.reason}` };
  }

  let brollVideoUrl: string;
  let brollAudioEmbedded: boolean;
  if (submitted.kind === 'motion_pro') {
    const motionResult = await runDurableMotionPro4BeatBroll({
      renderStep,
      tenantId,
      runId,
      scriptBody,
      brollDurationSec: submitted.brollDurationSec,
      voiceoverUrl: submitted.voiceoverUrl,
      maxRenderCostCents,
      userId: submitted.userId,
      dispatchMeta: submitted.dispatchMeta,
      resolveFalKey: () => resolveRunFalKey(tenantId, runId),
      pollFalLoop: (statusUrl, responseUrl, stepPrefix) =>
        pollFalComposeLoop(renderStep, tenantId, runId, statusUrl, responseUrl, stepPrefix),
    });
    if (motionResult.kind !== 'completed') {
      return { ok: false, detail: `auto B-Roll failed: ${motionResult.reason}` };
    }
    brollVideoUrl = motionResult.outputVideoUrl;
    brollAudioEmbedded = motionResult.brollAudioEmbedded;
  } else if (submitted.kind === 'completed') {
    brollVideoUrl = submitted.outputVideoUrl;
    brollAudioEmbedded = submitted.brollAudioEmbedded;
  } else {
    const polled = await pollFalComposeLoop(
      renderStep,
      tenantId,
      runId,
      submitted.statusUrl,
      submitted.responseUrl,
      'broll-compose',
    );
    if (polled.kind !== 'completed') {
      const detail = polled.kind === 'failed' ? polled.reason : 'slideshow compose timed out';
      return { ok: false, detail: `auto B-Roll failed: ${detail}` };
    }
    brollVideoUrl = polled.outputVideoUrl;
    brollAudioEmbedded = submitted.brollAudioEmbedded;
  }

  const stored = await renderStep.run('store-auto-broll-screen', async () =>
    storeAutoBrollScreenStep(tenantId, runId, brollVideoUrl),
  );
  if (!stored.ok) {
    return { ok: false, detail: `auto B-Roll store failed: ${stored.reason}` };
  }
  return { ok: true, brollAudioEmbedded };
}

type FalPollStepOutcome =
  | { kind: 'completed'; outputVideoUrl: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'timeout' };

async function checkFalComposeOnceStep(
  tenantId: string,
  runId: string,
  statusUrl: string,
  responseUrl: string,
  breakerKey?: string,
): Promise<
  | { done: true; completed: true; outputVideoUrl: string }
  | { done: true; failed: true; reason: string }
  | { done: false; responseUrl: string }
> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) throw new Error('RUN_NOT_FOUND');
  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  const falApiKey = await resolveFalByokKey(hybridCtx.userId, tenantId);
  if (!falApiKey) {
    return { done: true, failed: true, reason: 'FAL_API_KEY_MISSING' };
  }
  const polled = await pollFalComposeStatusOnce(statusUrl, responseUrl, falApiKey, breakerKey);
  if (polled.status === 'COMPLETED') {
    return { done: true, completed: true, outputVideoUrl: polled.outputVideoUrl };
  }
  if (polled.status === 'FAILED') {
    return { done: true, failed: true, reason: polled.error };
  }
  return { done: false, responseUrl: polled.responseUrl };
}

async function pollFalComposeLoop(
  step: RenderStep,
  tenantId: string,
  runId: string,
  statusUrl: string,
  initialResponseUrl: string,
  stepPrefix = 'fal-compose',
  options?: { breakerKey?: string; catchErrorsAsFailed?: boolean },
): Promise<FalPollStepOutcome> {
  let currentResponseUrl = initialResponseUrl;
  for (let poll = 1; poll <= MAX_FAL_POLLS; poll += 1) {
    await step.sleep(`await-${stepPrefix}-${poll}`, resolveFastAdaptivePollSleep(poll));
    const checked = await step.run(`check-${stepPrefix}-${poll}`, async () => {
      if (!options?.catchErrorsAsFailed) {
        return checkFalComposeOnceStep(
          tenantId,
          runId,
          statusUrl,
          currentResponseUrl,
          options?.breakerKey,
        );
      }
      try {
        return await checkFalComposeOnceStep(
          tenantId,
          runId,
          statusUrl,
          currentResponseUrl,
          options.breakerKey,
        );
      } catch (err) {
        return {
          done: true as const,
          failed: true as const,
          reason: err instanceof Error ? err.message : String(err),
        };
      }
    });
    if (checked.done && 'completed' in checked) {
      return { kind: 'completed', outputVideoUrl: checked.outputVideoUrl };
    }
    if (checked.done && 'failed' in checked) {
      return { kind: 'failed', reason: checked.reason };
    }
    currentResponseUrl = checked.responseUrl;
  }
  return { kind: 'timeout' };
}

async function downloadVerifiedExternalHybridBytes(composedVideoUrl: string): Promise<Uint8Array> {
  if (isAllowedFalMediaUrl(composedVideoUrl)) {
    return downloadVerifiedFalBytes(composedVideoUrl);
  }
  const safeUrl = assertSafePublicHttpsUrl(composedVideoUrl).toString();
  const res = await fetchRejectRedirects(safeUrl, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`HYBRID_EXTERNAL_MEDIA_HTTP_${res.status}`);
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function verifyAndStoreHybridStep(
  tenantId: string,
  runId: string,
  composedVideoUrl: string,
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  if (!isOperatorR2FallbackEnabled()) {
    const userId = await resolveRunUserId(db, tenantId, runId);
    const verified = await verifyExternalMediaUrlZeroCogs({
      tenantId,
      runId,
      mediaUrl: composedVideoUrl,
      userId,
      ...(isAllowedFalMediaUrl(composedVideoUrl)
        ? { downloadForCustomerS3: (url: string) => downloadVerifiedFalBytes(url) }
        : {}),
    });
    return persistVerifiedArtifactSummary(db, tenantId, runId, verified, durationSec);
  }
  const bytes = await downloadVerifiedExternalHybridBytes(composedVideoUrl);
  return persistVerifiedBytes(db, tenantId, runId, bytes, durationSec);
}

interface RenderStep {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  sleep: (name: string, duration: string) => Promise<void>;
}

type PollOutcome =
  | { kind: 'converged' }
  | { kind: 'completed'; mediaUrl: string; durationSec?: number }
  | { kind: 'failed'; errorMessage: string }
  | { kind: 'timeout' };

async function pollForMedia(
  step: RenderStep,
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  providerJobId: string,
): Promise<PollOutcome> {
  for (let poll = 1; poll <= MAX_POLLS; poll += 1) {
    await step.sleep(`await-render-${poll}`, POLL_SLEEP);
    const checked = await step.run(`check-render-${poll}`, async () =>
      checkRenderStep(adapter, tenantId, runId, providerJobId),
    );
    if (checked.done && 'converged' in checked) return { kind: 'converged' };
    if (checked.done && 'completed' in checked) {
      return { kind: 'completed', mediaUrl: checked.mediaUrl, durationSec: checked.durationSec };
    }
    if (checked.done && 'failed' in checked) {
      return { kind: 'failed', errorMessage: checked.errorMessage };
    }
  }
  return { kind: 'timeout' };
}

async function handleNonCompletedPoll(
  polled: Exclude<PollOutcome, { kind: 'completed' }>,
  tenantId: string,
  runId: string,
) {
  if (polled.kind === 'converged') {
    return { status: 'RENDERED' as const, converged: true };
  }
  if (polled.kind === 'failed') {
    const db = await getD1();
    if (db) await failRun(db, tenantId, runId, `PROVIDER_FAILED: ${polled.errorMessage}`);
    return { status: 'FAILED' as const, reason: 'PROVIDER_FAILED' };
  }
  const db = await getD1();
  if (db) {
    const res = await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', {
      failureReason: 'UNCERTAIN_OUTCOME: provider did not complete in time',
    });
    if (!res.ok) {
      logger.warn('executionRenderWorker: could not record uncertain outcome block', { runId });
    }
  }
  return { status: 'BLOCKED' as const, reason: 'UNCERTAIN_OUTCOME' as const };
}

async function emitPublishRequestedIfSupported(
  step: unknown,
  tenantId: string,
  runId: string,
): Promise<void> {
  const maybeSendEvent = (
    step as {
      sendEvent?: (
        id: string,
        payload: { name: string; data: { tenantId: string; runId: string } },
      ) => Promise<unknown>;
    }
  ).sendEvent;
  if (typeof maybeSendEvent === 'function' && tenantId && runId) {
    await maybeSendEvent('request-execution-publish', {
      name: 'execution.publish.requested',
      data: { tenantId, runId },
    });
  }
}

type HybridComposeOutcome =
  | { ok: true; stored: StoredRenderSummary }
  | { ok: false; response: { status: 'FAILED'; reason: 'HYBRID_COMPOSE_FAILED' } | { status: 'BLOCKED'; reason: 'UNCERTAIN_OUTCOME' } };

async function applyKaraokeSubtitlesBestEffort(params: {
  renderStep: RenderStep;
  tenantId: string;
  runId: string;
  composedVideoUrl: string;
  locale?: 'en' | 'vi';
  videoLanguage?: GlobalVideoLocale;
}): Promise<string> {
  const { renderStep, tenantId, runId, composedVideoUrl, locale, videoLanguage } = params;
  const submitted = await renderStep.run('submit-karaoke-subtitles', async () => {
    const db = await getD1();
    if (db) {
      const run = await getExecutionRun(db, tenantId, runId);
      if (run?.approvalId) {
        const approval = await getCampaignApprovalById(db, tenantId, run.approvalId);
        if (shouldSkipCloudAutoSubtitle(approval?.dispatchJson)) {
          logger.info(
            'executionRenderWorker: skipping redundant Whisper auto-subtitle: subtitlesAlreadyBurned=true',
            { runId, approvalId: run.approvalId },
          );
          return { kind: 'skipped' as const };
        }
      }
    }
    const falApiKey = await resolveRunFalKey(tenantId, runId);
    if (!falApiKey) return { kind: 'degraded' as const, reason: 'FAL_API_KEY_MISSING' };
    return submitFalAutoSubtitleJob({
      videoUrl: composedVideoUrl,
      apiKey: falApiKey,
      language: videoLanguage ?? locale,
    });
  });

  if (submitted.kind === 'skipped') {
    return composedVideoUrl;
  }
  if (submitted.kind === 'completed') {
    return submitted.outputVideoUrl;
  }
  if (submitted.kind === 'degraded') {
    logger.warn('executionRenderWorker: karaoke subtitle submit degraded, keeping un-subtitled MP4', {
      runId,
      reason: submitted.reason,
    });
    return composedVideoUrl;
  }

  const polled = await pollFalComposeLoop(
    renderStep,
    tenantId,
    runId,
    submitted.statusUrl,
    submitted.responseUrl,
    'karaoke-subtitles',
    { breakerKey: 'fal-auto-subtitle', catchErrorsAsFailed: true },
  );
  if (polled.kind === 'completed') {
    return polled.outputVideoUrl;
  }
  logger.warn('executionRenderWorker: karaoke subtitle poll did not complete, keeping un-subtitled MP4', {
    runId,
    outcome: polled.kind,
    ...(polled.kind === 'failed' ? { reason: polled.reason } : {}),
  });
  return composedVideoUrl;
}

async function tryOptionalShotstackHybridFinish(params: {
  renderStep: RenderStep;
  tenantId: string;
  runId: string;
  arollMediaUrl: string;
  durationSec: number | undefined;
  locale?: 'en' | 'vi';
}): Promise<{ ok: true; outputVideoUrl: string; totalDurationSec: number } | { ok: false }> {
  const context = await params.renderStep.run('resolve-shotstack-nle-context', async () => {
    const db = await getD1();
    if (!db) return null;
    const run = await getExecutionRun(db, params.tenantId, params.runId);
    if (!run) return null;
    const hybridCtx = await resolveHybridContext(db, params.tenantId, run);
    if (!hybridCtx.userId || !hybridCtx.brollScreenR2Key) return null;
    const brollMediaUrl = hybridCtx.brollScreenR2Key.startsWith('https://')
      ? hybridCtx.brollScreenR2Key
      : await resolveRenderAssetHttpsUrl({
          r2Key: hybridCtx.brollScreenR2Key,
          tenantId: params.tenantId,
        }).catch(() => null);
    if (!brollMediaUrl || !isSafePublicHttpsUrl(brollMediaUrl)) return null;
    const brollDurationSec = await resolveExactBrollDurationSec(hybridCtx);
    return {
      userId: hybridCtx.userId,
      brollMediaUrl,
      arollDurationSec: params.durationSec ?? hybridCtx.arollDurationSec ?? 8,
      brollDurationSec,
      productName: hybridCtx.brollMeta?.productName ?? 'Partner SaaS',
      vanityCoupon: hybridCtx.brollMeta?.vanityCoupon ?? null,
    };
  });

  if (!context) return { ok: false };
  const finished = await tryRunShotstackCloudNleFinisher({
    renderStep: params.renderStep,
    tenantId: params.tenantId,
    runId: params.runId,
    userId: context.userId,
    arollMediaUrl: params.arollMediaUrl,
    brollMediaUrl: context.brollMediaUrl,
    arollDurationSec: context.arollDurationSec,
    brollDurationSec: context.brollDurationSec,
    productName: context.productName,
    vanityCoupon: context.vanityCoupon,
    locale: params.locale,
  });
  return finished.ok
    ? { ok: true, outputVideoUrl: finished.outputVideoUrl, totalDurationSec: finished.totalDurationSec }
    : { ok: false };
}

async function resolveFalHybridComposedVideoUrl(params: {
  renderStep: RenderStep;
  tenantId: string;
  runId: string;
  composeSubmitted: Exclude<HybridComposeSubmitStepResult, { kind: 'failed' }>;
}): Promise<
  | { ok: true; composedVideoUrl: string }
  | { ok: false; response: { status: 'FAILED'; reason: 'HYBRID_COMPOSE_FAILED' } | { status: 'BLOCKED'; reason: 'UNCERTAIN_OUTCOME' } }
> {
  const { renderStep, tenantId, runId, composeSubmitted } = params;
  if (composeSubmitted.kind === 'completed') {
    return { ok: true, composedVideoUrl: composeSubmitted.outputVideoUrl };
  }
  const falPolled = await pollFalComposeLoop(
    renderStep,
    tenantId,
    runId,
    composeSubmitted.statusUrl,
    composeSubmitted.responseUrl,
  );
  if (falPolled.kind === 'completed') {
    return { ok: true, composedVideoUrl: falPolled.outputVideoUrl };
  }
  const db = await getD1();
  if (falPolled.kind === 'failed') {
    if (db) await failRun(db, tenantId, runId, `HYBRID_COMPOSE_FAILED: ${falPolled.reason}`);
    return { ok: false, response: { status: 'FAILED', reason: 'HYBRID_COMPOSE_FAILED' } };
  }
  if (db) {
    await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', {
      failureReason: 'UNCERTAIN_OUTCOME: fal.ai hybrid compose did not complete in time',
    });
  }
  return { ok: false, response: { status: 'BLOCKED', reason: 'UNCERTAIN_OUTCOME' } };
}

async function runHybridComposeAndStore(params: {
  renderStep: RenderStep;
  adapter: RenderAdapter;
  tenantId: string;
  runId: string;
  arollMediaUrl: string;
  durationSec: number | undefined;
  brollAudioEmbedded: boolean;
  locale?: 'en' | 'vi';
  videoLanguage?: GlobalVideoLocale;
}): Promise<HybridComposeOutcome> {
  const {
    renderStep,
    adapter,
    tenantId,
    runId,
    arollMediaUrl,
    durationSec,
    brollAudioEmbedded,
    locale,
    videoLanguage,
  } = params;

  if (isSafePublicHttpsUrl(arollMediaUrl)) {
    const shotstackFinished = await tryOptionalShotstackHybridFinish({
      renderStep,
      tenantId,
      runId,
      arollMediaUrl,
      durationSec,
      locale,
    });
    if (shotstackFinished.ok) {
      try {
        const stored = await renderStep.run('verify-and-store-hybrid', async () =>
          verifyAndStoreHybridStep(
            tenantId,
            runId,
            shotstackFinished.outputVideoUrl,
            shotstackFinished.totalDurationSec,
          ),
        );
        return { ok: true, stored };
      } catch (err) {
        logger.warn('executionRenderWorker: Shotstack artifact verification failed, falling back to fal compose', {
          runId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  const composeSubmitted = await renderStep.run('stage-aroll-and-submit-fal-compose', async () =>
    stageARollAndSubmitFalComposeStep(
      adapter,
      tenantId,
      runId,
      arollMediaUrl,
      durationSec,
      brollAudioEmbedded,
    ),
  );
  if (composeSubmitted.kind === 'failed') {
    const db = await getD1();
    if (db) await failRun(db, tenantId, runId, `HYBRID_COMPOSE_FAILED: ${composeSubmitted.reason}`);
    return { ok: false, response: { status: 'FAILED', reason: 'HYBRID_COMPOSE_FAILED' } };
  }

  const resolvedVideo = await resolveFalHybridComposedVideoUrl({
    renderStep,
    tenantId,
    runId,
    composeSubmitted,
  });
  if (!resolvedVideo.ok) return resolvedVideo;

  const finalVideoUrl = await applyKaraokeSubtitlesBestEffort({
    renderStep,
    tenantId,
    runId,
    composedVideoUrl: resolvedVideo.composedVideoUrl,
    locale,
    videoLanguage,
  });

  const stored = await renderStep.run('verify-and-store-hybrid', async () =>
    verifyAndStoreHybridStep(tenantId, runId, finalVideoUrl, composeSubmitted.totalDurationSec),
  );
  return { ok: true, stored };
}

async function resolveCreatorPortraitStep(params: {
  tenantId: string;
  runId: string;
  personaId?: string;
  speakerGender?: 'male' | 'female';
  locale?: 'en' | 'vi';
  maxRenderCostCents?: number;
  aspectRatio?: '9:16' | '16:9';
}): Promise<string | undefined> {
  const db = await getD1();
  if (!db) return undefined;
  const falApiKey = await resolveRunFalKey(params.tenantId, params.runId);
  if (!falApiKey) return undefined;
  try {
    const url = await resolveOrSynthesizePortraitUrl({
      db,
      tenantId: params.tenantId,
      personaId: params.personaId,
      falApiKey,
      speakerGender: params.speakerGender,
      locale: params.locale,
      maxRenderCostCents: params.maxRenderCostCents,
      aspectRatio: params.aspectRatio,
    });
    return url ?? undefined;
  } catch (err) {
    logger.warn('executionRenderWorker: creator portrait pre-synthesis failed (continuing)', {
      runId: params.runId,
      error: err instanceof Error ? err.message : String(err),
    });
    return undefined;
  }
}

async function executeARollRenderAndPoll(params: {
  renderStep: RenderStep;
  adapter: RenderAdapter;
  tenantId: string;
  runId: string;
  verified: Extract<LoadResult, { ok: true }>;
  creatorAvatarUrl?: string;
}): Promise<PollOutcome | { kind: 'blocked_uncertain' }> {
  const { renderStep, adapter, tenantId, runId, verified, creatorAvatarUrl } = params;
  if (verified.useFalTalkingHead && verified.arollAudioUrl) {
    return runFalTalkingHeadARollFallback({
      renderStep,
      tenantId,
      runId,
      userId: verified.userId,
      personaId: verified.personaId,
      ...(creatorAvatarUrl ? { portraitUrl: creatorAvatarUrl } : {}),
      ...(verified.speakerGender ? { speakerGender: verified.speakerGender } : {}),
      ...(verified.locale ? { locale: verified.locale } : {}),
      ...(verified.aspectRatio ? { aspectRatio: verified.aspectRatio } : {}),
      maxRenderCostCents: verified.maxRenderCostCents,
      arollAudioUrl: verified.arollAudioUrl,
      arollDurationSec: verified.arollDurationSec,
      resolveFalKey: () => resolveRunFalKey(tenantId, runId),
    });
  }
  const submitted = await renderStep.run('submit-render', async () =>
    submitRenderStep(adapter, tenantId, runId, verified.existingJobId),
  );
  if (submitted.kind === 'blocked_uncertain') {
    return { kind: 'blocked_uncertain' };
  }
  return pollForMedia(renderStep, adapter, tenantId, runId, submitted.providerJobId);
}

async function runHybridBrollAndARoll(params: {
  renderStep: RenderStep;
  adapter: RenderAdapter;
  tenantId: string;
  runId: string;
  verified: Extract<LoadResult, { ok: true }>;
  creatorAvatarUrl?: string;
}): Promise<
  | { ok: true; brollAudioEmbedded: boolean; polled: PollOutcome | { kind: 'blocked_uncertain' } }
  | { ok: false; response: { status: 'FAILED'; reason: 'HYBRID_COMPOSER_PREREQUISITE_MISSING' } }
> {
  const { renderStep, adapter, tenantId, runId, verified, creatorAvatarUrl } = params;
  const runAutoBroll = () =>
    runAutoGenerateBrollScreen({
      renderStep,
      tenantId,
      runId,
      scriptBody: verified.scriptBody,
      maxRenderCostCents: verified.maxRenderCostCents,
      creatorAvatarUrl,
    });
  const runARoll = () =>
    executeARollRenderAndPoll({ renderStep, adapter, tenantId, runId, verified, creatorAvatarUrl });

  if (
    verified.isHybridMode &&
    verified.needsAutoBroll &&
    verified.useFalTalkingHead &&
    Boolean(verified.arollAudioUrl)
  ) {
    const [brollSettled, arollSettled] = await Promise.allSettled([runAutoBroll(), runARoll()]);
    if (brollSettled.status === 'rejected') throw brollSettled.reason;
    if (!brollSettled.value.ok) {
      const detail = brollSettled.value.detail;
      return renderStep.run('fail-auto-broll-prerequisite', () =>
        failAutoBrollPrerequisite(tenantId, runId, detail),
      );
    }
    if (arollSettled.status === 'rejected') throw arollSettled.reason;
    return {
      ok: true,
      brollAudioEmbedded: brollSettled.value.brollAudioEmbedded,
      polled: arollSettled.value,
    };
  }

  let brollAudioEmbedded = false;
  if (verified.isHybridMode && verified.needsAutoBroll) {
    const brollResult = await runAutoBroll();
    if (!brollResult.ok) {
      return renderStep.run('fail-auto-broll-prerequisite', () =>
        failAutoBrollPrerequisite(tenantId, runId, brollResult.detail),
      );
    }
    brollAudioEmbedded = brollResult.brollAudioEmbedded;
  }
  const polled = await runARoll();
  return { ok: true, brollAudioEmbedded, polled };
}

export function createExecutionRenderWorkerHandler(adapter: RenderAdapter = heyGenRenderAdapter) {
  return async ({
    event,
    step,
  }: {
    event: { data: unknown };
    step: Pick<DurableStepAdapter, 'run' | 'sleep'> & Partial<Pick<DurableStepAdapter, 'sendEvent'>>;
  }) => {
    const { tenantId, runId } = event.data as { tenantId: string; runId: string };

    const verified = await step.run('load-and-verify', async () =>
      loadAndVerify(tenantId, runId, adapter),
    );
    if (!verified.ok) {
      // A missing database is transient: throw so Inngest retries with
      // backoff instead of dropping the event.
      if (verified.code === 'DB_UNAVAILABLE') throw new Error('DB_UNAVAILABLE');
      // Permanent pre-conditions: record the truthful state, do not throw
      // (a retry cannot fix a missing approval/credential/script).
      return recordPreconditionFailure(verified, tenantId, runId);
    }

    // Adapt the real Inngest step tools to the minimal RenderStep seam.
    // The cast is sound: every step result here is JSON-safe, so the
    // Jsonify round-trip preserves the declared shape.
    const renderStep: RenderStep = {
      run: <T>(name: string, fn: () => Promise<T>): Promise<T> =>
        step.run(name, fn) as Promise<T>,
      sleep: (name: string, duration: string) => step.sleep(name, duration),
    };

    let creatorAvatarUrl = verified.creatorAvatarUrl;
    if (!creatorAvatarUrl && verified.useFalTalkingHead && verified.isHybridMode && verified.needsAutoBroll) {
      creatorAvatarUrl = await renderStep.run('resolve-creator-portrait', async () =>
        resolveCreatorPortraitStep({
          tenantId,
          runId,
          personaId: verified.personaId,
          speakerGender: verified.speakerGender,
          locale: verified.locale,
          maxRenderCostCents: verified.maxRenderCostCents,
          aspectRatio: verified.aspectRatio,
        }),
      );
    }

    const executionStage = await runHybridBrollAndARoll({
      renderStep,
      adapter,
      tenantId,
      runId,
      verified,
      creatorAvatarUrl,
    });
    if (!executionStage.ok) return executionStage.response;
    const { brollAudioEmbedded, polled } = executionStage;
    if (polled.kind === 'blocked_uncertain') {
      return { status: 'BLOCKED' as const, reason: 'UNCERTAIN_OUTCOME' as const };
    }
    if (polled.kind !== 'completed') {
      return handleNonCompletedPoll(polled, tenantId, runId);
    }

    let stored: StoredRenderSummary;
    if (verified.isHybridMode) {
      const hybridResult = await runHybridComposeAndStore({
        renderStep,
        adapter,
        tenantId,
        runId,
        arollMediaUrl: polled.mediaUrl,
        durationSec: polled.durationSec,
        brollAudioEmbedded,
        locale: verified.locale,
        videoLanguage: verified.videoLanguage,
      });
      if (!hybridResult.ok) return hybridResult.response;
      stored = hybridResult.stored;
    } else {
      stored = await step.run('verify-and-store', async () =>
        verifyAndStoreStep(adapter, tenantId, runId, polled.mediaUrl, polled.durationSec),
      );
    }
    const roiCostRecorded = await step.run('record-render-roi-cost', async () =>
      recordRenderRoiCost({
        tenantId,
        runId,
        campaignId: stored.campaignId || verified.campaignId,
        costCents: stored.settledCostCents,
        channel: stored.channelId,
      }),
    );
    logger.info('executionRenderWorker: run rendered with verified media', {
      runId,
      byteSize: stored.byteSize,
      settledCostCents: stored.settledCostCents,
      roiCostRecorded,
    });
    await emitPublishRequestedIfSupported(step, tenantId, runId);
    return { status: 'RENDERED' as const, ...stored, roiCostRecorded };
  };
}

export const runExecutionRenderWorkerHandler = createExecutionRenderWorkerHandler();

export function createExecutionRenderWorker(adapter: RenderAdapter = heyGenRenderAdapter) {
  const handler = createExecutionRenderWorkerHandler(adapter);
  return inngest.createFunction(
    { id: 'execution-render-worker', name: 'Execution Render Worker', retries: 3 },
    { event: 'execution.render.requested' },
    async ({ event, step }) =>
      handler({
        event,
        step: {
          run: <T>(id: string, fn: () => Promise<T>) => step.run(id, fn) as Promise<T>,
          sleep: (id, duration) => step.sleep(id, duration),
          ...(typeof step.sendEvent === 'function'
            ? {
                sendEvent: (id: string, payload: { name: string; data: Record<string, unknown> }) =>
                  step.sendEvent(id, payload as Parameters<typeof step.sendEvent>[1]),
              }
            : {}),
        },
      }),
  );
}

export const executionRenderWorker = createExecutionRenderWorker();
