// @vitest-environment node
/**
 * Real SQLite D1 + unmocked getUserTier + KV_KV invalidation tests for patchAdminUser.
 * Verifies expired period clearing, zero-org personal workspace provisioning,
 * user_profiles sync, ISO timestamp ordering, and KV tier cache purging.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServerClient } from '@/seed/db/client';
import { getUserTier, clearUserTierCache } from '@/seed/db/get-user-tier';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite/database';
import { patchAdminUser } from '../index';

interface KvMock {
  get: ReturnType<typeof vi.fn>;
  put: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
}

let db: NodeSqliteD1Database;
let kvMock: KvMock;

async function ensureColumns(): Promise<void> {
  const alterStatements = [
    "ALTER TABLE user_profiles ADD COLUMN role TEXT DEFAULT 'user'",
    "ALTER TABLE user_profiles ADD COLUMN subscription_tier TEXT DEFAULT 'BASIC'",
    "ALTER TABLE user_profiles ADD COLUMN updated_at TEXT DEFAULT (datetime('now'))",
    'ALTER TABLE subscriptions ADD COLUMN current_period_end TEXT',
    'ALTER TABLE subscriptions ADD COLUMN trial_ends_at TEXT',
  ];
  for (const sql of alterStatements) {
    try {
      await db.prepare(sql).run();
    } catch {
      // Column already exists from shim migrations.
    }
  }
}

async function seedBaseSchema(): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS "user" (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      emailVerified INTEGER DEFAULT 0,
      name TEXT,
      role TEXT DEFAULT 'user',
      createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE,
      plan TEXT DEFAULT 'free',
      settings TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS org_members (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id),
      user_id TEXT NOT NULL REFERENCES "user"(id),
      role TEXT DEFAULT 'member',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(org_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS user_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL REFERENCES organizations(id),
      user_id TEXT,
      plan TEXT DEFAULT 'free',
      status TEXT DEFAULT 'active',
      tier TEXT,
      current_period_end TEXT,
      trial_ends_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      actor_user_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      target_user_id TEXT,
      payload TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );
  `);

  await ensureColumns();

  await db.exec(`
    INSERT OR IGNORE INTO organizations(id, name, slug) VALUES ('org-seed', 'Seed Org', 'seed-org');
    INSERT OR IGNORE INTO "user"(id, email, role, emailVerified) VALUES
      ('admin-1', 'admin@example.com', 'admin', 1);
  `);
}

beforeEach(async () => {
  clearUserTierCache();
  db = new NodeSqliteD1Database(':memory:');
  kvMock = {
    get: vi.fn().mockResolvedValue(null),
    put: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  vi.stubGlobal('__env__', { DB: db, KV_KV: kvMock });
  await seedBaseSchema();
});

afterEach(() => {
  clearUserTierCache();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('patchAdminUser atomic tier, profile, expiry, org-fallback, and KV cache sync', () => {
  it('clears expired current_period_end and trial_ends_at, syncs profile, preserves role, and purges KV cache', async () => {
    const userId = 'user-expired-1';
    await db.exec(`
      INSERT INTO "user"(id, email, role, emailVerified)
        VALUES ('${userId}', 'expired@example.com', 'user', 1);
      INSERT INTO org_members(id, org_id, user_id, role)
        VALUES ('om-exp-1', 'org-seed', '${userId}', 'OWNER');
      INSERT INTO user_profiles(id, user_id, role, subscription_tier)
        VALUES ('up-exp-1', '${userId}', 'user', 'BASIC');
      INSERT INTO subscriptions(id, org_id, user_id, plan, tier, status, current_period_end, trial_ends_at, created_at, updated_at)
        VALUES ('sub-exp-1', 'org-seed', '${userId}', 'premium', 'PREMIUM', 'active', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z', '2025-01-01 00:00:00', '2025-01-01 00:00:00');
    `);

    expect(await getUserTier(userId)).toBe('BASIC');

    const client = createServerClient(db);
    const result = await patchAdminUser(client, 'admin-1', userId, { tier: 'MASTER' });

    expect(result.success).toBe(true);
    expect(result.entitlement.tier).toBe('MASTER');
    expect(result.entitlement.subscriptionStatus).toBe('active');
    expect(await getUserTier(userId)).toBe('MASTER');

    const sub = await db
      .prepare('SELECT plan, tier, status, current_period_end, trial_ends_at, updated_at FROM subscriptions WHERE id = ?1')
      .bind('sub-exp-1')
      .first<{
        plan: string | null;
        tier: string | null;
        status: string | null;
        current_period_end: string | null;
        trial_ends_at: string | null;
        updated_at: string | null;
      }>();
    expect(sub?.plan).toBe('master');
    expect(sub?.tier).toBe('MASTER');
    expect(sub?.status).toBe('active');
    expect(sub?.current_period_end).toBeNull();
    expect(sub?.trial_ends_at).toBeNull();
    expect(sub?.updated_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const profile = await db
      .prepare('SELECT role, subscription_tier FROM user_profiles WHERE user_id = ?1')
      .bind(userId)
      .first<{ role: string | null; subscription_tier: string | null }>();
    expect(profile?.subscription_tier).toBe('MASTER');
    expect(profile?.role).toBe('user');

    const userRow = await db
      .prepare('SELECT role FROM "user" WHERE id = ?1')
      .bind(userId)
      .first<{ role: string | null }>();
    expect(userRow?.role).toBe('user');

    expect(kvMock.delete).toHaveBeenCalledWith(`user_tier:${userId}`);
  });

  it('auto-provisions personal org and user_profiles when upgrading a zero-org, zero-profile user', async () => {
    const userId = 'user-bare-1';
    await db.exec(`
      INSERT INTO "user"(id, email, role, emailVerified)
        VALUES ('${userId}', 'bare@example.com', 'user', 1);
    `);

    expect(await getUserTier(userId)).toBe('BASIC');

    const client = createServerClient(db);
    const result = await patchAdminUser(client, 'admin-1', userId, { tier: 'MASTER' });

    expect(result.success).toBe(true);
    expect(result.entitlement.tier).toBe('MASTER');
    expect(result.entitlement.subscriptionStatus).toBe('active');
    expect(await getUserTier(userId)).toBe('MASTER');

    const membership = await db
      .prepare('SELECT org_id, role FROM org_members WHERE user_id = ?1')
      .bind(userId)
      .first<{ org_id: string | null; role: string | null }>();
    expect(membership?.org_id).toBeTruthy();
    expect(membership?.role).toBe('OWNER');

    const org = await db
      .prepare('SELECT id, name, slug FROM organizations WHERE id = ?1')
      .bind(membership?.org_id)
      .first<{ id: string; name: string; slug: string }>();
    expect(org?.name).toBe('bare@example.com Workspace');
    expect(org?.slug).toMatch(/^ws-/);

    const sub = await db
      .prepare('SELECT org_id, plan, tier, status, current_period_end, created_at FROM subscriptions WHERE user_id = ?1')
      .bind(userId)
      .first<{
        org_id: string;
        plan: string;
        tier: string;
        status: string;
        current_period_end: string | null;
        created_at: string;
      }>();
    expect(sub?.org_id).toBe(membership?.org_id);
    expect(sub?.plan).toBe('master');
    expect(sub?.tier).toBe('MASTER');
    expect(sub?.status).toBe('active');
    expect(sub?.current_period_end).toBeNull();
    expect(sub?.created_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const profile = await db
      .prepare('SELECT role, subscription_tier FROM user_profiles WHERE user_id = ?1')
      .bind(userId)
      .first<{ role: string | null; subscription_tier: string | null }>();
    expect(profile?.subscription_tier).toBe('MASTER');
    expect(profile?.role).toBe('user');

    expect(kvMock.delete).toHaveBeenCalledWith(`user_tier:${userId}`);
  });

  it('handles multi-row ISO timestamps cleanly without epoch lexicographical sort drift', async () => {
    const userId = 'user-multi-1';
    await db.exec(`
      INSERT INTO "user"(id, email, role, emailVerified)
        VALUES ('${userId}', 'multi@example.com', 'user', 1);
      INSERT INTO org_members(id, org_id, user_id, role)
        VALUES ('om-multi-1', 'org-seed', '${userId}', 'MEMBER');
      INSERT INTO subscriptions(id, org_id, user_id, plan, tier, status, current_period_end, created_at, updated_at)
        VALUES
          ('sub-old', 'org-seed', '${userId}', 'basic', 'BASIC', 'active', NULL, '2026-10-01 00:00:00', '2026-10-01 00:00:00'),
          ('sub-new', 'org-seed', '${userId}', 'basic', 'BASIC', 'active', NULL, '2026-12-22 09:17:53', '2026-12-22 09:17:53');
    `);

    expect(await getUserTier(userId)).toBe('BASIC');

    const client = createServerClient(db);
    const result = await patchAdminUser(client, 'admin-1', userId, { tier: 'MASTER' });

    expect(result.success).toBe(true);
    expect(result.entitlement.tier).toBe('MASTER');
    expect(await getUserTier(userId)).toBe('MASTER');

    const subs = await db
      .prepare('SELECT id, tier, plan, updated_at FROM subscriptions WHERE user_id = ?1 ORDER BY created_at DESC')
      .bind(userId)
      .all<{ id: string; tier: string; plan: string; updated_at: string }>();
    expect(subs.results).toHaveLength(2);
    for (const row of subs.results ?? []) {
      expect(row.tier).toBe('MASTER');
      expect(row.plan).toBe('master');
      expect(row.updated_at).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    }

    expect(kvMock.delete).toHaveBeenCalledWith(`user_tier:${userId}`);
  });
});
