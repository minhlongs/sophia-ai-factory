/**
 * Server actions for Video Studio.
 *
 * Wraps the /api/media/generate contract:
 * - auth (getCurrentUser), tier gate (resolveUserTier), BYOK key (resolveUserApiKey 'muapi')
 * - cost estimation (estimateMuApiCost) — fail closed when unavailable
 * - job submission (submitMediaJob)
 *
 * Status polling is done client-side via same-origin fetch to /api/media/status?id=<jobId>,
 * which enforces per-user job ownership server-side.
 *
 * @module app/[locale]/(app)/video-studio/actions
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveUserTier } from '@/seed/db/resolve-user-tier';
import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key';
import { requireOrgMembership } from '@/seed/db/org-membership';
import {
  estimateMuApiCost,
  submitMediaJob,
  createMuApiSpendAuthorizer,
  type MediaGenerationRequest,
  type JobStatus,
  type MediaType,
  type MuApiFunding,
} from '@/tree/clients/muapi-media-client';
export type { MediaGenerationRequest, JobStatus };
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';

export interface VideoStudioUserContext {
  userId: string;
  email: string | undefined;
  tier: string;
  isPaidTier: boolean;
  hasMuApiKey: boolean;
}

export interface CostEstimate {
  estimatedCostUsd: number | null;
  authorized: boolean;
  reason: string | null;
}

export interface SubmitResult {
  success: boolean;
  jobId?: string;
  status?: JobStatus;
  error?: string;
  code?: string;
}

/**
 * Resolve the authenticated user's context for Video Studio.
 * Returns tier, BYOK key presence, and paid-tier eligibility.
 */
export async function getVideoStudioUserContext(): Promise<VideoStudioUserContext> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      userId: '',
      email: undefined,
      tier: 'BASIC',
      isPaidTier: false,
      hasMuApiKey: false,
    };
  }

  const tier = await resolveUserTier(user.id);
  const isPaidTier = tier !== 'BASIC';
  const rawKey = await resolveUserApiKey(user.id, 'muapi');
  const hasMuApiKey = typeof rawKey === 'string' && rawKey.trim().length > 0;

  return {
    userId: user.id,
    email: user.email,
    tier,
    isPaidTier,
    hasMuApiKey,
  };
}

/**
 * Estimate MuAPI cost for a video generation request.
 * Returns authorized=false when cost authorization is unavailable (fail closed).
 */
export async function estimateVideoCost(
  request: MediaGenerationRequest,
): Promise<CostEstimate> {
  const estimatedCostUsd = await estimateMuApiCost(
    request.type,
    request.model,
    request.duration,
    request,
  );

  if (estimatedCostUsd === undefined) {
    return {
      estimatedCostUsd: null,
      authorized: false,
      reason: 'Trusted MuAPI pricing and spending authorization required',
    };
  }

  return {
    estimatedCostUsd,
    authorized: true,
    reason: null,
  };
}

/**
 * Submit a media generation job to MuAPI via the /api/media/generate contract.
 * Requires authenticated user, paid tier, BYOK key, and authorized cost.
 */
export async function submitVideoGeneration(
  request: MediaGenerationRequest,
): Promise<SubmitResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Unauthorized', code: 'UNAUTHORIZED' };
  }

  const tier = await resolveUserTier(user.id);
  if (tier !== 'PREMIUM' && tier !== 'ENTERPRISE' && tier !== 'MASTER') {
    return {
      success: false,
      error: 'Media generation requires PREMIUM or higher tier',
      code: 'TIER_GATE',
    };
  }

  const rawApiKey = await resolveUserApiKey(user.id, 'muapi');
  const apiKey = typeof rawApiKey === 'string' ? rawApiKey.trim() : '';
  if (!apiKey) {
    return {
      success: false,
      error: 'MuAPI API key not configured. Add your MuAPI key in Settings.',
      code: 'NO_API_KEY',
    };
  }

  // Fail closed: require authoritative cost estimate before submission.
  const estimatedCostUsd = await estimateMuApiCost(
    request.type,
    request.model,
    request.duration,
    request,
  );
  if (estimatedCostUsd === undefined) {
    return {
      success: false,
      error: 'Trusted MuAPI pricing and spending authorization required',
      code: 'COST_AUTHORIZATION_REQUIRED',
    };
  }

  try {
    const orgResult = await requireOrgMembership(user.id)
    if (!orgResult.authorized) {
      return { success: false, error: 'Forbidden: user is not a member of any organization', code: 'ORG_MEMBERSHIP_REQUIRED' };
    }
    const tenantId = orgResult.orgId

    // Authorized spend grant before any provider call. Idempotency key binds
    // the grant to user + job, preventing replay/double reservation.
    const jobId = crypto.randomUUID()
    const authorize = createMuApiSpendAuthorizer(user.id, tenantId, jobId, 'muapi', {
      idempotencyKey: `media:generate:${user.id}:${tenantId}:${jobId}`,
      resolvePrice: async (request: Readonly<MediaGenerationRequest>) => {
        const cost = await estimateMuApiCost(
          request.type as MediaType,
          request.model,
          request.duration,
          request,
        );
        return cost;
      },
    })
    const funding: MuApiFunding = { fund: 'byok', apiKey }

    const result = await submitMediaJob(request, { fund: 'byok', apiKey }, authorize)

    if (!result.success || !result.job) {
      if (result.code === 'COST_AUTHORIZATION_REQUIRED' || result.code === 'COST_LIMIT_EXCEEDED') {
        return {
          success: false,
          error: result.error || 'Trusted MuAPI pricing and spending authorization required',
          code: result.code,
        };
      }
      return {
        success: false,
        error: result.error || 'Generation failed',
        code: result.code,
      };
    }

    return {
      success: true,
      jobId: result.job.id,
      status: result.job.status,
    };
  } catch (err) {
    logger.error('[video-studio] submitMediaJob error', toError(err));
    return { success: false, error: 'Internal server error', code: 'INTERNAL_ERROR' };
  }
}


