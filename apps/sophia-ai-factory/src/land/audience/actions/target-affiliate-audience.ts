/**
 * Server Action: Target affiliate audience for short-form video campaigns.
 *
 * Fail-closed auth via getCurrentUser(), workspace membership verified via
 * verifyWorkspaceAccess (IDOR prevention), strict Zod validation via
 * AffiliateTargetingInputSchema, and sanitized error responses.
 *
 * Layer: land (business domain workflow). Imports seed & tree only.
 *
 * @module land/audience/actions/target-affiliate-audience
 */

'use server';

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { verifyWorkspaceAccess } from '@/seed/auth/workspace-access';
import { createServerClient } from '@/seed/db/client';
import { success, failure } from '@/seed/types/result';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { listSegments } from '@/tree/audience/audience-segments';
import { getLatestMetrics } from '@/tree/audience/metrics-store';
import {
  AffiliateTargetingInputSchema,
  getAffiliateMarketProfile,
  rankAffiliateSegments,
  type AffiliateMarketProfile,
  type AffiliateShortFormChannel,
  type AffiliateTargetingInput,
  type RankedAffiliateSegment,
} from '@/tree/audience/affiliate-market-targeting';
import type { AudienceMetrics } from '@/tree/audience/types';

export interface TargetAffiliateAudienceResult {
  workspaceId: string;
  channel: AffiliateShortFormChannel;
  market: AffiliateMarketProfile;
  rankedSegments: RankedAffiliateSegment[];
  evaluatedSegmentCount: number;
}

export interface TargetAffiliateAudienceError {
  code: 'VALIDATION_ERROR' | 'NOT_AUTHENTICATED' | 'FORBIDDEN' | 'INTERNAL';
  message: string;
}

export async function targetAffiliateAudience(
  input: AffiliateTargetingInput,
): Promise<
  | { ok: true; value: TargetAffiliateAudienceResult }
  | { ok: false; error: TargetAffiliateAudienceError }
> {
  try {
    const parsed = AffiliateTargetingInputSchema.safeParse(input);
    if (!parsed.success) {
      return failure({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues.map((issue) => issue.message).join(', '),
      });
    }

    const user = await getCurrentUser();
    if (!user) {
      return failure({ code: 'NOT_AUTHENTICATED', message: 'Authentication required' });
    }

    const db = createServerClient();
    const hasAccess = await verifyWorkspaceAccess(parsed.data.workspaceId, user.id, db);
    if (!hasAccess) {
      return failure({ code: 'FORBIDDEN', message: 'You do not have access to this workspace' });
    }

    const [segmentsResult, metricsResult] = await Promise.all([
      listSegments(parsed.data.workspaceId),
      getLatestMetrics(parsed.data.workspaceId),
    ]);

    if (!segmentsResult.ok) {
      logger.error('[audience] targetAffiliateAudience segments load failed', {
        workspaceId: parsed.data.workspaceId,
        code: segmentsResult.error.code,
      });
      return failure({ code: 'INTERNAL', message: 'Failed to load audience segments' });
    }

    if (!metricsResult.ok) {
      logger.error('[audience] targetAffiliateAudience metrics load failed', {
        workspaceId: parsed.data.workspaceId,
        code: metricsResult.error.code,
      });
      return failure({ code: 'INTERNAL', message: 'Failed to load audience metrics' });
    }

    const metricsByPlatform: Partial<Record<AffiliateShortFormChannel, AudienceMetrics>> = {};
    for (const row of metricsResult.value) {
      if (
        row.workspaceId === parsed.data.workspaceId &&
        (row.platform === 'youtube' || row.platform === 'tiktok' || row.platform === 'instagram')
      ) {
        metricsByPlatform[row.platform] = row;
      }
    }

    const rankedSegments = rankAffiliateSegments(
      segmentsResult.value,
      parsed.data,
      metricsByPlatform,
    );

    return success({
      workspaceId: parsed.data.workspaceId,
      channel: parsed.data.channel,
      market: getAffiliateMarketProfile(parsed.data.market),
      rankedSegments,
      evaluatedSegmentCount: rankedSegments.length,
    });
  } catch (err) {
    logger.error('[audience] targetAffiliateAudience unexpected error', toError(err));
    return failure({ code: 'INTERNAL', message: 'Failed to evaluate affiliate audience targeting' });
  }
}
