// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { DatabaseSync } from 'node:sqlite';

type SqlParam = string | number | bigint | null | Uint8Array;

const { mockGetCurrentUser, mockListNetworks, mockSaveCredentials } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockListNetworks: vi.fn(),
  mockSaveCredentials: vi.fn(),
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
  saveCredentials: mockSaveCredentials,
}));

import { GET, POST } from '../route';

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

const VALID_NETWORK_PAYLOADS: ReadonlyArray<{
  network: string;
  payload: Record<string, string>;
}> = [
  { network: 'impact_radius', payload: { client_id: 'cid-1', client_secret: 'csec-1' } },
  { network: 'partnerstack', payload: { api_key: 'ps-key' } },
  { network: 'cj', payload: { api_key: 'cj-key' } },
  {
    network: 'shareasale',
    payload: { affiliate_id: 'aff-1', api_token: 'tok-1', api_secret: 'sec-1' },
  },
  { network: 'clickbank', payload: { api_key: 'cb-key', clerk_key: 'cb-clerk' } },
  { network: 'binance', payload: { api_key: 'bn-key', api_secret: 'bn-sec' } },
  { network: 'bybit', payload: { api_key: 'bb-key', api_secret: 'bb-sec' } },
  { network: 'bitget', payload: { api_key: 'bg-key', api_secret: 'bg-sec', passphrase: 'pass' } },
  { network: 'coinbase', payload: { api_key: 'cb-key', api_secret: 'cb-sec' } },
  { network: 'rewardful', payload: { api_key: 'rw-key' } },
  { network: 'awin', payload: { api_key: 'aw-key' } },
  { network: 'tiktok_shop', payload: { api_secret: 'tt-sec' } },
  { network: 'okx', payload: { api_key: 'okx-key', api_secret: 'okx-sec', passphrase: 'pass' } },
  { network: 'amazon', payload: { api_secret: 'amz-sec' } },
  { network: 'accesstrade', payload: { api_secret: 'at-sec' } },
];

async function callGET(headers?: Record<string, string>) {
  const req = new NextRequest('http://localhost/api/v1/integrations/affiliate-networks', {
    headers,
  });
  const res = await GET(req);
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

async function callPOST(body: unknown, headers?: Record<string, string>) {
  const req = new NextRequest('http://localhost/api/v1/integrations/affiliate-networks', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const res = await POST(req);
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

describe('/api/v1/integrations/affiliate-networks', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'user-1' });
    mockListNetworks.mockResolvedValue([]);
    mockSaveCredentials.mockResolvedValue(undefined);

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

      const { status, json } = await callGET();

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
      expect(mockListNetworks).not.toHaveBeenCalled();
    });

    it('returns 401 when auth lookup throws', async () => {
      mockGetCurrentUser.mockRejectedValue(new Error('auth boom'));

      const { status, json } = await callGET();

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
    });

    it('returns 503 when D1 database is unavailable', async () => {
      delete (globalThis as unknown as Record<string, unknown>).__env;

      const { status, json } = await callGET();

      expect(status).toBe(503);
      expect(json.error).toBe('Database unavailable');
    });

    it('resolves D1 from __cloudflare-context__ when __env is absent', async () => {
      delete (globalThis as unknown as Record<string, unknown>).__env;
      (globalThis as Record<symbol, unknown>)[Symbol.for('__cloudflare-context__')] = {
        env: { DB: db },
      };

      const { status, json } = await callGET();

      expect(status).toBe(200);
      expect(Array.isArray(json.networks)).toBe(true);
    });

    it('returns 403 for unauthorized cross-workspace access', async () => {
      const { status, json } = await callGET({ 'x-org-id': 'ws-other' });

      expect(status).toBe(403);
      expect(json.error).toBeTruthy();
      expect(mockListNetworks).not.toHaveBeenCalled();
    });

    it('lists all 15 networks with connected status and metadata for active workspace', async () => {
      mockListNetworks.mockResolvedValue([
        {
          network: 'binance',
          status: 'active',
          last_validated_at: '2026-11-29T00:00:00Z',
        },
      ]);

      const { status, json } = await callGET();

      expect(status).toBe(200);
      const networks = json.networks as Array<Record<string, unknown>>;
      expect(networks).toHaveLength(15);
      expect(networks.find((n) => n.network === 'binance')).toEqual({
        network: 'binance',
        connected: true,
        status: 'active',
        last_validated_at: '2026-11-29T00:00:00Z',
      });
      expect(networks.find((n) => n.network === 'cj')).toEqual({
        network: 'cj',
        connected: false,
        status: null,
        last_validated_at: null,
      });
      expect(mockListNetworks).toHaveBeenCalledWith(db, 'user-1');
    });

    it('returns 500 when listNetworks throws', async () => {
      mockListNetworks.mockRejectedValue(new Error('D1 read failed'));

      const { status, json } = await callGET();

      expect(status).toBe(500);
      expect(json.error).toBe('Server error');
    });
  });

  describe('POST', () => {
    it('returns 401 when unauthenticated', async () => {
      mockGetCurrentUser.mockResolvedValue(null);

      const { status, json } = await callPOST({
        network: 'cj',
        payload: { api_key: 'cj-key' },
      });

      expect(status).toBe(401);
      expect(json.error).toBe('Unauthorized');
      expect(mockSaveCredentials).not.toHaveBeenCalled();
    });

    it('returns 400 on malformed JSON body', async () => {
      const { status, json } = await callPOST('{not-json');

      expect(status).toBe(400);
      expect(json.error).toBe('Validation failed');
      expect(mockSaveCredentials).not.toHaveBeenCalled();
    });

    it('returns 400 on unknown network or invalid payload', async () => {
      const unknownRes = await callPOST({
        network: 'unknown_net',
        payload: { api_key: 'key' },
      });
      expect(unknownRes.status).toBe(400);
      expect(unknownRes.json.error).toBe('Validation failed');

      const emptyFieldRes = await callPOST({
        network: 'cj',
        payload: { api_key: '   ' },
      });
      expect(emptyFieldRes.status).toBe(400);
      expect(emptyFieldRes.json.error).toBe('Validation failed');
      expect(mockSaveCredentials).not.toHaveBeenCalled();
    });

    it('returns 503 when D1 database is unavailable', async () => {
      delete (globalThis as unknown as Record<string, unknown>).__env;

      const { status, json } = await callPOST({
        network: 'cj',
        payload: { api_key: 'cj-key' },
      });

      expect(status).toBe(503);
      expect(json.error).toBe('Database unavailable');
    });

    it('returns 403 for cross-workspace mutation without persisting credentials', async () => {
      const { status } = await callPOST(
        { network: 'cj', payload: { api_key: 'cj-key' } },
        { 'x-org-id': 'ws-unauthorized' },
      );

      expect(status).toBe(403);
      expect(mockSaveCredentials).not.toHaveBeenCalled();
    });

    it('returns 403 when non-solo workspace member lacks ADMIN role', async () => {
      sqlite
        .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
        .run('ws-1', 'user-1', 'member', 1000);

      const { status, json } = await callPOST(
        { network: 'cj', payload: { api_key: 'cj-key' } },
        { 'x-org-id': 'ws-1' },
      );

      expect(status).toBe(403);
      expect(json.code).toBe('INSUFFICIENT_WORKSPACE_ROLE');
      expect(mockSaveCredentials).not.toHaveBeenCalled();
    });

    it.each(VALID_NETWORK_PAYLOADS)(
      'saves credentials and returns 201 for $network',
      async ({ network, payload }) => {
        sqlite
          .prepare('INSERT INTO org_members (org_id, user_id, role, created_at) VALUES (?, ?, ?, ?)')
          .run('ws-admin', 'user-1', 'admin', 1000);

        const { status, json } = await callPOST(
          { network, payload },
          { 'x-org-id': 'ws-admin' },
        );

        expect(status).toBe(201);
        expect(json).toEqual({ success: true, network });
        expect(mockSaveCredentials).toHaveBeenCalledWith(db, 'ws-admin', network, payload);
      },
    );

    it('returns 500 when saveCredentials throws', async () => {
      mockSaveCredentials.mockRejectedValue(new Error('D1 write failed'));

      const { status, json } = await callPOST({
        network: 'cj',
        payload: { api_key: 'cj-key' },
      });

      expect(status).toBe(500);
      expect(json.error).toBe('Server error');
    });
  });
});
