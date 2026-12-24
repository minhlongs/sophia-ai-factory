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

import { DELETE, GET } from './route';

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
          return {
            success: true,
            meta: { changes: Number(res.changes) },
          };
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

async function callGET(headers?: Record<string, string>) {
  const req = new NextRequest('http://localhost/api/v1/integrations/channels', {
    headers,
  });
  const res = await GET(req);
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

async function callDELETE(query: string = '', headers?: Record<string, string>) {
  const req = new NextRequest(`http://localhost/api/v1/integrations/channels${query}`, {
    method: 'DELETE',
    headers,
  });
  const res = await DELETE(req);
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('/api/v1/integrations/channels (real SQLite)', () => {
  let sqlite: DatabaseSync;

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
      CREATE TABLE telegram_paired_chats (
        paired_by TEXT NOT NULL,
        first_name TEXT
      );
    `);
    (globalThis as unknown as Record<string, unknown>).__env = {
      DB: createSqliteD1(sqlite),
    };
  });

  afterEach(() => {
    sqlite.close();
  });

  describe('GET', () => {
    it('returns 401 without a user', async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      const { status, json } = await callGET();

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
    });

    it('lists all distribution providers including telegram and returns individual accounts without leaking tokens', async () => {
      const insertChannel = sqlite.prepare(
        `INSERT INTO publishing_channels
         (id, tenant_id, provider, external_account_id, display_name, status, access_token, refresh_token, expires_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      insertChannel.run(
        'ch-yt-1',
        'user-1',
        'youtube',
        'yt-ext-1',
        'Main channel',
        'active',
        'secret-access-token',
        'secret-refresh-token',
        1_900_000_000,
        2000,
      );
      insertChannel.run(
        'ch-rd-1',
        'user-1',
        'reddit',
        'rd-ext-1',
        'Subreddit',
        'expired',
        'secret-reddit-access',
        'secret-reddit-refresh',
        1_700_000_000,
        1000,
      );
      sqlite
        .prepare('INSERT INTO telegram_paired_chats (paired_by, first_name) VALUES (?, ?)')
        .run('user-1', 'Sophia Telegram');

      const { status, json } = await callGET();

      expect(status).toBe(200);
      const channels = json.channels as Array<Record<string, unknown>>;
      expect(channels.map((c) => c.provider)).toEqual([
        'youtube',
        'tiktok',
        'instagram',
        'pinterest',
        'linkedin',
        'zalo',
        'facebook',
        'twitter',
        'threads',
        'reddit',
        'bluesky',
        'mastodon',
        'telegram',
      ]);
      expect(channels.find((c) => c.provider === 'youtube')?.connected).toBe(true);
      expect(channels.find((c) => c.provider === 'reddit')?.connected).toBe(false);
      expect(channels.find((c) => c.provider === 'telegram')?.connected).toBe(true);

      const accounts = json.accounts as Array<Record<string, unknown>>;
      expect(accounts).toHaveLength(2);
      expect(accounts).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            channelId: 'ch-yt-1',
            provider: 'youtube',
            externalAccountId: 'yt-ext-1',
            displayName: 'Main channel',
            status: 'active',
          }),
          expect.objectContaining({
            channelId: 'ch-rd-1',
            provider: 'reddit',
            externalAccountId: 'rd-ext-1',
            displayName: 'Subreddit',
            status: 'expired',
          }),
        ]),
      );

      // Never expose access_token or refresh_token anywhere in the JSON payload
      const serialized = JSON.stringify(json);
      expect(serialized).not.toContain('access_token');
      expect(serialized).not.toContain('refresh_token');
      expect(serialized).not.toContain('secret-access-token');
      expect(serialized).not.toContain('secret-refresh-token');
    });

    it('prefers active rows when multiple rows exist for the same provider', async () => {
      const insertChannel = sqlite.prepare(
        `INSERT INTO publishing_channels
         (id, tenant_id, provider, display_name, status, access_token, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      insertChannel.run('ch-yt-old', 'user-1', 'youtube', 'Old', 'expired', 'tok-old', 1000);
      insertChannel.run('ch-yt-fresh', 'user-1', 'youtube', 'Fresh', 'active', 'tok-fresh', 2000);

      const { json } = await callGET();

      const channels = json.channels as Array<Record<string, unknown>>;
      expect(channels.find((c) => c.provider === 'youtube')).toMatchObject({
        connected: true,
        display_name: 'Fresh',
        status: 'active',
      });
    });
  });

  describe('DELETE', () => {
    it('returns 400 when channelId query parameter is missing', async () => {
      const { status, json } = await callDELETE();

      expect(status).toBe(400);
      expect(json.code).toBe('CHANNEL_ID_REQUIRED');
    });

    it('revokes ONLY the targeted channelId in active workspace and leaves a second YouTube account untouched', async () => {
      sqlite
        .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
        .run('ws-1', 'user-1', 'admin', 1000);

      const insertChannel = sqlite.prepare(
        `INSERT INTO publishing_channels
         (id, tenant_id, provider, external_account_id, display_name, status, access_token, refresh_token, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      insertChannel.run('ch-yt-1', 'ws-1', 'youtube', 'ext-1', 'YT Primary', 'active', 'acc-1', 'ref-1', 1000);
      insertChannel.run('ch-yt-2', 'ws-1', 'youtube', 'ext-2', 'YT Secondary', 'active', 'acc-2', 'ref-2', 1000);
      insertChannel.run('ch-yt-other-ws', 'ws-2', 'youtube', 'ext-3', 'Other WS YT', 'active', 'acc-3', 'ref-3', 1000);

      const { status, json } = await callDELETE('?channelId=ch-yt-1', {
        'x-org-id': 'ws-1',
      });

      expect(status).toBe(200);
      expect(json).toEqual({ success: true, channelId: 'ch-yt-1' });

      const ch1 = sqlite
        .prepare('SELECT status, access_token, refresh_token FROM publishing_channels WHERE id = ?')
        .get('ch-yt-1') as { status: string; access_token: string; refresh_token: string | null };
      expect(ch1).toEqual({
        status: 'disconnected',
        access_token: '',
        refresh_token: null,
      });

      const ch2 = sqlite
        .prepare('SELECT status, access_token, refresh_token FROM publishing_channels WHERE id = ?')
        .get('ch-yt-2') as { status: string; access_token: string; refresh_token: string | null };
      expect(ch2).toEqual({
        status: 'active',
        access_token: 'acc-2',
        refresh_token: 'ref-2',
      });

      const chOther = sqlite
        .prepare('SELECT status, access_token FROM publishing_channels WHERE id = ?')
        .get('ch-yt-other-ws') as { status: string; access_token: string };
      expect(chOther).toEqual({
        status: 'active',
        access_token: 'acc-3',
      });
    });
  });
});
