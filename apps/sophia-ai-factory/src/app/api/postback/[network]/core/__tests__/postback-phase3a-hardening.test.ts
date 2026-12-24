/**
 * Phase 3A Regression Suite — Postback Signature, Replay, Tenant Isolation & Closed-Loop Attribution
 *
 * Uses real SQLite-backed fake D1 seeded from canonical migrations to verify:
 * 1. Forged / non-hex signatures fail closed (401)
 * 2. Malformed non-object JSON and negative amounts fail closed (400 / 422)
 * 3. Duplicate S2S postback replays are idempotent (single DB row)
 * 4. Parsers produce safe integer cents and deterministic replay IDs
 * 5. Closed-loop attribution enforces active partner status, tenant isolation,
 *    integer cents, and suppresses duplicate Inngest emissions on replay
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import {
  computeHmacSha256Hex,
  verifyHmacSha256Hex,
  verifyHmacSha256Base64,
} from '@/land/postback/hmac-verifier';
import { parseBinance, parseBybit } from '@/land/affiliates/postbacks/crypto-exchange-postback-parser';
import { parseSaasCryptoPostback } from '@/land/affiliates/postbacks/saas-crypto-postback-parser';
import {
  parseTikTokShopWebhook,
  parseShopeeWebhook,
} from '@/land/affiliates/postbacks/ecommerce-postback-parser';
import { reconcileEcommerceBatch } from '@/land/affiliates/reconciliation/ecommerce-reconciliation-engine';

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));

vi.mock('@/land/affiliates/credentials', () => ({
  getCredentials: vi.fn(),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ ids: ['evt_1'] }),
  },
}));

import { getD1 } from '@/seed/db/client';
import { getCredentials } from '@/land/affiliates/credentials';
import { inngest } from '@/seed/inngest/client';
import { handlePostbackRoute } from '../route-handler';
import { processClosedLoopConversion } from '@/land/affiliates/closed-loop-attribution-engine';

const SECRET_A = 'phase3a_tenant_a_hmac_secret_key';

function createPostbackD1() {
  const tracking = readFileSync(resolve(process.cwd(), 'migrations/0082-edge-tracking.sql'), 'utf8');
  const dedup = readFileSync(
    resolve(process.cwd(), 'migrations/0487_postback_receipt_idempotency.sql'),
    'utf8',
  );
  const partners = readFileSync(
    resolve(process.cwd(), 'migrations/0282_affiliate_partner_program.sql'),
    'utf8',
  );
  const tenantCol = readFileSync(
    resolve(process.cwd(), 'migrations/0501_affiliate_partners_tenant_isolation.sql'),
    'utf8',
  );
  const referralsAndCommissions = `
    CREATE TABLE IF NOT EXISTS affiliate_referrals (
      id TEXT PRIMARY KEY,
      partner_id TEXT NOT NULL REFERENCES affiliate_partners(id),
      partner_code TEXT NOT NULL,
      referred_user_id TEXT,
      sub_id TEXT,
      attribution_token TEXT UNIQUE,
      click_id TEXT,
      ip_hash TEXT,
      user_agent TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      converted_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS affiliate_commissions (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      event_key TEXT UNIQUE NOT NULL,
      partner_id TEXT NOT NULL,
      payment_provider TEXT NOT NULL,
      payment_id TEXT NOT NULL,
      order_id TEXT,
      customer_user_id TEXT NOT NULL,
      gross_amount_cents INTEGER NOT NULL,
      commission_rate_pct REAL NOT NULL,
      commission_cents INTEGER NOT NULL,
      tier_level TEXT NOT NULL,
      currency TEXT NOT NULL,
      status TEXT NOT NULL,
      hold_days INTEGER NOT NULL,
      payable_at INTEGER NOT NULL,
      version INTEGER NOT NULL,
      metadata_json TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `;
  return createFakeD1([tracking, dedup, partners, tenantCol, referralsAndCommissions]);
}

describe('Phase 3A: HMAC verifier strictness', () => {
  it('rejects empty secret, empty signature, and non-hex second-nibble characters', async () => {
    const payload = '{"link_id":"abcd1234"}';
    const validSig = await computeHmacSha256Hex(SECRET_A, payload);
    expect(await verifyHmacSha256Hex(SECRET_A, payload, validSig)).toBe(true);

    // Empty inputs fail closed
    expect(await verifyHmacSha256Hex('', payload, validSig)).toBe(false);
    expect(await verifyHmacSha256Hex(SECRET_A, payload, '')).toBe(false);
    expect(await verifyHmacSha256Base64('', payload, 'AAAA')).toBe(false);
    expect(await verifyHmacSha256Base64(SECRET_A, payload, '')).toBe(false);

    // Non-hex second nibble (parseInt("1g", 16) === 1 bug regression) must fail closed
    const corruptedHex = '1g' + validSig.slice(2);
    expect(await verifyHmacSha256Hex(SECRET_A, payload, corruptedHex)).toBe(false);
    const plusHex = '+1' + validSig.slice(2);
    expect(await verifyHmacSha256Hex(SECRET_A, payload, plusHex)).toBe(false);
  });
});

describe('Phase 3A: Postback route fail-closed & atomic replay protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCredentials).mockImplementation(async (_db: unknown, tenantId: string) => {
      if (tenantId === 'ws_alpha') return { api_secret: SECRET_A, api_key: SECRET_A } as never;
      return null;
    });
  });

  it.each(['null', '[1,2,3]', '"just-a-string"', '42'])(
    'rejects non-object JSON body (%s) with 400 instead of crashing',
    async (rawBody) => {
      const req = new NextRequest('http://localhost/api/postback/bitget', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: rawBody,
      });
      const res = await handlePostbackRoute(req, {
        params: Promise.resolve({ network: 'bitget' }),
      });
      expect(res.status).toBe(400);
    },
  );

  it('rejects negative amount_usd with 422', async () => {
    const body = { link_id: 'abcd1234', external_id: 'ext_neg_1', amount_usd: -25.5 };
    const req = new NextRequest('http://localhost/api/postback/bitget', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const res = await handlePostbackRoute(req, {
      params: Promise.resolve({ network: 'bitget' }),
    });
    expect(res.status).toBe(422);
  });

  it('deduplicates S2S conversion replays atomically and rejects forged signatures', async () => {
    const fakeDb = createPostbackD1();
    await fakeDb
      .prepare('INSERT INTO tracking_links (id, tenant_id, destination_url) VALUES (?, ?, ?)')
      .bind('link1234', 'ws_alpha', 'https://example.com/offer')
      .run();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);

    const body = { link_id: 'link1234', external_id: 'bg_order_99', amount_usd: 49.99 };
    const rawBody = JSON.stringify(body);
    const validSig = await computeHmacSha256Hex(SECRET_A, rawBody);

    // 1. Forged signature -> 401
    const forgedReq = new NextRequest('http://localhost/api/postback/bitget', {
      method: 'POST',
      headers: { 'x-signature': '00'.repeat(32), 'content-type': 'application/json' },
      body: rawBody,
    });
    const forgedRes = await handlePostbackRoute(forgedReq, {
      params: Promise.resolve({ network: 'bitget' }),
    });
    expect(forgedRes.status).toBe(401);

    // 2. First valid delivery -> 200, duplicate: false
    const firstReq = new NextRequest('http://localhost/api/postback/bitget', {
      method: 'POST',
      headers: { 'x-signature': validSig, 'content-type': 'application/json' },
      body: rawBody,
    });
    const firstRes = await handlePostbackRoute(firstReq, {
      params: Promise.resolve({ network: 'bitget' }),
    });
    expect(firstRes.status).toBe(200);
    const firstJson = (await firstRes.json()) as { ok: boolean; duplicate: boolean };
    expect(firstJson.ok).toBe(true);
    expect(firstJson.duplicate).toBe(false);

    // 3. Exact replay -> 200, duplicate: true, still only 1 row in D1
    const replayReq = new NextRequest('http://localhost/api/postback/bitget', {
      method: 'POST',
      headers: { 'x-signature': validSig, 'content-type': 'application/json' },
      body: rawBody,
    });
    const replayRes = await handlePostbackRoute(replayReq, {
      params: Promise.resolve({ network: 'bitget' }),
    });
    expect(replayRes.status).toBe(200);
    const replayJson = (await replayRes.json()) as { ok: boolean; duplicate: boolean };
    expect(replayJson.duplicate).toBe(true);

    const countRow = await fakeDb
      .prepare('SELECT COUNT(*) AS cnt FROM tracking_conversions WHERE link_id = ?')
      .bind('link1234')
      .first<{ cnt: number }>();
    expect(countRow?.cnt).toBe(1);
  });
});

describe('Phase 3A: Parser integer cents safety & deterministic replay IDs', () => {
  it('preserves NaN for Domain B INVALID_COMMISSION gate and guards e-commerce parsers with deterministic replay IDs', () => {
    const bn = parseBinance({ tradeId: 't1', rebateUsd: 'not-a-number', volume: 'Infinity' }, 1000);
    expect(Number.isNaN(bn.commissionCents)).toBe(true);
    expect(bn.grossAmountCents).toBe(0);

    const bb = parseBybit({ order_id: 'o1', rebate_amount: 'NaN', volume: -10 }, 1000);
    expect(Number.isNaN(bb.commissionCents)).toBe(true);
    expect(bb.grossAmountCents).toBe(0);

    const ps = parseSaasCryptoPostback('partnerstack', { id: 'p1', reward_amount_cents: 'NaN' }, 1000);
    expect(Number.isNaN(ps.commissionCents)).toBe(true);

    const tt1 = parseTikTokShopWebhook({ commission: 'bad', price: -5, creator_id: 'c1' });
    const tt2 = parseTikTokShopWebhook({ commission: 'bad', price: -5, creator_id: 'c1' });
    expect(tt1.commissionCents).toBe(0);
    expect(tt1.itemPriceCents).toBe(0);
    expect(tt1.orderId).toBe(tt2.orderId); // deterministic fallback, not Date.now()

    // Distinct nested TikTok Shop payloads without order_id must NOT collide
    const ttNested1 = parseTikTokShopWebhook({ data: { creator_id: 'c1', estimated_commission: 10 } });
    const ttNested2 = parseTikTokShopWebhook({ data: { creator_id: 'c2', estimated_commission: 999 } });
    expect(ttNested1.orderId).not.toBe(ttNested2.orderId);

    const shp1 = parseShopeeWebhook({ commission: 'NaN', item_price: 'Infinity', partner_id: 'p1' });
    const shp2 = parseShopeeWebhook({ commission: 'NaN', item_price: 'Infinity', partner_id: 'p1' });
    expect(shp1.commissionCents).toBe(0);
    expect(shp1.orderId).toBe(shp2.orderId);
  });

  it('clamps out-of-range holdback percentages in reconcileEcommerceBatch', () => {
    const order = parseTikTokShopWebhook({
      order_id: 'ord_1',
      commission: 10,
      price: 100,
      order_status: 'SETTLED',
    });
    const over = reconcileEcommerceBatch({
      tenantId: 'ws_a',
      orders: [order],
      defaultHoldbackRatePercent: 250,
    });
    expect(over.totalHoldbackCents).toBe(1000);
    expect(over.totalNetPayableCents).toBe(0);

    const under = reconcileEcommerceBatch({
      tenantId: 'ws_a',
      orders: [order],
      defaultHoldbackRatePercent: -50,
    });
    expect(under.totalHoldbackCents).toBe(0);
    expect(under.totalNetPayableCents).toBe(1000);
  });
});

describe('Phase 3A: Closed-loop attribution tenant isolation & replay suppression', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects inactive/under_review partner tokens, cross-tenant attribution, and suppresses duplicate Inngest events', async () => {
    const fakeDb = createPostbackD1();
    vi.mocked(getD1).mockResolvedValue(fakeDb as unknown as D1Database);

    const now = Date.now();
    // Seed active partner in ws_a, under_review partner in ws_a, and active partner in ws_b
    await fakeDb
      .prepare(
        `INSERT INTO affiliate_partners (id, user_id, partner_code, commission_rate_pct, status, pending_payout_cents, tenant_id, created_at, updated_at)
         VALUES ('p_a_active', 'u1', 'CODE_A', 20, 'active', 0, 'ws_a', ?, ?),
                ('p_a_review', 'u2', 'CODE_REV', 20, 'under_review', 0, 'ws_a', ?, ?),
                ('p_b_active', 'u3', 'CODE_B', 20, 'active', 0, 'ws_b', ?, ?)`,
      )
      .bind(now, now, now, now, now, now)
      .run();

    await fakeDb
      .prepare(
        `INSERT INTO affiliate_referrals (id, partner_id, partner_code, attribution_token, status, created_at, updated_at)
         VALUES ('ref_active', 'p_a_active', 'CODE_A', 'TOK_ACTIVE', 'pending', ?, ?),
                ('ref_review', 'p_a_review', 'CODE_REV', 'TOK_REVIEW', 'pending', ?, ?),
                ('ref_other_tenant', 'p_b_active', 'CODE_B', 'TOK_B', 'pending', ?, ?)`,
      )
      .bind(now, now, now, now, now, now)
      .run();

    // 1. Invalid grossAmountCents fails closed
    const badAmt = await processClosedLoopConversion({
      paymentProvider: 'nowpayments',
      paymentId: 'pay_bad_amt',
      customerUserId: 'cust_1',
      grossAmountCents: -100,
      attributionToken: 'TOK_ACTIVE',
      tenantId: 'ws_a',
    });
    expect(badAmt.success).toBe(false);

    // 2. under_review partner token must NOT attribute
    const reviewRes = await processClosedLoopConversion({
      paymentProvider: 'nowpayments',
      paymentId: 'pay_review_1',
      customerUserId: 'cust_1',
      grossAmountCents: 10000,
      attributionToken: 'TOK_REVIEW',
      tenantId: 'ws_a',
    });
    expect(reviewRes.success).toBe(true);
    expect(reviewRes.commissionCents).toBe(0);
    expect(inngest.send).not.toHaveBeenCalled();

    // 3. Cross-tenant token (partner belongs to ws_b, conversion is ws_a) must NOT attribute
    const crossTenantRes = await processClosedLoopConversion({
      paymentProvider: 'nowpayments',
      paymentId: 'pay_cross_1',
      customerUserId: 'cust_1',
      grossAmountCents: 10000,
      attributionToken: 'TOK_B',
      tenantId: 'ws_a',
    });
    expect(crossTenantRes.success).toBe(true);
    expect(crossTenantRes.commissionCents).toBe(0);
    expect(inngest.send).not.toHaveBeenCalled();

    // 4. Legitimate active partner in ws_a records commission and emits Inngest ONCE
    const okRes = await processClosedLoopConversion({
      paymentProvider: 'nowpayments',
      paymentId: 'pay_legit_1',
      customerUserId: 'cust_1',
      grossAmountCents: 10000,
      attributionToken: 'TOK_ACTIVE',
      tenantId: 'ws_a',
    });
    expect(okRes.success).toBe(true);
    expect(okRes.commissionCents).toBe(2000);
    expect(okRes.alreadyRecorded).toBe(false);
    expect(inngest.send).toHaveBeenCalledTimes(1);

    // 5. Replay of same paymentId is idempotent and does NOT re-emit Inngest or double-credit balance
    const replayRes = await processClosedLoopConversion({
      paymentProvider: 'nowpayments',
      paymentId: 'pay_legit_1',
      customerUserId: 'cust_1',
      grossAmountCents: 10000,
      attributionToken: 'TOK_ACTIVE',
      tenantId: 'ws_a',
    });
    expect(replayRes.success).toBe(true);
    expect(replayRes.alreadyRecorded).toBe(true);
    expect(inngest.send).toHaveBeenCalledTimes(1);

    const partnerRow = await fakeDb
      .prepare('SELECT pending_payout_cents FROM affiliate_partners WHERE id = ?')
      .bind('p_a_active')
      .first<{ pending_payout_cents: number }>();
    expect(partnerRow?.pending_payout_cents).toBe(2000);
  });
});
