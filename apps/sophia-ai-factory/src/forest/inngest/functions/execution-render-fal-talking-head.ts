/**
 * FAL Talking-Head A-Roll Failover Orchestrator for Execution Render Worker.
 *
 * When a hybrid-mode workspace has no HeyGen BYOK key connected, renders the
 * 9:16 A-Roll hook using `fal-ai/kling-video/ai-avatar/v2/pro` with automatic
 * failover to `fal-ai/bytedance/omnihuman/v2`, synthesizing a photorealistic
 * candid KOL portrait via `fal-ai/flux-pro/v1.1-ultra` (`raw: true`) when the
 * persona has no HTTPS portrait URL.
 *
 * Layer: forest (durable Inngest helper)
 * @module forest/inngest/functions/execution-render-fal-talking-head
 */

import { FalImageProvider } from '@/seed/ai/providers/fal-image-provider';
import { DEFAULT_MAX_RENDER_COST_CENTS } from '@/seed/config/affiliate-budget-defaults';
import { getD1 } from '@/seed/db/client';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { logger } from '@/seed/utils/logger-utility';
import {
  claimRenderSubmissionAttempt,
  getExecutionRun,
  recordRenderSubmission,
  transitionRun,
} from '@/tree/affiliate/execution';
import { verifyRenderReady } from '@/tree/affiliate/execution/render-verify';
import { resolveLockedCampaignSpeakerGender } from '@/tree/audience/persona-gender-resolver';
import {
  FAST_ADAPTIVE_MAX_TALKING_HEAD_POLLS,
  generateFluxUltraRawImage,
  resolveFastAdaptivePollSleep,
} from '@/tree/video/flagship-2026-radar';
import {
  pollFalTalkingHeadJob,
  submitFalTalkingHeadWithFailover,
} from '@/tree/video/realism';
// eslint-disable-next-line no-restricted-imports -- forest→land orchestration per cross-layer-orchestration.md
import { getPersonaById } from '@/land/personas';

const MAX_TALKING_HEAD_POLLS = FAST_ADAPTIVE_MAX_TALKING_HEAD_POLLS;

export interface FalTalkingHeadStep {
  run: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
  sleep: (name: string, duration: string) => Promise<void>;
}

export type FalTalkingHeadOutcome =
  | { kind: 'completed'; mediaUrl: string; durationSec?: number }
  | { kind: 'converged' }
  | { kind: 'blocked_uncertain'; reason: 'UNCERTAIN_OUTCOME' }
  | { kind: 'failed'; errorMessage: string }
  | { kind: 'timeout' };

type TalkingHeadSubmitResult =
  | { kind: 'completed'; mediaUrl: string; durationSec?: number }
  | { kind: 'queued'; statusUrl: string; responseUrl?: string; durationSec?: number }
  | { kind: 'blocked_uncertain'; reason: 'UNCERTAIN_OUTCOME' }
  | { kind: 'failed'; errorMessage: string };

type TalkingHeadPollCheckResult =
  | { kind: 'converged' }
  | { kind: 'completed'; mediaUrl: string }
  | { kind: 'blocked_uncertain' }
  | { kind: 'failed'; errorMessage: string }
  | { kind: 'pending' };

const FLUX_DEV_PORTRAIT_MODEL = 'fal-ai/flux/dev';
const FLUX_SCHNELL_PORTRAIT_MODEL = 'fal-ai/flux/schnell';
const FLUX_DEV_MIN_BUDGET_CENTS = 100;

function buildGenderLockedDaylightPortraitPrompt(params: {
  speakerGender: 'male' | 'female';
  locale?: 'en' | 'vi';
  niche: string;
  aspectRatio?: '9:16' | '16:9' | '1:1';
}): string {
  const isVi = params.locale === 'vi';
  const framingPrefix =
    params.aspectRatio === '16:9'
      ? 'Horizontal 16:9 widescreen'
      : params.aspectRatio === '1:1'
        ? 'Square 1:1'
        : 'Vertical 9:16';
  const subject = isVi
    ? params.speakerGender === 'male'
      ? 'authentic 28-year-old Vietnamese male tech creator (young East/Southeast Asian man, clean natural grooming, casual smart crewneck)'
      : 'authentic 27-year-old Vietnamese female tech creator (young East/Southeast Asian woman, natural hair and casual smart top)'
    : params.speakerGender === 'male'
      ? 'authentic 29-year-old male tech creator (man, casual smart crewneck)'
      : 'authentic 28-year-old female tech creator (woman, casual smart top)';

  return `${subject}, ${params.niche} specialist. ${framingPrefix} medium chest-up handheld iPhone 16 Pro 24mm f/1.78 shot (head and upper torso framed in upper two-thirds with clean lower-third chest space below chin), bright natural 5400K window daylight in a lived-in modern home office, natural skin pores, direct friendly eye contact at camera, strictly NO extreme mugshot close-up, NO heavy dark shadows, NO text, NO watermarks`;
}

function isNonRetryablePortraitError(err: { code: string; statusCode?: number }): boolean {
  return (
    err.statusCode === 401 ||
    err.statusCode === 403 ||
    err.code === 'HTTP_401' ||
    err.code === 'HTTP_403' ||
    err.code === 'CIRCUIT_BREAKER_OPEN'
  );
}

type FlagshipPortraitOutcome =
  | { kind: 'ok'; url: string }
  | { kind: 'abort' }
  | { kind: 'fallback' };

async function trySynthesizeFlagshipPortrait(params: {
  falApiKey: string;
  prompt: string;
  tenantId: string;
  aspectRatio?: '9:16' | '16:9' | '1:1';
}): Promise<FlagshipPortraitOutcome> {
  const aspectRatio = params.aspectRatio ?? '9:16';
  try {
    const ultra = await generateFluxUltraRawImage({
      apiKey: params.falApiKey,
      prompt: params.prompt,
      aspectRatio,
      userId: params.tenantId,
    });
    if (ultra.ok && isSafePublicHttpsUrl(ultra.value.imageUrl)) {
      return { kind: 'ok', url: ultra.value.imageUrl };
    }
    if (!ultra.ok) {
      if (isNonRetryablePortraitError(ultra.error)) {
        return { kind: 'abort' };
      }
      logger.warn('executionRenderFalTalkingHead: flux-pro/v1.1-ultra portrait failed, falling back to flux/dev', {
        code: ultra.error.code,
        error: ultra.error.message,
      });
    }
  } catch (err) {
    logger.warn('executionRenderFalTalkingHead: flux-pro/v1.1-ultra threw, falling back to flux/dev', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  try {
    const devProvider = new FalImageProvider({
      apiKey: params.falApiKey,
      model: FLUX_DEV_PORTRAIT_MODEL,
      baseUrl: 'https://fal.run/',
      keyRef: params.tenantId,
    });
    const generated = await devProvider.generate({ prompt: params.prompt, aspectRatio });
    if (isSafePublicHttpsUrl(generated.assetRef)) {
      return { kind: 'ok', url: generated.assetRef };
    }
  } catch (err) {
    logger.warn('executionRenderFalTalkingHead: flux/dev portrait failed, falling back to flux/schnell', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return { kind: 'fallback' };
}

export async function resolveOrSynthesizePortraitUrl(params: {
  db: D1Database;
  tenantId: string;
  personaId?: string;
  falApiKey: string;
  speakerGender?: 'male' | 'female';
  locale?: 'en' | 'vi';
  maxRenderCostCents?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1';
}): Promise<string | null> {
  const aspectRatio = params.aspectRatio ?? '9:16';
  let niche = 'SaaS & creator economy';
  let persona: Awaited<ReturnType<typeof getPersonaById>> = null;
  if (params.personaId) {
    persona = await getPersonaById(params.db, params.tenantId, params.personaId);
    if (persona?.heygenAvatarLookId && isSafePublicHttpsUrl(persona.heygenAvatarLookId)) {
      return persona.heygenAvatarLookId;
    }
    if (persona?.niche) niche = persona.niche;
  }

  const resolvedGender =
    params.speakerGender ??
    resolveLockedCampaignSpeakerGender({
      niche: persona?.niche ?? 'saas_global',
      personaDisplayName: persona?.displayName,
      personaSlug: persona?.slug,
      personaToneRules: (persona?.toneRules as Record<string, unknown> | undefined) ?? null,
    });

  const prompt = buildGenderLockedDaylightPortraitPrompt({
    speakerGender: resolvedGender,
    locale: params.locale,
    niche,
    aspectRatio,
  });

  if ((params.maxRenderCostCents ?? DEFAULT_MAX_RENDER_COST_CENTS) >= FLUX_DEV_MIN_BUDGET_CENTS) {
    const flagship = await trySynthesizeFlagshipPortrait({
      falApiKey: params.falApiKey,
      prompt,
      tenantId: params.tenantId,
      aspectRatio,
    });
    if (flagship.kind === 'ok') return flagship.url;
    if (flagship.kind === 'abort') return null;
  }

  const schnellProvider = new FalImageProvider({
    apiKey: params.falApiKey,
    model: FLUX_SCHNELL_PORTRAIT_MODEL,
    baseUrl: 'https://fal.run/',
    keyRef: params.tenantId,
  });
  const generated = await schnellProvider.generate({ prompt, aspectRatio });
  return isSafePublicHttpsUrl(generated.assetRef) ? generated.assetRef : null;
}

async function blockRunForReason(
  db: D1Database,
  tenantId: string,
  runId: string,
  failureReason: string,
): Promise<void> {
  await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', { failureReason });
}

async function claimTalkingHeadSubmissionOrBlock(
  db: D1Database,
  tenantId: string,
  runId: string,
  existingProviderJobId: string | null,
): Promise<{ ok: true } | { ok: false; outcome: TalkingHeadSubmitResult }> {
  if (existingProviderJobId) {
    await blockRunForReason(
      db,
      tenantId,
      runId,
      'UNCERTAIN_OUTCOME: FAL talking-head job already bound on replay',
    );
    return { ok: false, outcome: { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' } };
  }
  const claimed = await claimRenderSubmissionAttempt(db, tenantId, runId);
  if (!claimed.ok) {
    if (claimed.error === 'UNCERTAIN_PRIOR_SUBMIT') {
      await blockRunForReason(
        db,
        tenantId,
        runId,
        'UNCERTAIN_OUTCOME: prior FAL talking-head submission did not record job id',
      );
      return { ok: false, outcome: { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' } };
    }
    throw new Error(claimed.error);
  }
  if (claimed.value.replayed && claimed.value.providerJobId) {
    await blockRunForReason(
      db,
      tenantId,
      runId,
      'UNCERTAIN_OUTCOME: duplicate FAL talking-head submission prevented on replay',
    );
    return { ok: false, outcome: { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' } };
  }
  return { ok: true };
}

async function submitTalkingHeadStep(params: {
  tenantId: string;
  runId: string;
  userId?: string;
  personaId?: string;
  portraitUrl?: string;
  speakerGender?: 'male' | 'female';
  locale?: 'en' | 'vi';
  maxRenderCostCents?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  arollAudioUrl: string;
  arollDurationSec?: number;
  resolveFalKey: () => Promise<string | null>;
}): Promise<TalkingHeadSubmitResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, params.tenantId, params.runId);
  if (!run || run.state !== 'render_queued') {
    throw new Error(`RUN_NOT_RENDER_QUEUED: ${run?.state ?? 'missing'}`);
  }

  // Re-verify approval, kill switch, budget, and BYOK key right before any paid call.
  const ready = await verifyRenderReady({
    db,
    tenantId: params.tenantId,
    run,
    resolveApiKey: () => params.resolveFalKey(),
  });
  if (!ready.ok) {
    if (ready.code === 'KILL_SWITCH_ACTIVE') {
      await blockRunForReason(db, params.tenantId, params.runId, ready.message);
      return { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' };
    }
    return { kind: 'failed', errorMessage: `${ready.code}: ${ready.message}` };
  }

  // Fail closed on replay/concurrency before spending Flux or Kling/OmniHuman credits.
  const claimResult = await claimTalkingHeadSubmissionOrBlock(
    db,
    params.tenantId,
    params.runId,
    run.providerJobId,
  );
  if (!claimResult.ok) return claimResult.outcome;

  const portraitUrl =
    params.portraitUrl && isSafePublicHttpsUrl(params.portraitUrl)
      ? params.portraitUrl
      : await resolveOrSynthesizePortraitUrl({
          db,
          tenantId: params.tenantId,
          personaId: params.personaId,
          falApiKey: ready.apiKey,
          speakerGender: params.speakerGender,
          locale: params.locale,
          maxRenderCostCents: params.maxRenderCostCents ?? ready.maxRenderCostCents,
          aspectRatio: params.aspectRatio ?? ready.aspectRatio,
        });
  if (!portraitUrl) {
    return { kind: 'failed', errorMessage: 'FAL_PORTRAIT_SYNTHESIS_FAILED' };
  }

  const submitted = await submitFalTalkingHeadWithFailover({
    apiKey: ready.apiKey,
    imageUrl: portraitUrl,
    audioUrl: params.arollAudioUrl,
    durationSec: params.arollDurationSec ?? 12,
    userId: params.userId,
    prompt: 'Natural conversational UGC presenter speaking directly to camera with subtle hand and head movement.',
  });
  if (!submitted.ok) {
    return { kind: 'failed', errorMessage: `${submitted.error.code}: ${submitted.error.message}` };
  }

  const recorded = await recordRenderSubmission(
    db,
    params.tenantId,
    params.runId,
    `fal_th:${submitted.value.jobId}`,
  );
  if (!recorded.ok) throw new Error(recorded.error);

  if (submitted.value.status === 'COMPLETED' && submitted.value.videoUrl) {
    return {
      kind: 'completed',
      mediaUrl: submitted.value.videoUrl,
      durationSec: params.arollDurationSec,
    };
  }
  if (!submitted.value.statusUrl) {
    return { kind: 'failed', errorMessage: 'FAL_TALKING_HEAD_MISSING_STATUS_URL' };
  }
  logger.info('executionRenderWorker: FAL talking-head A-Roll job submitted', {
    runId: params.runId,
    modelId: submitted.value.modelId,
    jobId: submitted.value.jobId,
  });
  return {
    kind: 'queued',
    statusUrl: submitted.value.statusUrl,
    responseUrl: submitted.value.responseUrl,
    durationSec: params.arollDurationSec,
  };
}

async function checkTalkingHeadPollOnce(params: {
  tenantId: string;
  runId: string;
  userId?: string;
  statusUrl: string;
  responseUrl?: string;
  resolveFalKey: () => Promise<string | null>;
}): Promise<TalkingHeadPollCheckResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, params.tenantId, params.runId);
  if (!run) throw new Error('RUN_NOT_FOUND');
  if (run.state === 'rendered') return { kind: 'converged' };
  if (run.state !== 'render_queued') {
    return { kind: 'failed', errorMessage: `RUN_NOT_RENDER_QUEUED: ${run.state}` };
  }

  const ready = await verifyRenderReady({
    db,
    tenantId: params.tenantId,
    run,
    resolveApiKey: () => params.resolveFalKey(),
  });
  if (!ready.ok) {
    if (ready.code === 'KILL_SWITCH_ACTIVE') {
      await blockRunForReason(db, params.tenantId, params.runId, ready.message);
      return { kind: 'blocked_uncertain' };
    }
    return { kind: 'failed', errorMessage: `${ready.code}: ${ready.message}` };
  }

  const polled = await pollFalTalkingHeadJob({
    apiKey: ready.apiKey,
    statusUrl: params.statusUrl,
    responseUrl: params.responseUrl,
    userId: params.userId,
    maxWaitMs: 0,
    pollIntervalMs: 1,
  });
  if (polled.ok) {
    return { kind: 'completed', mediaUrl: polled.value.videoUrl };
  }
  if (polled.error.code === 'FAL_POLL_TIMEOUT') {
    return { kind: 'pending' };
  }
  return {
    kind: 'failed',
    errorMessage: `${polled.error.code}: ${polled.error.message}`,
  };
}

export async function runFalTalkingHeadARollFallback(params: {
  renderStep: FalTalkingHeadStep;
  tenantId: string;
  runId: string;
  userId?: string;
  personaId?: string;
  portraitUrl?: string;
  speakerGender?: 'male' | 'female';
  locale?: 'en' | 'vi';
  maxRenderCostCents?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  arollAudioUrl: string;
  arollDurationSec?: number;
  resolveFalKey: () => Promise<string | null>;
}): Promise<FalTalkingHeadOutcome> {
  const submitted = await params.renderStep.run('submit-fal-talking-head', async () =>
    submitTalkingHeadStep(params),
  );
  if (submitted.kind === 'completed') {
    return { kind: 'completed', mediaUrl: submitted.mediaUrl, durationSec: submitted.durationSec };
  }
  if (submitted.kind === 'blocked_uncertain') {
    return { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' };
  }
  if (submitted.kind === 'failed') {
    return { kind: 'failed', errorMessage: submitted.errorMessage };
  }

  for (let poll = 1; poll <= MAX_TALKING_HEAD_POLLS; poll += 1) {
    await params.renderStep.sleep(`await-fal-talking-head-${poll}`, resolveFastAdaptivePollSleep(poll));
    const checked = await params.renderStep.run<TalkingHeadPollCheckResult>(
      `check-fal-talking-head-${poll}`,
      async () =>
        checkTalkingHeadPollOnce({
          tenantId: params.tenantId,
          runId: params.runId,
          userId: params.userId,
          statusUrl: submitted.statusUrl,
          responseUrl: submitted.responseUrl,
          resolveFalKey: params.resolveFalKey,
        }),
    );

    if (checked.kind === 'converged') return { kind: 'converged' };
    if (checked.kind === 'blocked_uncertain') {
      return { kind: 'blocked_uncertain', reason: 'UNCERTAIN_OUTCOME' };
    }
    if (checked.kind === 'completed') {
      return {
        kind: 'completed',
        mediaUrl: checked.mediaUrl,
        durationSec: submitted.durationSec,
      };
    }
    if (checked.kind === 'failed') {
      return { kind: 'failed', errorMessage: checked.errorMessage };
    }
  }

  return { kind: 'timeout' };
}
