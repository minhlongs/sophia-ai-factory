/**
 * Wave D2-2 SQLite Verification:
 *  - Unified signed net revenue (clawback-aware) across War-Room Scaler & Hook Vault
 *  - Canonical click counts (tracking_clicks primary, affiliate_clicks legacy fallback only)
 *  - 21-day bounded window for `status = 'pending'` trials (no 90-day zombie holds)
 *  - Migration 0540 unique slug & pending-trial composite index execution
 *
 * @module tree/roi/__tests__/campaign-roi-metrics.sqlite.test
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  PENDING_TRIAL_WINDOW_SECONDS,
  getPendingTrialCutoffEpochSec,
  queryBoundedPendingTrialsCount,
  queryCanonicalCampaignClicks,
  querySignedCampaignRoiTotals,
} from '@/tree/roi/campaign-roi-metrics';
import { runDailyWarRoomScaler } from '@/forest/cron/daily-war-room-scaler-cron';
import {
  listActivePersonaHooks,
  syncPersonaHooksFromRoi,
  upsertPersonaHook,
} from '@/land/strategy/persona-hook-vault-service';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const MIGRATION_0540_PATH = path.resolve(
  THIS_DIR,
  '../../../../migrations/0540_wave_d2_persona_slug_unique_and_pending_idx.sql',
);

const FULL_DDL = [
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
  `CREATE TABLE affiliate_clicks (
    id TEXT PRIMARY KEY,
    click_id TEXT NOT NULL UNIQUE,
    campaign_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    offer_id TEXT NOT NULL,
    short_code TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE conversion_events (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    link_id TEXT NOT NULL,
    campaign_id TEXT,
    network_transaction_id TEXT NOT NULL UNIQUE,
    gross_amount_usd REAL NOT NULL DEFAULT 0,
    commission_usd REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    attributed_at INTEGER NOT NULL
  );`,
  `CREATE TABLE workspace_external_commissions (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    campaign_id TEXT,
    network TEXT NOT NULL,
    external_tx_id TEXT NOT NULL,
    event_type TEXT NOT NULL DEFAULT 'initial',
    status TEXT NOT NULL,
    gross_amount_cents INTEGER NOT NULL DEFAULT 0,
    commission_cents INTEGER NOT NULL DEFAULT 0,
    occurred_at INTEGER NOT NULL
  );`,
  `CREATE TABLE persona_profiles (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    display_name TEXT NOT NULL
  );`,
  `CREATE TABLE persona_hook_vault (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    persona_id TEXT NOT NULL,
    campaign_id TEXT,
    hook_pattern TEXT NOT NULL,
    zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
    angle_type TEXT NOT NULL DEFAULT 'contrarian',
    clicks INTEGER NOT NULL DEFAULT 0,
    conversions INTEGER NOT NULL DEFAULT 0,
    revenue_cents INTEGER NOT NULL DEFAULT 0,
    cost_cents INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
];

describe('Wave D2-2 — Unified Signed Net Revenue, Canonical Clicks & 21-Day Pending Window', () => {
  const FIXED_NOW_MS = Date.UTC(2026, 11, 17, 12, 0, 0);
  const FIXED_NOW_SEC = Math.floor(FIXED_NOW_MS / 1000);

  it('computes 21-day pending trial cutoff in epoch seconds', () => {
    expect(PENDING_TRIAL_WINDOW_SECONDS).toBe(21 * 86_400);
    expect(getPendingTrialCutoffEpochSec(FIXED_NOW_SEC)).toBe(FIXED_NOW_SEC - 21 * 86_400);
  });

  it('subtracts negative clawback rows from net revenue in querySignedCampaignRoiTotals, War-Room Scaler, and Hook Vault', async () => {
    const fake = createFakeD1(FULL_DDL);
    const db = fake as unknown as D1Database;
    const recentMs = FIXED_NOW_MS - 2 * 3_600_000;

    // Campaign receives render cost ($5), initial conversion ($29), renewal ($29), then full clawback (-$58)
    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES
           ('roi_render_1', 'ws_cb', 'campaign', 'camp_refunded', 0, 500, -100, 'saas_global', ?),
           ('roi_conv_1', 'ws_cb', 'campaign', 'camp_refunded', 2900, 0, 100, 'saas_global', ?),
           ('roi_renew_1', 'ws_cb', 'campaign', 'camp_refunded', 2900, 0, 100, 'saas_global', ?),
           ('roi_clawback_1', 'ws_cb', 'campaign', 'camp_refunded', -5800, 0, -100, 'saas_global', ?)`,
      )
      .run(recentMs - 86_400_000, recentMs - 10_000, recentMs - 5_000, recentMs);

    // 1. Direct shared helper returns signed netRevenueCents === 0 and 1 new-customer conversion
    const totals = await querySignedCampaignRoiTotals(db, 'ws_cb', 'camp_refunded');
    expect(totals).toEqual({
      netRevenueCents: 0,
      totalCostCents: 500,
      newCustomerConversions: 1,
    });

    // 2. War-Room Scaler treats 100% refunded campaign as negative ROI (NOT a Chính Binh winner)
    const sentEvents: Array<{ data: { evaluatedMetrics: Array<Record<string, unknown>> } }> = [];
    const scalerResult = await runDailyWarRoomScaler({
      db,
      nowMs: () => FIXED_NOW_MS,
      sendEvent: vi.fn(async (evt) => {
        sentEvents.push(evt as unknown as { data: { evaluatedMetrics: Array<Record<string, unknown>> } });
      }),
    });
    expect(scalerResult.success).toBe(true);
    expect(scalerResult.positiveRoiCount).toBe(0);
    expect(scalerResult.negativeRoiCount).toBe(1);
    expect(scalerResult.chinhKySummary?.chinhBinhCount).toBe(0);
    expect(sentEvents[0]?.data.evaluatedMetrics[0]?.totalEarningsCents).toBe(0);

    // 3. Hook Vault demotes previously winning hook to contrarian when campaign is 100% clawed back
    await upsertPersonaHook(db, 'ws_cb', {
      id: 'hook_refunded',
      personaId: 'persona_1',
      campaignId: 'camp_refunded',
      hookPattern: 'Stop paying for Notion AI',
      angleType: 'winning',
      revenueCents: 5800,
      costCents: 500,
    });

    const syncResult = await syncPersonaHooksFromRoi(db, 'ws_cb', 'persona_1');
    expect(syncResult.promotedToWinning).toBe(0);
    expect(syncResult.demotedToContrarian).toBe(1);

    const hooks = await listActivePersonaHooks(db, 'ws_cb', 'persona_1');
    expect(hooks[0]?.revenueCents).toBe(0);
    expect(hooks[0]?.angleType).toBe('contrarian');
  });

  it('ignores pending trials older than 21 days (no zombie TRIAL_BAKING_HOLD) while counting recent pending trials', async () => {
    const fake = createFakeD1(FULL_DDL);
    const db = fake as unknown as D1Database;
    const recentMs = FIXED_NOW_MS - 4 * 3_600_000;
    const within21dSec = FIXED_NOW_SEC - 10 * 86_400;
    const within21dMs = FIXED_NOW_MS - 5 * 86_400_000;
    const stale90dSec = FIXED_NOW_SEC - 90 * 86_400;
    const stale90dMs = FIXED_NOW_MS - 90 * 86_400_000;

    fake._db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES
           ('r_zombie', 'ws_trial', 'campaign', 'camp_zombie', 0, 500, -100, 'saas_global', ?),
           ('r_fresh', 'ws_trial', 'campaign', 'camp_fresh', 0, 500, -100, 'saas_global', ?)`,
      )
      .run(recentMs, recentMs);

    // Stale 90-day zombie pending trials (both epoch sec and epoch ms)
    fake._db
      .prepare(
        `INSERT INTO conversion_events (id, tenant_id, link_id, campaign_id, network_transaction_id, status, attributed_at)
         VALUES ('ce_old', 'ws_trial', 'lnk_1', 'camp_zombie', 'tx_old_1', 'pending', ?)`,
      )
      .run(stale90dSec);
    fake._db
      .prepare(
        `INSERT INTO workspace_external_commissions (id, tenant_id, campaign_id, network, external_tx_id, status, occurred_at)
         VALUES
           ('wec_old_sec', 'ws_trial', 'camp_zombie', 'partnerstack', 'ext_old_1', 'pending', ?),
           ('wec_old_ms', 'ws_trial', 'camp_zombie', 'partnerstack', 'ext_old_2', 'pending', ?)`,
      )
      .run(stale90dSec, stale90dMs);

    // Fresh trials within 21 days (epoch sec in conversion_events, epoch ms in workspace_external_commissions)
    fake._db
      .prepare(
        `INSERT INTO conversion_events (id, tenant_id, link_id, campaign_id, network_transaction_id, status, attributed_at)
         VALUES ('ce_fresh', 'ws_trial', 'lnk_2', 'camp_fresh', 'tx_fresh_1', 'pending', ?)`,
      )
      .run(within21dSec);
    fake._db
      .prepare(
        `INSERT INTO workspace_external_commissions (id, tenant_id, campaign_id, network, external_tx_id, status, occurred_at)
         VALUES ('wec_fresh_ms', 'ws_trial', 'camp_fresh', 'partnerstack', 'ext_fresh_1', 'pending', ?)`,
      )
      .run(within21dMs);

    expect(await queryBoundedPendingTrialsCount(db, 'ws_trial', 'camp_zombie', FIXED_NOW_SEC)).toBe(0);
    expect(await queryBoundedPendingTrialsCount(db, 'ws_trial', 'camp_fresh', FIXED_NOW_SEC)).toBe(2);

    const sentEvents: Array<{ data: { evaluatedMetrics: Array<{ campaignId: string; pendingTrialsCount?: number }> } }> = [];
    await runDailyWarRoomScaler({
      db,
      nowMs: () => FIXED_NOW_MS,
      sendEvent: vi.fn(async (evt) => {
        sentEvents.push(
          evt as unknown as {
            data: { evaluatedMetrics: Array<{ campaignId: string; pendingTrialsCount?: number }> };
          },
        );
      }),
    });

    const metrics = sentEvents[0]?.data.evaluatedMetrics ?? [];
    expect(metrics.find((m) => m.campaignId === 'camp_zombie')?.pendingTrialsCount).toBeUndefined();
    expect(metrics.find((m) => m.campaignId === 'camp_fresh')?.pendingTrialsCount).toBe(2);
  });

  it('uses tracking_clicks canonically without double-counting affiliate_clicks and falls back to affiliate_clicks for legacy campaigns', async () => {
    const fake = createFakeD1(FULL_DDL);
    const db = fake as unknown as D1Database;
    const recentIso = new Date(FIXED_NOW_MS - 3_600_000).toISOString();
    const recentSqlite = recentIso.slice(0, 19).replace('T', ' ');

    // camp_canonical has tracking_links + 2 tracking_clicks + 5 mirrored affiliate_clicks -> MUST return 2
    // camp_zero_tracked has tracking_links + 0 tracking_clicks + 3 mirrored affiliate_clicks -> MUST return 0
    // camp_legacy has NO tracking_links + 4 affiliate_clicks -> MUST fall back and return 4
    fake._db
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id)
         VALUES
           ('lnk_canon', 'ws_clk', 'https://example.com/a', 'camp_canonical'),
           ('lnk_zero', 'ws_clk', 'https://example.com/b', 'camp_zero_tracked')`,
      )
      .run();

    fake._db
      .prepare(
        `INSERT INTO tracking_clicks (id, link_id, ts, source_campaign_id)
         VALUES
           ('tc_1', 'lnk_canon', ?, 'camp_canonical'),
           ('tc_2', 'lnk_canon', ?, 'camp_canonical')`,
      )
      .run(recentIso, recentIso);

    const insertAffClick = fake._db.prepare(
      `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code, created_at)
       VALUES (?, ?, ?, 'ws_clk', 'off_1', 'sc_1', ?)`,
    );
    for (let i = 1; i <= 5; i++) {
      insertAffClick.run(`ac_c_${i}`, `cid_c_${i}`, 'camp_canonical', recentSqlite);
    }
    for (let i = 1; i <= 3; i++) {
      insertAffClick.run(`ac_z_${i}`, `cid_z_${i}`, 'camp_zero_tracked', recentSqlite);
    }
    for (let i = 1; i <= 4; i++) {
      insertAffClick.run(`ac_l_${i}`, `cid_l_${i}`, 'camp_legacy', recentSqlite);
    }

    expect(await queryCanonicalCampaignClicks(db, 'ws_clk', 'camp_canonical')).toBe(2);
    expect(await queryCanonicalCampaignClicks(db, 'ws_clk', 'camp_zero_tracked')).toBe(0);
    expect(await queryCanonicalCampaignClicks(db, 'ws_clk', 'camp_legacy')).toBe(4);

    // Hook Vault also uses canonical clicks + legacy fallback
    await upsertPersonaHook(db, 'ws_clk', {
      id: 'hk_canon',
      personaId: 'p_clk',
      campaignId: 'camp_canonical',
      hookPattern: 'Canonical hook',
    });
    await upsertPersonaHook(db, 'ws_clk', {
      id: 'hk_legacy',
      personaId: 'p_clk',
      campaignId: 'camp_legacy',
      hookPattern: 'Legacy hook',
    });

    await syncPersonaHooksFromRoi(db, 'ws_clk', 'p_clk');
    const syncedHooks = await listActivePersonaHooks(db, 'ws_clk', 'p_clk');
    expect(syncedHooks.find((h) => h.id === 'hk_canon')?.clicks).toBe(2);
    expect(syncedHooks.find((h) => h.id === 'hk_legacy')?.clicks).toBe(4);
  });

  it('executes migration 0540 cleanly and enforces unique persona_profiles(slug) plus pending-trial composite index', () => {
    const fake = createFakeD1(FULL_DDL);
    const migrationSql = fs.readFileSync(MIGRATION_0540_PATH, 'utf8');
    expect(() => fake._db.exec(migrationSql)).not.toThrow();

    const indexes = fake._db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'index'`)
      .all() as Array<{ name: string }>;
    const indexNames = indexes.map((idx) => idx.name);
    expect(indexNames).toContain('idx_persona_profiles_slug_unique');
    expect(indexNames).toContain('idx_ws_ext_comm_tenant_status_campaign');

    fake._db
      .prepare(`INSERT INTO persona_profiles (id, tenant_id, slug, display_name) VALUES ('p1', 't1', 'alex-saas', 'Alex')`)
      .run();
    expect(() => {
      fake._db
        .prepare(`INSERT INTO persona_profiles (id, tenant_id, slug, display_name) VALUES ('p2', 't2', 'alex-saas', 'Alex 2')`)
        .run();
    }).toThrow();
  });
});
