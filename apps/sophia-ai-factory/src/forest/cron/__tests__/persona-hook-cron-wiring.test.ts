import { describe, it, expect, vi, afterEach } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import * as personaHookOptimizer from '@/land/strategy/persona-hook-optimizer';
import { runDailyWarRoomScaler } from '../daily-war-room-scaler-cron';

const FIXED_NOW = 1_750_000_000_000;

const ROI_RECORDS_DDL = `CREATE TABLE roi_records (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  roi REAL NOT NULL DEFAULT 0,
  channel TEXT,
  recorded_at INTEGER NOT NULL
);`;

const PERSONA_PROFILES_DDL = `CREATE TABLE persona_profiles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  niche TEXT NOT NULL DEFAULT 'saas_global',
  heygen_avatar_look_id TEXT,
  elevenlabs_voice_id TEXT,
  anchor_stack_json TEXT NOT NULL DEFAULT '[]',
  contrarian_thesis TEXT NOT NULL DEFAULT '',
  tone_rules_json TEXT NOT NULL DEFAULT '{}',
  production_mode INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

const PERSONA_HOOK_VAULT_DDL = `CREATE TABLE persona_hook_vault (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  persona_id TEXT NOT NULL,
  campaign_id TEXT,
  hook_pattern TEXT NOT NULL,
  zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
  angle_type TEXT NOT NULL DEFAULT 'winning',
  clicks INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

describe('daily-war-room-scaler-cron persona hook optimization wiring', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('invokes runPersonaHookOptimization per active persona and syncs hook ROI from roi_records', async () => {
    const db = createFakeD1([
      ROI_RECORDS_DDL,
      PERSONA_PROFILES_DDL,
      PERSONA_HOOK_VAULT_DDL,
    ]) as unknown as D1Database;

    const recentTs = FIXED_NOW - 12 * 3_600_000;

    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES
           ('r1', 'ws_kol', 'campaign', 'camp_win', 50000, 10000, 400, 'youtube_saas', ?),
           ('r2', 'ws_kol', 'campaign', 'camp_lose', 1000, 5000, -80, 'youtube_saas', ?)`,
      )
      .bind(recentTs, recentTs)
      .run();

    await db
      .prepare(
        `INSERT INTO persona_profiles (id, tenant_id, slug, display_name, niche)
         VALUES
           ('persona_1', 'ws_kol', 'alex-saas', 'Alex SaaS', 'saas_global'),
           ('persona_other', 'ws_other', 'other-kol', 'Other KOL', 'saas_global')`,
      )
      .run();

    await db
      .prepare(
        `INSERT INTO persona_hook_vault (id, tenant_id, persona_id, campaign_id, hook_pattern, angle_type, status)
         VALUES
           ('hook_1', 'ws_kol', 'persona_1', 'camp_win', 'Stop paying for 5 SaaS tools', 'contrarian', 'active'),
           ('hook_2', 'ws_kol', 'persona_1', 'camp_lose', 'Old workflow demo', 'winning', 'active')`,
      )
      .run();

    const optimizerSpy = vi.spyOn(personaHookOptimizer, 'runPersonaHookOptimization');
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_1'] });

    const result = await runDailyWarRoomScaler({
      db,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours: 72,
      dailyBudgetCents: 20_000,
    });

    expect(result.success).toBe(true);
    expect(result.eventsEmitted).toBe(1);
    expect(sendEvent).toHaveBeenCalledTimes(1);

    expect(optimizerSpy).toHaveBeenCalledTimes(1);
    expect(optimizerSpy).toHaveBeenCalledWith(db, {
      tenantId: 'ws_kol',
      personaId: 'persona_1',
      weeklyBudgetCents: 140_000,
      weeklyVideoSlots: 10,
    });

    // Verify closed-loop ROI sync updated persona_hook_vault in D1
    const hooks = await db
      .prepare(
        `SELECT id, angle_type, revenue_cents, cost_cents
         FROM persona_hook_vault
         WHERE tenant_id = 'ws_kol' AND persona_id = 'persona_1'
         ORDER BY id ASC`,
      )
      .all<{ id: string; angle_type: string; revenue_cents: number; cost_cents: number }>();

    expect(hooks.results).toEqual([
      { id: 'hook_1', angle_type: 'winning', revenue_cents: 50000, cost_cents: 10000 },
      { id: 'hook_2', angle_type: 'contrarian', revenue_cents: 1000, cost_cents: 5000 },
    ]);
  });

  it('gracefully degrades when persona_profiles table is absent', async () => {
    const db = createFakeD1([ROI_RECORDS_DDL]) as unknown as D1Database;
    const recentTs = FIXED_NOW - 6 * 3_600_000;

    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES ('r1', 'ws_minimal', 'campaign', 'camp_1', 25000, 5000, 400, 'youtube_saas', ?)`,
      )
      .bind(recentTs)
      .run();

    const optimizerSpy = vi.spyOn(personaHookOptimizer, 'runPersonaHookOptimization');
    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_min'] });

    const result = await runDailyWarRoomScaler({
      db,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours: 72,
    });

    expect(result.success).toBe(true);
    expect(result.workspacesScanned).toBe(1);
    expect(result.eventsEmitted).toBe(1);
    expect(sendEvent).toHaveBeenCalledTimes(1);
    expect(optimizerSpy).not.toHaveBeenCalled();
  });

  it('gracefully degrades when persona_hook_vault table is absent for an active persona', async () => {
    const db = createFakeD1([ROI_RECORDS_DDL, PERSONA_PROFILES_DDL]) as unknown as D1Database;
    const recentTs = FIXED_NOW - 6 * 3_600_000;

    await db
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES ('r1', 'ws_partial', 'campaign', 'camp_1', 25000, 5000, 400, 'youtube_saas', ?)`,
      )
      .bind(recentTs)
      .run();

    await db
      .prepare(
        `INSERT INTO persona_profiles (id, tenant_id, slug, display_name, niche)
         VALUES ('persona_p1', 'ws_partial', 'partial-kol', 'Partial KOL', 'saas_global')`,
      )
      .run();

    const sendEvent = vi.fn().mockResolvedValue({ ids: ['evt_partial'] });

    const result = await runDailyWarRoomScaler({
      db,
      sendEvent,
      nowMs: () => FIXED_NOW,
      lookbackHours: 72,
    });

    expect(result.success).toBe(true);
    expect(result.eventsEmitted).toBe(1);
    expect(sendEvent).toHaveBeenCalledTimes(1);
  });
});
