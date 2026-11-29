// @vitest-environment node
/**
 * Real SQLite Regression Tests for Financial Truth Aggregators
 *
 * Verifies fetchRevenueData, fetchRecentTransactions, and fetchTopAffiliates
 * against canonical commerce_orders, commission_ledger, and affiliate_partners
 * schemas — including status filtering, workspace isolation, and fail-closed
 * DB error handling ({ ok: false }).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import type { D1Database } from '@/seed/db/client';

type SqlParam = string | number | bigint | null | Uint8Array;

const { mockGetD1 } = vi.hoisted(() => ({
  mockGetD1: vi.fn(),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));

import {
  fetchRecentTransactions,
  fetchRevenueData,
} from '@/forest/dashboard/metrics/revenue-metrics-aggregator';
import { fetchTopAffiliates } from '@/forest/dashboard/metrics/affiliate-metrics-aggregator';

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

describe('financial truth aggregators (real SQLite)', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE "user" (
        id TEXT PRIMARY KEY,
        name TEXT,
        email TEXT
      );
      CREATE TABLE commerce_products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
      CREATE TABLE commerce_orders (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL,
        product_id TEXT,
        buyer_user_id TEXT,
        amount_cents INTEGER NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE affiliate_partners (
        id TEXT PRIMARY KEY,
        partner_code TEXT NOT NULL,
        tier TEXT
      );
      CREATE TABLE commission_ledger (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        affiliate_id TEXT NOT NULL,
        commission_cents INTEGER NOT NULL,
        status TEXT NOT NULL
      );
    `);
    db = createSqliteD1(sqlite);
    mockGetD1.mockResolvedValue(db);
  });

  afterEach(() => {
    sqlite.close();
  });

  describe('fetchRevenueData', () => {
    it('aggregates only paid and fulfilled orders for the active workspace', async () => {
      const now = Date.now();
      const day1 = now - 2 * 86_400_000;
      const day2 = now - 1 * 86_400_000;

      const insertOrder = sqlite.prepare(
        'INSERT INTO commerce_orders (id, workspace_id, amount_cents, status, created_at) VALUES (?, ?, ?, ?, ?)',
      );
      // Active workspace: paid + fulfilled count; pending + refunded excluded
      insertOrder.run('ord-1', 'ws-a', 5000, 'paid', day1);
      insertOrder.run('ord-2', 'ws-a', 15000, 'fulfilled', day2);
      insertOrder.run('ord-3', 'ws-a', 9900, 'pending', day2);
      insertOrder.run('ord-4', 'ws-a', 7500, 'refunded', day2);
      // Other workspace: must be isolated
      insertOrder.run('ord-5', 'ws-b', 88800, 'paid', day2);

      const res = await fetchRevenueData('ws-a', 'month');

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data).toHaveLength(2);
        const totalRevenue = res.data.reduce((sum, p) => sum + p.revenue, 0);
        expect(totalRevenue).toBe(200);
        expect(res.data[0].revenue).toBe(50);
        expect(res.data[1].revenue).toBe(150);
        expect(res.data[1].percentage).toBe(100);
      }
    });

    it('returns { ok: false } instead of empty data when D1 throws', async () => {
      mockGetD1.mockRejectedValueOnce(new Error('D1_QUERY_TIMEOUT'));

      const res = await fetchRevenueData('ws-a', 'month');

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe('Failed to load revenue data');
      }
    });
  });

  describe('fetchRecentTransactions', () => {
    it('returns workspace-isolated transactions joined with buyer and product metadata', async () => {
      const now = Date.now();
      sqlite.prepare('INSERT INTO "user" (id, name, email) VALUES (?, ?, ?)').run('u-1', 'Alice', 'alice@example.com');
      sqlite.prepare('INSERT INTO commerce_products (id, name) VALUES (?, ?)').run('p-1', 'Pro Pack');

      const insertOrder = sqlite.prepare(
        'INSERT INTO commerce_orders (id, workspace_id, product_id, buyer_user_id, amount_cents, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      insertOrder.run('tx-1', 'ws-a', 'p-1', 'u-1', 4900, 'paid', now - 1000);
      insertOrder.run('tx-2', 'ws-a', 'p-1', null, 1900, 'pending', now);
      insertOrder.run('tx-other', 'ws-b', 'p-1', 'u-1', 9900, 'paid', now);

      const res = await fetchRecentTransactions('ws-a', 10);

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data).toHaveLength(2);
        expect(res.data[0]).toMatchObject({
          id: 'tx-2',
          customer: 'Pro Pack',
          amount: '$19.00',
          status: 'pending',
        });
        expect(res.data[1]).toMatchObject({
          id: 'tx-1',
          customer: 'Alice',
          amount: '$49.00',
          status: 'paid',
        });
      }
    });

    it('returns { ok: false } when D1 is unavailable', async () => {
      mockGetD1.mockResolvedValueOnce(null);

      const res = await fetchRecentTransactions('ws-a');

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe('Failed to load transactions');
      }
    });
  });

  describe('fetchTopAffiliates', () => {
    it('aggregates conversions from commission_ledger joined with affiliate_partners without requiring a total_conversions column', async () => {
      sqlite.prepare('INSERT INTO affiliate_partners (id, partner_code, tier) VALUES (?, ?, ?)').run('aff-1', 'ALPHA', 'gold');
      sqlite.prepare('INSERT INTO affiliate_partners (id, partner_code, tier) VALUES (?, ?, ?)').run('aff-2', 'BETA', 'silver');

      const insertLedger = sqlite.prepare(
        'INSERT INTO commission_ledger (id, tenant_id, affiliate_id, commission_cents, status) VALUES (?, ?, ?, ?, ?)',
      );
      // ws-a: ALPHA has 2 valid commissions ($12.50 + $7.50 = $20.00), 1 voided (excluded)
      insertLedger.run('cl-1', 'ws-a', 'aff-1', 1250, 'paid');
      insertLedger.run('cl-2', 'ws-a', 'aff-1', 750, 'payable');
      insertLedger.run('cl-3', 'ws-a', 'aff-1', 5000, 'voided');
      // ws-a: BETA has 1 valid commission ($5.00)
      insertLedger.run('cl-4', 'ws-a', 'aff-2', 500, 'pending');
      // ws-b: BETA has huge commission — must not leak into ws-a
      insertLedger.run('cl-5', 'ws-b', 'aff-2', 99900, 'paid');

      const res = await fetchTopAffiliates('ws-a', 5);

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.data).toHaveLength(2);
        expect(res.data[0]).toMatchObject({
          id: 'aff-1',
          name: 'ALPHA',
          initials: 'AL',
          stats: '2 conversions',
          commission: '+$20.00',
        });
        expect(res.data[1]).toMatchObject({
          id: 'aff-2',
          name: 'BETA',
          initials: 'BE',
          stats: '1 conversions',
          commission: '+$5.00',
        });
      }
    });

    it('returns { ok: false } when D1 query fails', async () => {
      sqlite.exec('DROP TABLE commission_ledger;');

      const res = await fetchTopAffiliates('ws-a', 5);

      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toBe('Failed to load affiliate data');
      }
    });
  });
});
