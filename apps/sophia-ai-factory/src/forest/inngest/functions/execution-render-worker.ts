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
import { getD1 } from '@/seed/db/client';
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
import { getPersonaById } from '@/land/personas';
import {
  pollFalComposeStatusOnce,
  submitFalComposeJob,
} from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';
import {
  downloadVerifiedFalBytes,
  heyGenRenderAdapter,
  type RenderAdapter,
} from '@/land/video/render/render-adapter';
import {
  resolveRenderAssetHttpsUrl,
  uploadRenderAssetToVideoBucket,
} from '@/land/video/storage/r2-render-asset-url';
import { storeVerifiedMedia } from '@/land/video/storage/verified-media-store';

const MAX_POLLS = 40;
const POLL_SLEEP = '45s';
const MAX_FAL_POLLS = 20;
const FAL_POLL_SLEEP = '15s';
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
    }
  | {
      ok: false;
      code:
        | RenderReadyErrorCode
        | 'BAD_EVENT'
        | 'RUN_NOT_FOUND'
        | 'DB_UNAVAILABLE'
        | 'HYBRID_COMPOSER_PREREQUISITE_MISSING';
      message: string;
      state?: string;
    };

interface RunRenderExtras {
  voiceoverR2Key: string | null;
  voiceoverAudioUrl: string | null;
  renderMode: string | null;
}

interface DispatchRenderExtras {
  userId: string | null;
  renderMode: string | null;
  brollScreenR2Key: string | null;
  voiceoverR2Key: string | null;
  voiceoverAudioUrl: string | null;
}

interface ResolvedHybridContext {
  isHybridMode: boolean;
  userId: string | null;
  brollScreenR2Key: string | null;
  voiceoverR2Key: string | null;
  voiceoverAudioUrl: string | null;
}

async function resolveByokKey(userId: string): Promise<string | null> {
  try {
    const result = await getHeyGenKey({ userId, fallbackToPlatform: false });
    return result?.key ?? null;
  } catch {
    return null;
  }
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

async function loadRunRenderExtras(
  db: D1Database,
  tenantId: string,
  runId: string,
): Promise<RunRenderExtras> {
  try {
    const row = await db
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
      voiceoverR2Key: readOptionalTrimmedString(row?.voiceover_r2_key),
      voiceoverAudioUrl: readOptionalTrimmedString(row?.voiceover_audio_url),
      renderMode: readOptionalTrimmedString(row?.render_mode),
    };
  } catch {
    return { voiceoverR2Key: null, voiceoverAudioUrl: null, renderMode: null };
  }
}

async function loadDispatchRenderExtras(
  db: D1Database,
  tenantId: string,
  approvalId: string | null,
): Promise<DispatchRenderExtras> {
  if (!approvalId) {
    return {
      userId: null,
      renderMode: null,
      brollScreenR2Key: null,
      voiceoverR2Key: null,
      voiceoverAudioUrl: null,
    };
  }
  const approval = await getCampaignApprovalById(db, tenantId, approvalId);
  if (!approval?.dispatchJson) {
    return {
      userId: null,
      renderMode: null,
      brollScreenR2Key: null,
      voiceoverR2Key: null,
      voiceoverAudioUrl: null,
    };
  }
  try {
    const parsed = JSON.parse(approval.dispatchJson) as Record<string, unknown>;
    return {
      userId: readOptionalTrimmedString(parsed.userId),
      renderMode: readOptionalTrimmedString(parsed.renderMode),
      brollScreenR2Key:
        readOptionalTrimmedString(parsed.brollScreenR2Key) ??
        readOptionalTrimmedString(parsed.brollAssetUrl) ??
        readOptionalTrimmedString(parsed.brollUrl),
      voiceoverR2Key: readOptionalTrimmedString(parsed.voiceoverR2Key),
      voiceoverAudioUrl: readOptionalTrimmedString(parsed.voiceoverAudioUrl),
    };
  } catch {
    return {
      userId: null,
      renderMode: null,
      brollScreenR2Key: null,
      voiceoverR2Key: null,
      voiceoverAudioUrl: null,
    };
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
  const isHybridMode = isExplicitHybrid || run.reservedCostCents <= HYBRID_COST_GUARD_THRESHOLD_CENTS;
  return {
    isHybridMode,
    userId: dispatchExtras.userId,
    brollScreenR2Key: dispatchExtras.brollScreenR2Key,
    voiceoverR2Key: runExtras.voiceoverR2Key ?? dispatchExtras.voiceoverR2Key,
    voiceoverAudioUrl: runExtras.voiceoverAudioUrl ?? dispatchExtras.voiceoverAudioUrl,
  };
}

async function verifyHybridPrerequisites(
  tenantId: string,
  ctx: ResolvedHybridContext,
): Promise<{ ok: true; falApiKey: string; brollScreenR2Key: string } | { ok: false; message: string }> {
  const falApiKey = await resolveFalByokKey(ctx.userId, tenantId);
  if (!falApiKey) {
    return {
      ok: false,
      message:
        'Hybrid 12s/48s render requires a BYOK fal.ai API key before calling HeyGen (refusing full 60s fallback)',
    };
  }
  if (!ctx.brollScreenR2Key) {
    return {
      ok: false,
      message:
        'Hybrid 12s/48s render requires a B-Roll screen asset before calling HeyGen (refusing full 60s fallback)',
    };
  }
  return { ok: true, falApiKey, brollScreenR2Key: ctx.brollScreenR2Key };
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

async function loadAndVerify(tenantId: string, runId: string): Promise<LoadResult> {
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
  const ready = await verifyRenderReady({ db, tenantId, run, resolveApiKey: resolveByokKey });
  if (!ready.ok) {
    return { ok: false, code: ready.code, message: ready.message };
  }
  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  if (hybridCtx.isHybridMode) {
    const prereq = await verifyHybridPrerequisites(tenantId, hybridCtx);
    if (!prereq.ok) {
      return {
        ok: false,
        code: 'HYBRID_COMPOSER_PREREQUISITE_MISSING',
        message: prereq.message,
      };
    }
  }
  // Secrets never leave the step: only non-secret context is returned.
  return {
    ok: true,
    scriptBody: ready.scriptBody,
    approvalId: ready.approvalId,
    campaignId: run.campaignId,
    existingJobId: run.providerJobId,
    isHybridMode: hybridCtx.isHybridMode,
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
  const prereq = await verifyHybridPrerequisites(tenantId, hybridCtx);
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
  const ready = await verifyRenderReady({ db, tenantId, run, resolveApiKey: resolveByokKey });
  if (!ready.ok) {
    throw await recordTerminalAndThrow(db, tenantId, runId, ready.code, ready.message);
  }

  const hybridCtx = await assertHybridPrerequisitesOrThrow(db, tenantId, run);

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

  const personaParams = await resolveSubmitPersonaParams(db, tenantId, ready.personaId);
  // In Hybrid 12s/48s mode, do NOT pass the full 60s voiceover.mp3 audioUrl to HeyGen
  // (audio-driven mode bills HeyGen for the entire 60s audio track, defeating the <=45c cap).
  // HeyGen renders only the <=30-word 12s A-Roll script; fal.ai overlays the full 60s voiceover.
  const audioUrl = hybridCtx.isHybridMode
    ? undefined
    : await resolveVoiceoverAudioUrl(tenantId, hybridCtx);
  const submitScriptBody = hybridCtx.isHybridMode
    ? extractHybridARollScript(ready.scriptBody).aRollScript
    : ready.scriptBody;

  const { providerJobId } = await adapter.submit({
    scriptBody: submitScriptBody,
    title: run.campaignId,
    apiKey: ready.apiKey,
    ...(audioUrl ? { audioUrl } : {}),
    ...(personaParams ?? {}),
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
  const ready = await verifyRenderReady({ db, tenantId, run, resolveApiKey: resolveByokKey });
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

async function persistVerifiedBytes(
  db: D1Database,
  tenantId: string,
  runId: string,
  bytes: Uint8Array,
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const saved = await storeVerifiedMedia(tenantId, runId, bytes);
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

async function verifyAndStoreStep(
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  mediaUrl: string,
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const bytes = await adapter.downloadBytes(mediaUrl);
  return persistVerifiedBytes(db, tenantId, runId, bytes, durationSec);
}

type HybridComposeSubmitStepResult =
  | { kind: 'completed'; outputVideoUrl: string }
  | { kind: 'queued'; statusUrl: string; responseUrl: string }
  | { kind: 'failed'; reason: string };

async function stageARollAndSubmitFalComposeStep(
  adapter: RenderAdapter,
  tenantId: string,
  runId: string,
  arollMediaUrl: string,
): Promise<HybridComposeSubmitStepResult> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const run = await getExecutionRun(db, tenantId, runId);
  if (!run) throw new Error('RUN_NOT_FOUND');

  const hybridCtx = await resolveHybridContext(db, tenantId, run);
  const prereq = await verifyHybridPrerequisites(tenantId, hybridCtx);
  if (!prereq.ok) {
    return { kind: 'failed', reason: `HYBRID_COMPOSER_PREREQUISITE_MISSING: ${prereq.message}` };
  }

  const arollBytes = await adapter.downloadBytes(arollMediaUrl);
  const stagedARoll = await uploadRenderAssetToVideoBucket({
    tenantId,
    runId,
    filename: 'aroll-hook.mp4',
    bytes: arollBytes,
    contentType: 'video/mp4',
  });

  const outcome = await submitFalComposeJob(
    {
      jobId: runId,
      tenantId,
      visualR2Key: stagedARoll.httpsUrl,
      audioR2Key: hybridCtx.voiceoverR2Key ?? hybridCtx.voiceoverAudioUrl ?? undefined,
      hybridTracks: {
        arollHookR2Key: stagedARoll.httpsUrl,
        brollScreenR2Key: prereq.brollScreenR2Key,
      },
    },
    prereq.falApiKey,
  );

  if (outcome.kind === 'completed') {
    return { kind: 'completed', outputVideoUrl: outcome.outputVideoUrl };
  }
  if (outcome.kind === 'queued') {
    return { kind: 'queued', statusUrl: outcome.statusUrl, responseUrl: outcome.responseUrl };
  }
  return { kind: 'failed', reason: outcome.reason };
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
  const polled = await pollFalComposeStatusOnce(statusUrl, responseUrl, falApiKey);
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
): Promise<FalPollStepOutcome> {
  let currentResponseUrl = initialResponseUrl;
  for (let poll = 1; poll <= MAX_FAL_POLLS; poll += 1) {
    await step.sleep(`await-fal-compose-${poll}`, FAL_POLL_SLEEP);
    const checked = await step.run(`check-fal-compose-${poll}`, async () =>
      checkFalComposeOnceStep(tenantId, runId, statusUrl, currentResponseUrl),
    );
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

async function verifyAndStoreHybridStep(
  tenantId: string,
  runId: string,
  composedVideoUrl: string,
  durationSec: number | undefined,
): Promise<StoredRenderSummary> {
  const db = await getD1();
  if (!db) throw new Error('DB_UNAVAILABLE');
  const bytes = await downloadVerifiedFalBytes(composedVideoUrl);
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

async function runHybridComposeAndStore(params: {
  renderStep: RenderStep;
  adapter: RenderAdapter;
  tenantId: string;
  runId: string;
  arollMediaUrl: string;
  durationSec: number | undefined;
}): Promise<HybridComposeOutcome> {
  const { renderStep, adapter, tenantId, runId, arollMediaUrl, durationSec } = params;
  const composeSubmitted = await renderStep.run('stage-aroll-and-submit-fal-compose', async () =>
    stageARollAndSubmitFalComposeStep(adapter, tenantId, runId, arollMediaUrl),
  );
  if (composeSubmitted.kind === 'failed') {
    const db = await getD1();
    if (db) await failRun(db, tenantId, runId, `HYBRID_COMPOSE_FAILED: ${composeSubmitted.reason}`);
    return { ok: false, response: { status: 'FAILED', reason: 'HYBRID_COMPOSE_FAILED' } };
  }

  let composedVideoUrl: string;
  if (composeSubmitted.kind === 'completed') {
    composedVideoUrl = composeSubmitted.outputVideoUrl;
  } else {
    const falPolled = await pollFalComposeLoop(
      renderStep,
      tenantId,
      runId,
      composeSubmitted.statusUrl,
      composeSubmitted.responseUrl,
    );
    if (falPolled.kind === 'failed') {
      const db = await getD1();
      if (db) await failRun(db, tenantId, runId, `HYBRID_COMPOSE_FAILED: ${falPolled.reason}`);
      return { ok: false, response: { status: 'FAILED', reason: 'HYBRID_COMPOSE_FAILED' } };
    }
    if (falPolled.kind === 'timeout') {
      const db = await getD1();
      if (db) {
        await transitionRun(db, tenantId, runId, 'render_queued', 'blocked', {
          failureReason: 'UNCERTAIN_OUTCOME: fal.ai hybrid compose did not complete in time',
        });
      }
      return { ok: false, response: { status: 'BLOCKED', reason: 'UNCERTAIN_OUTCOME' } };
    }
    composedVideoUrl = falPolled.outputVideoUrl;
  }

  const stored = await renderStep.run('verify-and-store-hybrid', async () =>
    verifyAndStoreHybridStep(tenantId, runId, composedVideoUrl, durationSec),
  );
  return { ok: true, stored };
}

export function createExecutionRenderWorker(adapter: RenderAdapter = heyGenRenderAdapter) {
  return inngest.createFunction(
    { id: 'execution-render-worker', name: 'Execution Render Worker', retries: 3 },
    { event: 'execution.render.requested' },
    async ({ event, step }) => {
      const { tenantId, runId } = event.data as { tenantId: string; runId: string };

      const verified = await step.run('load-and-verify', async () =>
        loadAndVerify(tenantId, runId),
      );
      if (!verified.ok) {
        // A missing database is transient: throw so Inngest retries with
        // backoff instead of dropping the event.
        if (verified.code === 'DB_UNAVAILABLE') throw new Error('DB_UNAVAILABLE');
        // Permanent pre-conditions: record the truthful state, do not throw
        // (a retry cannot fix a missing approval/credential/script).
        return recordPreconditionFailure(verified, tenantId, runId);
      }

      const submitted = await step.run('submit-render', async () =>
        submitRenderStep(adapter, tenantId, runId, verified.existingJobId),
      );
      if (submitted.kind === 'blocked_uncertain') {
        return { status: 'BLOCKED' as const, reason: 'UNCERTAIN_OUTCOME' as const };
      }

      // Adapt the real Inngest step tools to the minimal RenderStep seam.
      // The cast is sound: every step result here is JSON-safe, so the
      // Jsonify round-trip preserves the declared shape.
      const renderStep: RenderStep = {
        run: <T>(name: string, fn: () => Promise<T>): Promise<T> =>
          step.run(name, fn) as Promise<T>,
        sleep: (name: string, duration: string) => step.sleep(name, duration),
      };
      const polled = await pollForMedia(renderStep, adapter, tenantId, runId, submitted.providerJobId);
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
    },
  );
}

export const executionRenderWorker = createExecutionRenderWorker();
