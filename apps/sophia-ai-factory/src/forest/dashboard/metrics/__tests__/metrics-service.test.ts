import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  CampaignMetrics,
  RevenueDataPoint,
  AffiliateStats,
  RecentActivity,
  DashboardMetric,
} from '../types';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  resolveRequestWorkspace: vi.fn(),
  loggerError: vi.fn(),
  fetchCampaignMetrics: vi.fn(),
  fetchRecentCampaigns: vi.fn(),
  fetchRecentTransactions: vi.fn(),
  fetchRevenueData: vi.fn(),
  fetchTopAffiliates: vi.fn(),
  buildDashboardSummaryMetrics: vi.fn(),
  mergeRecentActivities: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));
vi.mock('@/seed/auth/workspace-access', () => ({
  resolveRequestWorkspace: mocks.resolveRequestWorkspace,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { error: mocks.loggerError, warn: vi.fn(), info: vi.fn() },
}));
vi.mock('../video-metrics-aggregator', () => ({
  fetchCampaignMetrics: mocks.fetchCampaignMetrics,
  fetchRecentCampaigns: mocks.fetchRecentCampaigns,
}));
vi.mock('../revenue-metrics-aggregator', () => ({
  fetchRecentTransactions: mocks.fetchRecentTransactions,
  fetchRevenueData: mocks.fetchRevenueData,
  fetchTopAffiliates: mocks.fetchTopAffiliates,
}));
vi.mock('../metrics-formatter', () => ({
  buildDashboardSummaryMetrics: mocks.buildDashboardSummaryMetrics,
  mergeRecentActivities: mocks.mergeRecentActivities,
}));

import { fetchDashboardData, fetchCurrentUserDashboard } from '../metrics-service';

const ZERO_CAMPAIGN_METRICS: CampaignMetrics = {
  totalCampaigns: 0,
  activeCampaigns: 0,
  completedCampaigns: 0,
  failedCampaigns: 0,
  totalVideosGenerated: 0,
  successRate: 0,
};

const ZERO_REVENUE_DATA: RevenueDataPoint[] = [];

const SAMPLE_SUMMARY: DashboardMetric[] = [
  { id: 'campaigns', value: '0', change: '0%', trend: 'neutral', icon: 'video' },
];

describe('metrics-service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchCampaignMetrics.mockResolvedValue({ ok: true, data: ZERO_CAMPAIGN_METRICS });
    mocks.fetchRecentCampaigns.mockResolvedValue({ ok: true, data: [] });
    mocks.fetchRecentTransactions.mockResolvedValue({ ok: true, data: [] });
    mocks.fetchTopAffiliates.mockResolvedValue({ ok: true, data: [] });
    mocks.fetchRevenueData.mockResolvedValue({ ok: true, data: ZERO_REVENUE_DATA });
    mocks.buildDashboardSummaryMetrics.mockReturnValue(SAMPLE_SUMMARY);
    mocks.mergeRecentActivities.mockReturnValue([]);
  });

  describe('fetchDashboardData', () => {
    it('returns true zero data when all aggregators succeed with empty/zero results and defaults workspaceId to userId', async () => {
      const result = await fetchDashboardData({ userId: 'u1' });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.timeframe).toBe('month');
        expect(result.data.campaignMetrics.totalCampaigns).toBe(0);
        expect(result.data.revenueData).toEqual([]);
        expect(result.data.topAffiliates).toEqual([]);
        expect(result.data.recentActivities).toEqual([]);
        expect(result.data.metrics).toEqual(SAMPLE_SUMMARY);
      }

      expect(mocks.fetchCampaignMetrics).toHaveBeenCalledWith('u1');
      expect(mocks.fetchRecentCampaigns).toHaveBeenCalledWith('u1', 10);
      expect(mocks.fetchRecentTransactions).toHaveBeenCalledWith('u1', 10);
      expect(mocks.fetchTopAffiliates).toHaveBeenCalledWith('u1', 10);
      expect(mocks.fetchRevenueData).toHaveBeenCalledWith('u1', 'month');
    });

    it('uses explicit workspaceId, timeframe, and limit for financial aggregation', async () => {
      const affiliates: AffiliateStats[] = [
        { id: 'aff-1', name: 'Partner A', initials: 'PA', stats: '5 Sales • $1,500', commission: '$120.50' },
      ];
      const revenue: RevenueDataPoint[] = [
        { label: 'Nov 1', period: '2026-11-01', revenue: 1500, percentage: 100 },
      ];
      const activities: RecentActivity[] = [
        { id: 'act-1', type: 'payment', date: '2026-11-01', description: 'Order #1', amount: '$1,500', status: 'paid' },
      ];

      mocks.fetchTopAffiliates.mockResolvedValueOnce({ ok: true, data: affiliates });
      mocks.fetchRevenueData.mockResolvedValueOnce({ ok: true, data: revenue });
      mocks.mergeRecentActivities.mockReturnValueOnce(activities);

      const result = await fetchDashboardData({
        userId: 'u1',
        workspaceId: 'ws-team',
        timeframe: 'week',
        limit: 5,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.timeframe).toBe('week');
        expect(result.data.revenueData).toEqual(revenue);
        expect(result.data.topAffiliates).toEqual(affiliates);
        expect(result.data.recentActivities).toEqual(activities);
      }
      expect(mocks.fetchRecentTransactions).toHaveBeenCalledWith('ws-team', 5);
      expect(mocks.fetchTopAffiliates).toHaveBeenCalledWith('ws-team', 5);
      expect(mocks.fetchRevenueData).toHaveBeenCalledWith('ws-team', 'week');
    });

    it('propagates unavailable error when fetchCampaignMetrics fails', async () => {
      mocks.fetchCampaignMetrics.mockResolvedValueOnce({ ok: false, error: 'Campaign DB down' });
      const result = await fetchDashboardData({ userId: 'u1' });
      expect(result).toEqual({ ok: false, error: 'Campaign DB down' });
    });

    it('propagates unavailable error when fetchRecentCampaigns fails', async () => {
      mocks.fetchRecentCampaigns.mockResolvedValueOnce({ ok: false, error: 'Recent campaigns unavailable' });
      const result = await fetchDashboardData({ userId: 'u1' });
      expect(result).toEqual({ ok: false, error: 'Recent campaigns unavailable' });
    });

    it('propagates unavailable error when fetchRecentTransactions fails', async () => {
      mocks.fetchRecentTransactions.mockResolvedValueOnce({ ok: false, error: 'Transactions unavailable' });
      const result = await fetchDashboardData({ userId: 'u1' });
      expect(result).toEqual({ ok: false, error: 'Transactions unavailable' });
    });

    it('propagates unavailable error when fetchTopAffiliates fails', async () => {
      mocks.fetchTopAffiliates.mockResolvedValueOnce({ ok: false, error: 'Affiliates unavailable' });
      const result = await fetchDashboardData({ userId: 'u1' });
      expect(result).toEqual({ ok: false, error: 'Affiliates unavailable' });
    });

    it('propagates unavailable error when fetchRevenueData fails', async () => {
      mocks.fetchRevenueData.mockResolvedValueOnce({ ok: false, error: 'Revenue DB unavailable' });
      const result = await fetchDashboardData({ userId: 'u1' });
      expect(result).toEqual({ ok: false, error: 'Revenue DB unavailable' });
    });

    it('catches unexpected exceptions, logs error, and returns failure result', async () => {
      mocks.fetchRevenueData.mockRejectedValueOnce(new Error('D1 socket closed'));
      const result = await fetchDashboardData({ userId: 'u1' });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe('Failed to fetch dashboard data');
        expect(result.details).toEqual({ error: 'Error: D1 socket closed' });
      }
      expect(mocks.loggerError).toHaveBeenCalledWith(
        '[dashboard] Failed to fetch dashboard data',
        expect.any(Error),
      );
    });
  });

  describe('fetchCurrentUserDashboard', () => {
    it('returns Unauthenticated when getCurrentUser returns null', async () => {
      mocks.getCurrentUser.mockResolvedValueOnce(null);
      const result = await fetchCurrentUserDashboard();
      expect(result).toEqual({ ok: false, error: 'Unauthenticated' });
      expect(mocks.resolveRequestWorkspace).not.toHaveBeenCalled();
    });

    it('returns workspace error when resolveRequestWorkspace fails', async () => {
      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u1' });
      mocks.resolveRequestWorkspace.mockResolvedValueOnce({
        ok: false,
        error: 'Workspace access denied',
      });
      const result = await fetchCurrentUserDashboard();
      expect(result).toEqual({ ok: false, error: 'Workspace access denied' });
      expect(mocks.fetchCampaignMetrics).not.toHaveBeenCalled();
    });

    it('delegates to fetchDashboardData with resolved workspaceId', async () => {
      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'u1' });
      mocks.resolveRequestWorkspace.mockResolvedValueOnce({
        ok: true,
        workspaceId: 'ws-42',
      });

      const result = await fetchCurrentUserDashboard('year', 25);
      expect(result.ok).toBe(true);
      expect(mocks.fetchRevenueData).toHaveBeenCalledWith('ws-42', 'year');
      expect(mocks.fetchRecentTransactions).toHaveBeenCalledWith('ws-42', 25);
    });

    it('catches auth exceptions and returns Authentication failed', async () => {
      mocks.getCurrentUser.mockRejectedValueOnce(new Error('Session store unavailable'));
      const result = await fetchCurrentUserDashboard();
      expect(result).toEqual({ ok: false, error: 'Authentication failed' });
      expect(mocks.loggerError).toHaveBeenCalledWith(
        '[dashboard] Auth error in fetchCurrentUserDashboard',
        expect.any(Error),
      );
    });
  });
});
