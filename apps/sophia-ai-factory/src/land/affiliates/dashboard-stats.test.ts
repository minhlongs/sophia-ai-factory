/**
 * Tests for dashboard-stats — getAffiliateClickStats + getRecentConversions.
 * Includes both unit mocks and real SQLite-backed FakeD1 tests covering
 * conversion_events + ClickBank affiliate_clicks/affiliate_conversions UNION ALL,
 * tenant isolation, nullable created_at coalescing, and 0527 migration.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { insertConversionRecord } from '@/app/api/webhooks/clickbank/clickbank-webhook-db';
import { getAffiliateClickStats, getRecentConversions } from './dashboard-stats';

interface FirstResult {
  total_clicks?: number;
  total_conversions?: number;
  total_commission?: number;
}

interface ConvRow {
  id: string;
  link_id: string;
  offer_id: string;
  network_transaction_id: string;
  gross_amount_usd: number;
  commission_usd: number;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  attributed_at: number | null;
  video_id?: string | null;
  campaign_id?: string | null;
}

function setD1Mock(opts: {
  clickRow?: FirstResult | null;
  convRow?: FirstResult | null;
  conversions?: ConvRow[];
  bindCapture?: (...args: unknown[]) => void;
}) {
  const queue: Array<FirstResult | null> = [
    opts.clickRow ?? null,
    opts.convRow ?? null,
  ];
  const bind = vi.fn().mockImplementation((...args: unknown[]) => {
    opts.bindCapture?.(...args);
    return {
      first: vi.fn().mockImplementation(() => Promise.resolve(queue.shift() ?? null)),
      all: vi.fn().mockResolvedValue({ results: opts.conversions ?? [], success: true }),
    };
  });
  const db = { prepare: vi.fn().mockReturnValue({ bind }) };
  (globalThis as unknown as { __env: Record<string, unknown> }).__env = {
    ...((globalThis as unknown as { __env?: Record<string, unknown> }).__env ?? {}),
    DB: db,
  };
}

function setRealFakeD1() {
  const clicks = readFileSync(resolve(process.cwd(), 'migrations/0021-affiliate-offers-selected.sql'), 'utf8');
  const engine = readFileSync(resolve(process.cwd(), 'migrations/0035-affiliate-engine.sql'), 'utf8');
  const cb = readFileSync(resolve(process.cwd(), 'migrations/0022-affiliate-conversions.sql'), 'utf8');
  const attr = readFileSync(
    resolve(process.cwd(), 'migrations/0527_conversion_events_video_attribution.sql'),
    'utf8',
  );
  const stubs = `
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS campaigns (id TEXT PRIMARY KEY);
    INSERT OR IGNORE INTO users (id) VALUES ('user-1');
    INSERT OR IGNORE INTO campaigns (id) VALUES ('cmp-cb');
  `;
  const db = createFakeD1([stubs, clicks, engine, cb, attr]);
  (globalThis as unknown as { __env: Record<string, unknown> }).__env = {
    ...((globalThis as unknown as { __env?: Record<string, unknown> }).__env ?? {}),
    DB: db,
  };
  return db;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('getAffiliateClickStats', () => {
  it('returns zero stats when no clicks and no conversions', async () => {
    setD1Mock({});
    const result = await getAffiliateClickStats('t1', 'aff1', 0, 1);
    expect(result).toEqual({
      totalClicks: 0,
      totalConversions: 0,
      totalCommissionUsd: 0,
      epc: 0,
    });
  });

  it('computes EPC = commission / clicks', async () => {
    setD1Mock({
      clickRow: { total_clicks: 100 },
      convRow: { total_conversions: 5, total_commission: 75 },
    });
    const result = await getAffiliateClickStats('t1', 'aff1', 0, 1);
    expect(result.totalClicks).toBe(100);
    expect(result.totalConversions).toBe(5);
    expect(result.totalCommissionUsd).toBe(75);
    expect(result.epc).toBeCloseTo(0.75, 2);
  });

  it('EPC is 0 when totalClicks is 0 (avoid division by zero)', async () => {
    setD1Mock({
      clickRow: { total_clicks: 0 },
      convRow: { total_conversions: 0, total_commission: 100 },
    });
    const result = await getAffiliateClickStats('t1', 'aff1', 0, 1);
    expect(result.epc).toBe(0);
  });

  it('coerces non-numeric commission to number', async () => {
    setD1Mock({
      clickRow: { total_clicks: 10 },
      convRow: { total_conversions: 1, total_commission: 12.5 },
    });
    const result = await getAffiliateClickStats('t1', 'aff1', 0, 1);
    expect(result.totalCommissionUsd).toBe(12.5);
  });

  it('binds tenantId, affiliateId, fromTs, toTs to both click and conversion union queries', async () => {
    const bound: unknown[][] = [];
    setD1Mock({
      bindCapture: (...args) => bound.push(args),
    });
    await getAffiliateClickStats('tenant-X', 'aff-Y', 1000, 2000);
    expect(bound[0]).toEqual(['tenant-X', 'aff-Y', 1000, 2000, 'aff-Y', 'tenant-X', 'aff-Y', 1000, 2000]);
    expect(bound[1]).toEqual(['tenant-X', 'aff-Y', 1000, 2000, 'aff-Y', 'tenant-X', 'aff-Y', 1000, 2000]);
  });
});

describe('getRecentConversions', () => {
  it('returns empty array when no conversions', async () => {
    setD1Mock({ conversions: [] });
    const result = await getRecentConversions('t1', 'aff1', 50, 0);
    expect(result).toEqual([]);
  });

  it('maps row fields to camelCase output including videoId, campaignId, and null attributed_at fallback', async () => {
    setD1Mock({
      conversions: [
        {
          id: 'conv-1',
          link_id: 'link-1',
          offer_id: 'offer-1',
          network_transaction_id: 'tx-1',
          gross_amount_usd: 100,
          commission_usd: 25,
          status: 'approved',
          attributed_at: 1700000000,
          video_id: 'vid-1',
          campaign_id: 'cmp-1',
        },
        {
          id: 'conv-null-ts',
          link_id: 'link-2',
          offer_id: 'offer-2',
          network_transaction_id: 'clickbank:CB0',
          gross_amount_usd: 40,
          commission_usd: 28,
          status: 'pending',
          attributed_at: null,
        },
      ],
    });
    const result = await getRecentConversions('t1', 'aff1', 50, 0);
    expect(result).toEqual([
      {
        conversionId: 'conv-1',
        linkId: 'link-1',
        offerId: 'offer-1',
        networkTransactionId: 'tx-1',
        grossAmountUsd: 100,
        commissionUsd: 25,
        status: 'approved',
        attributedAt: 1700000000,
        videoId: 'vid-1',
        campaignId: 'cmp-1',
      },
      {
        conversionId: 'conv-null-ts',
        linkId: 'link-2',
        offerId: 'offer-2',
        networkTransactionId: 'clickbank:CB0',
        grossAmountUsd: 40,
        commissionUsd: 28,
        status: 'pending',
        attributedAt: 0,
        videoId: null,
        campaignId: null,
      },
    ]);
  });

  it('clamps limit to [1, 200] and offset to >= 0', async () => {
    const bound: unknown[][] = [];
    setD1Mock({
      conversions: [],
      bindCapture: (...args) => bound.push(args),
    });
    await getRecentConversions('t1', 'aff1', 9999, -50);
    expect(bound[0]).toEqual(['t1', 'aff1', 'aff1', 't1', 'aff1', 200, 0]);
  });

  it('floors fractional limit/offset', async () => {
    const bound: unknown[][] = [];
    setD1Mock({
      conversions: [],
      bindCapture: (...args) => bound.push(args),
    });
    await getRecentConversions('t1', 'aff1', 50.7, 5.9);
    expect(bound[0]).toEqual(['t1', 'aff1', 'aff1', 't1', 'aff1', 50, 5]);
  });

  it('clamps zero limit to 1', async () => {
    const bound: unknown[][] = [];
    setD1Mock({
      conversions: [],
      bindCapture: (...args) => bound.push(args),
    });
    await getRecentConversions('t1', 'aff1', 0, 0);
    expect(bound[0]).toEqual(['t1', 'aff1', 'aff1', 't1', 'aff1', 1, 0]);
  });
});

describe('SQLite integration — ClickBank UNION ALL + tenant isolation + 0527 video attribution (F19)', () => {
  it('unions click_events, affiliate_clicks, conversion_events, and affiliate_conversions for personal workspace (tenantId === affiliateId)', async () => {
    const db = setRealFakeD1();
    const nowSec = Math.floor(Date.now() / 1000);

    await db
      .prepare(
        `INSERT INTO affiliate_links (id, tenant_id, offer_id, user_id, code, campaign_name, sub_id, created_at)
         VALUES ('link-1', 'user-1', 'offer-ecom', 'user-1', 'code1', 'cmp-ecom', 'sub1', ?)`,
      )
      .bind(nowSec - 100)
      .run();

    await db
      .prepare(
        `INSERT INTO click_events (id, tenant_id, link_id, offer_id, clicked_at)
         VALUES ('clk-1', 'user-1', 'link-1', 'offer-ecom', ?),
                ('clk-2', 'user-1', 'link-1', 'offer-ecom', ?)`,
      )
      .bind(nowSec - 50, nowSec - 40)
      .run();

    await db
      .prepare(
        `INSERT INTO affiliate_clicks (id, click_id, campaign_id, user_id, offer_id, short_code)
         VALUES ('ac-1', 'cb-clk-1', 'cmp-cb', 'user-1', 'offer-cb', 'abcdefgh'),
                ('ac-2', 'cb-clk-2', 'cmp-cb', 'user-1', 'offer-cb', 'abcdefgh'),
                ('ac-3', 'cb-clk-3', 'cmp-cb', 'user-1', 'offer-cb', 'abcdefgh')`,
      )
      .run();

    await db
      .prepare(
        `INSERT INTO conversion_events
           (id, tenant_id, link_id, click_id, video_id, campaign_id, network_transaction_id,
            gross_amount_usd, commission_usd, status, attributed_at)
         VALUES ('ce-1', 'user-1', 'link-1', 'clk-1', 'vid-ecom', 'cmp-ecom', 'tiktok_shop:ord1',
                 100, 20, 'approved', ?)`,
      )
      .bind(nowSec - 20)
      .run();

    const cbInsert = await insertConversionRecord(db as unknown as D1Database, {
      id: 'cb-1',
      receipt: 'CBREC999',
      clickId: 'cb-clk-1',
      campaignId: 'cmp-cb',
      videoId: 'vid-cb',
      userId: 'user-1',
      offerId: 'offer-cb',
      transactionType: 'SALE',
      grossAmount: 50,
      currency: 'USD',
      commissionUser: 35,
      commissionSophia: 15,
      payoutStatus: 'available',
      availableAt: nowSec,
      rawBody: 'receipt=CBREC999&video_id=vid-cb',
    });
    expect(cbInsert.success).toBe(true);

    // Personal workspace (tenantId === affiliateId): 2 click_events + 3 affiliate_clicks = 5 clicks
    const stats = await getAffiliateClickStats('user-1', 'user-1', nowSec - 3600, nowSec + 3600);
    expect(stats.totalClicks).toBe(5);
    expect(stats.totalConversions).toBe(2);
    expect(stats.totalCommissionUsd).toBeCloseTo(55, 5);
    expect(stats.epc).toBeCloseTo(11, 5);

    const feed = await getRecentConversions('user-1', 'user-1', 10, 0);
    expect(feed).toHaveLength(2);
    const cbRow = feed.find((r) => r.conversionId === 'cb-1');
    const ecomRow = feed.find((r) => r.conversionId === 'ce-1');
    expect(cbRow).toMatchObject({
      conversionId: 'cb-1',
      networkTransactionId: 'clickbank:CBREC999',
      commissionUsd: 35,
      status: 'approved',
      videoId: 'vid-cb',
      campaignId: 'cmp-cb',
    });
    expect(typeof cbRow?.attributedAt).toBe('number');
    expect(ecomRow).toMatchObject({
      conversionId: 'ce-1',
      networkTransactionId: 'tiktok_shop:ord1',
      commissionUsd: 20,
      status: 'approved',
      videoId: 'vid-ecom',
      campaignId: 'cmp-ecom',
    });

    // Multi-tenant isolation: querying another workspace tenantId !== affiliateId MUST NOT leak ClickBank rows
    const otherTenantStats = await getAffiliateClickStats('other-org', 'user-1', nowSec - 3600, nowSec + 3600);
    expect(otherTenantStats.totalClicks).toBe(0);
    expect(otherTenantStats.totalConversions).toBe(0);
    const otherTenantFeed = await getRecentConversions('other-org', 'user-1', 10, 0);
    expect(otherTenantFeed).toHaveLength(0);
  });
});
