import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { evaluateCampaignScaling } from '@/tree/affiliate/scaling/auto-campaign-scaler';
import { runDailyWarRoomScaler } from '../daily-war-room-scaler-cron';

interface MockRow {
  workspace_id: string;
  entity_id: string;
  total_revenue_cents: number;
  total_cost_cents: number;
  record_count: number;
  first_recorded_at: number;
  channel: string | null;
}

function makeMockD1(rows: MockRow[], shouldThrow = false): D1Database {
  const all = shouldThrow
    ? vi.fn().mockRejectedValue(new Error('D1 query timeout'))
    : vi.fn().mockResolvedValue({ results: rows });
  const bind = vi.fn().mockReturnValue({ all });
  const prepare = vi.fn().mockReturnValue({ bind });
  return { prepare } as unknown as D1Database;
}

describe('runDailyWarRoomScaler', () => {
  const FIXED_NOW = 1_750_000_000_000;

  it('queries roi_records and emits autonomous.campaign.scaling.requested per workspace', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_alpha',
        entity_id: 'camp_winner',
        total_revenue_cents: 120_000,
        total_cost_cents: 30_000,
        record_count: 5,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'youtube_saas',
      },
      {
        workspace_id: 'ws_alpha',
        entity_id: 'camp_loser',
        total_revenue_cents: 5_000,
        total_cost_cents: 25_000,
        record_count: 3,
        first_recorded_at: FIXED_NOW - 30 * 3_600_000,
        channel: 'tiktok_ecom',
      },
      {
        workspace_id: 'ws_beta',
        entity_id: 'camp_crypto',
        total_revenue_cents: 90_000,
        total_cost_cents: 20_000,
        record_count: 4,
        first_recorded_at: FIXED_NOW - 72 * 3_600_000,
        channel: 'crypto_cex',
      },
    ]);

    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_1'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours: 72,
    });

    expect(result).toEqual({
      success: true,
      workspacesScanned: 2,
      campaignsEvaluated: 3,
      positiveRoiCount: 2,
      negativeRoiCount: 1,
      eventsEmitted: 2,
      chinhKySummary: {
        totalBudgetCents: 75_000,
        chinhBinhBudgetCents: 60_000,
        kyBinhBudgetCents: 11_000,
        chinhBinhCount: 2,
        kyBinhCount: 1,
      },
    });

    expect(sendEvent).toHaveBeenCalledTimes(2);
    expect(sendEvent).toHaveBeenNthCalledWith(1, {
      name: 'autonomous.campaign.scaling.requested',
      data: {
        tenantId: 'ws_alpha',
        evaluatedMetrics: [
          expect.objectContaining({
            campaignId: 'camp_winner',
            niche: 'saas_global',
            totalEarningsCents: 120_000,
            totalCostCents: 30_000,
            observedWindowHours: 48,
            scalingPermissionGranted: false,
          }),
          expect.objectContaining({
            campaignId: 'camp_loser',
            niche: 'ecommerce_tiktok',
            totalEarningsCents: 5_000,
            totalCostCents: 25_000,
            observedWindowHours: 30,
          }),
        ],
      },
    });
    expect(sendEvent).toHaveBeenNthCalledWith(2, {
      name: 'autonomous.campaign.scaling.requested',
      data: {
        tenantId: 'ws_beta',
        evaluatedMetrics: [
          expect.objectContaining({
            campaignId: 'camp_crypto',
            niche: 'crypto_global',
            totalEarningsCents: 90_000,
            totalCostCents: 20_000,
            observedWindowHours: 72,
          }),
        ],
      },
    });
  });

  it('handles empty roi_records cleanly without emitting events', async () => {
    const mockDb = makeMockD1([]);
    const sendEvent = vi.fn();

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result).toEqual({
      success: true,
      workspacesScanned: 0,
      campaignsEvaluated: 0,
      positiveRoiCount: 0,
      negativeRoiCount: 0,
      eventsEmitted: 0,
      chinhKySummary: {
        totalBudgetCents: 0,
        chinhBinhBudgetCents: 0,
        kyBinhBudgetCents: 0,
        chinhBinhCount: 0,
        kyBinhCount: 0,
      },
    });
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it('fails cleanly when D1 is unavailable', async () => {
    const sendEvent = vi.fn();
    const result = await runDailyWarRoomScaler({
      db: null,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe('D1_UNAVAILABLE');
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it('catches D1 query failures and returns structured error result', async () => {
    const mockDb = makeMockD1([], true);
    const sendEvent = vi.fn();

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('D1 query timeout');
    expect(sendEvent).not.toHaveBeenCalled();
  });

  it('isolates per-workspace sendEvent failures and continues processing remaining workspaces', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_fail',
        entity_id: 'camp_1',
        total_revenue_cents: 50_000,
        total_cost_cents: 10_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'youtube_saas',
      },
      {
        workspace_id: 'ws_ok',
        entity_id: 'camp_2',
        total_revenue_cents: 80_000,
        total_cost_cents: 20_000,
        record_count: 3,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'crypto_cex',
      },
    ]);

    const sendEvent = vi
      .fn()
      .mockRejectedValueOnce(new Error('Inngest rate limited'))
      .mockResolvedValueOnce({ ids: ['evt_ok'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(sendEvent).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      success: false,
      workspacesScanned: 2,
      campaignsEvaluated: 2,
      positiveRoiCount: 2,
      negativeRoiCount: 0,
      eventsEmitted: 1,
      chinhKySummary: {
        totalBudgetCents: 30_000,
        chinhBinhBudgetCents: 24_000,
        kyBinhBudgetCents: 0,
        chinhBinhCount: 2,
        kyBinhCount: 0,
      },
      failedWorkspaces: ['ws_fail'],
      error: 'Failed to emit scaling events for 1 workspace(s)',
    });
  });

  it('preserves negative signed clawback revenue in emitted metrics', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_clawback',
        entity_id: 'camp_refunded',
        total_revenue_cents: -15_000,
        total_cost_cents: 5_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 48 * 3_600_000,
        channel: 'youtube_saas',
      },
    ]);
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_cb'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(true);
    expect(result.negativeRoiCount).toBe(1);
    expect(sendEvent).toHaveBeenCalledWith({
      name: 'autonomous.campaign.scaling.requested',
      data: {
        tenantId: 'ws_clawback',
        evaluatedMetrics: [
          expect.objectContaining({
            campaignId: 'camp_refunded',
            totalEarningsCents: -15_000,
            totalCostCents: 5_000,
            conversions: 0,
          }),
        ],
      },
    });
  });

  it('isolates Chinh-Ky budget pools per workspace without cross-tenant leakage', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_winners_only',
        entity_id: 'camp_w1',
        total_revenue_cents: 100_000,
        total_cost_cents: 50_000,
        record_count: 4,
        first_recorded_at: FIXED_NOW - 24 * 3_600_000,
        channel: 'youtube_saas',
      },
      {
        workspace_id: 'ws_losers_only',
        entity_id: 'camp_l1',
        total_revenue_cents: 1_000,
        total_cost_cents: 10_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 24 * 3_600_000,
        channel: 'tiktok_ecom',
      },
    ]);
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_iso'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
    });

    expect(result.success).toBe(true);
    // ws_winners_only: 50_000 -> 40_000 Chinh Binh, 0 Ky Binh (no loser in ws_winners_only)
    // ws_losers_only:  10_000 -> 0 Chinh Binh, 2_000 Ky Binh (no winner in ws_losers_only)
    // Pooled across tenants would wrongly allocate 48_000 Chinh / 12_000 Ky.
    expect(result.chinhKySummary).toEqual({
      totalBudgetCents: 60_000,
      chinhBinhBudgetCents: 40_000,
      kyBinhBudgetCents: 2_000,
      chinhBinhCount: 1,
      kyBinhCount: 1,
    });
  });

  it('applies dailyBudgetCents override independently per workspace', async () => {
    const mockDb = makeMockD1([
      {
        workspace_id: 'ws_one',
        entity_id: 'camp_a',
        total_revenue_cents: 50_000,
        total_cost_cents: 5_000,
        record_count: 2,
        first_recorded_at: FIXED_NOW - 12 * 3_600_000,
        channel: 'youtube_saas',
      },
    ]);
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_ov'] });

    const result = await runDailyWarRoomScaler({
      db: mockDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
      dailyBudgetCents: 100_000,
    });

    expect(result.chinhKySummary).toEqual({
      totalBudgetCents: 100_000,
      chinhBinhBudgetCents: 80_000,
      kyBinhBudgetCents: 0,
      chinhBinhCount: 1,
      kyBinhCount: 0,
    });
  });

  it('reads real observed clicks, conversions, and impressions from D1 and never fabricates unobserved views', async () => {
    const db = createFakeD1([
      `CREATE TABLE roi_records (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        revenue_cents INTEGER NOT NULL DEFAULT 0,
        cost_cents INTEGER NOT NULL DEFAULT 0,
        roi REAL NOT NULL DEFAULT 0,
        channel TEXT,
        recorded_at INTEGER NOT NULL
      );`,
      `CREATE TABLE affiliate_clicks (
        id TEXT PRIMARY KEY,
        click_id TEXT NOT NULL UNIQUE,
        campaign_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        short_code TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE video_analytics_snapshots (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        platform_post_id TEXT NOT NULL,
        views INTEGER NOT NULL DEFAULT 0,
        recorded_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );`,
      `CREATE TABLE publishing_jobs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        video_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'live'
      );`,
      `CREATE TABLE affiliate_execution_runs (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        campaign_id TEXT NOT NULL,
        artifact_id TEXT
      );`,
    ]) as unknown as D1Database;

    const recentTs = FIXED_NOW - 12 * 3_600_000;
    const recentIso = new Date(recentTs).toISOString().slice(0, 19).replace('T', ' ');

    // camp_observed: 1 render cost row (rev=0, cost=500) + 2 revenue rows (rev=3000, rev=2000) => 2 real conversions, 3 records
    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES
           ('r1', 'ws_real', 'campaign', 'camp_observed', 0, 500, -100, 'youtube_saas', ?),
           ('r2', 'ws_real', 'campaign', 'camp_observed', 3000, 0, 100, 'youtube_saas', ?),
           ('r3', 'ws_real', 'campaign', 'camp_observed', 2000, 0, 100, 'youtube_saas', ?),
           ('r4', 'ws_real', 'campaign', 'camp_unobserved', 4000, 500, 700, 'youtube_saas', ?)`,
      )
      .bind(recentTs, recentTs, recentTs, recentTs)
      .run();

    // 3 real clicks for camp_observed in ws_real, plus 1 click in another tenant (must be isolated)
    await db
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code, created_at)
         VALUES
           ('c1', 'clk1', 'camp_observed', 'ws_real', 'off1', 'sc1', ?),
           ('c2', 'clk2', 'camp_observed', 'ws_real', 'off1', 'sc1', ?),
           ('c3', 'clk3', 'camp_observed', 'ws_real', 'off1', 'sc1', ?),
           ('c_other', 'clk_other', 'camp_observed', 'ws_other', 'off1', 'sc1', ?)`,
      )
      .bind(recentIso, recentIso, recentIso, recentIso)
      .run();

    // Link publishing_jobs -> affiliate_execution_runs -> camp_observed
    await db
      .prepare(
        `INSERT INTO affiliate_execution_runs (id, tenant_id, campaign_id, artifact_id)
         VALUES
           ('run_1', 'ws_real', 'camp_observed', 'art_1'),
           ('run_other', 'ws_other', 'camp_observed', 'art_other')`,
      )
      .run();

    await db
      .prepare(
        `INSERT INTO publishing_jobs (id, tenant_id, video_id, channel_id, status)
         VALUES
           ('pub_run_1', 'ws_real', 'art_1', 'ch1', 'live'),
           ('pub_run_other', 'ws_other', 'art_other', 'ch1', 'live')`,
      )
      .run();

    // Multiple append-only snapshots for same (job_id, platform): MAX(120, 420) = 420 (NOT 540!)
    // Plus another platform (TIKTOK_V2 = 80) => total 500 views for camp_observed.
    // Plus a snapshot whose job_id equals 'camp_unobserved' with NO publishing_jobs link -> must NOT match!
    await db
      .prepare(
        `INSERT INTO video_analytics_snapshots (id, job_id, user_id, channel_id, platform, platform_post_id, views, recorded_at, created_at)
         VALUES
           ('s1_old', 'pub_run_1', 'ws_real', 'ch1', 'YOUTUBE_SHORTS', 'p1', 120, ?, ?),
           ('s1_new', 'pub_run_1', 'ws_real', 'ch1', 'YOUTUBE_SHORTS', 'p1', 420, ?, ?),
           ('s1_tt', 'pub_run_1', 'ws_real', 'ch2', 'TIKTOK_V2', 'p1_tt', 80, ?, ?),
           ('s2_other', 'pub_run_other', 'ws_other', 'ch1', 'YOUTUBE_SHORTS', 'p2', 9999, ?, ?),
           ('s3_unlinked', 'camp_unobserved', 'ws_real', 'ch1', 'YOUTUBE_SHORTS', 'p3', 777, ?, ?)`,
      )
      .bind(
        recentTs - 3_600_000,
        recentTs - 3_600_000,
        recentTs,
        recentTs,
        recentTs,
        recentTs,
        recentTs,
        recentTs,
        recentTs,
        recentTs,
      )
      .run();

    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_real'] });
    const result = await runDailyWarRoomScaler({
      db,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours: 72,
    });

    expect(result.success).toBe(true);
    expect(sendEvent).toHaveBeenCalledTimes(1);

    const emittedMetrics = sendEvent.mock.calls[0]![0].data.evaluatedMetrics as Array<{
      campaignId: string;
      impressions: number;
      clicks: number;
      conversions: number;
      totalEarningsCents: number;
      totalCostCents: number;
    }>;

    const observed = emittedMetrics.find((m) => m.campaignId === 'camp_observed');
    const unobserved = emittedMetrics.find((m) => m.campaignId === 'camp_unobserved');

    expect(observed).toMatchObject({
      campaignId: 'camp_observed',
      impressions: 500,
      clicks: 3,
      conversions: 2,
      totalEarningsCents: 5000,
      totalCostCents: 500,
    });

    // Unobserved campaign MUST have impressions: 0, clicks: 0 (never recordCount * 100 or recordCount)
    expect(unobserved).toMatchObject({
      campaignId: 'camp_unobserved',
      impressions: 0,
      clicks: 0,
      conversions: 1,
      totalEarningsCents: 4000,
      totalCostCents: 500,
    });

    // Downstream scaler must hold (MAINTAIN_STEADY) when impressions are unobserved (0)
    const decision = evaluateCampaignScaling(
      emittedMetrics.find((m) => m.campaignId === 'camp_unobserved')! as Parameters<
        typeof evaluateCampaignScaling
      >[0],
    );
    expect(decision.action).toBe('MAINTAIN_STEADY');
    expect(decision.ctrPercent).toBe(0);
    expect(decision.cvrPercent).toBe(0);
  });

  it('uses canonical tracking_clicks without double-counting affiliate_clicks and falls back to affiliate_clicks for legacy campaigns', async () => {
    const db = createFakeD1([
      `CREATE TABLE roi_records (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        revenue_cents INTEGER NOT NULL DEFAULT 0,
        cost_cents INTEGER NOT NULL DEFAULT 0,
        roi REAL NOT NULL DEFAULT 0,
        channel TEXT,
        recorded_at INTEGER NOT NULL
      );`,
      `CREATE TABLE affiliate_clicks (
        id TEXT PRIMARY KEY,
        click_id TEXT NOT NULL UNIQUE,
        campaign_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        offer_id TEXT NOT NULL,
        short_code TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE tracking_links (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        destination_url TEXT NOT NULL,
        campaign_id TEXT
      );`,
      `CREATE TABLE tracking_clicks (
        id TEXT PRIMARY KEY,
        link_id TEXT NOT NULL,
        ts TEXT NOT NULL,
        source_campaign_id TEXT
      );`,
    ]) as unknown as D1Database;

    const lookbackHours = 72;
    const cutoffMs = FIXED_NOW - lookbackHours * 3_600_000;
    const recentTs = FIXED_NOW - 6 * 3_600_000;
    const recentSqliteTs = new Date(recentTs).toISOString().slice(0, 19).replace('T', ' ');
    const recentIsoTs = new Date(recentTs).toISOString();
    const expiredIsoTs = new Date(cutoffMs - 60_000).toISOString();

    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES
           ('r1', 'ws_sum', 'campaign', 'camp_both', 5000, 1000, 400, 'youtube_saas', ?),
           ('r2', 'ws_sum', 'campaign', 'camp_track_only', 3000, 500, 500, 'youtube_saas', ?),
           ('r3', 'ws_sum', 'campaign', 'camp_legacy', 2000, 400, 400, 'youtube_saas', ?)`,
      )
      .bind(recentTs, recentTs, recentTs)
      .run();

    // 2 affiliate_clicks for camp_both (must NOT be double-counted) + 2 for camp_legacy (no tracking_links -> fallback)
    await db
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code, created_at)
         VALUES
           ('ac1', 'cid1', 'camp_both', 'ws_sum', 'off1', 'sc1', ?),
           ('ac2', 'cid2', 'camp_both', 'ws_sum', 'off1', 'sc1', ?),
           ('ac3', 'cid3', 'camp_legacy', 'ws_sum', 'off1', 'sc2', ?),
           ('ac4', 'cid4', 'camp_legacy', 'ws_sum', 'off1', 'sc2', ?)`,
      )
      .bind(recentSqliteTs, recentSqliteTs, recentSqliteTs, recentSqliteTs)
      .run();

    // tracking_links for ws_sum and another tenant (must stay isolated)
    await db
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
         VALUES
           ('Ab12Cd34', 'ws_sum', 'https://example.com/a', 'camp_both'),
           ('Ef56Gh78', 'ws_sum', 'https://example.com/b', 'camp_track_only'),
           ('Ij90Kl12', 'ws_other', 'https://example.com/c', 'camp_both')`,
      )
      .run();

    // 3 recent tracking_clicks + 1 expired for camp_both; 4 recent for camp_track_only; 1 in ws_other
    await db
      .prepare(
        `INSERT INTO tracking_clicks (id, link_id, ts)
         VALUES
           ('tc1', 'Ab12Cd34', ?),
           ('tc2', 'Ab12Cd34', ?),
           ('tc3', 'Ab12Cd34', ?),
           ('tc_old', 'Ab12Cd34', ?),
           ('tc4', 'Ef56Gh78', ?),
           ('tc5', 'Ef56Gh78', ?),
           ('tc6', 'Ef56Gh78', ?),
           ('tc7', 'Ef56Gh78', ?),
           ('tc_other', 'Ij90Kl12', ?)`,
      )
      .bind(
        recentIsoTs,
        recentIsoTs,
        recentIsoTs,
        expiredIsoTs,
        recentIsoTs,
        recentIsoTs,
        recentIsoTs,
        recentIsoTs,
        recentIsoTs,
      )
      .run();

    const trackingBindArgs: unknown[][] = [];
    const origPrepare = db.prepare.bind(db);
    const spiedDb = {
      ...db,
      prepare(sql: string) {
        const stmt = origPrepare(sql);
        if (sql.includes('FROM tracking_clicks')) {
          const origBind = stmt.bind.bind(stmt);
          stmt.bind = (...args: unknown[]) => {
            trackingBindArgs.push(args);
            return origBind(...args);
          };
        }
        return stmt;
      },
    } as unknown as D1Database;

    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_sum'] });
    const result = await runDailyWarRoomScaler({
      db: spiedDb,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours,
    });

    expect(result.success).toBe(true);
    expect(trackingBindArgs).toHaveLength(1);
    const boundCutoff = trackingBindArgs[0]![trackingBindArgs[0]!.length - 1];
    expect(boundCutoff).toBe(new Date(cutoffMs).toISOString());
    expect(String(boundCutoff)).toContain('T');

    const emittedMetrics = sendEvent.mock.calls[0]![0].data.evaluatedMetrics as Array<{
      campaignId: string;
      clicks: number;
    }>;
    expect(emittedMetrics.find((m) => m.campaignId === 'camp_both')?.clicks).toBe(3);
    expect(emittedMetrics.find((m) => m.campaignId === 'camp_track_only')?.clicks).toBe(4);
    expect(emittedMetrics.find((m) => m.campaignId === 'camp_legacy')?.clicks).toBe(2);
  });
});
