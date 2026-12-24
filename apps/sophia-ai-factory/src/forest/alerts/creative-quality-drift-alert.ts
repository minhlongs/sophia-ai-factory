/**
 * Creative Quality Drift Alert — fires when creative acceptance rate drops
 * significantly below the 7-day hourly baseline, or SOP quality degrades.
 * Integrates Cửu Biến distribution health classification to distinguish
 * Hook Failure from Distribution Suppression and targets the actual userId.
 *
 * Layer: forest (infrastructure orchestrator). Imports tree only.
 * Dispatch path: createRealtimeAlert (tree/alerts) → user_alerts D1 table.
 * MED-1 compliant: imports from @/tree/alerts, NOT @/land/alerts.
 *
 * @module forest/alerts/creative-quality-drift-alert
 */

import { createRealtimeAlert } from '@/tree/alerts/realtime-alert-service';
import {
  classifyDistributionHealth,
  type DistributionHealth,
  type DistributionHealthMetrics,
} from '@/tree/strategy/cuu-bien-stop-loss';
import { logger } from '@/seed/utils/logger-utility';
import { SYNTHETIC_USER_ID } from '@/seed/config/synthetic-monitoring';

export interface CreativeQualityDriftAlertParams {
  /** Target customer/workspace owner userId; falls back to SYNTHETIC_USER_ID only if omitted. */
  userId?: string;
  workspaceId: string;
  currentAcceptanceRate: number;
  baselineAcceptanceRate: number;
  driftRatio: number;
  acceptedCount: number;
  rejectedCount: number;
  sopTemplateId?: string;
  currentSopQuality?: number;
  baselineSopQuality?: number;
  /** Optional 24h video distribution metrics to classify Hook Failure vs Distribution Suppression. */
  distributionMetrics?: DistributionHealthMetrics;
}

function buildSopPart(params: CreativeQualityDriftAlertParams): string {
  if (
    !params.sopTemplateId ||
    params.currentSopQuality === undefined ||
    params.baselineSopQuality === undefined
  ) {
    return '';
  }
  const currentSopPct = Math.round(params.currentSopQuality * 10000) / 100;
  const baselineSopPct = Math.round(params.baselineSopQuality * 10000) / 100;
  return ` SOP quality: ${currentSopPct}% (baseline: ${baselineSopPct}%).`;
}

function buildDistributionPart(health: DistributionHealth | undefined): string {
  if (health === 'HOOK_FAILURE') {
    return ' Diagnosis: HOOK_FAILURE (low retention in first 3s — rewrite hook).';
  }
  if (health === 'DISTRIBUTION_SUPPRESSION') {
    return ' Diagnosis: DISTRIBUTION_SUPPRESSION (200-view jail / zero feed push — pivot channel or search intent).';
  }
  return '';
}

export async function triggerCreativeQualityDriftAlert(
  params: CreativeQualityDriftAlertParams,
): Promise<string | null> {
  try {
    const recipientUserId = params.userId?.trim() || SYNTHETIC_USER_ID;
    const currentRatePct = Math.round(params.currentAcceptanceRate * 10000) / 100;
    const baselineRatePct = Math.round(params.baselineAcceptanceRate * 10000) / 100;
    const driftRatio = Math.round(params.driftRatio * 100) / 100;

    const distributionHealth: DistributionHealth | undefined = params.distributionMetrics
      ? classifyDistributionHealth(params.distributionMetrics)
      : undefined;

    const severity =
      params.driftRatio < 0.70 || distributionHealth === 'DISTRIBUTION_SUPPRESSION'
        ? 'high'
        : 'medium';

    const sopPart = buildSopPart(params);
    const distributionPart = buildDistributionPart(distributionHealth);

    return await createRealtimeAlert({
      userId: recipientUserId,
      licenseNonce: '',
      type: 'platform.creative_quality_drift',
      severity,
      title: `Creative quality drift detected for workspace ${params.workspaceId}`,
      message: `Creative quality drift detected for workspace ${params.workspaceId}: acceptance rate dropped to ${currentRatePct}% (baseline: ${baselineRatePct}%, drift: ${driftRatio}x). Accepted: ${params.acceptedCount}, Rejected: ${params.rejectedCount}.${sopPart}${distributionPart}`,
      metadata: {
        workspaceId: params.workspaceId,
        currentAcceptanceRate: params.currentAcceptanceRate,
        baselineAcceptanceRate: params.baselineAcceptanceRate,
        currentRatePct,
        baselineRatePct,
        driftRatio,
        acceptedCount: params.acceptedCount,
        rejectedCount: params.rejectedCount,
        sopTemplateId: params.sopTemplateId,
        currentSopQuality: params.currentSopQuality,
        baselineSopQuality: params.baselineSopQuality,
        ...(distributionHealth ? { distributionHealth } : {}),
        reason: 'CREATIVE_QUALITY_DRIFT',
      },
      expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    });
  } catch (err) {
    logger.error('[creative-quality-drift-alert] dispatch failed', {
      workspaceId: params.workspaceId,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
