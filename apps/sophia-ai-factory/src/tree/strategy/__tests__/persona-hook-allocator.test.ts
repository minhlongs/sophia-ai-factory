/**
 * Sprint 4 Tests — Sun Tzu Closed-Loop Learning:
 * Per-Persona Hook Vault & 80/20 Chính Binh / Kỳ Binh Allocator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
type SqlParam = string | number | bigint | Uint8Array | null;
import type { D1Database } from '@/seed/db/client';
import type { PersonaHookVaultEntry } from '@/seed/types/persona-profile';
import { allocatePersonaHooks } from '../persona-hook-allocator';
import {
  upsertPersonaHook,
  listActivePersonaHooks,
  syncPersonaHooksFromRoi,
} from '@/land/strategy/persona-hook-vault-service';
import { runPersonaHookOptimization } from '@/land/strategy/persona-hook-optimizer';

const PERSONA_HOOK_VAULT_DDL = `
CREATE TABLE IF NOT EXISTS persona_hook_vault (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  persona_id TEXT NOT NULL,
  campaign_id TEXT,
  hook_pattern TEXT NOT NULL,
  zoom_template TEXT NOT NULL DEFAULT 'cursor_spring_1.6x',
  angle_type TEXT NOT NULL DEFAULT 'winning' CHECK(angle_type IN ('winning', 'contrarian')),
  clicks INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue_cents INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'paused', 'archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

const ROI_RECORDS_DDL = `
CREATE TABLE IF NOT EXISTS roi_records (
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
);
`;

function createInMemoryD1(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(PERSONA_HOOK_VAULT_DDL);
  sqlite.exec(ROI_RECORDS_DDL);

  const shim = {
    prepare(sql: string) {
      const normalized = sql.replace(/\?(\d+)/g, '?');
      const stmt = sqlite.prepare(normalized);
      return {
        bind(...params: unknown[]) {
          const sanitized = params.map((p) =>
            p === undefined ? null : (p as SqlParam),
          );
          return {
            async first<T = Record<string, unknown>>(): Promise<T | null> {
              return (stmt.get(...sanitized) as T | undefined) ?? null;
            },
            async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
              return { results: stmt.all(...sanitized) as T[] };
            },
            async run(): Promise<{ meta: { changes: number } }> {
              const info = stmt.run(...sanitized);
              return { meta: { changes: Number(info.changes) } };
            },
          };
        },
      };
    },
  };

  return { db: shim as unknown as D1Database, sqlite };
}

function makeHook(overrides: Partial<PersonaHookVaultEntry> & { id: string }): PersonaHookVaultEntry {
  return {
    tenantId: 'tenant_a',
    personaId: 'persona_a',
    campaignId: null,
    hookPattern: 'Stop paying $99/mo for legacy SaaS',
    zoomTemplate: 'cursor_spring_1.6x',
    angleType: 'winning',
    clicks: 100,
    conversions: 5,
    revenueCents: 20_000,
    costCents: 5_000,
    status: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('allocatePersonaHooks (Pure 80/20 Chính Binh / Kỳ Binh Allocator)', () => {
  it('splits budget and integer slots 80/20 across winning positive-ROI and contrarian hooks', () => {
    const hooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_win_1',
        angleType: 'winning',
        revenueCents: 35_000,
        costCents: 5_000, // net +30_000 (75% of CHINH_BINH)
      }),
      makeHook({
        id: 'hook_win_2',
        angleType: 'winning',
        revenueCents: 15_000,
        costCents: 5_000, // net +10_000 (25% of CHINH_BINH)
      }),
      makeHook({
        id: 'hook_contra_1',
        angleType: 'contrarian',
        revenueCents: 10_000,
        costCents: 2_000, // contrarian always stays in KY_BINH until promoted
        clicks: 60,
        conversions: 0, // weight 60 (75% of KY_BINH)
      }),
      makeHook({
        id: 'hook_win_loss',
        angleType: 'winning',
        revenueCents: 1_000,
        costCents: 3_000, // net <= 0 -> demoted to KY_BINH exploration
        clicks: 20,
        conversions: 0, // weight 20 (25% of KY_BINH)
      }),
      makeHook({
        id: 'hook_paused',
        status: 'paused',
        angleType: 'winning',
        revenueCents: 99_000,
        costCents: 1_000,
      }),
    ];

    const result = allocatePersonaHooks({
      personaId: 'persona_a',
      totalSlots: 20,
      totalBudgetCents: 100_000,
      hooks,
    });

    expect(result.chinhBinhBudgetCents).toBe(80_000);
    expect(result.kyBinhBudgetCents).toBe(20_000);
    expect(result.allocatedBudgetCents).toBe(100_000);
    expect(result.totalSlots).toBe(20);
    expect(result.allocatedSlots).toBe(20);
    expect(result.unallocatedSlots).toBe(0);

    expect(result.chinhBinhHooks.map((h) => [h.hookId, h.allocatedCents, h.slotCount])).toEqual([
      ['hook_win_1', 60_000, 12],
      ['hook_win_2', 20_000, 4],
    ]);

    expect(result.kyBinhHooks.map((h) => [h.hookId, h.allocatedCents, h.slotCount])).toEqual([
      ['hook_contra_1', 15_000, 3],
      ['hook_win_loss', 5_000, 1],
    ]);

    // Paused hook must never appear
    expect(result.allocations.find((h) => h.hookId === 'hook_paused')).toBeUndefined();
  });

  it('allocates all slots to the single active pool when only one bucket has hooks', () => {
    const result = allocatePersonaHooks({
      personaId: 'persona_a',
      totalSlots: 10,
      totalBudgetCents: 50_000,
      hooks: [
        makeHook({ id: 'only_win_1', revenueCents: 30_000, costCents: 10_000 }),
        makeHook({ id: 'only_win_2', revenueCents: 20_000, costCents: 10_000 }),
      ],
    });

    expect(result.chinhBinhHooks).toHaveLength(2);
    expect(result.kyBinhHooks).toHaveLength(0);
    expect(result.allocatedSlots).toBe(10);
    expect(result.chinhBinhHooks.reduce((s, h) => s + h.slotCount, 0)).toBe(10);
  });

  it('excludes hooks belonging to a different personaId', () => {
    const result = allocatePersonaHooks({
      personaId: 'persona_a',
      totalSlots: 10,
      totalBudgetCents: 10_000,
      hooks: [
        makeHook({ id: 'hook_a', personaId: 'persona_a', revenueCents: 5_000, costCents: 1_000 }),
        makeHook({ id: 'hook_b', personaId: 'persona_b', revenueCents: 90_000, costCents: 1_000 }),
      ],
    });

    expect(result.allocations.map((h) => h.hookId)).toEqual(['hook_a']);
    expect(result.allocatedSlots).toBe(10);
  });
});

describe('Closed-Loop ROI Sync & Weekly Persona Hook Optimization (SQLite/D1)', () => {
  let db: D1Database;
  let sqlite: DatabaseSync;

  beforeEach(() => {
    const setup = createInMemoryD1();
    db = setup.db;
    sqlite = setup.sqlite;
  });

  it('syncs roi_records into persona_hook_vault and promotes a positive-ROI contrarian hook to CHINH_BINH', async () => {
    // Seed 1 winning hook (will stay winning) + 1 contrarian hook (will become positive ROI) + 1 fresh contrarian hook
    await upsertPersonaHook(db, 'tenant_1', {
      id: 'hk_win_existing',
      personaId: 'kol_alex',
      campaignId: 'camp_existing',
      hookPattern: 'Why 90% of agencies burn cash on manual editing',
      angleType: 'winning',
      revenueCents: 20_000,
      costCents: 5_000,
      clicks: 120,
    });
    await upsertPersonaHook(db, 'tenant_1', {
      id: 'hk_contra_breakout',
      personaId: 'kol_alex',
      campaignId: 'camp_breakout',
      hookPattern: 'Unpopular opinion: AI avatars convert better without a studio',
      angleType: 'contrarian',
      revenueCents: 0,
      costCents: 2_000,
      clicks: 80,
    });
    await upsertPersonaHook(db, 'tenant_1', {
      id: 'hk_contra_new',
      personaId: 'kol_alex',
      campaignId: 'camp_new_test',
      hookPattern: 'Delete your Zapier stack in 60 seconds',
      angleType: 'contrarian',
      revenueCents: 0,
      costCents: 1_000,
      clicks: 40,
    });

    // Cycle 1: before ROI lands, hk_contra_breakout is in KY_BINH
    const cycle1 = await runPersonaHookOptimization(db, {
      tenantId: 'tenant_1',
      personaId: 'kol_alex',
      weeklyBudgetCents: 100_000,
      weeklyVideoSlots: 10,
    });

    expect(cycle1.chinhBinhHooks.map((h) => h.hookId)).toEqual(['hk_win_existing']);
    expect(cycle1.kyBinhHooks.map((h) => h.hookId).sort()).toEqual([
      'hk_contra_breakout',
      'hk_contra_new',
    ]);

    // Now roi_records arrive: camp_breakout generates +45,000 net across 2 rows; camp_existing stays +15,000; camp_new_test is still negative
    const insertRoi = sqlite.prepare(
      `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
       VALUES (?, ?, 'campaign', ?, ?, ?, ?, 'tiktok', ?)`,
    );
    insertRoi.run('roi_1', 'tenant_1', 'camp_existing', 20_000, 5_000, 300, 1_700_000_000);
    insertRoi.run('roi_2', 'tenant_1', 'camp_breakout', 30_000, 3_000, 900, 1_700_000_100);
    insertRoi.run('roi_3', 'tenant_1', 'camp_breakout', 20_000, 2_000, 900, 1_700_000_200);
    insertRoi.run('roi_4', 'tenant_1', 'camp_new_test', 500, 1_500, -66.7, 1_700_000_300);

    // Cycle 2: optimizer syncs roi_records -> promotes hk_contra_breakout to winning (CHINH_BINH)
    const cycle2 = await runPersonaHookOptimization(db, {
      tenantId: 'tenant_1',
      personaId: 'kol_alex',
      weeklyBudgetCents: 100_000,
      weeklyVideoSlots: 10,
    });

    expect(cycle2.roiSync.hooksUpdated).toBe(3);
    expect(cycle2.roiSync.promotedToWinning).toBe(1);
    expect(cycle2.roiSync.demotedToContrarian).toBe(0);

    // hk_contra_breakout (net 45,000 = 75%) and hk_win_existing (net 15,000 = 25%) share 80% CHINH_BINH
    expect(cycle2.chinhBinhBudgetCents).toBe(80_000);
    expect(cycle2.kyBinhBudgetCents).toBe(20_000);
    expect(cycle2.chinhBinhHooks.map((h) => [h.hookId, h.allocatedCents, h.slotCount])).toEqual([
      ['hk_contra_breakout', 60_000, 6],
      ['hk_win_existing', 20_000, 2],
    ]);
    expect(cycle2.kyBinhHooks.map((h) => [h.hookId, h.allocatedCents, h.slotCount])).toEqual([
      ['hk_contra_new', 20_000, 2],
    ]);
    expect(cycle2.allocatedSlots).toBe(10);

    // Verify DB state was persisted with updated angle_type, revenue_cents, cost_cents
    const persisted = await listActivePersonaHooks(db, 'tenant_1', 'kol_alex');
    const promoted = persisted.find((h) => h.id === 'hk_contra_breakout');
    expect(promoted?.angleType).toBe('winning');
    expect(promoted?.revenueCents).toBe(50_000);
    expect(promoted?.costCents).toBe(5_000);
  });

  it('enforces strict tenant and persona isolation across vault, ROI sync, and allocation', async () => {
    await upsertPersonaHook(db, 'tenant_a', {
      id: 'hk_a_p1',
      personaId: 'persona_a',
      campaignId: 'shared_camp_id',
      hookPattern: 'Persona A Hook',
      angleType: 'contrarian',
      revenueCents: 0,
      costCents: 1_000,
    });
    await upsertPersonaHook(db, 'tenant_a', {
      id: 'hk_a_p2',
      personaId: 'persona_b',
      campaignId: 'camp_persona_b',
      hookPattern: 'Persona B Hook',
      angleType: 'winning',
      revenueCents: 90_000,
      costCents: 1_000,
    });
    await upsertPersonaHook(db, 'tenant_b', {
      id: 'hk_b_p1',
      personaId: 'persona_a',
      campaignId: 'shared_camp_id',
      hookPattern: 'Tenant B Hook',
      angleType: 'winning',
      revenueCents: 80_000,
      costCents: 1_000,
    });

    // Huge ROI recorded ONLY under tenant_b for shared_camp_id — must NOT promote tenant_a's hook
    sqlite
      .prepare(
        `INSERT INTO roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
         VALUES ('roi_tb', 'tenant_b', 'campaign', 'shared_camp_id', 100000, 1000, 9900, 'youtube', 1700000000)`,
      )
      .run();

    const syncA = await syncPersonaHooksFromRoi(db, 'tenant_a', 'persona_a');
    expect(syncA.hooksUpdated).toBe(0);
    expect(syncA.promotedToWinning).toBe(0);

    const planA = await runPersonaHookOptimization(db, {
      tenantId: 'tenant_a',
      personaId: 'persona_a',
      weeklyBudgetCents: 50_000,
      weeklyVideoSlots: 10,
    });

    // Only Persona A / Tenant A hook appears; Persona B and Tenant B never leak
    expect(planA.chinhBinhHooks).toEqual([]);
    expect(planA.kyBinhHooks.map((h) => h.hookId)).toEqual(['hk_a_p1']);
    expect(planA.allocatedSlots).toBe(10);

    // Cross-tenant upsert with colliding ID must fail rather than overwrite tenant_a's row
    await expect(
      upsertPersonaHook(db, 'tenant_b', {
        id: 'hk_a_p1',
        personaId: 'persona_a',
        hookPattern: 'Hijacked Hook',
      }),
    ).rejects.toThrow(/cross-tenant/i);
  });
});
