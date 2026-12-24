/**
 * Unit Tests for Sprint 3 Recurring SaaS Postbacks, Proof Card Extractor,
 * and Curated SaaS Directory.
 *
 * Covers:
 * - Dub, FirstPromoter, Tolt postback parsing + PartnerStack/Rewardful renewal mapping
 * - Timing-safe HMAC-SHA256 verification (hex, base64, sha256= prefix, rejection)
 * - 2 consecutive monthly renewals accumulating LTV with distinct externalTxnIds
 * - Exact invoice replay idempotency
 * - SSRF-guarded SaaS Proof Card extractor & HTML chrome stripping (<8KB)
 * - Curated SaaS directory metadata & filter helpers
 *
 * @module land/affiliates/postbacks/__tests__/saas-recurring-postbacks.test
 */

import { describe, it, expect, vi } from 'vitest';
import {
  parseDubPayload,
  parseFirstPromoterPayload,
  parseSaasCryptoPostback,
  parseToltPayload,
} from '../saas-crypto-postback-parser';
import {
  processSaasCryptoPostback,
  verifyPostbackSignature,
} from '../saas-crypto-postback-service';
import { computeHmacSha256Hex } from '@/land/postback/hmac-verifier';
import {
  extractSaasProofCard,
  extractSaasProofCardFromHtml,
} from '@/land/factory/url-to-revenue/saas-proof-card-extractor';
import {
  CURATED_SAAS_DIRECTORY,
  filterCuratedSaasDirectory,
  getCuratedSaasProgramById,
} from '@/tree/affiliate/offers/curated-saas-directory';

interface StoredCommissionRow {
  id: string;
  tenant_id: string;
  network: string;
  external_tx_id: string;
  status: string;
  commission_cents: number;
}

function createInMemoryPostbackD1(): {
  db: D1Database;
  commissions: StoredCommissionRow[];
  postbackEvents: Set<string>;
} {
  const commissions: StoredCommissionRow[] = [];
  const postbackEvents = new Set<string>();

  const db = {
    prepare(sql: string) {
      let bound: unknown[] = [];
      return {
        bind(...args: unknown[]) {
          bound = args;
          return this;
        },
        async first<T>() {
          if (sql.includes('FROM opc_postback_events')) {
            const key = `${String(bound[0])}:${String(bound[1])}`;
            return (postbackEvents.has(key) ? { event_id: String(bound[1]) } : null) as T;
          }
          return null as T;
        },
        async run() {
          if (sql.includes('INSERT INTO workspace_external_commissions')) {
            const [id, tenantId, _campaignId, network, _niche, externalTxId, _subId, _eventType, status, _gross, commissionCents] = bound;
            const duplicate = commissions.some(
              (r) =>
                r.tenant_id === tenantId &&
                r.network === network &&
                r.external_tx_id === externalTxId &&
                r.status === status,
            );
            if (duplicate) {
              return { success: true, meta: { changes: 0 } };
            }
            commissions.push({
              id: String(id),
              tenant_id: String(tenantId),
              network: String(network),
              external_tx_id: String(externalTxId),
              status: String(status),
              commission_cents: Number(commissionCents),
            });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('INSERT INTO opc_postback_events')) {
            const key = `${String(bound[0])}:${String(bound[1])}`;
            postbackEvents.add(key);
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
    },
  } as unknown as D1Database;

  return { db, commissions, postbackEvents };
}

describe('Recurring SaaS Postbacks (dub, firstpromoter, tolt)', () => {
  it('parses Dub Partners renewal payload with distinct invoice ID', () => {
    const payload = {
      event: 'commission.created',
      data: {
        id: 'sub_dub_01',
        invoiceId: 'inv_2026_01',
        billing_reason: 'subscription_cycle',
        partner: { id: 'prt_123' },
        click: { id: 'abcd1234' },
        programId: 'prog_saas',
        earnings: 3000,
        sale: { amount: 10000 },
        currency: 'usd',
        status: 'approved',
      },
    };
    const parsed = parseDubPayload(payload, 1735689600000);
    expect(parsed.network).toBe('dub');
    expect(parsed.externalTxnId).toBe('sub_dub_01:inv_2026_01');
    expect(parsed.eventId).toBe('dub_sub_dub_01:inv_2026_01_approved');
    expect(parsed.affiliateId).toBe('prt_123');
    expect(parsed.subId).toBe('abcd1234');
    expect(parsed.campaignId).toBe('prog_saas');
    expect(parsed.commissionCents).toBe(3000);
    expect(parsed.grossAmountCents).toBe(10000);
    expect(parsed.eventType).toBe('renewal');
    expect(parsed.isRecurring).toBe(true);
  });

  it('parses FirstPromoter renewal payload', () => {
    const payload = {
      event: 'sale.created',
      data: {
        sale_id: 'fp_sale_9',
        invoice_id: 'in_fp_m2',
        is_renewal: true,
        promoter_id: 'prom_77',
        sub_id: 'link9988',
        amount_cents: 4500,
        sale_amount_cents: 15000,
        currency: 'USD',
        status: 'approved',
      },
    };
    const parsed = parseFirstPromoterPayload(payload, 1735689600000);
    expect(parsed.network).toBe('firstpromoter');
    expect(parsed.externalTxnId).toBe('fp_sale_9:in_fp_m2');
    expect(parsed.affiliateId).toBe('prom_77');
    expect(parsed.subId).toBe('link9988');
    expect(parsed.commissionCents).toBe(4500);
    expect(parsed.grossAmountCents).toBe(15000);
    expect(parsed.eventType).toBe('renewal');
  });

  it('parses Tolt renewal payload via parseSaasCryptoPostback', () => {
    const payload = {
      event: 'invoice.paid',
      data: {
        commission_id: 'tolt_comm_1',
        invoice_id: 'in_stripe_001',
        partner_id: 'tolt_p_5',
        click_id: 'clk55667',
        commission_cents: 2500,
        gross_amount_cents: 10000,
        currency: 'usd',
        status: 'approved',
      },
    };
    const parsed = parseSaasCryptoPostback('tolt', payload, 1735689600000);
    expect(parsed.network).toBe('tolt');
    expect(parsed.externalTxnId).toBe('tolt_comm_1:in_stripe_001');
    expect(parsed.affiliateId).toBe('tolt_p_5');
    expect(parsed.subId).toBe('clk55667');
    expect(parsed.commissionCents).toBe(2500);
    expect(parsed.eventType).toBe('renewal');
    expect(parseToltPayload(payload, 1735689600000).eventId).toBe(parsed.eventId);
  });

  it('maps PartnerStack and Rewardful renewal payloads to renewal eventType', () => {
    const ps = parseSaasCryptoPostback('partnerstack', {
      id: 'ps_sub_1',
      invoice_id: 'ps_inv_m2',
      event: 'renewal',
      reward_amount_cents: 2000,
      status: 'approved',
    });
    expect(ps.eventType).toBe('renewal');
    expect(ps.externalTxnId).toBe('ps_sub_1:ps_inv_m2');

    const rw = parseSaasCryptoPostback('rewardful', {
      event: 'invoice.paid',
      conversion: { id: 'rw_conv_1', invoice_id: 'rw_inv_m2' },
      commission: { amount_cents: 1800, state: 'approved' },
    });
    expect(rw.eventType).toBe('renewal');
    expect(rw.externalTxnId).toBe('rw_conv_1:rw_inv_m2');
  });

  it('verifies timing-safe HMAC-SHA256 for dub, firstpromoter, and tolt', async () => {
    const secret = 'whsec_test_secret_12345';
    const body = JSON.stringify({ event: 'commission.created', id: 'c_1' });
    const hexSig = await computeHmacSha256Hex(secret, body);

    for (const net of ['dub', 'firstpromoter', 'tolt'] as const) {
      expect(await verifyPostbackSignature(net, secret, body, hexSig)).toBe(true);
      expect(await verifyPostbackSignature(net, secret, body, `sha256=${hexSig}`)).toBe(true);
      expect(await verifyPostbackSignature(net, secret, body, 'deadbeef')).toBe(false);
    }
  });

  it('accumulates Month 1 + Month 2 renewal LTV without colliding, while exact replay is idempotent', async () => {
    const { db, commissions } = createInMemoryPostbackD1();
    const secret = 'whsec_dub_recurring';

    const month1Body = JSON.stringify({
      event: 'invoice.paid',
      data: {
        id: 'sub_customer_42',
        invoiceId: 'inv_2026_01',
        partner: { id: 'kol_alex' },
        click: { id: 'trk00001' },
        earnings: 3000,
        status: 'approved',
      },
    });
    const month2Body = JSON.stringify({
      event: 'invoice.paid',
      data: {
        id: 'sub_customer_42',
        invoiceId: 'inv_2026_02',
        partner: { id: 'kol_alex' },
        click: { id: 'trk00001' },
        earnings: 3000,
        status: 'approved',
      },
    });

    const sig1 = await computeHmacSha256Hex(secret, month1Body);
    const sig2 = await computeHmacSha256Hex(secret, month2Body);

    const r1 = await processSaasCryptoPostback({
      db,
      tenantId: 'tenant_1',
      network: 'dub',
      rawBody: month1Body,
      signature: sig1,
      secret,
    });
    const r2 = await processSaasCryptoPostback({
      db,
      tenantId: 'tenant_1',
      network: 'dub',
      rawBody: month2Body,
      signature: sig2,
      secret,
    });
    // Exact replay of Month 1 invoice
    const replay1 = await processSaasCryptoPostback({
      db,
      tenantId: 'tenant_1',
      network: 'dub',
      rawBody: month1Body,
      signature: sig1,
      secret,
    });

    expect(r1.success).toBe(true);
    expect(r1.isIdempotentDuplicate).toBe(false);
    expect(r2.success).toBe(true);
    expect(r2.isIdempotentDuplicate).toBe(false);
    expect(r1.ledgerRowId).not.toBe(r2.ledgerRowId);
    expect(replay1.success).toBe(true);
    expect(replay1.isIdempotentDuplicate).toBe(true);

    // 2 distinct rows in workspace_external_commissions summing to $60.00 (6000 cents)
    expect(commissions).toHaveLength(2);
    expect(commissions[0].external_tx_id).toBe('sub_customer_42:inv_2026_01');
    expect(commissions[1].external_tx_id).toBe('sub_customer_42:inv_2026_02');
    const totalLtvCents = commissions.reduce((sum, row) => sum + row.commission_cents, 0);
    expect(totalLtvCents).toBe(6000);
  });

  it('disambiguates multi-month renewals via billing_cycle when invoice_id is absent', () => {
    const m1 = parseDubPayload({
      event: 'commission.created',
      data: {
        id: 'sub_no_inv_99',
        billing_cycle: 1,
        earnings: 2500,
        status: 'approved',
      },
    });
    const m2 = parseDubPayload({
      event: 'commission.created',
      data: {
        id: 'sub_no_inv_99',
        billing_cycle: 2,
        earnings: 2500,
        status: 'approved',
      },
    });

    expect(m1.eventType).toBe('commission_approved');
    expect(m2.eventType).toBe('renewal');
    expect(m1.externalTxnId).toBe('sub_no_inv_99:cycle_1');
    expect(m2.externalTxnId).toBe('sub_no_inv_99:cycle_2');
    expect(m1.eventId).not.toBe(m2.eventId);
  });
});

describe('SSRF-Guarded SaaS Proof Card Extractor', () => {
  it('blocks private, loopback, metadata, and non-HTTPS URLs before fetching', async () => {
    const fetchSpy = vi.fn();
    const blockedUrls = [
      'http://example.com',
      'https://127.0.0.1/admin',
      'https://169.254.169.254/latest/meta-data/',
      'https://localhost:3000/internal',
      'https://10.0.0.1/secret',
    ];
    for (const url of blockedUrls) {
      await expect(
        extractSaasProofCard(url, { fetchImpl: fetchSpy as unknown as typeof fetch }),
      ).rejects.toThrow(/SSRF_BLOCKED/);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('strips script/style/nav/footer, extracts pricing + 3 demo steps, and keeps markdown < 8KB', async () => {
    const hugeParagraph = 'Workflow automation telemetry. '.repeat(600);
    const html = `<!doctype html>
      <html>
        <head>
          <title>AcmeFlow AI — Automate SaaS Workflows</title>
          <style>.hidden{display:none;color:red;}</style>
          <script>window.__SECRET__ = "do-not-leak";</script>
        </head>
        <body>
          <nav><a href="/login">Login</a><a href="/docs">NavJunk</a></nav>
          <main>
            <h1>AcmeFlow AI</h1>
            <p>Start with our Free Plan or upgrade at $49/mo for teams.</p>
            <h2>Connect your Stripe webhook in 30 seconds</h2>
            <h2>Preview live MRR attribution across YouTube Shorts</h2>
            <h2>Export automated recurring payout reports</h2>
            <p>${hugeParagraph}</p>
          </main>
          <footer>Copyright AcmeFlow FooterJunk</footer>
        </body>
      </html>`;

    const card = extractSaasProofCardFromHtml('https://acmeflow.example.com/pricing', html);
    expect(card.title).toBe('AcmeFlow AI — Automate SaaS Workflows');
    expect(card.pricingSignals).toContain('Free Plan');
    expect(card.pricingSignals).toContain('$49/mo');
    expect(card.demoActionSteps).toHaveLength(3);
    expect(card.demoActionSteps[0]).toContain('Connect your Stripe webhook');
    expect(card.markdownSnippet).not.toContain('do-not-leak');
    expect(card.markdownSnippet).not.toContain('NavJunk');
    expect(card.markdownSnippet).not.toContain('FooterJunk');
    expect(new TextEncoder().encode(card.markdownSnippet).byteLength).toBeLessThan(8192);
  });
});

describe('Curated SaaS Directory', () => {
  it('contains 15+ global recurring SaaS programs with creator-direct settlement', () => {
    expect(CURATED_SAAS_DIRECTORY.length).toBeGreaterThanOrEqual(15);
    for (const item of CURATED_SAAS_DIRECTORY) {
      expect(item.settlementModel).toBe('creator_direct');
      expect(item.recurringPct).toBeGreaterThan(0);
      expect(item.partnerSignupUrl.startsWith('https://')).toBe(true);
    }
  });

  it('filters by niche, network, minRecurringPct, and search query', () => {
    const dubPrograms = filterCuratedSaasDirectory({ network: 'dub' });
    expect(dubPrograms.length).toBeGreaterThanOrEqual(3);
    expect(dubPrograms.every((p) => p.network === 'dub')).toBe(true);

    const highRecurring = filterCuratedSaasDirectory({ minRecurringPct: 50 });
    expect(highRecurring.length).toBeGreaterThanOrEqual(3);
    expect(highRecurring.every((p) => p.recurringPct >= 50)).toBe(true);

    const aiVideo = filterCuratedSaasDirectory({ niche: 'ai_video', query: 'voice' });
    expect(aiVideo.some((p) => p.id === 'elevenlabs-partnerstack')).toBe(true);

    expect(getCuratedSaasProgramById('dub-partners')?.name).toBe('Dub.co');
  });
});
