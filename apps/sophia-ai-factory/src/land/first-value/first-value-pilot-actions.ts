/**
 * Customer Pilot actions for /api/first-value:
 * - Pilot status inspection (invite allowlist, consent, quota, spend cap, financing mode)
 * - Consent acceptance (INVITE_ACCEPTED)
 * - Live AI script generation under single active financing mode (delegated to first-value-pilot-live-review)
 * - Inline script editing with 3-scene validation and optimistic version locking
 * - Customer feedback capture (CUSTOMER_FEEDBACK_SUBMITTED)
 *
 * Never exposes server-side API keys or logs customer keys/prompts/provider headers.
 *
 * @module land/first-value/first-value-pilot-actions
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextResponse } from 'next/server';
import {
  validateParsedScriptStructure,
  type ScriptOutput,
} from '@/seed/ai/script-generator';
import {
  isEmailAllowedForPilot,
  isPilotInviteOnlyEnabled,
  isPilotLiveInferenceEnabled,
  PILOT_POLICY_VERSION,
  resolvePilotCostControls,
  resolvePilotFinancingMode,
  resolvePilotMaxGenerations,
  resolvePilotRefererOrigin,
  resolvePilotSponsoredOpenRouterKey,
  type PilotEnvSource,
  type PilotFundingMode,
  type PilotStatusSnapshot,
} from '@/seed/pilot/pilot-access-policy';
import { updateReviewScript } from '@/tree/first-value/first-value-review-repo';
import {
  getPilotConsent,
  getPilotQuotaStatus,
  hasPilotEvent,
  listPilotFeedbackForUser,
  recordPilotConsent,
  recordPilotFeedback,
  type PilotConsentRecord,
  type PilotQuotaStatus,
} from '@/tree/first-value/pilot-state-repo';
import { listPilotSupportRequestsForUser } from '@/tree/first-value/pilot-support-repo';
import {
  listPilotAffiliateLinks,
  listPilotManualPublishes,
  listPilotMp4Exports,
} from '@/tree/first-value/pilot-commercial-repo';
import {
  jsonPrivate,
  resolveIdempotencyKey,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import {
  safeRecordPilotEvent,
  type LiveScriptGeneratorInput,
  type PilotLiveUser,
  type PilotRuntimeDeps,
} from './first-value-pilot-live-helpers';
import { handleLiveProviderCreateReview } from './first-value-pilot-live-review';

export {
  safeRecordPilotEvent,
  handleLiveProviderCreateReview,
  type PilotLiveUser,
  type LiveScriptGeneratorInput,
  type PilotRuntimeDeps,
  type PilotStatusSnapshot,
};

export function checkPilotAccessGuard(
  user: PilotLiveUser,
  env: PilotEnvSource = process.env,
): NextResponse | null {
  if (!isEmailAllowedForPilot(user.email, env)) {
    return jsonPrivate(
      {
        code: 'PILOT_ACCESS_REVOKED',
        error:
          'Your pilot access is not active or has been revoked. / Quyền truy cập bản thử nghiệm của bạn chưa được kích hoạt hoặc đã bị thu hồi.',
      },
      403,
    );
  }
  return null;
}

export async function buildPilotStatusSnapshot(
  d1: D1Database,
  args: {
    readonly orgId: string;
    readonly userId: string;
    readonly configuredProviders: readonly string[];
    readonly deps: PilotRuntimeDeps;
  },
): Promise<PilotStatusSnapshot> {
  const env = args.deps.env ?? process.env;
  const costControls = resolvePilotCostControls(env);
  const maxGenerations = costControls.ok
    ? costControls.config.maxGenerations
    : resolvePilotMaxGenerations(env);
  const maxSpendMicroUsd = costControls.ok
    ? costControls.config.maxEstimatedSpendMicroUsd
    : undefined;
  const liveInferenceEnabled = isPilotLiveInferenceEnabled(env);
  const financingMode = resolvePilotFinancingMode(env);
  const hasByokOpenRouter = args.configuredProviders.includes('openrouter');
  const hasByokHeyGen = args.configuredProviders.includes('heygen');
  const hasSponsoredKey = resolvePilotSponsoredOpenRouterKey(env) !== null;

  let fundingMode: PilotFundingMode = 'none';
  if (financingMode === 'FOUNDER_SPONSORED') {
    if (liveInferenceEnabled && hasSponsoredKey && costControls.ok) {
      fundingMode = 'founder_sponsored';
    }
  } else if (financingMode === 'CUSTOMER_BYOK') {
    if (hasByokOpenRouter) {
      fundingMode = 'customer_byok';
    }
  }

  let consent: PilotConsentRecord | null = null;
  let quota: PilotQuotaStatus = {
    usedGenerations: 0,
    maxGenerations,
    remainingGenerations: maxGenerations,
    lastGenerationAtIso: null,
    estimatedSpendUsd: 0,
    ...(costControls.ok
      ? { maxEstimatedSpendUsd: costControls.config.maxEstimatedSpendUsd }
      : {}),
  };

  try {
    consent = await getPilotConsent(d1, { orgId: args.orgId, userId: args.userId });
    quota = await getPilotQuotaStatus(d1, {
      orgId: args.orgId,
      userId: args.userId,
      maxGenerations,
      maxEstimatedSpendMicroUsd: maxSpendMicroUsd,
    });
  } catch {
    // Graceful fallback when pilot migration has not been applied on legacy envs
  }

  let supportRequests: PilotStatusSnapshot['supportRequests'] = [];
  try {
    supportRequests = await listPilotSupportRequestsForUser(d1, {
      orgId: args.orgId,
      userId: args.userId,
      limit: 5,
    });
  } catch {
    // Graceful fallback when support queue migration is absent on legacy envs
  }

  let feedbackItems: PilotStatusSnapshot['feedbackItems'] = [];
  try {
    feedbackItems = await listPilotFeedbackForUser(d1, {
      orgId: args.orgId,
      userId: args.userId,
      limit: 10,
    });
  } catch {
    // Graceful fallback when pilot_feedback table is absent on legacy envs
  }

  const baseOrigin = resolvePilotRefererOrigin(env);
  const affiliateLinks = await listPilotAffiliateLinks(d1, {
    orgId: args.orgId,
    userId: args.userId,
    baseOrigin,
  });
  const mp4Exports = await listPilotMp4Exports(d1, {
    orgId: args.orgId,
    userId: args.userId,
  });
  const manualPublishes = await listPilotManualPublishes(d1, {
    orgId: args.orgId,
    userId: args.userId,
  });

  return {
    inviteOnly: isPilotInviteOnlyEnabled(env),
    liveInferenceEnabled,
    policyVersion: PILOT_POLICY_VERSION,
    consentAccepted: Boolean(consent && consent.policyVersion === PILOT_POLICY_VERSION),
    consentAcceptedAtIso: consent?.acceptedAtIso ?? null,
    financingMode,
    fundingMode,
    modelId: costControls.ok ? costControls.config.modelId : 'openai/gpt-4o-mini',
    byokKeyConfigured: hasByokOpenRouter,
    heygenByokConfigured: hasByokHeyGen,
    quota,
    supportRequests,
    feedbackItems,
    affiliateLinks,
    mp4Exports,
    manualPublishes,
  };
}

export async function handleAcceptPilotTerms(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'accept_pilot_terms' }>,
  deps: PilotRuntimeDeps,
): Promise<NextResponse> {
  if (payload.policyVersion !== PILOT_POLICY_VERSION) {
    return jsonPrivate(
      {
        code: 'INVALID_POLICY_VERSION',
        error: 'Unsupported pilot policy version',
        expectedVersion: PILOT_POLICY_VERSION,
      },
      400,
    );
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  let consent: PilotConsentRecord;
  try {
    consent = await recordPilotConsent(d1, {
      orgId: payload.orgId,
      userId: user.id,
      policyVersion: payload.policyVersion,
      nowIso,
    });
  } catch {
    return jsonPrivate(
      { code: 'STORAGE_WRITE_FAILED', error: 'Failed to persist pilot consent' },
      500,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'INVITE_ACCEPTED',
    metadata: { policyVersion: payload.policyVersion },
    nowIso,
  });

  const loggedFirstLogin = await hasPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'FIRST_LOGIN',
  }).catch(() => true);

  if (!loggedFirstLogin) {
    await safeRecordPilotEvent(d1, {
      orgId: payload.orgId,
      userId: user.id,
      eventName: 'FIRST_LOGIN',
      metadata: { source: 'pilot_consent' },
      nowIso,
    });
  }

  return jsonPrivate(
    {
      consent,
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}

export async function handleEditReview(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'edit_review' }>,
  idempotencyHeader: string | null,
  deps: PilotRuntimeDeps,
): Promise<NextResponse> {
  const idem = resolveIdempotencyKey(idempotencyHeader, payload.idempotencyKey);
  if (!idem.ok) {
    return jsonPrivate({ code: 'INVALID_IDEMPOTENCY_KEY', error: idem.error }, 400);
  }

  let validatedScript: ScriptOutput;
  try {
    validatedScript = validateParsedScriptStructure(payload.script, { minScenes: 3 });
  } catch (err) {
    return jsonPrivate(
      {
        code: 'INVALID_SCRIPT_STRUCTURE',
        error: err instanceof Error ? err.message : 'Script must contain at least 3 valid scenes',
      },
      400,
    );
  }

  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  const res = await updateReviewScript(d1, {
    artifactId: payload.artifactId,
    orgId: payload.orgId,
    userId: user.id,
    expectedVersion: payload.expectedVersion,
    script: validatedScript,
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
        error: 'Finalized review cannot be edited',
        review: res.record,
      },
      409,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'SCRIPT_EDITED',
    artifactId: res.record.artifactId,
    metadata: { version: res.record.version, sceneCount: validatedScript.scenes.length },
    nowIso,
  });

  return jsonPrivate(
    {
      review: res.record,
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}

export async function handleSubmitFeedback(
  d1: D1Database,
  user: PilotLiveUser,
  payload: Extract<FirstValuePostPayload, { action: 'submit_feedback' }>,
  deps: PilotRuntimeDeps,
): Promise<NextResponse> {
  const nowIso = new Date(deps.nowMs ? deps.nowMs() : Date.now()).toISOString();
  let feedback: Awaited<ReturnType<typeof recordPilotFeedback>>;
  try {
    feedback = await recordPilotFeedback(d1, {
      orgId: payload.orgId,
      userId: user.id,
      artifactId: payload.artifactId ?? null,
      rating: payload.rating,
      category: payload.category,
      comment: payload.comment,
      screenshotDataUrl: payload.screenshotDataUrl ?? null,
      nowIso,
    });
  } catch {
    return jsonPrivate(
      { code: 'STORAGE_WRITE_FAILED', error: 'Failed to persist customer feedback' },
      500,
    );
  }

  await safeRecordPilotEvent(d1, {
    orgId: payload.orgId,
    userId: user.id,
    eventName: 'CUSTOMER_FEEDBACK_SUBMITTED',
    artifactId: payload.artifactId ?? null,
    metadata: { rating: payload.rating, category: payload.category },
    nowIso,
  });

  return jsonPrivate(
    {
      feedback,
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    201,
  );
}
