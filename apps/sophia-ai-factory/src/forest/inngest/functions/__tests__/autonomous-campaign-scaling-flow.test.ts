import { describe, it, expect, vi, beforeEach } from 'vitest';
import { inngest } from '@/seed/inngest/client';
import { getD1 } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  processAutonomousScaling,
} from '../autonomous-campaign-scaling-flow';
import { dispatchWinningHookCampaign } from '../autonomous-campaign-scaling-helpers';
import type { CampaignPerformanceMetrics } from '@/tree/affiliate/scaling/auto-campaign-scaler';
import * as killSwitchStore from '@/tree/affiliate/kill-switch/kill-switch-store';
import * as telegramAdminNotifier from '@/tree/telegram/telegram-admin-notifier';

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/tree/telegram/telegram-admin-notifier', () => ({
  notifyWarRoomKillPruneAlert: vi.fn().mockResolvedValue(undefined),
}));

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

  it('defaults KILL_PRUNE to dry-run (no D1 mutation) and sends Telegram alert', async () => {
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: false, known: true });
    vi.mocked(telegramAdminNotifier.notifyWarRoomKillPruneAlert).mockClear();

    const db = createFakeD1([
      `CREATE TABLE campaigns (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        org_id TEXT,
        title TEXT NOT NULL,
        status TEXT DEFAULT 'draft' CHECK (status IN ('draft','queued','processing_script','processing_video','completed','failed','video_timeout','paused_auto')),
        error_message TEXT,
        updated_at TEXT
      );`,
    ]) as unknown as D1Database;

    await db
      .prepare(`INSERT INTO campaigns (id, user_id, org_id, title, status) VALUES ('camp_scale_2', 'u1', 'tenant_test_123', 'Loser', 'queued')`)
      .run();
    vi.mocked(getD1).mockResolvedValue(db);

    const report = await processAutonomousScaling('tenant_test_123', [loserMetrics]);
    expect(report.dryRun).toBe(true);
    expect(report.prunedCount).toBe(1);

    const row = await db.prepare(`SELECT status FROM campaigns WHERE id = 'camp_scale_2'`).first<{ status: string }>();
    expect(row?.status).toBe('queued');
    expect(telegramAdminNotifier.notifyWarRoomKillPruneAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'tenant_test_123',
        campaignId: 'camp_scale_2',
        dryRun: true,
        persisted: false,
      }),
    );
  });

  it('persists reversible paused_auto status in live mode and survives Telegram alert failure', async () => {
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: false, known: true });
    vi.mocked(telegramAdminNotifier.notifyWarRoomKillPruneAlert).mockRejectedValueOnce(
      new Error('Telegram timeout'),
    );

    const db = createFakeD1([
      `CREATE TABLE campaigns (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        org_id TEXT,
        title TEXT NOT NULL,
        status TEXT DEFAULT 'draft' CHECK (status IN ('draft','queued','processing_script','processing_video','completed','failed','video_timeout','paused_auto')),
        error_message TEXT,
        updated_at TEXT
      );`,
    ]) as unknown as D1Database;

    await db
      .prepare(`INSERT INTO campaigns (id, user_id, org_id, title, status) VALUES ('camp_scale_2', 'u1', 'tenant_test_123', 'Loser', 'queued')`)
      .run();
    vi.mocked(getD1).mockResolvedValue(db);

    const report = await processAutonomousScaling('tenant_test_123', [loserMetrics], {}, { dryRun: false });
    expect(report.dryRun).toBe(false);
    expect(report.prunedCount).toBe(1);

    const row = await db
      .prepare(`SELECT status, error_message FROM campaigns WHERE id = 'camp_scale_2'`)
      .first<{ status: string; error_message: string }>();
    expect(row?.status).toBe('paused_auto');
    expect(row?.error_message).toContain('KILL_PRUNE:');
  });

  it('skips KILL_PRUNE mutation and alert when campaign has unobserved metrics (zero impressions & zero clicks)', async () => {
    vi.mocked(killSwitchStore.getAffiliateKillSwitchState).mockResolvedValue({ active: false, known: true });
    vi.mocked(telegramAdminNotifier.notifyWarRoomKillPruneAlert).mockClear();

    const unobservedLoser: CampaignPerformanceMetrics = {
      campaignId: 'camp_unobserved',
      hookName: 'No traffic yet',
      niche: 'saas_global',
      impressions: 0,
      clicks: 0,
      conversions: 0,
      totalEarningsCents: 0,
      publishedVideosCount: 0,
    };

    const report = await processAutonomousScaling('tenant_test_123', [unobservedLoser]);
    expect(report.totalEvaluated).toBe(1);
    expect(telegramAdminNotifier.notifyWarRoomKillPruneAlert).not.toHaveBeenCalled();
  });
});
