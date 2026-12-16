import { describe, it, expect, vi } from 'vitest';
import { inngest } from '@/seed/inngest/client';
import {
  processAutonomousScaling,
} from '../autonomous-campaign-scaling-flow';
import { dispatchWinningHookCampaign } from '../autonomous-campaign-scaling-helpers';
import type { CampaignPerformanceMetrics } from '@/tree/affiliate/scaling/auto-campaign-scaler';
import * as killSwitchStore from '@/tree/affiliate/kill-switch/kill-switch-store';

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  isAffiliateKillSwitchActive: vi.fn().mockResolvedValue(false),
  getAffiliateKillSwitchState: vi.fn().mockResolvedValue({ active: false, known: true }),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ ids: ['evt_test'] }),
    createFunction: vi.fn().mockImplementation((config, trigger, handler) => ({
      config,
      trigger,
      handler,
    })),
  },
}));

describe('Autonomous Campaign Scaling Inngest Flow', () => {
  const winnerMetrics: CampaignPerformanceMetrics = {
    campaignId: 'camp_scale_1',
    hookName: 'AI video converts 10x higher',
    niche: 'saas_global',
    impressions: 5000,
    clicks: 400, // 8% CTR
    conversions: 20, // 5% CVR
    totalEarningsCents: 40000, // EPC = 100 cents
    totalCostCents: 10000,
    observedWindowHours: 48,
    scalingPermissionGranted: true,
    publishedVideosCount: 2,
  };

  const loserMetrics: CampaignPerformanceMetrics = {
    campaignId: 'camp_scale_2',
    hookName: 'Generic product video',
    niche: 'saas_global',
    impressions: 2000,
    clicks: 60,
    conversions: 0,
    totalEarningsCents: 0,
    publishedVideosCount: 3,
  };

  it('correctly processes winners, losers, and triggers scaling actions', async () => {
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: false, known: true });

    const report = await processAutonomousScaling('tenant_test_123', [
      winnerMetrics,
      loserMetrics,
    ]);

    expect(report.totalEvaluated).toBe(2);
    expect(report.scaledCount).toBe(1);
    expect(report.prunedCount).toBe(1);
    expect(report.maintainedCount).toBe(0);
    expect(report.killSwitchActive).toBe(false);

    const winnerDecision = report.decisions.find(
      (d) => d.campaignId === 'camp_scale_1',
    );
    expect(winnerDecision?.action).toBe('SCALE_AGGRESSIVE');
    expect(winnerDecision?.recommendedDailyVideos).toBe(4);

    const loserDecision = report.decisions.find(
      (d) => d.campaignId === 'camp_scale_2',
    );
    expect(loserDecision?.action).toBe('KILL_PRUNE');
    expect(loserDecision?.recommendedDailyVideos).toBe(0);
  });

  it('aborts aggressive scaling immediately when kill switch is active', async () => {
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: true, known: true });

    const report = await processAutonomousScaling('tenant_test_123', [
      winnerMetrics,
    ]);

    expect(report.killSwitchActive).toBe(true);
    expect(report.scaledCount).toBe(0);
    expect(report.decisions[0].recommendedDailyVideos).toBe(0);
    expect(report.decisions[0].action).toBe('MAINTAIN_STEADY');
  });

  it('wires offer economics into niche.video.campaign.requested when dispatching a verified scaling winner', async () => {
    vi.mocked(inngest.send).mockClear();
    const res = await dispatchWinningHookCampaign(
      'tenant_test_123',
      winnerMetrics,
      {
        campaignId: winnerMetrics.campaignId,
        hookName: winnerMetrics.hookName,
        ctrPercent: 8,
        cvrPercent: 5,
        epcCents: 100,
        recommendedDailyVideos: 4,
        action: 'SCALE_AGGRESSIVE',
        reason: 'Strong ROI',
        contributionCents: 30000,
        costKnown: true,
      },
      {
        offerId: 'offer_verified_1',
        operatorUserId: 'usr_op_1',
        productName: 'FlowCraft AI',
        productUrl: 'https://flowcraft.ai',
        niche: 'saas_global',
        jurisdiction: 'GLOBAL',
        locale: 'en',
        approvalId: 'app_1',
        approvalHash: 'hash_1',
        termsVerified: true,
        maxRenderCostCents: 250,
      },
    );
    expect(res.dispatched).toBe(true);
    expect(inngest.send).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'niche.video.campaign.requested',
        data: expect.objectContaining({
          estimatedVideoCostUsd: 2.5,
          commissionUsd: 20,
          channelIntent: 'PROBLEM_AWARE',
        }),
      }),
    );
  });
});
