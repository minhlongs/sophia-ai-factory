/**
 * Real-SQLite regression suite for PR 3 (Domain 3: D1 Schema Drift & Migration Reconciliation).
 *
 * Verifies all 7 findings (D3-01 .. D3-07) against real SQLite tables built directly
 * from the canonical migrations/ SQL files — catching any `no such table`, `no such column`,
 * `NOT NULL`, `CHECK`, or `ON CONFLICT` mismatch that mocked D1 tests would miss.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'node:module';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { D1Database as WorkersD1Database } from '@cloudflare/workers-types';

const req = createRequire(import.meta.url);
const { DatabaseSync } = req('node:sqlite') as {
  DatabaseSync: new (dbPath: string) => SqliteConn;
};

interface SqliteConn {
  exec(sql: string): void;
  prepare(sql: string): {
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
    run(...params: unknown[]): { lastInsertRowid: bigint; changes: number };
  };
}

const MIGRATIONS_DIR = path.resolve(__dirname, '../../migrations');

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf-8');
}

function wrapSqliteAsD1(sqlite: SqliteConn): WorkersD1Database {
  const makePrepared = (sql: string, boundParams: unknown[] = []) => {
    const stmt = {
      bind: (...params: unknown[]) =>
        makePrepared(
          sql,
          params.map((p) => (p === undefined ? null : p)),
        ),
      first: async <T = Record<string, unknown>>() =>
        (sqlite.prepare(sql).get(...boundParams) ?? null) as T | null,
      all: async <T = Record<string, unknown>>() => ({
        results: sqlite.prepare(sql).all(...boundParams) as T[],
        success: true,
        meta: { changes: 0 },
      }),
      run: async () => {
        const r = sqlite.prepare(sql).run(...boundParams);
        return {
          success: true,
          meta: { changes: Number(r.changes ?? 0) },
        };
      },
      raw: async () => [],
    };
    return stmt;
  };

  return {
    prepare: (sql: string) => makePrepared(sql),
    batch: async (stmts: Array<{ run: () => Promise<unknown> }>) => {
      const results = [];
      for (const s of stmts) {
        results.push(await s.run());
      }
      return results;
    },
    exec: async (sql: string) => {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
    dump: async () => new ArrayBuffer(0),
  } as unknown as WorkersD1Database;
}

// Mutable active D1 instance for vi.mock('@/seed/db/client')
let activeSqlite: SqliteConn;
let activeD1: WorkersD1Database;

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(async () => activeD1),
  createServerClient: vi.fn(() => activeD1),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

import { grantUserCredits } from '@/land/billing/topup/topup-calculator';
import { refundTopupCredits } from '@/land/billing/topup/overage-post-grant';
import { safelyCreditReferralReward } from '@/land/billing/nowpayments-referral-reward';
import { recordCommissionEntry } from '@/tree/affiliate/ledger/commission-writer';
import { recordClawbackAdjustment } from '@/tree/affiliate/ledger/clawback-writer';
import { createBatchRecord, rollbackBatch } from '@/forest/jobs/payout-batcher/payout-state-machine';
import { logR2DeadLetter } from '@/land/account/cascade-delete/d1-relational-cleaner';
import { recordAudit, queryAuditTrail } from '@/seed/db/audit/audit-log';
import { createDistributionPlan } from '@/land/publish/distribution/plan-creator';

describe('D1 Schema Drift & Migration Reconciliation (D3-01..D3-07)', () => {
  beforeEach(() => {
    activeSqlite = new DatabaseSync(':memory:');
    activeD1 = wrapSqliteAsD1(activeSqlite);
  });

  it('D3-01: grantUserCredits & refundTopupCredits write to user_mcu_balance from 0053-mcu-credits.sql', async () => {
    activeSqlite.exec(readMigration('0053-mcu-credits.sql'));
    activeSqlite.exec(`
      CREATE TABLE pending_topups (id TEXT PRIMARY KEY, status TEXT NOT NULL);
      CREATE TABLE payment_events (event_id TEXT PRIMARY KEY, event_type TEXT, payload TEXT, processed INTEGER DEFAULT 0);
      INSERT INTO pending_topups (id, status) VALUES ('pt_1', 'pending');
      INSERT INTO payment_events (event_id, processed) VALUES ('evt_1', 0);
    `);

    await grantUserCredits('user_1', 150, 'evt_1', 'pt_1');
    const afterGrant = activeSqlite
      .prepare('SELECT user_id, credits_remaining, credits_total_purchased, updated_at FROM user_mcu_balance WHERE user_id = ?')
      .get('user_1') as { credits_remaining: number; credits_total_purchased: number; updated_at: number };

    expect(afterGrant.credits_remaining).toBe(150);
    expect(afterGrant.credits_total_purchased).toBe(150);
    expect(afterGrant.updated_at).toBeGreaterThan(0);

    // Second grant increments atomically via ON CONFLICT(user_id)
    await grantUserCredits('user_1', 50, 'evt_1');
    const afterSecond = activeSqlite
      .prepare('SELECT credits_remaining, credits_total_purchased FROM user_mcu_balance WHERE user_id = ?')
      .get('user_1') as { credits_remaining: number; credits_total_purchased: number };
    expect(afterSecond.credits_remaining).toBe(200);
    expect(afterSecond.credits_total_purchased).toBe(200);

    // Refund decrements credits_remaining safely
    await refundTopupCredits('user_1', 75, 'evt_1', 'pt_1', true);
    const afterRefund = activeSqlite
      .prepare('SELECT credits_remaining FROM user_mcu_balance WHERE user_id = ?')
      .get('user_1') as { credits_remaining: number };
    expect(afterRefund.credits_remaining).toBe(125);
  });

  it('D3-02: safelyCreditReferralReward inserts valid referral_rewards row and preserves both JSON settings fields', async () => {
    activeSqlite.exec(`
      CREATE TABLE user (id TEXT PRIMARY KEY);
      CREATE TABLE user_profiles (user_id TEXT PRIMARY KEY, settings TEXT);
      INSERT INTO user (id) VALUES ('referrer_1'), ('buyer_1');
      INSERT INTO user_profiles (user_id, settings) VALUES
        ('referrer_1', '{"account_credit_cents":1000}'),
        ('buyer_1', '{"referred_by":"referrer_1"}');
    `);
    activeSqlite.exec(readMigration('0449_referral_rewards_table.sql'));

    const mockSupabaseDb = {
      from: () => ({
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: { settings: JSON.stringify({ referred_by: 'referrer_1' }) },
              error: null,
            }),
          }),
        }),
      }),
    };

    const ipn = {
      payment_id: 'np_pay_999',
      payment_status: 'finished',
      order_id: 'ord_999',
      price_amount: 49,
      price_currency: 'usd',
      actually_paid: 49,
    } as Parameters<typeof safelyCreditReferralReward>[2];

    await safelyCreditReferralReward(
      'buyer_1',
      'PREMIUM',
      ipn,
      mockSupabaseDb as unknown as Parameters<typeof safelyCreditReferralReward>[3],
      activeD1,
    );

    const rewardRow = activeSqlite
      .prepare('SELECT id, referrer_id, referred_user_id, payment_id, reward_cents FROM referral_rewards WHERE referred_user_id = ?')
      .get('buyer_1') as {
      id: string;
      referrer_id: string;
      referred_user_id: string;
      payment_id: string;
      reward_cents: number;
    };

    expect(rewardRow).toBeDefined();
    expect(rewardRow.id.length).toBeGreaterThan(0);
    expect(rewardRow.referrer_id).toBe('referrer_1');
    expect(rewardRow.payment_id).toBe('np_pay_999');
    expect(rewardRow.reward_cents).toBe(500);

    const referrerProfile = activeSqlite
      .prepare('SELECT settings FROM user_profiles WHERE user_id = ?')
      .get('referrer_1') as { settings: string };
    const parsedSettings = JSON.parse(referrerProfile.settings) as {
      account_credit_cents: number;
      last_referral_reward_at: string;
    };

    // Both JSON mutations must persist (previously the second SET overwrote account_credit_cents)
    expect(parsedSettings.account_credit_cents).toBe(1500);
    expect(typeof parsedSettings.last_referral_reward_at).toBe('string');

    // Re-invoking with the same referred user is a safe no-op (no double credit)
    await safelyCreditReferralReward(
      'buyer_1',
      'PREMIUM',
      ipn,
      mockSupabaseDb as unknown as Parameters<typeof safelyCreditReferralReward>[3],
      activeD1,
    );
    const afterRetry = JSON.parse(
      (activeSqlite.prepare('SELECT settings FROM user_profiles WHERE user_id = ?').get('referrer_1') as { settings: string }).settings,
    ) as { account_credit_cents: number };
    expect(afterRetry.account_credit_cents).toBe(1500);
  });

  it('D3-03: migration 0529 reconciles 0106 vs 0275 commission_ledger & payout_batches while preserving legacy rows', async () => {
    // Replay 0106, insert a legacy row, replay 0275's shadowed CREATE TABLE IF NOT EXISTS, then apply 0529
    activeSqlite.exec(readMigration('0106-revenue-split-tables.sql'));
    activeSqlite.exec(`
      INSERT INTO commission_ledger (
        id, tenant_id, affiliate_id, conversion_event_id, offer_id,
        gross_cents, commission_pct, commission_cents, status, payable_at, created_at, updated_at
      ) VALUES ('leg_1', 'ten_1', 'aff_leg', 'conv_leg_1', 'offer_1', 10000, 0.2, 2000, 'pending', 999999, 1000, 1000);

      INSERT INTO payout_batches (
        id, tenant_id, affiliate_id, total_cents, ledger_count, status,
        payment_method, recipient_addr_encrypted, created_at
      ) VALUES ('pb_leg_1', 'ten_1', 'aff_leg', 2000, 1, 'queued', 'usdt_trc20', 'enc_addr', 1000);
    `);

    activeSqlite.exec(readMigration('0529_reconcile_commission_ledger_and_payout_batches.sql'));

    // Legacy rows survived intact
    const legCommission = activeSqlite.prepare('SELECT id, tenant_id, commission_cents FROM commission_ledger WHERE id = ?').get('leg_1');
    expect(legCommission).toEqual({ id: 'leg_1', tenant_id: 'ten_1', commission_cents: 2000 });
    const legBatch = activeSqlite.prepare('SELECT id, status, total_cents FROM payout_batches WHERE id = ?').get('pb_leg_1');
    expect(legBatch).toEqual({ id: 'pb_leg_1', status: 'queued', total_cents: 2000 });

    // Runtime commission-writer.ts works and enforces UNIQUE(network, external_conversion_id)
    const entry1 = await recordCommissionEntry(activeD1 as unknown as D1Database, {
      affiliateId: 'aff_275',
      network: 'tiktok_shop',
      externalConversionId: 'ext_conv_1',
      orderValueCents: 5000,
      commissionCents: 750,
      attributedAt: 2000,
    });
    expect(entry1.success).toBe(true);
    expect(entry1.duplicate).toBeUndefined();

    const entryDup = await recordCommissionEntry(activeD1 as unknown as D1Database, {
      affiliateId: 'aff_275',
      network: 'tiktok_shop',
      externalConversionId: 'ext_conv_1',
      orderValueCents: 5000,
      commissionCents: 750,
      attributedAt: 2000,
    });
    expect(entryDup.success).toBe(true);
    expect(entryDup.duplicate).toBe(true);

    // Runtime clawback-writer.ts works
    const claw = await recordClawbackAdjustment(activeD1 as unknown as D1Database, 'ext_conv_1', 250, 3000);
    expect(claw.success).toBe(true);
    expect(claw.amountCents).toBe(-250);

    // Runtime payout-state-machine.ts inserts status='processing' and rolls back to 'failed'
    await createBatchRecord(activeD1 as unknown as D1Database, 'pb_275_1', 'nowpayments_usdt', 750, 1, 4000);
    const createdBatch = activeSqlite
      .prepare('SELECT id, rail, total_amount_cents, recipient_count, status FROM payout_batches WHERE id = ?')
      .get('pb_275_1');
    expect(createdBatch).toEqual({
      id: 'pb_275_1',
      rail: 'nowpayments_usdt',
      total_amount_cents: 750,
      recipient_count: 1,
      status: 'processing',
    });

    await rollbackBatch(activeD1 as unknown as D1Database, 'pb_275_1');
    const rolledBack = activeSqlite.prepare('SELECT status FROM payout_batches WHERE id = ?').get('pb_275_1');
    expect(rolledBack).toEqual({ status: 'failed' });
  });

  it('D3-04: real raas_licenses (nonce, metadata) and dunning_settings (dunning_state) queries match schema', () => {
    activeSqlite.exec(`
      CREATE TABLE raas_licenses (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        key_hash TEXT NOT NULL,
        tier TEXT NOT NULL CHECK (tier IN ('BASIC','PREMIUM','ENTERPRISE','MASTER')),
        expires_at INTEGER,
        nonce TEXT NOT NULL UNIQUE,
        is_revoked INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        metadata TEXT DEFAULT '{}'
      );
      INSERT INTO raas_licenses (key_hash, tier, expires_at, nonce, created_at, metadata)
      VALUES ('hash_1', 'ENTERPRISE', 1800000000, 'nonce_abc', 1700000000, '{"agency_id":"ag_42"}');
    `);
    activeSqlite.exec(readMigration('0528_create_dunning_settings.sql'));
    activeSqlite.exec(`
      INSERT INTO dunning_settings (id, user_id, license_nonce, dunning_state)
      VALUES ('ds_1', 'u_1', 'nonce_abc', 'current');
    `);

    const lic = activeSqlite
      .prepare('SELECT tier, metadata, expires_at, created_at FROM raas_licenses WHERE nonce = ?')
      .get('nonce_abc') as { tier: string; metadata: string };
    expect(lic.tier).toBe('ENTERPRISE');
    expect((JSON.parse(lic.metadata) as { agency_id: string }).agency_id).toBe('ag_42');

    const ds = activeSqlite
      .prepare('SELECT dunning_state FROM dunning_settings WHERE license_nonce = ?')
      .get('nonce_abc') as { dunning_state: string };
    expect(ds.dunning_state).toBe('current');
  });

  it('D3-05: migration 0530 creates billing_events & overage_events with compensation uniqueness index', () => {
    activeSqlite.exec(readMigration('0530_create_billing_and_overage_events.sql'));

    // Insert billing_events without explicit id (relies on DEFAULT)
    activeSqlite
      .prepare(
        `INSERT INTO billing_events (user_id, license_nonce, event_type, event_category, event_data, processed)
         VALUES (?, ?, 'compensation_granted', 'compensation', '{"credits_granted":1}', 1)`,
      )
      .run('u_1', 'lic_nonce_1');

    // Duplicate compensation_granted for same license_nonce must violate partial unique index
    expect(() =>
      activeSqlite
        .prepare(
          `INSERT INTO billing_events (user_id, license_nonce, event_type, event_category, event_data, processed)
           VALUES (?, ?, 'compensation_granted', 'compensation', '{"credits_granted":1}', 1)`,
        )
        .run('u_1', 'lic_nonce_1'),
    ).toThrow(/UNIQUE constraint failed/);

    // Finance report query using `type` and `amount` succeeds
    const finRow = activeSqlite
      .prepare(`SELECT COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE 0 END), 0) AS gross_debits FROM billing_events`)
      .get() as { gross_debits: number };
    expect(finRow.gross_debits).toBe(0);

    // Overage events insert + billable update succeeds
    activeSqlite
      .prepare(
        `INSERT INTO overage_events (user_id, license_nonce, exceeded_type, exceeded_limit, exceeded_current, exceeded_by, tier_at_exceeded, billable)
         VALUES ('u_1', 'lic_nonce_1', 'monthly_credits', 100, 120, 20, 'BASIC', 0)`,
      )
      .run();
    const unbilled = activeSqlite
      .prepare('SELECT id FROM overage_events WHERE user_id = ? AND billable = 0')
      .all('u_1');
    expect(unbilled).toHaveLength(1);
  });

  it('D3-06: audit_log, admin_audit_log, and billing_audit_log writes all succeed against real schemas', async () => {
    activeSqlite.exec(readMigration('0027-data-quality-audit.sql'));
    activeSqlite.exec(readMigration('0037-audit-hooks.sql'));
    activeSqlite.exec(readMigration('0050-admin-audit-log.sql'));

    // 1. billing_audit_log via recordAudit + queryAuditTrail
    await recordAudit(activeD1 as unknown as D1Database, {
      tableName: 'subscriptions',
      rowId: 'sub_1',
      action: 'update',
      actorId: 'admin_1',
      before: { tier: 'BASIC' },
      after: { tier: 'PREMIUM' },
    });
    const trail = await queryAuditTrail(activeD1 as unknown as D1Database, 'subscriptions', 'sub_1');
    expect(trail).toHaveLength(1);
    expect(trail[0].table_name).toBe('subscriptions');
    expect(trail[0].after_json).toBe(JSON.stringify({ tier: 'PREMIUM' }));

    // 2. audit_log via logR2DeadLetter
    await logR2DeadLetter(activeD1, 'user_del_1', 'tenant_del_1', ['r2/key/1.mp4']);
    const dlqRow = activeSqlite
      .prepare("SELECT tenant_id, actor, action, resource, metadata_json, ts FROM audit_log WHERE action = 'r2_deletion_dead_letter'")
      .get() as {
      tenant_id: string;
      actor: string;
      action: string;
      resource: string;
      metadata_json: string;
      ts: number;
    };
    expect(dlqRow.tenant_id).toBe('tenant_del_1');
    expect(dlqRow.actor).toBe('system:cascade-delete');
    expect(dlqRow.resource).toBe('user_del_1');
    expect(JSON.parse(dlqRow.metadata_json)).toMatchObject({ failedKeys: ['r2/key/1.mp4'] });
    expect(dlqRow.ts).toBeGreaterThan(0);

    // 3. admin_audit_log statement matching PATCH /api/admin/refunds/[id]
    activeSqlite
      .prepare(
        `INSERT INTO admin_audit_log (actor_user_id, action_type, target_user_id, payload, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)`,
      )
      .run('admin_1', 'refund_approved', 'user_1', JSON.stringify({ refundId: 'ref_1' }), 1700000000);
    const adminRow = activeSqlite
      .prepare("SELECT actor_user_id, action_type, target_user_id FROM admin_audit_log WHERE action_type = 'refund_approved'")
      .get();
    expect(adminRow).toEqual({
      actor_user_id: 'admin_1',
      action_type: 'refund_approved',
      target_user_id: 'user_1',
    });
  });

  it('D3-07: migration 0531 (pure ADD COLUMN) + 0532 (idempotent indexes) reconcile distribution_plans so createDistributionPlan succeeds', async () => {
    // Replay 0238 (which shadows 0258's distribution_plans), then 0258 (creates distribution_posts), then 0531 + 0532
    activeSqlite.exec(readMigration('0238_distribution_os.sql'));
    // Note: 0258's CREATE INDEX idx_dist_plans_asset fails when 0238 ran first, so create distribution_posts cleanly
    // as happens in partially-applied D1, then run 0531 (columns) + 0532 (indexes) to reconcile distribution_plans.
    activeSqlite.exec(`
      CREATE TABLE IF NOT EXISTS video_assets (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL);
      INSERT INTO video_assets (id, workspace_id) VALUES ('asset_1', 'ws_1');
      CREATE TABLE IF NOT EXISTS distribution_posts (
        id TEXT PRIMARY KEY,
        plan_id TEXT NOT NULL,
        platform TEXT NOT NULL,
        platform_post_id TEXT,
        status TEXT NOT NULL DEFAULT 'scheduled',
        scheduled_at INTEGER NOT NULL,
        posted_at INTEGER,
        error TEXT,
        idempotency_key TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
        updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
      );
    `);

    // Guard invariant: 0531 must remain a pure ADD COLUMN migration (2 statements, 2 ADD COLUMN)
    // so apply-migrations.sh guard_add_column() can safely skip & record when columns already exist.
    const sql0531 = readMigration('0531_reconcile_distribution_plans_columns.sql');
    const stmts0531 = sql0531
      .replace(/--[^\n]*/g, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    expect(stmts0531).toHaveLength(2);
    for (const stmt of stmts0531) {
      expect(stmt).toMatch(/^ALTER\s+TABLE\s+distribution_plans\s+ADD\s+COLUMN\s+/i);
    }

    activeSqlite.exec(sql0531);
    activeSqlite.exec(readMigration('0532_add_distribution_plans_indexes.sql'));
    // 0532 must be idempotent when re-executed
    activeSqlite.exec(readMigration('0532_add_distribution_plans_indexes.sql'));

    const indexes = activeSqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'distribution_plans'")
      .all() as Array<{ name: string }>;
    const indexNames = indexes.map((r) => r.name);
    expect(indexNames).toContain('idx_dist_plans_asset');
    expect(indexNames).toContain('idx_dist_plans_status');

    const created = await createDistributionPlan({
      workspaceId: 'ws_1',
      projectId: 'proj_1',
      assetId: 'asset_1',
      channels: ['youtube', 'tiktok'],
      metadata: { campaign: 'launch' },
    });

    expect(created.planId.length).toBeGreaterThan(0);
    expect(created.posts).toHaveLength(2);

    const planRow = activeSqlite
      .prepare('SELECT id, asset_id, metadata, status FROM distribution_plans WHERE id = ?')
      .get(created.planId) as { id: string; asset_id: string; metadata: string; status: string };
    expect(planRow.asset_id).toBe('asset_1');
    expect(JSON.parse(planRow.metadata)).toEqual({ campaign: 'launch' });
    expect(planRow.status).toBe('scheduled');
  });
});
