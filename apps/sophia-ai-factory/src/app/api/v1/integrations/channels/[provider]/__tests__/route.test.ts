// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { DatabaseSync } from 'node:sqlite';

type SqlParam = string | number | bigint | null | Uint8Array;

const { mockGetCurrentUser } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => {
    return (req: NextRequest) => handler(req);
  },
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mockGetCurrentUser,
}));

import { DELETE } from '../route';

function createSqliteD1(sqlite: DatabaseSync): D1Database {
  return {
    prepare(query: string) {
      let boundParams: SqlParam[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          boundParams = values as SqlParam[];
          return stmt;
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          const row = sqlite.prepare(query).get(...boundParams) as T | undefined;
          return row ?? null;
        },
        async all<T = Record<string, unknown>>(): Promise<{
          results: T[];
          success: boolean;
          meta: Record<string, unknown>;
        }> {
          const results = sqlite.prepare(query).all(...boundParams) as T[];
          return { results, success: true, meta: {} };
        },
        async run() {
          const res = sqlite.prepare(query).run(...boundParams);
          return { success: true, meta: { changes: Number(res.changes) } };
        },
        async raw() {
          return [];
        },
      };
      return stmt;
    },
    dump: async () => new ArrayBuffer(0),
    batch: async () => [],
    exec: async (sql: string) => {
      sqlite.exec(sql);
      return { count: 1, duration: 0 };
    },
  } as unknown as D1Database;
}

async function callDELETE(provider: string, headers?: Record<string, string>) {
  const req = new NextRequest(
    `http://localhost/api/v1/integrations/channels/${encodeURIComponent(provider)}`,
    { method: 'DELETE', headers },
  );
  const res = await DELETE(req, { params: Promise.resolve({ provider }) });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('/api/v1/integrations/channels/[provider] (real SQLite)', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE org_members (
        org_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE publishing_channels (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        external_account_id TEXT,
        display_name TEXT,
        status TEXT NOT NULL,
        access_token TEXT,
        refresh_token TEXT,
        refreshing_at INTEGER,
        expires_at INTEGER,
        updated_at INTEGER NOT NULL
      );
    `);
    db = createSqliteD1(sqlite);
    (globalThis as unknown as Record<string, unknown>).__env = { DB: db };
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')];
  });

  afterEach(() => {
    sqlite.close();
    delete (globalThis as unknown as Record<string, unknown>).__env;
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')];
  });

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 401 when auth lookup throws', async () => {
    mockGetCurrentUser.mockRejectedValue(new Error('auth error'));

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when channel identifier is blank', async () => {
    const { status, json } = await callDELETE('   ');

    expect(status).toBe(400);
    expect(json.error).toBe('Invalid channel identifier');
  });

  it('returns 503 when D1 database is unavailable', async () => {
    delete (globalThis as unknown as Record<string, unknown>).__env;

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(503);
    expect(json.error).toBe('Database unavailable');
  });

  it('returns 403 for cross-workspace disconnect and leaves rows untouched', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, provider, status, access_token, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('ch-1', 'ws-other', 'youtube', 'active', 'secret-tok', 1000);

    const { status } = await callDELETE('youtube', { 'x-org-id': 'ws-other' });

    expect(status).toBe(403);
    const row = sqlite
      .prepare('SELECT status, access_token FROM publishing_channels WHERE id = ?')
      .get('ch-1') as { status: string; access_token: string };
    expect(row).toEqual({ status: 'active', access_token: 'secret-tok' });
  });

  it('returns 403 when non-solo workspace member lacks ADMIN role and leaves rows untouched', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('ws-1', 'user-1', 'member', 1000);
    sqlite
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, provider, status, access_token, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('ch-1', 'ws-1', 'youtube', 'active', 'secret-tok', 1000);

    const { status, json } = await callDELETE('youtube', { 'x-org-id': 'ws-1' });

    expect(status).toBe(403);
    expect(json.code).toBe('INSUFFICIENT_WORKSPACE_ROLE');
    const row = sqlite
      .prepare('SELECT status, access_token FROM publishing_channels WHERE id = ?')
      .get('ch-1') as { status: string; access_token: string };
    expect(row).toEqual({ status: 'active', access_token: 'secret-tok' });
  });

  it('returns 409 when multiple non-disconnected accounts exist for provider and modifies neither', async () => {
    const insert = sqlite.prepare(
      `INSERT INTO publishing_channels (id, tenant_id, provider, status, access_token, refresh_token, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    insert.run('ch-yt-1', 'user-1', 'youtube', 'active', 'tok-1', 'ref-1', 1000);
    insert.run('ch-yt-2', 'user-1', 'youtube', 'expired', 'tok-2', 'ref-2', 1000);

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(409);
    expect(json.code).toBe('MULTIPLE_ACCOUNTS_USE_CHANNEL_ID');

    const rows = sqlite
      .prepare('SELECT id, status, access_token FROM publishing_channels ORDER BY id')
      .all() as Array<{ id: string; status: string; access_token: string }>;
    expect(rows).toEqual([
      { id: 'ch-yt-1', status: 'active', access_token: 'tok-1' },
      { id: 'ch-yt-2', status: 'expired', access_token: 'tok-2' },
    ]);
  });

  it('returns 404 when no active account exists for provider', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, provider, status, access_token, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('ch-yt-old', 'user-1', 'youtube', 'disconnected', '', 1000);

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(404);
    expect(json.code).toBe('CHANNEL_NOT_FOUND');
  });

  it('disconnects single active provider account and preserves other providers and workspaces', async () => {
    const insert = sqlite.prepare(
      `INSERT INTO publishing_channels
       (id, tenant_id, provider, status, access_token, refresh_token, refreshing_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    insert.run('ch-yt-1', 'user-1', 'youtube', 'active', 'tok-yt', 'ref-yt', 999, 1000);
    insert.run('ch-tt-1', 'user-1', 'tiktok', 'active', 'tok-tt', 'ref-tt', null, 1000);
    insert.run('ch-yt-other', 'user-2', 'youtube', 'active', 'tok-other', 'ref-other', null, 1000);

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(200);
    expect(json).toEqual({ success: true });

    const yt = sqlite
      .prepare(
        'SELECT status, access_token, refresh_token, refreshing_at FROM publishing_channels WHERE id = ?',
      )
      .get('ch-yt-1') as {
      status: string;
      access_token: string;
      refresh_token: string | null;
      refreshing_at: number | null;
    };
    expect(yt).toEqual({
      status: 'disconnected',
      access_token: '',
      refresh_token: null,
      refreshing_at: null,
    });

    const tt = sqlite
      .prepare('SELECT status, access_token FROM publishing_channels WHERE id = ?')
      .get('ch-tt-1') as { status: string; access_token: string };
    expect(tt).toEqual({ status: 'active', access_token: 'tok-tt' });

    const other = sqlite
      .prepare('SELECT status, access_token FROM publishing_channels WHERE id = ?')
      .get('ch-yt-other') as { status: string; access_token: string };
    expect(other).toEqual({ status: 'active', access_token: 'tok-other' });
  });

  it('disconnects a single account by channelId while preserving sibling accounts for the same provider', async () => {
    delete (globalThis as unknown as Record<string, unknown>).__env;
    (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] = {
      env: { DB: db },
    };

    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('ws-1', 'user-1', 'admin', 1000);

    const insert = sqlite.prepare(
      `INSERT INTO publishing_channels
       (id, tenant_id, provider, status, access_token, refresh_token, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    insert.run('ch-yt-1', 'ws-1', 'youtube', 'active', 'tok-1', 'ref-1', 1000);
    insert.run('ch-yt-2', 'ws-1', 'youtube', 'active', 'tok-2', 'ref-2', 1000);

    const { status, json } = await callDELETE('ch-yt-1', { 'x-org-id': 'ws-1' });

    expect(status).toBe(200);
    expect(json).toEqual({ success: true, channelId: 'ch-yt-1' });

    const ch1 = sqlite
      .prepare('SELECT status, access_token, refresh_token FROM publishing_channels WHERE id = ?')
      .get('ch-yt-1') as { status: string; access_token: string; refresh_token: string | null };
    expect(ch1).toEqual({ status: 'disconnected', access_token: '', refresh_token: null });

    const ch2 = sqlite
      .prepare('SELECT status, access_token, refresh_token FROM publishing_channels WHERE id = ?')
      .get('ch-yt-2') as { status: string; access_token: string; refresh_token: string | null };
    expect(ch2).toEqual({ status: 'active', access_token: 'tok-2', refresh_token: 'ref-2' });
  });

  it('returns 404 when channelId does not belong to active workspace', async () => {
    sqlite
      .prepare(
        `INSERT INTO publishing_channels (id, tenant_id, provider, status, access_token, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('ch-other-ws', 'user-2', 'youtube', 'active', 'tok-other', 1000);

    const { status, json } = await callDELETE('ch-other-ws');

    expect(status).toBe(404);
    expect(json.code).toBe('CHANNEL_NOT_FOUND');

    const row = sqlite
      .prepare('SELECT status, access_token FROM publishing_channels WHERE id = ?')
      .get('ch-other-ws') as { status: string; access_token: string };
    expect(row).toEqual({ status: 'active', access_token: 'tok-other' });
  });

  it('returns 500 when database query throws', async () => {
    sqlite.exec('DROP TABLE publishing_channels;');

    const { status, json } = await callDELETE('youtube');

    expect(status).toBe(500);
    expect(json.error).toBe('Server error');
  });
});
