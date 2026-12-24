/**
 * Review lifecycle, private export, and stateless preview actions for /api/first-value.
 *
 * @module land/first-value/first-value-http-review-actions
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import { buildFirstValueCostPreview } from '@/seed/ai/cost/first-value-cost-preview';
import { selectModelForTier } from '@/seed/ai/script-generator';
import { isPilotRuntimeEnabled } from '@/seed/pilot/pilot-access-policy';
import {
  verifyHonestValidationReceipt,
  type HonestValidationReceipt,
} from '@/tree/byok/honest-validation-receipt';
import {
  buildDeterministicFixtureScript,
  getProvenanceLabel,
  renderFirstValueMarkdown,
  type FirstValueScriptArtifact,
} from '@/tree/first-value/first-value-contract';
import {
  computeCreatePayloadHash,
  createOrReplayReview,
  getReviewById,
  transitionReviewState,
  type DurableFirstValueReview,
} from '@/tree/first-value/first-value-review-repo';
import {
  executeWithMcuAuthorization,
  FIXTURE_ZERO_MCU_ACCOUNTING_REF,
} from '@/tree/first-value/mcu-authorization-contract';
import type { FirstValueHttpDeps, FirstValueHttpUser } from './first-value-http-handler';
import {
  jsonPrivate,
  resolveIdempotencyKey,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import {
  handleLiveProviderCreateReview,
  safeRecordPilotEvent,
} from './first-value-pilot-actions';

export function toContractArtifact(rec: DurableFirstValueReview): FirstValueScriptArtifact {
  return {
    artifactId: rec.artifactId,
    sessionId: rec.missionId,
    userId: rec.userId,
    orgId: rec.orgId,
    version: rec.version,
    idempotencyKey: rec.idempotencyKey,
    topic: rec.topic,
    audience: rec.audience,
    durationSec: rec.durationSec,
    provenance: rec.provenance,
    provenanceLabel: rec.provenanceLabel,
    script: rec.script,
    reviewState: rec.reviewState,
    acceptedAtIso: rec.acceptedAtIso,
    acceptedByUserId: rec.acceptedByUserId,
    rejectedAtIso: rec.rejectedAtIso,
    rejectionReason: rec.rejectionReason,
    publicPublished: false,
    mcuCharged: rec.mcuCharged,
    optionalNotificationDelivered: false,
    createdAtIso: rec.createdAtIso,
  };
}

export async function handleCreateReview(
  d1: D1Database,
  user: FirstValueHttpUser,
  payload: Extract<FirstValuePostPayload, { action: 'create_review' }>,
  idempotencyHeader: string | null,
  deps: FirstValueHttpDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  if (payload.provenance === 'live_provider') {
    return handleLiveProviderCreateReview(d1, user, payload, idem.key, {
      env: deps.pilotEnv,
      lookupOpenRouterByokKey: deps.lookupOpenRouterByokKey,
      generateLiveScript: deps.generateLiveScript,
      nowMs: deps.nowMs,
    });
  }

  if (!payload.receipt) {
    return jsonPrivate(
      { code: 'INVALID_OR_EXPIRED_RECEIPT', error: 'Validation receipt is required' },
      403,
    );
  }

  if (!deps.signingSecret) {
    return jsonPrivate(
      { code: 'RECEIPT_SIGNING_UNAVAILABLE', error: 'Receipt signing unavailable' },
      503,
    );
  }

  const nowMs = deps.nowMs ? deps.nowMs() : Date.now();
  const nowUnix = Math.floor(nowMs / 1000);
  const receiptCheck = await verifyHonestValidationReceipt(
    payload.receipt as unknown as HonestValidationReceipt,
    {
      userId: user.id,
      orgId: payload.orgId,
      signingSecret: deps.signingSecret,
      maxAgeSec: 900,
      nowUnix,
    },
  );
  if (!receiptCheck.valid) {
    return jsonPrivate(
      {
        code: 'INVALID_OR_EXPIRED_RECEIPT',
        reason: receiptCheck.reason,
        error: 'Validation receipt is invalid, expired, or tampered',
      },
      403,
    );
  }

  if (payload.receipt.checkedAtUnix > nowUnix + 60) {
    return jsonPrivate(
      {
        code: 'INVALID_OR_EXPIRED_RECEIPT',
        reason: 'RECEIPT_FUTURE_DATED',
        error: 'Validation receipt timestamp is in the future',
      },
      403,
    );
  }

  if (
    !payload.receipt.keyFormatAccepted ||
    !payload.receipt.keyStoredSecurely ||
    payload.receipt.providerAuthStatus === 'rejected'
  ) {
    return jsonPrivate(
      {
        code: 'INVALID_OR_EXPIRED_RECEIPT',
        reason: 'RECEIPT_PRECONDITION_FAILED',
        error: 'Validation receipt does not satisfy BYOK storage or provider authorization checks',
      },
      403,
    );
  }

  const execution = await executeWithMcuAuthorization({
    provenance: 'fixture_simulated',
    orgId: payload.orgId,
    userId: user.id,
    missionId: payload.missionId,
    idempotencyKey: idem.key,
    requiredMcu: 0,
    liveInferenceEnabled: false,
    providerAuthorized: false,
    runFixture: async () =>
      buildDeterministicFixtureScript(payload.topic, payload.audience, payload.durationSec),
  });

  if (!execution.ok) {
    return jsonPrivate({ code: execution.code, error: execution.error }, 403);
  }

  const payloadHash = await computeCreatePayloadHash({
    missionId: payload.missionId,
    topic: payload.topic,
    audience: payload.audience,
    durationSec: payload.durationSec,
    provenance: 'fixture_simulated',
    ...(payload.referenceScript ? { referenceScript: payload.referenceScript } : {}),
  });

  try {
    const result = await createOrReplayReview(d1, {
      artifactId: `fv_${crypto.randomUUID()}`,
      orgId: payload.orgId,
      userId: user.id,
      missionId: payload.missionId,
      idempotencyKey: idem.key,
      payloadHash,
      provenance: 'fixture_simulated',
      provenanceLabel: getProvenanceLabel('fixture_simulated'),
      topic: payload.topic,
      audience: payload.audience,
      durationSec: payload.durationSec,
      script: execution.output,
      receiptId: payload.receipt.receiptId,
      mcuAccountingRef: FIXTURE_ZERO_MCU_ACCOUNTING_REF,
      mcuCharged: 0,
      nowIso: new Date(nowMs).toISOString(),
    });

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

    return jsonPrivate(
      {
        review: result.record,
        idempotentReplay: result.outcome === 'replayed',
        publicPublished: false,
        paidInferenceExecuted: false,
      },
      result.outcome === 'created' ? 201 : 200,
    );
  } catch {
    return jsonPrivate(
      { code: 'STORAGE_WRITE_FAILED', error: 'Failed to persist review artifact' },
      500,
    );
  }
}

export async function handleTransitionAction(
  d1: D1Database,
  user: FirstValueHttpUser,
  payload: Extract<FirstValuePostPayload, { action: 'accept_review' | 'reject_review' }>,
  idempotencyHeader: string | null,
  deps: FirstValueHttpDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  const res = await transitionReviewState(d1, {
    artifactId: payload.artifactId,
    orgId: payload.orgId,
    userId: user.id,
    expectedVersion: payload.expectedVersion,
    decision: payload.action === 'accept_review' ? 'accept' : 'reject',
    reason: payload.action === 'reject_review' ? payload.reason : undefined,
    nowIso,
  });

  if (res.outcome === 'not_found') {
    return jsonPrivate({ code: 'ARTIFACT_NOT_FOUND', error: 'Review artifact not found' }, 404);
  }
  if (res.outcome === 'stale_version') {
    return jsonPrivate(
      { code: 'STALE_VERSION', error: 'Stale review version', currentVersion: res.currentVersion },
      409,
    );
  }
  if (res.outcome === 'already_finalized') {
    return jsonPrivate(
      {
        code: 'REVIEW_ALREADY_FINALIZED',
        error: 'Finalized review cannot be modified',
        review: res.record,
      },
      409,
    );
  }

  if (isPilotRuntimeEnabled(deps.pilotEnv)) {
    await safeRecordPilotEvent(d1, {
      orgId: payload.orgId,
      userId: user.id,
      eventName: 'SCRIPT_REVIEWED',
      artifactId: res.record.artifactId,
      metadata: { decision: payload.action === 'accept_review' ? 'accept' : 'reject' },
      nowIso,
    });
  }

  return jsonPrivate(
    {
      review: res.record,
      idempotentReplay: res.outcome === 'already_accepted',
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}

export async function handlePrivateExport(
  d1: D1Database,
  user: FirstValueHttpUser,
  payload: Extract<FirstValuePostPayload, { action: 'private_export' }>,
  idempotencyHeader: string | null,
  deps: FirstValueHttpDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  const review = await getReviewById(d1, {
    artifactId: payload.artifactId,
    orgId: payload.orgId,
    userId: user.id,
  });

  if (!review) {
    return jsonPrivate({ code: 'ARTIFACT_NOT_FOUND', error: 'Review artifact not found' }, 404);
  }

  if (review.reviewState !== 'accepted') {
    return jsonPrivate(
      {
        code: 'SCRIPT_NOT_ACCEPTED',
        error: 'Private export requires an explicitly accepted review',
        reviewState: review.reviewState,
      },
      409,
    );
  }

  const content =
    payload.format === 'markdown'
      ? renderFirstValueMarkdown(toContractArtifact(review))
      : review.script;

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  if (isPilotRuntimeEnabled(deps.pilotEnv)) {
    await safeRecordPilotEvent(d1, {
      orgId: payload.orgId,
      userId: user.id,
      eventName: 'SCRIPT_EXPORTED',
      artifactId: review.artifactId,
      metadata: { format: payload.format },
      nowIso,
    });
  }

  return jsonPrivate(
    {
      export: {
        artifactId: review.artifactId,
        orgId: review.orgId,
        version: review.version,
        privateArtifactRef: review.privateArtifactRef,
        provenance: review.provenance,
        provenanceLabel: review.provenanceLabel,
        reviewState: review.reviewState,
        publicPublished: false,
        cacheControl: 'private, no-store',
        format: payload.format,
        content,
      },
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}

export function handleStatelessPreviewAction(data: FirstValuePostPayload): NextResponse | null {
  if (data.action === 'cost_preview') {
    const provider = data.provider === undefined ? 'openrouter' : data.provider;
    const model = data.model === undefined ? selectModelForTier('BASIC') : data.model;
    const preview = buildFirstValueCostPreview({
      provider,
      model,
      topic: data.topic,
      audience: data.audience,
      durationSec: data.durationSec,
      ...(data.referenceScript ? { referenceScript: data.referenceScript } : {}),
      capabilitiesKnown: 'inferred_from_provider_table',
    });
    return jsonPrivate(
      { orgId: data.orgId, preview, publicPublished: false, paidInferenceExecuted: false },
      200,
    );
  }
  if (data.action === 'fixture_preview') {
    const script = buildDeterministicFixtureScript(data.topic, data.audience, data.durationSec);
    return jsonPrivate(
      {
        orgId: data.orgId,
        provenance: 'fixture_simulated',
        provenanceLabel: getProvenanceLabel('fixture_simulated'),
        reviewState: 'pending_review',
        publicPublished: false,
        paidInferenceExecuted: false,
        script,
      },
      200,
    );
  }
  return null;
}
