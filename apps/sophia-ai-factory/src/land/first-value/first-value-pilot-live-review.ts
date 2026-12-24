/**
 * Live AI provider review creation flow for Customer Pilot (/api/first-value).
 *
 * Handles idempotency replay short-circuiting, atomic slot reservation,
 * live script generation with structure validation, and durable persistence.
 *
 * @module land/first-value/first-value-pilot-live-review
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  validateParsedScriptStructure,
  type ScriptOutput,
} from '@/seed/ai/script-generator';
import {
  resolvePilotRefererOrigin,
  type PilotFundingMode,
} from '@/seed/pilot/pilot-access-policy';
import { getProvenanceLabel } from '@/tree/first-value/first-value-contract';
import {
  computeCreatePayloadHash,
  createOrReplayReview,
  findReviewByIdempotencyKey,
} from '@/tree/first-value/first-value-review-repo';
import {
  clearPilotInFlightLock,
  getPilotQuotaStatus,
  reservePilotGenerationSlot,
} from '@/tree/first-value/pilot-state-repo';
import {
  jsonPrivate,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import {
  buildReservationRejectionResponse,
  handleLiveScriptGenerationError,
  resolveLiveReviewProviderAuth,
  safeRecordPilotEvent,
  type PilotCostConfig,
  type PilotLiveUser,
  type PilotReservationResult,
  type PilotRuntimeDeps,
} from './first-value-pilot-live-helpers';

export async function persistLiveReviewAndRespond(
  d1: D1Database,
  args: {
    readonly userId: string;
    readonly payload: Extract<FirstValuePostPayload, { action: 'create_review' }>;
    readonly idempotencyKey: string;
    readonly payloadHash: string;
    readonly validatedScript: ScriptOutput;
    readonly fundingMode: PilotFundingMode;
    readonly costConfig: PilotCostConfig;
    readonly reservation: Extract<PilotReservationResult, { outcome: 'reserved' }>;
    readonly nowMs: number;
    readonly nowIso: string;
  },
): Promise<NextResponse> {
  const {
    userId,
    payload,
    idempotencyKey,
    payloadHash,
    validatedScript,
    fundingMode,
    costConfig,
    reservation,
    nowMs,
    nowIso,
  } = args;

  let result: Awaited<ReturnType<typeof createOrReplayReview>>;
  try {
    result = await createOrReplayReview(d1, {
      artifactId: `fv_${crypto.randomUUID()}`,
      orgId: payload.orgId,
      userId,
      missionId: payload.missionId,
      idempotencyKey,
      payloadHash,
      provenance: 'live_provider',
      provenanceLabel: getProvenanceLabel('live_provider'),
      topic: payload.topic,
      audience: payload.audience,
      durationSec: payload.durationSec,
      script: validatedScript,
      receiptId: payload.receipt?.receiptId ?? `pilot_${fundingMode}_${nowMs}`,
      mcuAccountingRef: `pilot_free_${fundingMode}`,
      mcuCharged: 0,
      nowIso,
    });
  } catch {
    await clearPilotInFlightLock(d1, {
      orgId: payload.orgId,
      userId,
      nowIso,
      expectedLockUntilMs: reservation.lockUntilMs,
    }).catch(() => {});
    return jsonPrivate(
      { code: 'STORAGE_WRITE_FAILED', error: 'Failed to persist review artifact' },
      500,
    );
  }

  // Provider call has already executed; release only this request's concurrency lock
  // and retain consumed quota/spend even if a racing duplicate key replayed or conflicted.
  await clearPilotInFlightLock(d1, {
    orgId: payload.orgId,
    userId,
    nowIso,
    expectedLockUntilMs: reservation.lockUntilMs,
  }).catch(() => {});

  if (result.outcome === 'idempotency_conflict') {
    return jsonPrivate(
      {
        code: 'IDEMPOTENCY_PAYLOAD_CONFLICT',
        error: 'Idempotency key already used with a different payload',
        existingArtifactId: result.existingArtifactId,
      },
      409,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId,
    eventName: 'GENERATION_SUCCEEDED',
    artifactId: result.record.artifactId,
    metadata: {
      fundingMode,
      modelId: costConfig.modelId,
      sceneCount: validatedScript.scenes.length,
    },
    nowIso,
  });

  return jsonPrivate(
    {
      review: result.record,
      fundingMode,
      quota: reservation.quota,
      idempotentReplay: result.outcome === 'replayed',
      publicPublished: false,
      paidInferenceExecuted: true,
    },
    result.outcome === 'created' ? 201 : 200,
  );
}

export async function handleLiveProviderCreateReview(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'create_review' }>,
  idempotencyKey: string,
  deps: PilotRuntimeDeps,
): Promise<NextResponse> {
  const env = deps.env ?? process.env;
  const auth = await resolveLiveReviewProviderAuth(d1, user.id, payload.orgId, env, deps);
  if (!auth.ok) return auth.response;

  const { costConfig, fundingMode, resolvedApiKey, generateLiveScript } = auth;
  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const payloadHash = await computeCreatePayloadHash({
    missionId: payload.missionId,
    topic: payload.topic,
    audience: payload.audience,
    durationSec: payload.durationSec,
    provenance: 'live_provider',
    ...(payload.referenceScript ? { referenceScript: payload.referenceScript } : {}),
  });

  // Short-circuit idempotent replays BEFORE reserving quota or calling the live AI provider.
  const existing = await findReviewByIdempotencyKey(d1, {
    orgId: payload.orgId,
    userId: user.id,
    idempotencyKey,
  });
  if (existing) {
    if (existing.payloadHash !== payloadHash) {
      return jsonPrivate(
        {
          code: 'IDEMPOTENCY_PAYLOAD_CONFLICT',
          error: 'Idempotency key already used with a different payload',
          existingArtifactId: existing.artifactId,
        },
        409,
      );
    }
    const currentQuota = await getPilotQuotaStatus(d1, {
      orgId: payload.orgId,
      userId: user.id,
      maxGenerations: costConfig.maxGenerations,
      maxEstimatedSpendMicroUsd: costConfig.maxEstimatedSpendMicroUsd,
    });
    return jsonPrivate(
      {
        review: existing,
        fundingMode,
        quota: currentQuota,
        idempotentReplay: true,
        publicPublished: false,
        paidInferenceExecuted: false,
      },
      200,
    );
  }

  const reservation = await reservePilotGenerationSlot(d1, {
    orgId: payload.orgId,
    userId: user.id,
    maxGenerations: costConfig.maxGenerations,
    cooldownMs: costConfig.cooldownMs,
    nowMs,
    maxEstimatedSpendMicroUsd: costConfig.maxEstimatedSpendMicroUsd,
    estimatedCostPerAttemptMicroUsd: costConfig.estimatedCostPerAttemptMicroUsd,
    inFlightLockMs: costConfig.inFlightLockMs,
  });

  if (reservation.outcome !== 'reserved') {
    return buildReservationRejectionResponse(reservation);
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'BRIEF_SUBMITTED',
    metadata: { durationSec: payload.durationSec, fundingMode },
    nowIso,
  });
  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'GENERATION_REQUESTED',
    metadata: { fundingMode, modelId: costConfig.modelId },
    nowIso,
  });

  let validatedScript: ScriptOutput;
  try {
    const rawScript = await generateLiveScript({
      topic: payload.topic,
      audience: payload.audience,
      durationSec: payload.durationSec,
      ...(payload.referenceScript ? { referenceScript: payload.referenceScript } : {}),
      userId: user.id,
      apiKey: resolvedApiKey,
      model: costConfig.modelId,
      maxTokens: costConfig.maxOutputTokens,
      maxRetries: costConfig.maxRetries,
      timeoutMs: costConfig.timeoutMs,
      referer: resolvePilotRefererOrigin(env),
    });
    validatedScript = validateParsedScriptStructure(rawScript, {
      minScenes: 3,
      targetDurationSec: payload.durationSec,
    });
  } catch (err) {
    return handleLiveScriptGenerationError(d1, {
      orgId: payload.orgId,
      userId: user.id,
      nowIso,
      fundingMode,
      costConfig,
      lockUntilMs: reservation.lockUntilMs,
      err,
    });
  }

  return persistLiveReviewAndRespond(d1, {
    userId: user.id,
    payload,
    idempotencyKey,
    payloadHash,
    validatedScript,
    fundingMode,
    costConfig,
    reservation,
    nowMs,
    nowIso,
  });
}
