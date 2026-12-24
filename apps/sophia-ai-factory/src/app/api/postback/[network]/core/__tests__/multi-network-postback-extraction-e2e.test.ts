/**
 * Multi-Network S2S Postback Extraction & 404 Trap Guard E2E Tests
 *
 * Verifies tenant resolution & cross-tool source_campaign_id attribution WITHOUT
 * `?tenant_id=` across PartnerStack, Rewardful, Dub, FirstPromoter, and Tolt,
 * plus the 404 trap guard for non-linkId vendor fields like FirstPromoter `ref_id`.
 *
 * @module app/api/postback/[network]/core/__tests__/multi-network-postback-extraction-e2e.test
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { D1Client } from '@/seed/db/d1-client-rpc';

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

function readMigration(filename: string): string {
  return readFileSync(resolve(process.cwd(), 'migrations', filename), 'utf8');
}

function hmacHex(secret: string, body: string): string {
  return createHmac('sha256', secret).update(body, 'utf8').digest('hex');
}

describe('Multi-Network S2S Postback Extraction & 404 Guard E2E', () => {
  const TENANT_A = 'tenant_kol_a';
  const LINK_A = 'linkA001';
  const LINK_B = 'linkB001';
  const SECRET = 'whsec_shared_multi_net_test';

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
        partnerstack: SECRET,
        rewardful: SECRET,
        dub: SECRET,
        firstpromoter: SECRET,
        tolt: SECRET,
      },
    };

    await state.db
      .prepare(
        `INSERT INTO tracking_links (id, tenant_id, destination_url, campaign_id, active)
         VALUES (?, ?, ?, ?, 1), (?, ?, ?, ?, 1)`,
      )
      .bind(
        LINK_A,
        TENANT_A,
        'https://tool-a.example.com/signup',
        'campA',
        LINK_B,
        TENANT_A,
        'https://tool-b.example.com/signup?fpr=alex99',
        'campB',
      )
      .run();
  });

  async function mintCrossToolCompositeSubId(): Promise<string> {
    const clickReq = new Request(`https://aff.mekongmind.com/api/track/${LINK_B}?cid=campA`, {
      headers: { 'user-agent': 'Mozilla/5.0 Chrome/126.0' },
    });
    const redirectUrl = await recordClick(LINK_B, clickReq);
    const parsed = new URL(redirectUrl);
    return parsed.searchParams.get('sub_id')!;
  }

  async function postSigned(
    network: string,
    sigHeaderName: string,
    payload: Record<string, unknown>,
    query = '',
  ): Promise<Response> {
    const rawBody = JSON.stringify(payload);
    const req = new NextRequest(`https://aff.mekongmind.com/api/postback/${network}${query}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        [sigHeaderName]: hmacHex(SECRET, rawBody),
      },
      body: rawBody,
    });
    return handlePostbackRoute(req, { params: Promise.resolve({ network }) });
  }

  it('resolves tenant and attributes source_campaign_id without ?tenant_id= for PartnerStack, Rewardful, Dub, FirstPromoter, and Tolt', async () => {
    const compositeSubId = await mintCrossToolCompositeSubId();

    const cases: Array<{
      label: string;
      network: string;
      sigHeader: string;
      payload: Record<string, unknown>;
      expectedTxId: string;
    }> = [
      {
        label: 'PartnerStack subId',
        network: 'partnerstack',
        sigHeader: 'pstack-signature',
        payload: {
          id: 'ps_tx_1',
          subId: compositeSubId,
          campaign_key: 'campB',
          reward_amount_cents: 3000,
          currency: 'USD',
        },
        expectedTxId: 'ps_tx_1',
      },
      {
        label: 'Rewardful conversion.sub_id',
        network: 'rewardful',
        sigHeader: 'x-rewardful-signature',
        payload: {
          conversion: { id: 'rw_tx_1', sub_id: compositeSubId, campaign_id: 'campB' },
          commission: { amount_cents: 2500, currency: 'USD', state: 'approved' },
          affiliate: { token: 'rw_aff' },
        },
        expectedTxId: 'rw_tx_1',
      },
      {
        label: 'Dub data.clickId',
        network: 'dub',
        sigHeader: 'dub-signature',
        payload: {
          data: {
            id: 'dub_tx_1',
            clickId: compositeSubId,
            campaign_id: 'campB',
            earnings: 4000,
            status: 'approved',
          },
        },
        expectedTxId: 'dub_tx_1',
      },
      {
        label: 'Dub data.click.id',
        network: 'dub',
        sigHeader: 'dub-signature',
        payload: {
          data: {
            id: 'dub_tx_2',
            click: { id: compositeSubId },
            campaign_id: 'campB',
            earnings: 4100,
            status: 'approved',
          },
        },
        expectedTxId: 'dub_tx_2',
      },
      {
        label: 'FirstPromoter data.tid with non-linkId ref_id',
        network: 'firstpromoter',
        sigHeader: 'x-firstpromoter-signature',
        payload: {
          data: {
            id: 'fp_tx_1',
            ref_id: 'prom_999',
            tid: compositeSubId,
            campaign_id: 'campB',
            commission_cents: 3500,
            status: 'approved',
          },
        },
        expectedTxId: 'fp_tx_1',
      },
      {
        label: 'FirstPromoter data.fp_sid with non-linkId ref_id',
        network: 'firstpromoter',
        sigHeader: 'x-firstpromoter-signature',
        payload: {
          data: {
            id: 'fp_tx_2',
            ref_id: 'prom_999',
            fp_sid: compositeSubId,
            campaign_id: 'campB',
            commission_cents: 3600,
            status: 'approved',
          },
        },
        expectedTxId: 'fp_tx_2',
      },
      {
        label: 'Tolt data.ref_id',
        network: 'tolt',
        sigHeader: 'x-tolt-signature',
        payload: {
          data: {
            id: 'tolt_tx_1',
            ref_id: compositeSubId,
            campaign_id: 'campB',
            commission_cents: 2900,
            status: 'approved',
          },
        },
        expectedTxId: 'tolt_tx_1',
      },
    ];

    for (const tc of cases) {
      const res = await postSigned(tc.network, tc.sigHeader, tc.payload);
      expect(res.status, tc.label).toBe(200);

      const row = await state.db
        .prepare(
          `SELECT campaign_id, sub_id FROM workspace_external_commissions
           WHERE tenant_id = ? AND external_tx_id = ? LIMIT 1`,
        )
        .bind(TENANT_A, tc.expectedTxId)
        .first<{ campaign_id: string | null; sub_id: string | null }>();
      expect(row?.campaign_id, tc.label).toBe('campA');
      expect(row?.sub_id, tc.label).toBe(compositeSubId);
    }
  });

  it('skips non-linkId FirstPromoter data.ref_id and falls back to explicitTenantId instead of returning false 404', async () => {
    const payload = {
      data: {
        id: 'fp_tx_fallback',
        ref_id: 'prom_999',
        commission_cents: 5000,
        status: 'approved',
      },
    };

    const res = await postSigned(
      'firstpromoter',
      'x-firstpromoter-signature',
      payload,
      `?tenant_id=${TENANT_A}`,
    );
    expect(res.status).toBe(200);

    const row = await state.db
      .prepare(
        `SELECT tenant_id, commission_cents FROM workspace_external_commissions
         WHERE tenant_id = ? AND external_tx_id = 'fp_tx_fallback' LIMIT 1`,
      )
      .bind(TENANT_A)
      .first<{ tenant_id: string; commission_cents: number }>();
    expect(row?.tenant_id).toBe(TENANT_A);
    expect(row?.commission_cents).toBe(5000);
  });

  it('returns 422 (not 404) when FirstPromoter data.ref_id is non-linkId and no explicitTenantId is given', async () => {
    const res = await postSigned('firstpromoter', 'x-firstpromoter-signature', {
      data: {
        id: 'fp_tx_no_tenant',
        ref_id: 'prom_999',
        commission_cents: 5000,
        status: 'approved',
      },
    });
    expect(res.status).toBe(422);
  });
});
