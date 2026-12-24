// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { DatabaseSync } from 'node:sqlite';

type SqlParam = string | number | bigint | null | Uint8Array;

const { mockGetCurrentUser, mockListNetworks, mockDeleteCredentials } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockListNetworks: vi.fn(),
  mockDeleteCredentials: vi.fn(),
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => {
    return (req: NextRequest) => handler(req);
  },
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mockGetCurrentUser,
}));

vi.mock('@/land/affiliates/credentials', () => ({
  listNetworks: mockListNetworks,
  deleteCredentials: mockDeleteCredentials,
}));

import { DELETE, GET } from '../route';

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

async function callGET(network: string, headers?: Record<string, string>) {
  const req = new NextRequest(
    `http://localhost/api/v1/integrations/affiliate-networks/${network}`,
    { headers },
  );
  const res = await GET(req, { params: Promise.resolve({ network }) });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

async function callDELETE(network: string, headers?: Record<string, string>) {
  const req = new NextRequest(
    `http://localhost/api/v1/integrations/affiliate-networks/${network}`,
    { method: 'DELETE', headers },
  );
  const res = await DELETE(req, { params: Promise.resolve({ network }) });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('/api/v1/integrations/affiliate-networks/[network]', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
    mockListNetworks.mockResolvedValue([]);
    mockDeleteCredentials.mockResolvedValue(undefined);

    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE org_members (
        org_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        created_at INTEGER NOT NULL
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

  describe('GET', () => {
    it('returns 401 when unauthenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      const { status, json } = await callGET('binance');

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
    });

    it('returns 401 when auth lookup throws', async () => {
      mockGetCurrentUser.mockRejectedValue(new Error('auth error'));

      const { status, json } = await callGET('binance');

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
    });

    it('returns 404 for unknown network', async () => {
      const { status, json } = await callGET('not_a_network');

      expect(status).toBe(404);
      expect(json.error).toBe('Unknown network');
      expect(mockListNetworks).not.toHaveBeenCalled();
    });

    it('returns 503 when D1 database is unavailable', async () => {
      delete (globalThis as unknown as Record<string, unknown>).__env;

      const { status, json } = await callGET('binance');

      expect(status).toBe(503);
      expect(json.error).toBe('Database unavailable');
    });

    it('returns 403 for unauthorized cross-workspace access', async () => {
      const { status } = await callGET('binance', { 'x-org-id': 'ws-other' });

      expect(status).toBe(403);
      expect(mockListNetworks).not.toHaveBeenCalled();
    });

    it('returns connected status when network is configured in active workspace', async () => {
      mockListNetworks.mockResolvedValue([
        {
          network: 'binance',
          status: 'active',
          last_validated_at: '2026-11-29T01:00:00Z',
        },
      ]);

      const { status, json } = await callGET('binance');

      expect(status).toBe(200);
      expect(json).toEqual({
        network: 'binance',
        connected: true,
        status: 'active',
        last_validated_at: '2026-11-29T01:00:00Z',
      });
    });

    it('returns disconnected status when network is not configured', async () => {
      delete (globalThis as unknown as Record<string, unknown>).__env;
      (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] = {
        env: { DB: db },
      };

      const { status, json } = await callGET('cj');

      expect(status).toBe(200);
      expect(json).toEqual({
        network: 'cj',
        connected: false,
        status: null,
        last_validated_at: null,
      });
    });

    it('returns 500 when listNetworks throws', async () => {
      mockListNetworks.mockRejectedValue(new Error('D1 read error'));

      const { status, json } = await callGET('binance');

      expect(status).toBe(500);
      expect(json.error).toBe('Server error');
    });
  });

  describe('DELETE', () => {
    it('returns 401 when unauthenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      const { status, json } = await callDELETE('binance');

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
      expect(mockDeleteCredentials).not.toHaveBeenCalled();
    });

    it('returns 404 for unknown network', async () => {
      const { status, json } = await callDELETE('unknown_net');

      expect(status).toBe(404);
      expect(json.error).toBe('Unknown network');
      expect(mockDeleteCredentials).not.toHaveBeenCalled();
    });

    it('returns 503 when D1 database is unavailable', async () => {
      delete (globalThis as unknown as Record<string, unknown>).__env;

      const { status, json } = await callDELETE('binance');

      expect(status).toBe(503);
      expect(json.error).toBe('Database unavailable');
    });

    it('returns 403 for cross-workspace delete without calling deleteCredentials', async () => {
      const { status } = await callDELETE('binance', { 'x-org-id': 'ws-other' });

      expect(status).toBe(403);
      expect(mockDeleteCredentials).not.toHaveBeenCalled();
    });

    it('returns 403 when non-solo workspace member lacks ADMIN role', async () => {
      sqlite
        .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
        .run('ws-1', 'user-1', 'member', 1000);

      const { status, json } = await callDELETE('binance', { 'x-org-id': 'ws-1' });

      expect(status).toBe(403);
      expect(json.code).toBe('INSUFFICIENT_WORKSPACE_ROLE');
      expect(mockDeleteCredentials).not.toHaveBeenCalled();
    });

    it('deletes credentials for ADMIN in org workspace and returns 200', async () => {
      sqlite
        .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
        .run('ws-1', 'user-1', 'admin', 1000);

      const { status, json } = await callDELETE('binance', { 'x-org-id': 'ws-1' });

      expect(status).toBe(200);
      expect(json).toEqual({ success: true, network: 'binance' });
      expect(mockDeleteCredentials).toHaveBeenCalledWith(db, 'ws-1', 'binance');
    });

    it('returns 500 when deleteCredentials throws', async () => {
      mockDeleteCredentials.mockRejectedValue(new Error('D1 delete error'));

      const { status, json } = await callDELETE('binance');

      expect(status).toBe(500);
      expect(json.error).toBe('Server error');
    });
  });
});
