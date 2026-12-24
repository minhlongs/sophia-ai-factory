/**
 * @module forest/dashboard/metrics/types
 * Type definitions and re-exports for dashboard metrics aggregation.
 */

import type { DashboardFetchParams as BaseDashboardFetchParams } from '../types';

export interface DashboardMetricsFetchParams extends BaseDashboardFetchParams {
  workspaceId?: string;
}

export type {
  DashboardResult,
  DashboardData,
  DashboardFetchParams,
  CampaignMetrics,
  DashboardMetric,
  RecentActivity,
  AffiliateStats,
  DashboardTimeframe,
  RevenueDataPoint,
} from '../types';
