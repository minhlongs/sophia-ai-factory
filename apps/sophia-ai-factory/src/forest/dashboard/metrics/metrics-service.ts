/**
 * @module forest/dashboard/metrics/metrics-service
 * D1 dashboard query coordinator and user session wrapper.
 */

import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type {
  DashboardResult,
  DashboardData,
  DashboardMetricsFetchParams,
  DashboardTimeframe,
} from './types';
import {
  fetchCampaignMetrics,
  fetchRecentCampaigns,
} from './video-metrics-aggregator';
import {
  fetchRecentTransactions,
  fetchRevenueData,
  fetchTopAffiliates,
} from './revenue-metrics-aggregator';
import {
  buildDashboardSummaryMetrics,
  mergeRecentActivities,
} from './metrics-formatter';

/**
 * Fetch all dashboard data for a user
 */
export async function fetchDashboardData(
  params: DashboardMetricsFetchParams
): Promise<DashboardResult<DashboardData>> {
  const { userId, workspaceId, timeframe = 'month', limit = 10 } = params;
  const effectiveWorkspaceId = workspaceId || userId;

  try {
    const [
      campaignMetricsResult,
      recentCampaignsResult,
      transactionsResult,
      affiliatesResult,
      revenueResult,
    ] = await Promise.all([
      fetchCampaignMetrics(userId),
      fetchRecentCampaigns(userId, limit),
      fetchRecentTransactions(effectiveWorkspaceId, limit),
      fetchTopAffiliates(effectiveWorkspaceId, limit),
      fetchRevenueData(effectiveWorkspaceId, timeframe),
    ]);

    if (!campaignMetricsResult.ok) return campaignMetricsResult;
    if (!recentCampaignsResult.ok) return recentCampaignsResult;
    if (!transactionsResult.ok) return transactionsResult;
    if (!affiliatesResult.ok) return affiliatesResult;
    if (!revenueResult.ok) return revenueResult;

    const metrics = buildDashboardSummaryMetrics(campaignMetricsResult.data);
    const recentActivities = mergeRecentActivities(
      recentCampaignsResult.data,
      transactionsResult.data,
      limit,
    );

    return {
      ok: true,
      data: {
        metrics,
        campaignMetrics: campaignMetricsResult.data,
        recentActivities,
        topAffiliates: affiliatesResult.data,
        revenueData: revenueResult.data,
        timeframe,
      },
    };
  } catch (error) {
    logger.error('[dashboard] Failed to fetch dashboard data', toError(error));
    return {
      ok: false,
      error: 'Failed to fetch dashboard data',
      details: { error: String(error) },
    };
  }
}

/**
 * Get dashboard data for the current authenticated user
 */
export async function fetchCurrentUserDashboard(
  timeframe?: DashboardTimeframe,
  limit: number = 10
): Promise<DashboardResult<DashboardData>> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return { ok: false, error: 'Unauthenticated' };
    }

    const workspace = await resolveRequestWorkspace({ userId: user.id });
    if (!workspace.ok) {
      return { ok: false, error: workspace.error };
    }

    return fetchDashboardData({
      userId: user.id,
      workspaceId: workspace.workspaceId,
      timeframe,
      limit,
    });
  } catch (error) {
    logger.error('[dashboard] Auth error in fetchCurrentUserDashboard', toError(error));
    return {
      ok: false,
      error: 'Authentication failed',
    };
  }
}
