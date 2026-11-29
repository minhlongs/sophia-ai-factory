// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { DatabaseSync } from 'node:sqlite';

type SqlParam = string | number | bigint | null | Uint8Array;

const { mockGetCurrentUser, mockValidateCredentials } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockValidateCredentials: vi.fn(),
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
  validateCredentials: mockValidateCredentials,
}));

import { POST } from '../route';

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

async function callPOST(network: string, headers?: Record<string, string>) {
  const req = new NextRequest(
    `http://localhost/api/v1/integrations/affiliate-networks/${network}/validate`,
    { method: 'POST', headers },
  );
  const res = await POST(req, { params: Promise.resolve({ network }) });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('/api/v1/integrations/affiliate-networks/[network]/validate', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
    mockValidateCredentials.mockResolvedValue({ valid: true, network: 'binance' });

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

  it('returns 401 when unauthenticated', async () => {
    mockGetCurrentUser.mockResolvedValue(null);

    const { status, json } = await callPOST('binance');

    expect(status).toBe(401);
    expect(json.error).toBe('Unauthorized');
    expect(mockValidateCredentials).not.toHaveBeenCalled();
  });

  it('returns 401 when auth lookup throws', async () => {
    mockGetCurrentUser.mockRejectedValue(new Error('auth failed'));

    const { status, json } = await callPOST('binance');

    expect(status).toBe(401);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 404 for unknown network', async () => {
    const { status, json } = await callPOST('invalid_network');

    expect(status).toBe(404);
    expect(json.error).toBe('Unknown network');
    expect(mockValidateCredentials).not.toHaveBeenCalled();
  });

  it('returns 503 when D1 database is unavailable', async () => {
    delete (globalThis as unknown as Record<string, unknown>).__env;

    const { status, json } = await callPOST('binance');

    expect(status).toBe(503);
    expect(json.error).toBe('Database unavailable');
  });

  it('returns 403 for cross-workspace validation without calling validateCredentials', async () => {
    const { status } = await callPOST('binance', { 'x-org-id': 'ws-unauthorized' });

    expect(status).toBe(403);
    expect(mockValidateCredentials).not.toHaveBeenCalled();
  });

  it('returns 403 when non-solo workspace member lacks ADMIN role', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('ws-1', 'user-1', 'member', 1000);

    const { status, json } = await callPOST('binance', { 'x-org-id': 'ws-1' });

    expect(status).toBe(403);
    expect(json.code).toBe('INSUFFICIENT_WORKSPACE_ROLE');
    expect(mockValidateCredentials).not.toHaveBeenCalled();
  });

  it('returns 200 when credentials validate successfully', async () => {
    sqlite
      .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
      .run('ws-1', 'user-1', 'owner', 1000);
    mockValidateCredentials.mockResolvedValue({ valid: true, status: 'active' });

    const { status, json } = await callPOST('binance', { 'x-org-id': 'ws-1' });

    expect(status).toBe(200);
    expect(json).toEqual({ valid: true, status: 'active' });
    expect(mockValidateCredentials).toHaveBeenCalledWith(db, 'ws-1', 'binance');
  });

  it('returns 422 when credentials fail validation', async () => {
    delete (globalThis as unknown as Record<string, unknown>).__env;
    (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] = {
      env: { DB: db },
    };
    mockValidateCredentials.mockResolvedValue({
      valid: false,
      error: 'Invalid API key',
    });

    const { status, json } = await callPOST('cj');

    expect(status).toBe(422);
    expect(json).toEqual({ valid: false, error: 'Invalid API key' });
    expect(mockValidateCredentials).toHaveBeenCalledWith(db, 'user-1', 'cj');
  });

  it('returns 500 when validateCredentials throws', async () => {
    mockValidateCredentials.mockRejectedValue(new Error('network timeout'));

    const { status, json } = await callPOST('binance');

    expect(status).toBe(500);
    expect(json.error).toBe('Server error');
  });
});
