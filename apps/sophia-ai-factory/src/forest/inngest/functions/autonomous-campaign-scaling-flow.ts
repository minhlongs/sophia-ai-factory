/**
 * Autonomous Campaign Scaling Inngest Workflow
 *
 * Listens for 'autonomous.campaign.scaling.requested' events, runs the
 * domain auto-campaign-scaler on all campaign metrics, and triggers:
 * - Aggressive video production fanout for winners (4 videos/day)
 * - Pruning and notifications for dead hooks (0 videos/day)
 *
 * Layer: forest/inngest/functions (Infrastructure Orchestrator)
 * @module forest/inngest/functions/autonomous-campaign-scaling-flow
 */

import { getD1 } from '@/seed/db/client';
import { inngest } from '@/seed/inngest/client';
import { logger } from '@/seed/utils/logger-utility';
import {
  evaluateCampaignScaling,
  type CampaignPerformanceMetrics,
  type ScalingDecision,
} from '@/tree/affiliate/scaling/auto-campaign-scaler';
import { getAffiliateKillSwitchState } from '@/tree/affiliate/kill-switch/kill-switch-store';
import {
  buildKillSwitchReport,
  dispatchWinningHookCampaign,
  type ScalingFlowExecutionReport,
  type ScalingOfferIdentity,
} from './autonomous-campaign-scaling-helpers';

export type { ScalingFlowExecutionReport };

function hasRealObservedScalingData(metrics: CampaignPerformanceMetrics): boolean {
  return (
    (metrics.totalCostCents ?? 0) > 0 ||
    metrics.clicks > 0 ||
    metrics.impressions > 0 ||
    (metrics.publishedVideosCount ?? 0) >= 3
  );
}

async function pausePrunedCampaignInD1(
  tenantId: string,
  campaignId: string,
  reason: string,
): Promise<boolean> {
  const db = await getD1();
  if (!db) return false;

  try {
    // campaigns.status CHECK constraint permits 'failed' (mapped to 'paused' in UI).
    const res = await db
      .prepare(
        `UPDATE campaigns
         SET status = 'failed',
             error_message = ?,
             updated_at = datetime('now')
         WHERE id = ? AND (org_id = ? OR (org_id IS NULL AND user_id = ?))`,
      )
      .bind(`KILL_PRUNE: ${reason}`, campaignId, tenantId, tenantId)
      .run();
    const updated = Number(res?.meta?.changes ?? 0) > 0;
    logger.warn('processAutonomousScaling: KILL_PRUNE campaign pause persisted', {
      tenantId,
      campaignId,
      reason,
      updated,
    });
    return updated;
  } catch (err) {
    logger.warn('processAutonomousScaling: KILL_PRUNE campaign pause failed', {
      tenantId,
      campaignId,
      reason,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

export async function processAutonomousScaling(
  tenantId: string,
  metricsList: CampaignPerformanceMetrics[],
  offersByCampaign: Record<string, ScalingOfferIdentity> = {},
): Promise<ScalingFlowExecutionReport> {
  // Fail closed: an unreadable halt state must not release a spending job.
  const killState = await getAffiliateKillSwitchState(tenantId);
  const killSwitchActive = killState.active || !killState.known;
  if (killSwitchActive) {
    logger.warn('processAutonomousScaling: Emergency Kill Switch active - pausing video scaling', {
      tenantId,
    });
    return buildKillSwitchReport(tenantId, metricsList);
  }

  let scaledCount = 0;
  let maintainedCount = 0;
  let prunedCount = 0;
  let dispatchedCount = 0;
  let notDispatchedReason: string | undefined;
  const decisions: ScalingDecision[] = [];

  for (const metrics of metricsList) {
    const decision = evaluateCampaignScaling(metrics);
    decisions.push(decision);

    if (decision.action === 'SCALE_AGGRESSIVE') {
      scaledCount++;
      logger.info('processAutonomousScaling: triggering aggressive scale', {
        campaignId: decision.campaignId,
        hookId: decision.campaignId,
        targetDailyVideos: decision.recommendedDailyVideos,
      });

      const dispatch = await dispatchWinningHookCampaign(
        tenantId,
        metrics,
        decision,
        offersByCampaign[decision.campaignId],
      );
      if (dispatch.dispatched) dispatchedCount++;
      else notDispatchedReason = dispatch.reason;
    } else if (decision.action === 'KILL_PRUNE') {
      prunedCount++;
      if (hasRealObservedScalingData(metrics)) {
        await pausePrunedCampaignInD1(tenantId, decision.campaignId, decision.reason);
      } else {
        logger.info('processAutonomousScaling: KILL_PRUNE skipped DB pause due to unobserved data', {
          campaignId: decision.campaignId,
          hookId: decision.campaignId,
          action: decision.action,
        });
      }
    } else {
      maintainedCount++;
    }
  }

  return {
    tenantId,
    totalEvaluated: metricsList.length,
    scaledCount,
    maintainedCount,
    prunedCount,
    decisions,
    killSwitchActive: false,
    dispatchedCount,
    ...(notDispatchedReason ? { notDispatchedReason } : {}),
  };
}

export const autonomousCampaignScalingFlow = inngest.createFunction(
  {
    id: 'affiliate-autonomous-campaign-scaling-flow',
    name: 'Affiliate: Autonomous Campaign Scaling & Frequency Manager Flow',
    retries: 2,
  },
  { event: 'autonomous.campaign.scaling.requested' },
  async ({ event, step }) => {
    const { tenantId, evaluatedMetrics, offersByCampaign } = event.data;

    const report = await step.run('evaluate-and-scale-campaigns', async () => {
      return await processAutonomousScaling(tenantId, evaluatedMetrics, offersByCampaign ?? {});
    });

    // EVALUATED, not SUCCESS: a decision without a verified offer/approval
    // emits no render event and must not be reported as a produced campaign.
    return {
      status: 'EVALUATED',
      report,
    };
  },
);
