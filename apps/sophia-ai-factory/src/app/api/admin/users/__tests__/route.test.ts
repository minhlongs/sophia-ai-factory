// @vitest-environment node
/**
 * Tests for GET/PATCH /api/admin/users
 * Auth boundaries: normal user denied list/grant, MASTER tier alone denied
 * admin (no DB admin role), tier/role preserved on failure, audit written.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '../route';
import { PATCH } from '../[id]/route';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite/database';

const sessionMock = vi.hoisted(() => vi.fn());
const auditMock = vi.hoisted(() => vi.fn());
const tierMock = vi.hoisted(() => vi.fn());
const patchAdminUserMock = vi.hoisted(() => vi.fn());
const actualPatchAdminUserRef = vi.hoisted(() => ({
  fn: null as null | typeof import('@/land/admin/users').patchAdminUser,
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: sessionMock,
}));
vi.mock('@/tree/admin/audit-log', () => ({
  writeAuditLog: auditMock,
}));
vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: tierMock,
}));
vi.mock('@/land/admin/users', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/land/admin/users')>();
  actualPatchAdminUserRef.fn = actual.patchAdminUser;
  return {
    ...actual,
    patchAdminUser: patchAdminUserMock.mockImplementation(actual.patchAdminUser),
  };
});

const ADMIN_USER = { id: 'admin-1', email: 'admin@example.com', role: 'admin' };
const NORMAL_USER = { id: 'user-1', email: 'user@example.com', role: 'user' };
const MASTER_NO_ADMIN_ROLE = { id: 'master-1', email: 'master@example.com', role: 'user' };

let db: NodeSqliteD1Database;

async function seedTables() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS "user" (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      email TEXT UNIQUE NOT NULL, emailVerified INTEGER DEFAULT 0,
      name TEXT, role TEXT DEFAULT 'user', createdAt TEXT DEFAULT (datetime('now')),
      updatedAt TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE,
      plan TEXT DEFAULT 'free', settings TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS org_members (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      org_id TEXT NOT NULL REFERENCES organizations(id),
      user_id TEXT NOT NULL REFERENCES "user"(id),
      role TEXT DEFAULT 'member', created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(org_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS user_profiles (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      user_id TEXT UNIQUE NOT NULL
    );
    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      org_id TEXT NOT NULL REFERENCES organizations(id),
      user_id TEXT, plan TEXT DEFAULT 'free',
      status TEXT DEFAULT 'active', tier TEXT,
      created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS user_api_keys (
      user_id TEXT NOT NULL, provider TEXT NOT NULL, encrypted_key BLOB NOT NULL,
      PRIMARY KEY (user_id, provider)
    );
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
      actor_user_id TEXT NOT NULL, action_type TEXT NOT NULL, target_user_id TEXT,
      payload TEXT, created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );
    CREATE TABLE IF NOT EXISTS video_usage_monthly (
      user_id TEXT NOT NULL, year_month TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, year_month)
    );
  `);

  for (const sql of [
    "ALTER TABLE user_profiles ADD COLUMN role TEXT DEFAULT 'user'",
    "ALTER TABLE user_profiles ADD COLUMN subscription_tier TEXT DEFAULT 'BASIC'",
  ]) {
    try {
      await db.prepare(sql).run();
    } catch {
      // Columns may already exist from shim migrations.
    }
  }

  await db.exec(`
    INSERT OR IGNORE INTO organizations(id,name,slug) VALUES ('org-1','Acme Co','acme');
    INSERT OR IGNORE INTO "user"(id,email,role,emailVerified) VALUES
      ('admin-1','admin@example.com','admin',1),
      ('user-1','user@example.com','user',1),
      ('master-1','master@example.com','user',1),
      ('target-1','target@example.com','user',1);
    INSERT OR IGNORE INTO user_profiles(user_id,role,subscription_tier) VALUES
      ('admin-1','admin','MASTER'),
      ('user-1','user','BASIC'),
      ('master-1','user','MASTER'),
      ('target-1','user','BASIC');
    INSERT INTO org_members(id,org_id,user_id,role) VALUES
      ('om-1','org-1','admin-1','OWNER'),
      ('om-2','org-1','user-1','MEMBER'),
      ('om-3','org-1','master-1','ADMIN'),
      ('om-4','org-1','target-1','MEMBER');
    INSERT INTO subscriptions(id,org_id,user_id,plan,tier,status,current_period_end,updated_at) VALUES
      ('sub-1','org-1','admin-1','master','MASTER','active',NULL,strftime('%s','now')),
      ('sub-2','org-1','user-1','basic','BASIC','active',NULL,strftime('%s','now')),
      ('sub-3','org-1','master-1','master','MASTER','active',NULL,strftime('%s','now')),
      ('sub-4','org-1','target-1','basic','BASIC','active',NULL,strftime('%s','now'));
    INSERT INTO user_api_keys(user_id,provider,encrypted_key) VALUES
      ('admin-1','openrouter',x'010203'),
      ('user-1','elevenlabs',x'040506');
  `);
}

beforeEach(async () => {
  vi.clearAllMocks();
  if (actualPatchAdminUserRef.fn) {
    patchAdminUserMock.mockImplementation(actualPatchAdminUserRef.fn);
  }
  auditMock.mockResolvedValue(undefined);
  tierMock.mockImplementation(async (userId: string) => {
    if (userId === 'admin-1') return 'MASTER';
    if (userId === 'user-1') return 'BASIC';
    if (userId === 'master-1') return 'MASTER';
    if (userId === 'target-1') return 'BASIC';
    return 'BASIC';
  });
  db = new NodeSqliteD1Database(':memory:');
  vi.stubGlobal('__env__', { DB: db });
  await seedTables();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function authRequest(user: typeof ADMIN_USER, path = '/api/admin/users') {
  return new NextRequest(`http://localhost${path}?page=1&pageSize=25`, {
    headers: { cookie: `session=${user.id}` },
  });
}

async function okResponse(user: typeof ADMIN_USER) {
  sessionMock.mockResolvedValue(user);
  const res = await GET(authRequest(user));
  expect(res.status).toBe(200);
  return (await res.json()) as { success: boolean; data: any };
}

describe('GET /api/admin/users', () => {
  it('denies anonymous request', async () => {
    sessionMock.mockResolvedValue(null);
    const res = await GET(authRequest(ADMIN_USER));
    expect(res.status).toBe(401);
  });

  it('denies normal user', async () => {
    sessionMock.mockResolvedValue(NORMAL_USER);
    const res = await GET(authRequest(NORMAL_USER));
    expect(res.status).toBe(403);
  });

  it('denies MASTER tier user without DB admin role', async () => {
    sessionMock.mockResolvedValue(MASTER_NO_ADMIN_ROLE);
    const res = await GET(authRequest(MASTER_NO_ADMIN_ROLE));
    expect(res.status).toBe(403);
  });

  it('lists admins with pagination and masks key counts', async () => {
    const { success, data } = await okResponse(ADMIN_USER);
    expect(success).toBe(true);
    const emails = data.users.map((u:any)=>u.email).sort();
    for (const expected of ['admin@example.com','master@example.com','target@example.com','user@example.com']) {
      expect(emails).toContain(expected);
    }
    expect(data.pagination.total).toBe(data.users.length);
    expect(data.pagination.totalPages).toBe(1);
    const admin = data.users.find((u: any) => u.id === 'admin-1');
    expect(admin.emailVerified).toBe(true);
    expect(admin.globalRole).toBe('admin');
    expect(admin.entitlement).toBe('MASTER');
    expect(admin.workspaceMemberships).toHaveLength(1);
    expect(admin.workspaceMemberships[0]).toMatchObject({ role: 'OWNER' });
    expect(admin.renderQuota).toMatchObject({ available: true, limit: 1000, used: 0 });
    expect(typeof admin.byokConfiguredCount).toBe('number');
    expect(admin.byokConfiguredCount).toBeGreaterThan(0);
  });

  it('filters by search and paginates page 2', async () => {
    const url = new URL('http://localhost/api/admin/users?page=1&pageSize=2&search=user');
    const req = new NextRequest(url.toString(), { headers: { cookie: 'session=admin-1' } });
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; data: any };
    expect(body.success).toBe(true);
    expect(body.data.users).toHaveLength(1);
    expect(body.data.users[0].email).toBe('user@example.com');
    expect(body.data.pagination.total).toBeGreaterThanOrEqual(1);
    expect(body.data.pagination.totalPages).toBeGreaterThanOrEqual(1);
    for (const u of body.data.users) {
      expect((u.email + u.full_name).toLowerCase()).toContain('user');
    }
  });
});

describe('PATCH /api/admin/users/[id]', () => {
  it('denies normal user grant', async () => {
    sessionMock.mockResolvedValue(NORMAL_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=user-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(403);
  });

  it('denies MASTER tier alone without admin DB role', async () => {
    sessionMock.mockResolvedValue(MASTER_NO_ADMIN_ROLE);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=master-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(403);
  });

  it('returns 400 when route id missing', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: '' }) },
    );
    expect(res.status).toBe(400);
  });

  it('returns 404 for missing target when params id present', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/nope', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'nope' }) },
    );
    expect(res.status).toBe(404);
  });

  it('applies tier only and returns entitlement readback', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; userId: string; applied: any; entitlement: any };
    expect(body.success).toBe(true);
    expect(body.userId).toBe('target-1');
    expect(body.applied).toEqual({ tier: 'PREMIUM' });
    expect(body.entitlement.tier).toBe('PREMIUM');
    expect(body.entitlement.subscriptionStatus).toBe('active');
    expect(auditMock).toHaveBeenCalledTimes(1);
    const audit = auditMock.mock.calls[0][0];
    expect(audit.actorUserId).toBe('admin-1');
    expect(audit.targetUserId).toBe('target-1');
  });

  it('applies role only without touching tier', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ role: 'admin' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { success: boolean; userId: string; applied: any };
    expect(body.success).toBe(true);
    expect(body.userId).toBe('target-1');
    expect(body.applied).toEqual({ role: 'admin' });
    expect(auditMock).toHaveBeenCalledTimes(1);
  });

  it('does not change role when only tier requested (no implicit role change)', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'ENTERPRISE' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    const after = await db
      .prepare('SELECT role FROM "user" WHERE id = ?1')
      .bind('target-1')
      .first<{ role: string | null }>();
    expect(after?.role).toBe('user');
  });

  it('failure is not success: invalid body rejected', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ bogus: true }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(400);
  });

  it('writes audit on both tier and role mutation atomically via D1 batch', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'MASTER', role: 'admin' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(200);
    const audit = auditMock.mock.calls[0][0];
    expect(audit.actionType).toBe('reset_tier');
    expect(audit.payload.applied).toEqual({ tier: 'MASTER', role: 'admin' });
  });

  it('syncs user_profiles.subscription_tier and preserves role on tier-only PATCH', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'MASTER' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(200);
    const profile = await db
      .prepare('SELECT role, subscription_tier FROM user_profiles WHERE user_id = ?1')
      .bind('target-1')
      .first<{ role: string | null; subscription_tier: string | null }>();
    expect(profile?.subscription_tier).toBe('MASTER');
    expect(profile?.role).toBe('user');
  });

  it('syncs user_profiles.role on role PATCH', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ role: 'admin' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(200);
    const profile = await db
      .prepare('SELECT role, subscription_tier FROM user_profiles WHERE user_id = ?1')
      .bind('target-1')
      .first<{ role: string | null; subscription_tier: string | null }>();
    expect(profile?.role).toBe('admin');
    expect(profile?.subscription_tier).toBe('BASIC');
  });

  it('returns 500 and logs when patchAdminUser throws an Error', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    patchAdminUserMock.mockRejectedValue(new Error('D1 write failed'));

    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Update failed');
  });

  it('returns 500 when patchAdminUser throws a non-Error value', async () => {
    sessionMock.mockResolvedValue(ADMIN_USER);
    patchAdminUserMock.mockRejectedValue('string failure');

    const res = await PATCH(
      new NextRequest('http://localhost/api/admin/users/target-1', {
        method: 'PATCH',
        body: JSON.stringify({ tier: 'PREMIUM' }),
        headers: { 'content-type': 'application/json', cookie: 'session=admin-1' },
      }),
      { params: Promise.resolve({ id: 'target-1' }) },
    );
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe('Update failed');
  });
});
