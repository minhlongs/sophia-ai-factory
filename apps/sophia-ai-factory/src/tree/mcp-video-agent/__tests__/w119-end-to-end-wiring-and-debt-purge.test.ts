/**
 * Wave 119 — End-to-End Revenue Attribution Wiring, Live D1 Postback Recovery,
 * Workstation Path Hygiene, Deep-Research Setup Keys & Orphaned Bloat Purge Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import {
  executeSophiaMcpToolAsync,
} from '../mcp-tool-handlers';
import { handleExecuteMarketingCampaign } from '../marketing-execution/execute-marketing-campaign-pack';
import {
  BASE62_TRACKING_LINK_ID_RE,
  extractCreatorAffiliateParamsFromUrl,
} from '@/tree/affiliate/tracking-link-d1-bridge';
import { resolveDurableZaiMcpEntryPath } from '../zai-master-installer';
import { setupSaveSchema } from '@/app/api/setup/save/setup-save-schema';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { processSaasCryptoPostback } from '@/land/affiliates/postbacks/saas-crypto-postback-service';
import { computeHmacSha256Hex } from '@/land/postback/hmac-verifier';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';

const recordCatalogClickMock = vi.hoisted(() => vi.fn().mockResolvedValue('clk_1'));

vi.mock('@/land/affiliates/click-recorder', () => ({
  recordClick: recordCatalogClickMock,
}));

import { GET as trackGetHandler } from '@/app/api/track/[id]/route';

function makeBaseCampaignArgs(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 'zai.marketing_campaign.v1',
    campaignId: 'camp_w119_cometly',
    dealSlug: 'cometly',
    brandName: 'Cometly',
    productUrl: 'https://cometly.com/?via=alex23',
    network: 'firstpromoter',
    humanApprovalProof: 'approvedBy=alexnguyen;approvedAt=2026-12-29T00:00:00Z;ref=w119',
    disclosureText: 'Affiliate disclosure: We may earn a commission at no extra cost to you.',
    verifiedClaims: [
      {
        claim: 'Cometly server-side attribution tracks ad spend ROI across channels.',
        sourceUrl: 'https://cometly.com/',
        evidenceSha256: 'a'.repeat(64),
      },
    ],
    vanityCoupon: 'PARTNER20',
    routingMode: 'coupon_micro_bridge',
    byokRenderBudgetCeilingUsd: 5,
    locale: 'en',
    ...overrides,
  };
}

function createTrackingD1Mock() {
  const trackingLinks: Array<{
    id: string;
    tenant_id: string;
    destination_url: string;
    campaign_id: string;
    active: number;
  }> = [];
  const trackingClickCounts = new Map<string, number>();
  const catalogClickCounts = new Map<string, number>();

  const db = {
    prepare(sql: string) {
      let bound: unknown[] = [];
      return {
        bind(...args: unknown[]) {
          bound = args;
          return this;
        },
        async first<T = unknown>() {
          if (sql.includes('FROM tracking_links') && sql.includes('destination_url = ?')) {
            const [tenantId, campaignId, destUrl] = bound as [string, string, string];
            const hit = trackingLinks.find(
              (r) =>
                r.tenant_id === tenantId &&
                r.campaign_id === campaignId &&
                r.destination_url === destUrl &&
                r.active === 1,
            );
            return (hit ? { id: hit.id } : null) as T;
          }
          return null as T;
        },
        async run() {
          if (sql.includes('INSERT INTO tracking_links')) {
            const [id, tenant_id, destination_url, campaign_id] = bound as [
              string,
              string,
              string,
              string,
            ];
            trackingLinks.push({ id, tenant_id, destination_url, campaign_id, active: 1 });
          }
          return { success: true, meta: { changes: 1 } };
        },
        async all<T = unknown>() {
          if (sql.includes('FROM tracking_clicks')) {
            const results: Array<{ link_id: string; click_count: number }> = [];
            for (const [linkId, count] of trackingClickCounts.entries()) {
              results.push({ link_id: linkId, click_count: count });
            }
            return { results: results as T[] };
          }
          if (sql.includes('FROM click_events')) {
            const [, slug] = bound as [string, string, string];
            const count = catalogClickCounts.get(slug) ?? 0;
            return {
              results: (count > 0 ? [{ link_id: slug, click_count: count }] : []) as T[],
            };
          }
          return { results: [] as T[] };
        },
      };
    },
  } as unknown as D1Database;

  return { db, trackingLinks, trackingClickCounts, catalogClickCounts };
}

describe('Wave 119 — End-to-End Revenue Attribution, Postback Recovery, Hygiene & Debt Purge', () => {
  beforeEach(() => {
    recordCatalogClickMock.mockClear();
  });

  describe('Cluster 1: Campaign Tracking Link D1 Bridge + /api/track/[id] + Telemetry Hydration', () => {
    it('mints and idempotently reuses an 8-char Base62 tracking_links row preserving ?via=alex23 across all 3 routing modes', async () => {
      const { db, trackingLinks } = createTrackingD1Mock();
      const ctx = { ownerId: 'usr_alex', db };

      const res1 = await executeSophiaMcpToolAsync(
        'sophia_execute_marketing_campaign',
        makeBaseCampaignArgs({ routingMode: 'coupon_micro_bridge' }),
        ctx,
      );
      expect(res1.ok).toBe(true);
      if (!res1.ok) return;
      const data1 = res1.data as {
        trackingLinkId?: string;
        ucb1HookExperiment: { arms: Array<{ routingUrl: string }> };
      };
      expect(data1.trackingLinkId).toMatch(BASE62_TRACKING_LINK_ID_RE);
      expect(trackingLinks).toHaveLength(1);
      expect(trackingLinks[0]?.destination_url).toBe('https://cometly.com/?via=alex23');
      expect(data1.ucb1HookExperiment.arms[0]?.routingUrl).toContain(
        `/api/track/${data1.trackingLinkId}?sub_id=cometly_ab_h1&mode=coupon_micro_bridge&coupon=PARTNER20`,
      );

      // Second call reuses the exact same 8-char Base62 ID for direct_302_bypass
      const res2 = await executeSophiaMcpToolAsync(
        'sophia_execute_marketing_campaign',
        makeBaseCampaignArgs({ routingMode: 'direct_302_bypass' }),
        ctx,
      );
      expect(res2.ok).toBe(true);
      if (!res2.ok) return;
      const data2 = res2.data as {
        trackingLinkId?: string;
        ucb1HookExperiment: { arms: Array<{ routingUrl: string }> };
      };
      expect(data2.trackingLinkId).toBe(data1.trackingLinkId);
      expect(trackingLinks).toHaveLength(1);
      expect(data2.ucb1HookExperiment.arms[0]?.routingUrl).toContain(
        `/api/track/${data1.trackingLinkId}?sub_id=cometly_ab_h1&mode=direct_302_bypass`,
      );

      // Third call with geo_review_presell emits ?track=<8-char> so creator_tracked CTA activates
      const res3 = await executeSophiaMcpToolAsync(
        'sophia_execute_marketing_campaign',
        makeBaseCampaignArgs({ routingMode: 'geo_review_presell' }),
        ctx,
      );
      expect(res3.ok).toBe(true);
      if (!res3.ok) return;
      const data3 = res3.data as {
        ucb1HookExperiment: { arms: Array<{ routingUrl: string }> };
      };
      expect(data3.ucb1HookExperiment.arms[0]?.routingUrl).toContain(
        `/en/review/cometly?track=${data1.trackingLinkId}&sub_id=cometly_ab_h1`,
      );
    });

    it('forwards creator referral params offline when D1 is absent while blocking reserved sophia codes', () => {
      const params = extractCreatorAffiliateParamsFromUrl(
        'https://cometly.com/?via=alex23&fpr=creator99&ref=sophia&ps_partner_key=sophia_partner',
      );
      expect(params).toEqual([
        ['via', 'alex23'],
        ['fpr', 'creator99'],
      ]);

      const syncRes = handleExecuteMarketingCampaign(
        makeBaseCampaignArgs({
          productUrl: 'https://cometly.com/?via=alex23&fpr=creator99&ref=sophia',
          routingMode: 'direct_302_bypass',
        }),
        { ownerId: 'usr_alex' },
      );
      expect(syncRes.ok).toBe(true);
      if (!syncRes.ok) return;
      const data = syncRes.data as {
        ucb1HookExperiment: { arms: Array<{ routingUrl: string }> };
      };
      const url = data.ucb1HookExperiment.arms[0]?.routingUrl ?? '';
      expect(url).toContain('/api/track/cometly?sub_id=cometly_ab_h1&mode=direct_302_bypass');
      expect(url).toContain('via=alex23');
      expect(url).toContain('fpr=creator99');
      expect(url).not.toContain('ref=sophia');
    });

    it('records catalog click_events and forwards valid creator params on organic /api/track/cometly, while stripping them on Paid-Traffic gclid', async () => {
      const organicReq = new NextRequest(
        'https://aff.mekongmind.com/api/track/cometly?sub_id=s1&via=alex23&fpr=fp77&ref=sophia&mode=direct_302_bypass',
        {
          headers: {
            'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
            'accept-language': 'en-US,en;q=0.9',
            'cf-connecting-ip': '203.0.113.42',
            'cf-ipcountry': 'US',
          },
        },
      );
      const organicRes = await trackGetHandler(organicReq, {
        params: Promise.resolve({ id: 'cometly' }),
      });
      expect(organicRes.status).toBe(302);
      const organicLoc = organicRes.headers.get('location') ?? '';
      expect(organicLoc).toContain('sub_id=s1');
      expect(organicLoc).toContain('via=alex23');
      expect(organicLoc).toContain('fpr=fp77');
      expect(organicLoc).not.toContain('ref=sophia');
      expect(recordCatalogClickMock).toHaveBeenCalledTimes(1);
      expect(recordCatalogClickMock).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'catalog',
          linkId: 'cometly',
          offerId: 'cometly-com',
        }),
      );

      // Paid-Traffic gclid=1 must strip sub_id, via, fpr, ps_partner_key
      const paidReq = new NextRequest(
        'https://aff.mekongmind.com/api/track/cometly?sub_id=s1&via=alex23&fpr=fp77&ps_partner_key=pk88&gclid=1&mode=direct_302_bypass',
        {
          headers: {
            'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
            'accept-language': 'en-US,en;q=0.9',
          },
        },
      );
      const paidRes = await trackGetHandler(paidReq, {
        params: Promise.resolve({ id: 'cometly' }),
      });
      expect(paidRes.status).toBe(302);
      const paidLoc = paidRes.headers.get('location') ?? '';
      expect(paidLoc).not.toContain('sub_id=');
      expect(paidLoc).not.toContain('via=');
      expect(paidLoc).not.toContain('fpr=');
      expect(paidLoc).not.toContain('ps_partner_key=');
    });

    it('hydrates sophia_pull_marketing_telemetry with real D1 tracking_clicks + click_events counts', async () => {
      const { db, trackingClickCounts, catalogClickCounts } = createTrackingD1Mock();
      trackingClickCounts.set('Ab3x9KpQ', 7);
      catalogClickCounts.set('cometly', 5);

      const res = await executeSophiaMcpToolAsync(
        'sophia_pull_marketing_telemetry',
        {
          campaignId: 'camp_w119_cometly',
          brandName: 'Cometly',
          network: 'firstpromoter',
          expectedUsd: 100,
          reportedPortalUsd: 100,
          locale: 'en',
          hookVariants: [
            {
              variantId: 'hook_1',
              subId: 'cometly_ab_h1',
              impressions3s: 300,
              retainedAt3s: 150,
              bridgeClicks: 0,
              couponCopies: 0,
              outboundVendorClicks: 0,
              attributedRevenueUsd: 0,
            },
          ],
        },
        { ownerId: 'usr_alex', db },
      );
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const data = res.data as {
        d1ClickTelemetry?: {
          totalD1Clicks: number;
          trackingLinkClicks: number;
          catalogBridgeClicks: number;
          byLinkId: Record<string, number>;
        };
        variants: Array<{ variantId: string; bridgeClicks: number }>;
      };
      expect(data.d1ClickTelemetry).toEqual({
        totalD1Clicks: 12,
        trackingLinkClicks: 7,
        catalogBridgeClicks: 5,
        byLinkId: { Ab3x9KpQ: 7, cometly: 5 },
      });
      expect(data.variants[0]?.bridgeClicks).toBe(12);
    });
  });

  describe('Cluster 2: Live D1 Postback Recovery without legacy commission_events table', () => {
    it('succeeds end-to-end (including opc_postback_events and reversal clawback) when commission_events table does not exist', async () => {
      const upgradeSql = readFileSync(
        resolve(process.cwd(), 'migrations/0482_opc_affiliate_execution_truth.sql'),
        'utf8',
      );
      const ledgerSql = `
        CREATE TABLE IF NOT EXISTS commission_ledger (
          id TEXT PRIMARY KEY,
          tenant_id TEXT NOT NULL,
          affiliate_id TEXT NOT NULL,
          conversion_id TEXT,
          event_type TEXT NOT NULL,
          amount_cents INTEGER NOT NULL,
          currency TEXT NOT NULL DEFAULT 'USD',
          status TEXT NOT NULL DEFAULT 'pending',
          note TEXT,
          created_at INTEGER NOT NULL
        );
      `;
      const baseDb = createFakeD1([upgradeSql, ledgerSql]);

      // Wrap D1 so any query against legacy `commission_events` throws live D1 error
      const liveProdLikeDb = {
        prepare(sql: string) {
          if (/\bcommission_events\b/i.test(sql)) {
            return {
              bind() {
                return this;
              },
              async run() {
                throw new Error('D1_ERROR: no such table: commission_events');
              },
              async first() {
                throw new Error('D1_ERROR: no such table: commission_events');
              },
              async all() {
                throw new Error('D1_ERROR: no such table: commission_events');
              },
            };
          }
          return baseDb.prepare(sql);
        },
      } as unknown as D1Database;

      const secret = 'w119_live_postback_secret_12345';
      const saleBody = JSON.stringify({
        id: 'fp_sale_w119_1',
        event: 'commission.created',
        amount: 4900,
        currency: 'USD',
      });
      const saleSig = await computeHmacSha256Hex(secret, saleBody);

      const saleRes = await processSaasCryptoPostback({
        db: liveProdLikeDb,
        tenantId: 'org_w119',
        network: 'firstpromoter',
        rawBody: saleBody,
        signature: saleSig,
        secret,
      });

      expect(saleRes.success).toBe(true);
      expect(saleRes.commissionCents).toBe(4900);

      // Verify opc_postback_events was persisted despite missing commission_events
      const replayRow = await baseDb
        .prepare('SELECT event_id, tenant_id FROM opc_postback_events WHERE tenant_id = ?')
        .bind('org_w119')
        .first<{ event_id: string; tenant_id: string }>();
      expect(replayRow?.tenant_id).toBe('org_w119');

      // Reversal also succeeds cleanly without crashing on commission_events
      const refundBody = JSON.stringify({
        id: 'fp_sale_w119_1',
        event: 'refund',
        status: 'refunded',
        amount: -4900,
        currency: 'USD',
      });
      const refundSig = await computeHmacSha256Hex(secret, refundBody);
      const refundRes = await processSaasCryptoPostback({
        db: liveProdLikeDb,
        tenantId: 'org_w119',
        network: 'firstpromoter',
        rawBody: refundBody,
        signature: refundSig,
        secret,
      });
      expect(refundRes.success).toBe(true);
    });
  });

  describe('Cluster 3: Ephemeral Orca Worktree Path Hygiene', () => {
    it('rewrites /orca/workspaces/ paths back to durable ZAi binary paths', () => {
      const rewritten = resolveDurableZaiMcpEntryPath(
        '/Users/macbook/orca/workspaces/sophia-ai-factory/Wave-117-Default-Bypass-And-User-Override/apps/zen-affiliate-intelligence/bin/zai.mjs',
        {
          homeDir: '/Users/macbook',
          existsSync: (p) => p === '/Users/macbook/sophia-ai-factory/apps/zen-affiliate-intelligence/bin/zai.mjs',
        },
      );
      expect(rewritten).toBe('/Users/macbook/sophia-ai-factory/apps/zen-affiliate-intelligence/bin/zai.mjs');

      const durable = resolveDurableZaiMcpEntryPath(
        '/Users/macbook/sophia-ai-factory/apps/zen-affiliate-intelligence/bin/zai.mjs',
      );
      expect(durable).toBe('/Users/macbook/sophia-ai-factory/apps/zen-affiliate-intelligence/bin/zai.mjs');
    });
  });

  describe('Cluster 5: PUBLIC_PRODUCT_TRUTH 27 vs 51 Clarity & Setup Wizard Deep-Research Keys', () => {
    it('clarifies both 27-Tool Zero-IP Client Runtime and 51 Dual MCP Studio Monorepo in turnkey descriptions', () => {
      expect(PUBLIC_PRODUCT_TRUTH.tracks.turnkey.summary.en).toContain('27-Tool Zero-IP Client Runtime');
      expect(PUBLIC_PRODUCT_TRUTH.tracks.turnkey.summary.en).toContain('51 Dual MCP');
      expect(PUBLIC_PRODUCT_TRUTH.tracks.turnkey.summary.vi).toContain('27-Tool Zero-IP Client Runtime');
      expect(PUBLIC_PRODUCT_TRUTH.tracks.turnkey.summary.vi).toContain('51 Dual MCP');
    });

    it('accepts optional FIRECRAWL_API_KEY, SCRAPECREATORS_API_KEY, and MONID_API_KEY in setupSaveSchema', () => {
      const parsed = setupSaveSchema.safeParse({
        config: {
          OPENROUTER_API_KEY: 'sk-or-v1-1234567890abcdef1234567890abcdef',
          FIRECRAWL_API_KEY: 'fc-1234567890abcdef1234567890abcdef',
          SCRAPECREATORS_API_KEY: 'sc_live_1234567890abcdef',
          MONID_API_KEY: 'monid_live_1234567890abcdef',
        },
      });
      expect(parsed.success).toBe(true);
    });
  });

  describe('Cluster 6: Orphaned Sci-Fi Bloat & Unmounted BYOK UI Purge', () => {
    it('confirms deleted sci-fi directories and unmounted forest/components/byok no longer exist on disk', () => {
      const root = process.cwd();
      expect(existsSync(resolve(root, 'src/tree/compute'))).toBe(false);
      expect(existsSync(resolve(root, 'src/tree/energy'))).toBe(false);
      expect(existsSync(resolve(root, 'src/tree/orbital'))).toBe(false);
      expect(existsSync(resolve(root, 'src/forest/components/byok'))).toBe(false);
      expect(existsSync(resolve(root, 'src/tree/affiliate/shortlink-hot-swap.ts'))).toBe(false);
      // Verify active production crypto & policy modules were preserved while sci-fi bloat was purged
      expect(existsSync(resolve(root, 'src/tree/crypto/token-crypto.ts'))).toBe(true);
      expect(existsSync(resolve(root, 'src/tree/crypto/anyonic-stark-compaction-engine.ts'))).toBe(false);
      expect(existsSync(resolve(root, 'src/tree/governance/agy-policy-engine.ts'))).toBe(true);
      expect(existsSync(resolve(root, 'src/tree/governance/pan-dimensional-supreme-conclave-engine.ts'))).toBe(false);
    });
  });
});
