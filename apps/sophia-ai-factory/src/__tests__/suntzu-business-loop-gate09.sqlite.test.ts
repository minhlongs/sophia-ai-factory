/**
 * End-to-End Sun Tzu SOP Business Loop Integration Test (Harness Gate 09)
 *
 * Exercises the closed revenue & execution loop on a real in-memory SQLite D1 shim:
 *   Offer -> Miếu Toán fail-closed gate -> Render cost -> roi_records ->
 *   TikTok honest status -> Real affiliate click -> Postback conversion ->
 *   roi_records revenue + refund clawback -> War-Room real metrics (no fabrication) ->
 *   War-Room UI INSUFFICIENT_DATA vs observed verdict -> Cửu Biến stop-loss & KILL_PRUNE.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createFakeD1, type FakeD1 } from '@/seed/testing/fake-d1-sqlite';

let activeDb: FakeD1;

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => activeDb as unknown as D1Database),
  createServerClient: vi.fn(() => activeDb),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: vi.fn((_cfg: unknown, _trigger: unknown, fn: unknown) => ({ fn })),
    send: vi.fn(async () => ({ ids: ['evt_test'] })),
  },
}));

vi.mock('@/tree/affiliate/kill-switch/kill-switch-store', () => ({
  getAffiliateKillSwitchState: vi.fn(async () => ({ active: false, known: true })),
}));

vi.mock('@/land/analytics/tiktok-revenue-ingestion', () => ({
  writeConversionRevenueEvent: vi.fn(async () => ({ written: 1 })),
}));

import { recordROI } from '@/tree/roi/tracker';
import { evaluateMieuToan } from '@/tree/strategy/mieu-toan-evaluator';
import { evaluateStopLoss } from '@/tree/strategy/cuu-bien-stop-loss';
import { buildCampaignWarRoomSummary } from '@/tree/strategy/campaign-war-room-summary';
import { toEvaluatedMetric } from '@/forest/cron/daily-war-room-scaler-helpers';
import {
  buildRawMetricsFromAttribution,
  fetchRealAttributionMetrics,
} from '@/forest/inngest/functions/social-analytics-metrics-fetcher';
import { isExcludedFromReachDiagnostics } from '@/forest/inngest/functions/social-analytics-collector';
import { processAutonomousScaling } from '@/forest/inngest/functions/autonomous-campaign-scaling-flow';
import { conversionToLedger } from '@/forest/inngest/functions/conversion-to-ledger';
import { flipPendingToPayable, insertPendingLedger } from '@/land/payouts/commission-ledger';
import { queryPayableCommissions } from '@/forest/jobs/payout-batcher/payout-batcher-claims';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';

const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS roi_records (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    revenue_cents INTEGER NOT NULL DEFAULT 0,
    cost_cents INTEGER NOT NULL DEFAULT 0,
    roi REAL NOT NULL DEFAULT 0,
    channel TEXT,
    recorded_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
  );`,
  `CREATE TABLE IF NOT EXISTS affiliate_clicks (
    id TEXT PRIMARY KEY,
    click_id TEXT NOT NULL,
    campaign_id TEXT,
    user_id TEXT NOT NULL,
    offer_id TEXT,
    short_code TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );`,
  `CREATE TABLE IF NOT EXISTS affiliate_offers (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    commission_pct REAL
  );`,
  `CREATE TABLE IF NOT EXISTS affiliate_links (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    offer_id TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS conversion_events (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    link_id TEXT NOT NULL,
    campaign_id TEXT,
    video_id TEXT,
    gross_amount_usd REAL NOT NULL,
    commission_usd REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    attributed_at INTEGER NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS commission_ledger (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    affiliate_id TEXT NOT NULL,
    conversion_event_id TEXT NOT NULL UNIQUE,
    offer_id TEXT NOT NULL,
    gross_cents INTEGER NOT NULL,
    commission_pct REAL NOT NULL,
    commission_cents INTEGER NOT NULL,
    withheld_cents INTEGER NOT NULL DEFAULT 0,
    payout_source TEXT NOT NULL DEFAULT 'external_network',
    status TEXT NOT NULL DEFAULT 'pending',
    payout_batch_id TEXT,
    payable_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
  );`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    tier TEXT NOT NULL DEFAULT 'BASIC'
  );`,
  `CREATE TABLE IF NOT EXISTS tenant_settings (
    tenant_id TEXT NOT NULL,
    namespace TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (tenant_id, namespace)
  );`,
  `CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    org_id TEXT,
    title TEXT NOT NULL,
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft','queued','processing_script','processing_video','completed','failed','video_timeout','paused_auto')),
    error_message TEXT,
    updated_at TEXT DEFAULT (datetime('now'))
  );`,
];

const mockStep = {
  run: async <T,>(_name: string, fn: () => Promise<T>): Promise<T> => fn(),
  sendEvent: async () => undefined,
};

describe('Sun Tzu SOP Business Loop — Harness Gate 09 (SQLite D1)', () => {
  beforeEach(() => {
    activeDb = createFakeD1(SCHEMA_SQL);
  });

  it('closes the full loop: offer economics -> render cost -> click -> conversion -> roi_records -> real War-Room metrics', async () => {
    const tenantId = 'ws_gate09';
    const affiliateId = 'usr_creator_1';
    const campaignId = 'camp_saas_winner';
    const videoId = 'vid_001';
    const nowSec = Math.floor(Date.now() / 1000);

    // 1. Miếu Toán evaluates real offer economics (high-margin search offer passes)
    const mieuToanPass = evaluateMieuToan({
      offerId: 'offer_verified_saas',
      commissionUsd: 60,
      estimatedVideoCostUsd: 2.5,
      channelIntent: 'SEARCH_HIGH_INTENT',
      renderTier: 'TIER_2_HEYGEN',
      hasByokCap: true,
    });
    expect(mieuToanPass.verdict).toBe('GREEN_GO');

    // Mock offer is always vetoed
    const mieuToanMock = evaluateMieuToan({
      offerId: 'mock_offer_99',
      isMockOffer: true,
      commissionUsd: 100,
      estimatedVideoCostUsd: 1,
      channelIntent: 'SEARCH_HIGH_INTENT',
      renderTier: 'TIER_1_FREE',
      hasByokCap: true,
    });
    expect(mieuToanMock.verdict).toBe('RED_VETO');
    expect(mieuToanMock.vetoReasons).toContain('MOCK_OFFER_FORBIDDEN');

    // 2. Render completion records settled cost idempotently into roi_records
    await recordROI({
      workspaceId: tenantId,
      entityType: 'campaign',
      entityId: campaignId,
      revenueCents: 0,
      costCents: 250,
      recordedAt: nowSec * 1000,
      idempotencyKey: 'render_run_gate09_1',
    });
    // Replay must not duplicate
    await recordROI({
      workspaceId: tenantId,
      entityType: 'campaign',
      entityId: campaignId,
      revenueCents: 0,
      costCents: 250,
      recordedAt: nowSec * 1000,
      idempotencyKey: 'render_run_gate09_1',
    });

    // 3. Honest TikTok statuses are excluded from reach diagnostics
    expect(isExcludedFromReachDiagnostics('draft_pending_manual')).toBe(true);
    expect(isExcludedFromReachDiagnostics('live_private')).toBe(true);
    expect(isExcludedFromReachDiagnostics('live')).toBe(false);

    // 4. Real affiliate clicks recorded in D1 (production schema from migration 0497)
    await activeDb
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES ('clk_1', 'ck_1', ?, ?, ?, 'sc1'),
                ('clk_2', 'ck_2', ?, ?, ?, 'sc2'),
                ('clk_3', 'ck_3', ?, ?, ?, 'sc3')`,
      )
      .bind(
        campaignId, affiliateId, 'offer_verified_saas',
        campaignId, affiliateId, 'offer_verified_saas',
        campaignId, affiliateId, 'offer_verified_saas',
      )
      .run();

    // 5. Postback conversion triggers conversionToLedger -> commission_ledger + roi_records
    await activeDb
      .prepare(`INSERT INTO users (id, tier) VALUES (?, 'PREMIUM')`)
      .bind(affiliateId)
      .run();
    await activeDb
      .prepare(`INSERT INTO affiliate_offers (id, tenant_id, commission_pct) VALUES (?, ?, ?)`)
      .bind('offer_verified_saas', tenantId, 0.3)
      .run();
    await activeDb
      .prepare(`INSERT INTO affiliate_links (id, user_id, offer_id) VALUES (?, ?, ?)`)
      .bind('lnk_gate09_1', affiliateId, 'offer_verified_saas')
      .run();
    await activeDb
      .prepare(
        `INSERT INTO conversion_events
           (id, tenant_id, link_id, campaign_id, video_id, gross_amount_usd, commission_usd, status, attributed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?)`,
      )
      .bind('conv_gate09_1', tenantId, 'lnk_gate09_1', campaignId, videoId, 200, 60, nowSec)
      .run();

    const handler = (conversionToLedger as unknown as {
      fn: (ctx: { event: { data: Record<string, unknown> }; step: typeof mockStep }) => Promise<Record<string, unknown>>;
    }).fn;

    const convResult = await handler({
      event: { data: { conversionEventId: 'conv_gate09_1', tenantId } },
      step: mockStep,
    });
    expect(convResult.commissionUsd).toBeGreaterThan(0);
    expect(convResult.settlementModel).toBe('creator_direct');
    expect(convResult.ledgerSkipped).toBe(true);

    // External affiliate conversion must NOT create a payable liability in commission_ledger
    const ledgerCount = await activeDb
      .prepare(`SELECT COUNT(*) AS cnt FROM commission_ledger WHERE conversion_event_id = ?`)
      .bind('conv_gate09_1')
      .first<{ cnt: number }>();
    expect(ledgerCount?.cnt).toBe(0);

    // Verify roi_records contains both render cost row and conversion revenue row
    const roiAgg = await activeDb
      .prepare(
        `SELECT COUNT(*) AS cnt,
                COALESCE(SUM(revenue_cents), 0) AS rev,
                COALESCE(SUM(cost_cents), 0) AS cost
         FROM roi_records
         WHERE workspace_id = ? AND entity_id = ?`,
      )
      .bind(tenantId, campaignId)
      .first<{ cnt: number; rev: number; cost: number }>();

    expect(roiAgg?.cnt).toBe(2);
    expect(roiAgg?.cost).toBe(250);
    expect(roiAgg?.rev).toBeGreaterThan(0);

    // 6. Real attribution metrics & zero-fabrication check
    const attribution = await fetchRealAttributionMetrics(
      activeDb as unknown as D1Database,
      campaignId,
      videoId,
      { workspaceId: tenantId, userId: affiliateId },
    );
    expect(attribution.hasObservedData).toBe(true);
    expect(attribution.clicks).toBe(3);
    expect(attribution.conversions).toBe(1);
    expect(attribution.revenueCents).toBe(roiAgg?.rev);
    expect(attribution.costCents).toBe(250);

    // Views must NEVER be fabricated from clicks or conversions
    const rawMetrics = buildRawMetricsFromAttribution(attribution);
    expect(rawMetrics.views).toBe(0);

    // War-Room helper maps real counts (never recordCount * 100)
    const evaluated = toEvaluatedMetric(
      {
        workspace_id: tenantId,
        entity_id: campaignId,
        total_revenue_cents: roiAgg?.rev ?? 0,
        total_cost_cents: 250,
        record_count: 2,
        conversion_count: 1,
        click_count: 3,
        impression_count: 0,
        first_recorded_at: nowSec * 1000,
        channel: 'youtube_shorts',
      },
      nowSec * 1000 + 3_600_000,
      false,
    );
    expect(evaluated.impressions).toBe(0);
    expect(evaluated.clicks).toBe(3);
    expect(evaluated.conversions).toBe(1);

    // 7. War-Room UI honesty: unobserved -> INSUFFICIENT_DATA, observed -> GREEN_GO
    const unobservedUi = buildCampaignWarRoomSummary({
      campaignId: 'camp_new_empty',
      title: 'Brand New Draft',
      channel: 'YouTube Shorts',
      channels: ['youtube'],
      viewsText: '-',
      revenueText: '-',
      ctrText: '-',
    });
    expect(unobservedUi.verdict).toBe('INSUFFICIENT_DATA');
    expect(unobservedUi.breakEvenViews).toBeNull();

    const observedUi = buildCampaignWarRoomSummary({
      campaignId,
      title: 'Observed Winner',
      channel: 'YouTube Shorts',
      channels: ['youtube'],
      viewsText: '1200',
      revenueText: `$${((roiAgg?.rev ?? 0) / 100).toFixed(2)}`,
      ctrText: '4.5%',
      conversions: 1,
    });
    expect(observedUi.verdict).not.toBe('INSUFFICIENT_DATA');
    expect(observedUi.breakEvenViews).not.toBeNull();
  });

  it('enforces Cuu Bien stop-loss and KILL_PRUNE pause on real observed data while gating SCALE off', async () => {
    const tenantId = 'ws_stop_loss';
    const campaignId = 'camp_loser_1';

    await activeDb
      .prepare(
        `INSERT INTO campaigns (id, user_id, org_id, title, status)
         VALUES (?, ?, ?, 'Underperforming Campaign', 'completed')`,
      )
      .bind(campaignId, tenantId, tenantId)
      .run();

    // Stop-loss triggers after 3 consecutive zero-click videos or spend cap exceeded
    const stopLoss = evaluateStopLoss({
      consecutiveZeroClickVideos: 3,
      consecutiveSuppressedVideos: 0,
      totalByokSpendUsd: 12,
      commissionUsd: 20,
      conversions: 0,
    });
    expect(stopLoss.shouldPause).toBe(true);
    expect(stopLoss.status).toBe('PAUSED_DISTRIBUTION_DEAD');

    // Autonomous scaling defaults KILL_PRUNE to dry-run (no D1 status mutation)
    const loserInput = [
      {
        campaignId,
        hookName: campaignId,
        niche: 'saas_global' as const,
        impressions: 5000,
        clicks: 2,
        conversions: 0,
        totalEarningsCents: 0,
        totalCostCents: 1500,
        observedWindowHours: 72,
        scalingPermissionGranted: false,
        publishedVideosCount: 4,
      },
    ];

    const dryRunReport = await processAutonomousScaling(tenantId, loserInput);
    expect(dryRunReport.dryRun).toBe(true);
    expect(dryRunReport.prunedCount).toBe(1);
    expect(dryRunReport.dispatchedCount).toBe(0);

    const rowAfterDryRun = await activeDb
      .prepare(`SELECT status, error_message FROM campaigns WHERE id = ?`)
      .bind(campaignId)
      .first<{ status: string; error_message: string | null }>();
    expect(rowAfterDryRun?.status).toBe('completed');

    // Live mode persists reversible paused_auto status
    const liveReport = await processAutonomousScaling(tenantId, loserInput, {}, { dryRun: false });
    expect(liveReport.dryRun).toBe(false);
    expect(liveReport.prunedCount).toBe(1);
    expect(liveReport.dispatchedCount).toBe(0);

    const row = await activeDb
      .prepare(`SELECT status, error_message FROM campaigns WHERE id = ?`)
      .bind(campaignId)
      .first<{ status: string; error_message: string | null }>();

    expect(row?.status).toBe('paused_auto');
    expect(row?.error_message).toContain('KILL_PRUNE:');
  });

  it('enforces creator-direct S7 settlement: blocks external_network payouts while allowing sophia_saas_referral and requiring creator affiliateCode', async () => {
    const nowSec = Math.floor(Date.now() / 1000);

    // Seed both a legacy external_network row and a legitimate sophia_saas_referral row
    await insertPendingLedger({
      id: 'ldg_ext_legacy',
      tenant_id: 'ws_s7',
      affiliate_id: 'usr_ext',
      conversion_event_id: 'conv_ext_1',
      offer_id: 'amazon_offer',
      gross_amount_usd: 100,
      commission_pct: 0.1,
      commission_usd: 25,
      payable_at: nowSec - 60,
      payout_source: 'external_network',
    });

    await insertPendingLedger({
      id: 'ldg_saas_ref',
      tenant_id: 'ws_s7',
      affiliate_id: 'usr_referrer',
      conversion_event_id: 'conv_saas_1',
      offer_id: 'sophia_pro_monthly',
      gross_amount_usd: 100,
      commission_pct: 0.3,
      commission_usd: 30,
      payable_at: nowSec - 60,
      payout_source: 'sophia_saas_referral',
    });

    // Promoter must flip ONLY sophia_saas_referral
    const promoted = await flipPendingToPayable(nowSec);
    expect(promoted).toBe(1);

    // Even if an external_network row were forced to 'payable', payout batcher must exclude it
    await activeDb
      .prepare(`UPDATE commission_ledger SET status = 'payable' WHERE id = 'ldg_ext_legacy'`)
      .run();

    const { rows } = await queryPayableCommissions(activeDb as unknown as D1Database);
    expect(rows.map((r) => r.id)).toEqual(['ldg_saas_ref']);

    // Live campaign plan without creator BYOK affiliateCode fails closed (no 'sophia_partner' fallback)
    const missingCodePlan = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      targetAudience: 'Engineering leaders',
      jurisdiction: 'GLOBAL',
    });
    expect(missingCodePlan.ok).toBe(false);
    if (!missingCodePlan.ok) {
      expect(missingCodePlan.error.code).toBe('MISSING_CREATOR_AFFILIATE_CODE');
    }
  });
});
