/**
 * Cross-Tool Revenue Attribution E2E Tests (Composite sub_id + Tenant-Verified ?cid=)
 *
 * Uses real SQLite D1 built from production migrations (0082, 0538, 0084, 0206,
 * 0482, 0487, 0488), real recordClick, real handlePostbackRoute, real
 * processSaasCryptoPostback, and real fetchConversionRowBySource.
 *
 * @module app/api/postback/[network]/core/__tests__/cross-tool-composite-sub-id-e2e.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { D1Client } from '@/seed/db/d1-client-rpc';
import { parseCompositeSubId } from '@/seed/affiliate/composite-sub-id';

type FakeD1 = ReturnType<typeof createFakeD1>;

const state = vi.hoisted(() => ({
  db: null as unknown as FakeD1,
  secrets: {} as Record<string, Record<string, string>>,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn().mockImplementation(async () => state.db),
  createServerClient: vi
    .fn()
    .mockImplementation(() => new D1Client(state.db as unknown as D1Database)),
}));

vi.mock('@/land/affiliates/credentials', () => ({
  getCredentials: vi.fn().mockImplementation(async (_db: unknown, tenantId: string, network: string) => {
    const secret = state.secrets[tenantId]?.[network];
    if (!secret) return null;
    return { network, webhook_secret: secret, api_secret: secret };
  }),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: { send: vi.fn().mockResolvedValue({ ids: ['evt_1'] }) },
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { recordClick } from '@/land/tracking/link/click-ops';
import { handlePostbackRoute } from '../route-handler';
import { fetchConversionRowBySource } from '@/forest/inngest/functions/conversion-to-ledger-queries';

function readMigration(filename: string): string {
  return readFileSync(resolve(process.cwd(), 'migrations', filename), 'utf8');
}

function hmacHex(secret: string, body: string): string {
  return createHmac('sha256', secret).update(body, 'utf8').digest('hex');
}

describe('Cross-Tool Composite sub_id Attribution E2E', () => {
  const TENANT_A = 'tenant_kol_a';
  const TENANT_B = 'tenant_other_b';
  const LINK_A = 'linkA001';
  const LINK_B = 'linkB001';
  const LINK_OTHER = 'linkX001';
  const DUB_SECRET_A = 'whsec_dub_tenant_a';
  const TIKTOK_SECRET_A = 'whsec_tiktok_tenant_a';

  beforeEach(async () => {
    vi.clearAllMocks();
    state.db = createFakeD1([
      readMigration('0082-edge-tracking.sql'),
      readMigration('0538_tracking_clicks_source_campaign_id.sql'),
      readMigration('0084-affiliate-network-credentials.sql'),
      readMigration('0206_commission_events.sql'),
      readMigration('0482_opc_affiliate_execution_truth.sql'),
      readMigration('0487_postback_receipt_idempotency.sql'),
      readMigration('0488_extend_credential_networks_postback.sql'),
    ]);

    state.secrets = {
      [TENANT_A]: {
        dub: DUB_SECRET_A,
        tiktok_shop: TIKTOK_SECRET_A,
      },
    };

    // Seed Tenant A's Campaign A link & Campaign B link, plus Tenant B's link
    await state.db
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id, active)
         VALUES (?, ?, ?, ?, 1), (?, ?, ?, ?, 1), (?, ?, ?, ?, 1)`,
      )
      .bind(
        LINK_A,
        TENANT_A,
        'https://tool-a.example.com/signup',
        'campA',
        LINK_B,
        TENANT_A,
        'https://tool-b.example.com/signup?via=alex',
        'campB',
        LINK_OTHER,
        TENANT_B,
        'https://other.example.com/signup',
        'campEvil',
      )
      .run();
  });

  it('attributes Domain B initial + renewal postbacks with composite sub_id to source_campaign_id (campA) and rejects cross-tenant ?cid= spoofing', async () => {
    // 1. Legitimate cross-tool click: Campaign A video drives click to Campaign B tool link
    const clickReq = new Request(`https://aff.mekongmind.com/api/track/${LINK_B}?cid=campA`, {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/126.0', 'cf-connecting-ip': '203.0.113.5' },
    });
    const redirectUrl = await recordClick(LINK_B, clickReq);
    const parsedRedirect = new URL(redirectUrl);
    expect(parsedRedirect.searchParams.get('via')).toBe('alex');
    const compositeSubId = parsedRedirect.searchParams.get('sub_id');
    expect(compositeSubId).toBeTruthy();

    const { linkId, clickId } = parseCompositeSubId(compositeSubId);
    expect(linkId).toBe(LINK_B);
    expect(clickId).toMatch(/^clk_[0-9A-Za-z]{12}$/);

    // 2. Spoofed cross-tenant click (?cid=campEvil owned by Tenant B) must silently drop source_campaign_id
    const spoofReq = new Request(`https://aff.mekongmind.com/api/track/${LINK_B}?cid=campEvil`, {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/126.0' },
    });
    const spoofRedirect = await recordClick(LINK_B, spoofReq);
    const spoofSubId = new URL(spoofRedirect).searchParams.get('sub_id');
    const spoofClickId = parseCompositeSubId(spoofSubId).clickId;
    const spoofRow = await state.db
      .prepare('SELECT source_campaign_id FROM tracking_clicks WHERE id = ?')
      .bind(spoofClickId)
      .first<{ source_campaign_id: string | null }>();
    expect(spoofRow?.source_campaign_id).toBeNull();

    // 3. Domain B (Dub) postback arrives with composite sub_id and campaign_id='campB'
    const dubBodyObj = {
      id: 'comm_dub_1',
      data: {
        id: 'comm_dub_1',
        sub_id: compositeSubId,
        campaign_id: 'campB',
        earnings: 4900,
        sale: { amount: 16333 },
        status: 'approved',
        currency: 'USD',
      },
    };
    const dubRawBody = JSON.stringify(dubBodyObj);
    const dubReq = new NextRequest('https://aff.mekongmind.com/api/postback/dub', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'dub-signature': `sha256=${hmacHex(DUB_SECRET_A, dubRawBody)}`,
      },
      body: dubRawBody,
    });

    const dubRes = await handlePostbackRoute(dubReq, {
      params: Promise.resolve({ network: 'dub' }),
    });
    expect(dubRes.status).toBe(200);

    // Verify workspace_external_commissions row credited campA
    const wecRow = await state.db
      .prepare('SELECT id, campaign_id, sub_id FROM workspace_external_commissions WHERE tenant_id = ? LIMIT 1')
      .bind(TENANT_A)
      .first<{ id: string; campaign_id: string | null; sub_id: string | null }>();
    expect(wecRow?.campaign_id).toBe('campA');
    expect(wecRow?.sub_id).toBe(compositeSubId);

    // Verify ledger query also resolves campA even if a renewal row stored campaign_id='campB'
    await state.db
      .prepare(
        `INSERT INTO workspace_external_commissions
           (id, tenant_id, campaign_id, network, niche, external_tx_id, sub_id, event_type,
            status, gross_amount_cents, commission_cents, platform_fee_cents, currency,
            is_recurring, raw_payload, occurred_at)
         VALUES ('wec_renewal_1', ?, 'campB', 'dub', 'saas_global', 'tx_renew_2', ?, 'renewal',
                 'approved', 16333, 4900, 0, 'USD', 1, '{}', 1765929600000)`,
      )
      .bind(TENANT_A, compositeSubId)
      .run();

    const renewalConv = await fetchConversionRowBySource(
      state.db as unknown as D1Database,
      'workspace_external_commissions',
      'wec_renewal_1',
      TENANT_A,
    );
    expect(renewalConv?.campaign_id).toBe('campA');
    expect(renewalConv?.event_type).toBe('renewal');
  });

  it('parses composite link_id in generic postback and attributes tracking_conversions revenue to source_campaign_id (campA)', async () => {
    const clickReq = new Request(`https://aff.mekongmind.com/api/track/${LINK_B}?cid=campA`, {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/126.0' },
    });
    const redirectUrl = await recordClick(LINK_B, clickReq);
    const compositeSubId = new URL(redirectUrl).searchParams.get('sub_id')!;

    const bodyObj = {
      link_id: compositeSubId,
      external_id: 'tt_order_999',
      amount_usd: 120,
      commission_usd: 36,
      status: 'approved',
    };
    const rawBody = JSON.stringify(bodyObj);
    const req = new NextRequest('https://aff.mekongmind.com/api/postback/tiktok_shop', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-tiktok-signature': hmacHex(TIKTOK_SECRET_A, rawBody),
      },
      body: rawBody,
    });

    const res = await handlePostbackRoute(req, {
      params: Promise.resolve({ network: 'tiktok_shop' }),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; conversionId: string };
    expect(json.ok).toBe(true);
    expect(json.conversionId).toBeTruthy();

    // Base link_id stored in tracking_conversions (FK-safe), click_id preserved in raw_payload
    const convDbRow = await state.db
      .prepare('SELECT link_id, raw_payload FROM tracking_conversions WHERE id = ?')
      .bind(json.conversionId)
      .first<{ link_id: string; raw_payload: string }>();
    expect(convDbRow?.link_id).toBe(LINK_B);
    expect(JSON.parse(convDbRow!.raw_payload).click_id).toBe(parseCompositeSubId(compositeSubId).clickId);

    // Ledger query resolves campA instead of tracking_links.campaign_id (campB)
    const ledgerConv = await fetchConversionRowBySource(
      state.db as unknown as D1Database,
      'tracking_conversions',
      json.conversionId,
      TENANT_A,
    );
    expect(ledgerConv?.campaign_id).toBe('campA');
    expect(ledgerConv?.commission_usd).toBe(36);
  });
});
