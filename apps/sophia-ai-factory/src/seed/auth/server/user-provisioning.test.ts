// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  logger: { error: vi.fn(), info: vi.fn() },
  createServerClient: vi.fn(),
  grantSignupBonusCredits: vi.fn(),
  bootstrapFounderIfConfigured: vi.fn(),
  sendSeedEmail: vi.fn(),
  buildWelcomeHtml: vi.fn((name: string) => `<p>Welcome ${name}</p>`),
}));

vi.mock('@/seed/utils/logger-utility', () => ({ logger: mocks.logger }));
vi.mock('@/seed/utils/to-error', () => ({
  toError: (error: unknown) => error instanceof Error ? error : new Error(String(error)),
}));
vi.mock('@/seed/db/client', () => ({ createServerClient: mocks.createServerClient }));
vi.mock('@/seed/auth/signup-bonus', () => ({ grantSignupBonusCredits: mocks.grantSignupBonusCredits }));
vi.mock('@/seed/auth/founder-bootstrap', () => ({ bootstrapFounderIfConfigured: mocks.bootstrapFounderIfConfigured }));
vi.mock('@/seed/email/email-sender', () => ({ sendSeedEmail: mocks.sendSeedEmail }));
vi.mock('./plugin-configs', () => ({ buildWelcomeHtml: mocks.buildWelcomeHtml }));

import { D1Client } from '@/seed/db/d1-client-rpc';
import { NodeSqliteD1Database } from '@/seed/db/node-sqlite-d1';
import {
  ensureCanonicalUserProfile,
  handleUserCreateBefore,
  provisionNewUser,
  sanitizeAndResolveUserName,
} from './user-provisioning';

function makeDb(insert: (table: string, row: unknown) => Promise<unknown>) {
  return {
    from: vi.fn((table: string) => ({
      insert: vi.fn((row: unknown) => insert(table, row)),
    })),
  };
}

describe('user provisioning helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.grantSignupBonusCredits.mockResolvedValue(undefined);
    mocks.bootstrapFounderIfConfigured.mockResolvedValue(undefined);
    mocks.sendSeedEmail.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sanitizes provided names and uses safe email or generic fallbacks', () => {
    expect(sanitizeAndResolveUserName('  Jo\u0000hn\u001f Doe  ', 'jdoe@example.com')).toBe('John Doe');
    expect(sanitizeAndResolveUserName(undefined, '  jane\u0000smith@example.com ')).toBe('janesmith');
    expect(sanitizeAndResolveUserName(42, '   ')).toBe('user');
    expect(sanitizeAndResolveUserName('A'.repeat(130), undefined)).toBe('A'.repeat(100));
  });

  it('returns the original user fields with a resolved name in the create hook', async () => {
    const user = { id: 'user-1', email: 'first.last@example.com', name: '' };

    await expect(handleUserCreateBefore(user)).resolves.toEqual({
      data: { ...user, name: 'first.last' },
    });
  });

  it('creates default organization records, grants signup credits, and bootstraps verified users', async () => {
    const inserted: Array<{ table: string; row: unknown }> = [];
    const db = makeDb(async (table, row) => {
      inserted.push({ table, row });
      return { success: true };
    });
    mocks.createServerClient.mockReturnValue(db);

    const verifiedUser: Parameters<typeof provisionNewUser>[0] & { emailVerified: boolean } = {
      id: 'user-2', name: 'Verified User', email: 'hello+tag@example.com', emailVerified: true,
    };
    await provisionNewUser(verifiedUser);

    expect(inserted.map((entry) => entry.table)).toEqual([
      'organizations', 'org_members', 'org_balances', 'subscriptions', 'user_profiles',
    ]);
    expect(inserted[0].row).toEqual(expect.objectContaining({ name: 'Verified User', slug: expect.stringMatching(/^hello-tag-/) }));
    expect(inserted[1].row).toEqual(expect.objectContaining({ user_id: 'user-2', role: 'owner' }));
    expect(inserted[2].row).toEqual(expect.objectContaining({ balance: 50 }));
    expect(inserted[3].row).toEqual(expect.objectContaining({ user_id: 'user-2', plan: 'basic', tier: 'BASIC', status: 'active' }));
    expect(inserted[4].row).toEqual({ user_id: 'user-2', subscription_tier: 'BASIC', role: 'user' });
    expect(inserted[4].row).not.toHaveProperty('display_name');
    expect(mocks.grantSignupBonusCredits).toHaveBeenCalledWith('user-2', 50);
    expect(mocks.bootstrapFounderIfConfigured).toHaveBeenCalledTimes(1);
    expect(mocks.sendSeedEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'hello+tag@example.com', subject: 'Welcome to Sophia AI Factory!', html: '<p>Welcome Verified User</p>',
    }));
  });

  it('defers founder bootstrap for unverified users while still provisioning and welcoming them', async () => {
    mocks.createServerClient.mockReturnValue(makeDb(async () => ({ success: true })));

    const unverifiedUser: Parameters<typeof provisionNewUser>[0] & { emailVerified: boolean } = {
      id: 'user-3', email: 'new@example.com', emailVerified: false,
    };
    await provisionNewUser(unverifiedUser);

    expect(mocks.grantSignupBonusCredits).toHaveBeenCalledWith('user-3', 50);
    expect(mocks.bootstrapFounderIfConfigured).not.toHaveBeenCalled();
    expect(mocks.logger.info).toHaveBeenCalledWith(
      '[databaseHook] Founder bootstrap deferred: email not verified',
      undefined,
      expect.objectContaining({ userId: 'user-3' }),
    );
    expect(mocks.sendSeedEmail).toHaveBeenCalledTimes(1);
  });

  it('retries organization creation and logs when the fallback insert also fails', async () => {
    vi.useFakeTimers();
    const db = makeDb(async (table) => {
      if (table === 'organizations') throw new Error('organization write failed');
      return { success: true };
    });
    mocks.createServerClient.mockReturnValue(db);
    const pending = provisionNewUser({ id: 'user-4', name: 'Retry User' });

    await vi.runAllTimersAsync();
    await pending;

    expect(db.from).toHaveBeenCalledTimes(4);
    expect(mocks.logger.error).toHaveBeenCalledWith(
      '[databaseHook] org creation fallback failed',
      expect.objectContaining({ message: 'organization write failed' }),
    );
    expect(mocks.grantSignupBonusCredits).toHaveBeenCalledWith('user-4', 50);
  });

  it('logs a missing database binding and still sends the welcome email', async () => {
    mocks.createServerClient.mockReturnValue(null);

    await provisionNewUser({ id: 'user-5', name: 'No DB', email: 'nodb@example.com' });

    expect(mocks.logger.error).toHaveBeenCalledWith(
      '[databaseHook] org creation failed',
      expect.objectContaining({ message: 'D1 database binding not available' }),
    );
    expect(mocks.grantSignupBonusCredits).not.toHaveBeenCalled();
    expect(mocks.sendSeedEmail).toHaveBeenCalledTimes(1);
  });

  it('treats duplicate user_profiles.user_id constraints as idempotent without retrying org creation', async () => {
    const insertedTables: string[] = [];
    const db = makeDb(async (table) => {
      insertedTables.push(table);
      if (table === 'user_profiles') {
        throw new Error('D1_ERROR: UNIQUE constraint failed: user_profiles.user_id: SQLITE_CONSTRAINT');
      }
      return { success: true };
    });
    mocks.createServerClient.mockReturnValue(db);

    await provisionNewUser({ id: 'user-dup', name: 'Existing Profile', email: 'dup@example.com' });

    expect(insertedTables).toEqual([
      'organizations', 'org_members', 'org_balances', 'subscriptions', 'user_profiles',
    ]);
    expect(mocks.logger.error).not.toHaveBeenCalled();
    expect(mocks.grantSignupBonusCredits).toHaveBeenCalledWith('user-dup', 50);
  });

  it('provisions canonical user_profiles on real SQLite schema and preserves existing roles on repeat runs', async () => {
    const rawD1 = new NodeSqliteD1Database(':memory:');
    await rawD1.exec(`
      DROP TABLE IF EXISTS organizations;
      DROP TABLE IF EXISTS org_members;
      DROP TABLE IF EXISTS org_balances;
      DROP TABLE IF EXISTS subscriptions;
      DROP TABLE IF EXISTS user_profiles;
      CREATE TABLE organizations (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL);
      CREATE TABLE org_members (id TEXT DEFAULT (lower(hex(randomblob(16)))), org_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL);
      CREATE TABLE org_balances (org_id TEXT PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE subscriptions (
        id TEXT PRIMARY KEY, user_id TEXT, org_id TEXT NOT NULL,
        plan TEXT NOT NULL, tier TEXT, status TEXT NOT NULL
      );
      CREATE TABLE user_profiles (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        user_id TEXT UNIQUE NOT NULL,
        settings TEXT DEFAULT '{}',
        api_keys TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        subscription_tier TEXT DEFAULT 'BASIC' CHECK (subscription_tier IN ('BASIC','PREMIUM','ENTERPRISE','MASTER')),
        telegram_chat_id TEXT,
        onboarding_completed_at INTEGER,
        role TEXT DEFAULT 'user'
      );
    `);
    const realClient = new D1Client(rawD1);
    mocks.createServerClient.mockReturnValue(realClient);

    await provisionNewUser({ id: 'user-sql-1', name: 'SQLite User', email: 'sqlite@example.com' });

    const created = await rawD1
      .prepare('SELECT user_id, subscription_tier, role, settings, api_keys FROM user_profiles WHERE user_id = ?1')
      .bind('user-sql-1')
      .first<{ user_id: string; subscription_tier: string; role: string; settings: string; api_keys: string }>();

    expect(created).toEqual({
      user_id: 'user-sql-1',
      subscription_tier: 'BASIC',
      role: 'user',
      settings: '{}',
      api_keys: '{}',
    });

    await rawD1
      .prepare("UPDATE user_profiles SET role = 'admin', subscription_tier = 'MASTER' WHERE user_id = ?1")
      .bind('user-sql-1')
      .run();

    await ensureCanonicalUserProfile(realClient as unknown as NonNullable<ReturnType<typeof mocks.createServerClient>>, 'user-sql-1');
    await provisionNewUser({ id: 'user-sql-1', name: 'SQLite User', email: 'sqlite@example.com' });

    const countRow = await rawD1
      .prepare('SELECT COUNT(*) AS cnt FROM user_profiles WHERE user_id = ?1')
      .bind('user-sql-1')
      .first<{ cnt: number }>();
    const preserved = await rawD1
      .prepare('SELECT subscription_tier, role FROM user_profiles WHERE user_id = ?1')
      .bind('user-sql-1')
      .first<{ subscription_tier: string; role: string }>();

    expect(countRow?.cnt).toBe(1);
    expect(preserved).toEqual({ subscription_tier: 'MASTER', role: 'admin' });
    expect(mocks.logger.error).not.toHaveBeenCalled();

    await rawD1.exec('DROP TABLE user_profiles;');
    await expect(
      ensureCanonicalUserProfile(
        realClient as unknown as NonNullable<ReturnType<typeof mocks.createServerClient>>,
        'user-missing-table',
      ),
    ).rejects.toThrow(/no such table: user_profiles/i);
  });
});
