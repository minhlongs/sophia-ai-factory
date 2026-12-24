/**
 * Durable HTTP handler for /api/first-value (Track B1.1).
 *
 * Backs all review state, idempotency, and private exports with Cloudflare D1.
 * Enforces authentication, workspace authorization, CSRF protection,
 * HMAC validation receipts, zero-MCU simulated fixtures, and zero live inference.
 *
 * @module land/first-value/first-value-http-handler
 */

import type { D1Database } from '@cloudflare/workers-types';
import type { NextRequest, NextResponse } from 'next/server';
import type { GenerateAffiliateCampaignInput } from '@/seed/ai/affiliate-campaign-generator';
import type { AffiliateCampaignPack } from '@/seed/ai/affiliate-campaign-prompt';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import { isPilotRuntimeEnabled, type PilotEnvSource } from '@/seed/pilot/pilot-access-policy';
import { csrfForbiddenResponse } from '@/seed/security/csrf';
import {
  createHonestValidationReceipt,
  type HonestValidationReceipt,
} from '@/tree/byok/honest-validation-receipt';
import type { ProbeResult } from '@/tree/byok/provider-probe';
import {
  getReviewById,
  listReviewsForOrg,
} from '@/tree/first-value/first-value-review-repo';
import {
  dispatchDurableAction,
  pilotRuntimeDisabledResponse,
  requiresPilotRuntime,
} from './first-value-http-dispatcher';
import { handleStatelessPreviewAction } from './first-value-http-review-actions';
import {
  FirstValuePostSchema,
  jsonPrivate,
  type FirstValuePostPayload,
} from './first-value-http-schemas';
import {
  buildPilotStatusSnapshot,
  checkPilotAccessGuard,
  type LiveScriptGeneratorInput,
} from './first-value-pilot-actions';
import { buildAffiliateStudioSnapshot } from './pilot-affiliate-studio-revenue';

export interface FirstValueHttpUser {
  readonly id: string;
  readonly email?: string | null;
}

export interface FirstValueHttpDeps {
  readonly getD1: () => Promise<D1Database | null>;
  readonly getCurrentUser: () => Promise<FirstValueHttpUser | null>;
  readonly verifyWorkspaceAccess: (orgId: string, userId: string) => Promise<boolean>;
  readonly verifyCsrf: (request: NextRequest) => boolean;
  readonly listByokProviders: (userId: string) => Promise<readonly string[]>;
  readonly signingSecret: string | null;
  readonly nowMs?: () => number;
  readonly pilotEnv?: PilotEnvSource;
  readonly lookupOpenRouterByokKey?: (userId: string) => Promise<string | null>;
  readonly probeOpenRouterByokKey?: (apiKey: string) => Promise<ProbeResult>;
  readonly saveOpenRouterByokKey?: (userId: string, apiKey: string) => Promise<void>;
  readonly clearOpenRouterByokKey?: (userId: string) => Promise<void>;
  readonly lookupHeyGenByokKey?: (userId: string) => Promise<string | null>;
  readonly probeHeyGenByokKey?: (apiKey: string) => Promise<ProbeResult>;
  readonly saveHeyGenByokKey?: (userId: string, apiKey: string) => Promise<void>;
  readonly clearHeyGenByokKey?: (userId: string) => Promise<void>;
  readonly submitHeyGenVideo?: (input: {
    readonly userId?: string;
    readonly apiKey: string;
    readonly script: string;
    readonly title: string;
  }) => Promise<{ readonly videoId: string }>;
  readonly fetchHeyGenVideoStatus?: (input: {
    readonly userId?: string;
    readonly apiKey: string;
    readonly videoId: string;
  }) => Promise<{
    readonly status: 'processing' | 'completed' | 'failed';
    readonly mediaUrl?: string;
    readonly durationSec?: number;
    readonly errorMessage?: string;
  }>;
  readonly generateLiveScript?: (input: LiveScriptGeneratorInput) => Promise<ScriptOutput>;
  readonly generateLiveAffiliateCampaign?: (
    input: GenerateAffiliateCampaignInput,
  ) => Promise<AffiliateCampaignPack>;
}

/**
 * Strictly read-only GET handler (zero DB writes).
 * Supports `GET /api/first-value?orgId=...&artifactId=...` (`get_review`)
 * and `GET /api/first-value?orgId=...` (status + honest receipt + recent reviews).
 */
export async function handleFirstValueGet(
  request: NextRequest,
  deps: FirstValueHttpDeps,
): Promise<NextResponse> {
  const user = await deps.getCurrentUser();
  if (!user) {
    return jsonPrivate({ error: 'Unauthorized / Bạn cần đăng nhập' }, 401);
  }

  const pilotBlocked = checkPilotAccessGuard(user, deps.pilotEnv);
  if (pilotBlocked) {
    return pilotBlocked;
  }

  const url = new URL(request.url);
  const orgId = url.searchParams.get('orgId')?.trim() ?? '';
  const artifactId = url.searchParams.get('artifactId')?.trim() ?? '';

  if (!orgId) {
    return jsonPrivate({ error: 'orgId query parameter is required' }, 400);
  }

  const hasAccess = await deps.verifyWorkspaceAccess(orgId, user.id);
  if (!hasAccess) {
    return jsonPrivate({ error: 'Organization access denied' }, 403);
  }

  const d1 = await deps.getD1();
  if (!d1) {
    return jsonPrivate({ error: 'Durable storage unavailable' }, 503);
  }

  if (artifactId) {
    const review = await getReviewById(d1, { artifactId, orgId, userId: user.id });
    if (!review) {
      return jsonPrivate({ code: 'ARTIFACT_NOT_FOUND', error: 'Review artifact not found' }, 404);
    }
    return jsonPrivate(
      {
        review,
        publicPublished: false,
        paidInferenceExecuted: false,
      },
      200,
    );
  }

  const providers = await deps.listByokProviders(user.id).catch(() => [] as readonly string[]);
  const recentReviews = await listReviewsForOrg(d1, { orgId, userId: user.id, limit: 10 });
  const nowUnix = Math.floor((deps.nowMs ? deps.nowMs() : Date.now()) / 1000);

  let receipt: HonestValidationReceipt | null = null;
  if (providers.length > 0 && deps.signingSecret) {
    receipt = await createHonestValidationReceipt({
      userId: user.id,
      orgId,
      provider: providers[0],
      maskedKey: 'stored:encrypted',
      keyFormatAccepted: true,
      keyStoredSecurely: true,
      providerAuthStatus: 'untested',
      policyStatus: 'found',
      costBasis: 'estimated',
      nowUnix,
      signingSecret: deps.signingSecret,
    });
  }

  const pilotEnabled = isPilotRuntimeEnabled(deps.pilotEnv);
  const pilot = pilotEnabled
    ? await buildPilotStatusSnapshot(d1, {
        orgId,
        userId: user.id,
        configuredProviders: providers,
        deps: {
          env: deps.pilotEnv,
          lookupOpenRouterByokKey: deps.lookupOpenRouterByokKey,
          generateLiveScript: deps.generateLiveScript,
          nowMs: deps.nowMs,
        },
      })
    : null;

  const affiliateStudio = pilot
    ? await buildAffiliateStudioSnapshot(d1, {
        orgId,
        userId: user.id,
        maxGenerations: pilot.quota.maxGenerations,
      })
    : null;

  return jsonPrivate(
    {
      orgId,
      byokConfigured: providers.length > 0,
      configuredProviders: providers,
      receipt,
      recentReviews,
      pilot,
      affiliateStudio,
      publicPublished: false,
      paidInferenceExecuted: false,
    },
    200,
  );
}

export async function handleFirstValuePost(
  request: NextRequest,
  deps: FirstValueHttpDeps,
): Promise<NextResponse> {
  const user = await deps.getCurrentUser();
  if (!user) {
    return jsonPrivate({ error: 'Unauthorized / Bạn cần đăng nhập' }, 401);
  }

  const pilotBlocked = checkPilotAccessGuard(user, deps.pilotEnv);
  if (pilotBlocked) {
    return pilotBlocked;
  }

  if (!deps.verifyCsrf(request)) {
    const forbidden = csrfForbiddenResponse();
    forbidden.headers.set('Cache-Control', 'private, no-store');
    return forbidden;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonPrivate({ error: 'Invalid JSON body / Dữ liệu JSON không hợp lệ' }, 400);
  }

  const parsed = FirstValuePostSchema.safeParse(body);
  if (!parsed.success) {
    return jsonPrivate(
      {
        error: 'Validation failed / Dữ liệu không hợp lệ',
        details: parsed.error.flatten().fieldErrors,
      },
      400,
    );
  }

  const hasAccess = await deps.verifyWorkspaceAccess(parsed.data.orgId, user.id);
  if (!hasAccess) {
    return jsonPrivate(
      { error: 'Organization access denied / Không có quyền truy cập tổ chức này' },
      403,
    );
  }

  const previewResponse = handleStatelessPreviewAction(parsed.data);
  if (previewResponse) {
    return previewResponse;
  }

  if (requiresPilotRuntime(parsed.data) && !isPilotRuntimeEnabled(deps.pilotEnv)) {
    return pilotRuntimeDisabledResponse();
  }

  const d1 = await deps.getD1();
  if (!d1) {
    return jsonPrivate({ error: 'Durable storage unavailable' }, 503);
  }

  return dispatchDurableAction(
    d1,
    user,
    parsed.data as Exclude<FirstValuePostPayload, { action: 'cost_preview' | 'fixture_preview' }>,
    request.headers.get('idempotency-key'),
    deps,
  );
}
