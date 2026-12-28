import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { NextRequest } from 'next/server';

import { isPublicApiRoute } from '@/forest/middleware/guard/public-routes';
import { GET as trackGet, HEAD as trackHead } from '@/app/api/track/[id]/route';
import {
  buildBridgeDestinationUrl,
  buildBridgePageData,
  resolveZaiCatalogDeal,
} from '@/tree/affiliate/bridge/bridge-page-builder';
import { classifyInboundAffiliateClick } from '@/tree/affiliate/bot-and-tos-classifier';
import { executeSophiaMcpTool } from '@/tree/mcp-video-agent/mcp-tool-handlers';
import {
  buildProportionalWordTimings,
  buildRecastSpeedPlanForSlot,
} from '@/tree/mcp-video-agent/marketing-execution/byok-fal-viral-pack-queue';
import { processSaasCryptoPostback } from '@/land/affiliates/postbacks/saas-crypto-postback-service';
import { computeHmacSha256Hex } from '@/land/postback/hmac-verifier';
import { createFakeD1 } from '@/seed/testing/fake-d1-sqlite';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

const TEST_MCP_CTX = {
  ownerId: 'usr_w116_test',
  tier: 'MASTER' as const,
};

const VALID_SHA256 = 'a'.repeat(64);

describe('Wave 116 — Total Cross-Plane Wiring & Technical Debt Zero', () => {
  describe('Cluster 1: Public routes, /api/track/[id], /[locale]/bridge/[productId], and S2S postbacks', () => {
    it('allows catalog geoSlugs, S2S webhooks/postbacks, and 347-policy cron in isPublicApiRoute', () => {
      const expectedPublic = [
        '/api/track/cometly',
        '/api/track/sophia-ai-factory',
        '/api/track/Ab12Cd34',
        '/api/webhooks/saas-crypto/dub',
        '/api/webhooks/saas-crypto/dub-partners',
        '/api/webhooks/saas-crypto/firstpromoter',
        '/api/webhooks/saas-crypto/tolt',
        '/api/postback/dub',
        '/api/postback/dub-partners',
        '/api/postback/firstpromoter',
        '/api/postback/tolt',
        '/api/postback/promotekit',
        '/api/cron/zai-347-policy-reverify',
      ];
      for (const route of expectedPublic) {
        expect(isPublicApiRoute(route), `Expected public route: ${route}`).toBe(true);
      }
      expect(isPublicApiRoute('/api/track/a')).toBe(false);
      expect(isPublicApiRoute('/api/track/Ab12Cd34/extra')).toBe(false);
    });

    it('handles GET (200 micro-bridge & 302 direct), HEAD, preview-bot short-circuit, Paid-Traffic gclid strip, and X-Sophia-Variant-Bucket on /api/track/cometly', async () => {
      const microBridgeReq = new NextRequest(
        'https://aff.mekongmind.com/api/track/cometly?sub_id=w116_test&mode=coupon_micro_bridge&coupon=PARTNER20',
        {
          method: 'GET',
          headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
        },
      );
      const microBridgeRes = await trackGet(microBridgeReq, {
        params: Promise.resolve({ id: 'cometly' }),
      });
      expect(microBridgeRes.status).toBe(200);
      expect(microBridgeRes.headers.get('X-Sophia-Variant-Bucket')).toMatch(/^[012]$/);
      const html = await microBridgeRes.text();
      expect(html).toContain('PARTNER20');

      const directReq = new NextRequest(
        'https://aff.mekongmind.com/api/track/cometly?sub_id=w116_direct',
        {
          method: 'GET',
          headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
        },
      );
      const directRes = await trackGet(directReq, {
        params: Promise.resolve({ id: 'cometly' }),
      });
      expect(directRes.status).toBe(302);
      expect(directRes.headers.get('X-Sophia-Variant-Bucket')).toMatch(/^[012]$/);
      const directLocation = directRes.headers.get('location') ?? '';
      expect(directLocation).toContain('sub_id=w116_direct');

      // Paid-Traffic ToS guard: gclid strips affiliate sub_id + coupon params AND skips micro-bridge
      const paidReq = new NextRequest(
        'https://aff.mekongmind.com/api/track/cometly?sub_id=w116_paid&ref=evil_ref&coupon=PARTNER20&mode=coupon_micro_bridge&gclid=Cj0KCQiA12345',
        {
          method: 'GET',
          headers: { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
        },
      );
      const paidRes = await trackGet(paidReq, {
        params: Promise.resolve({ id: 'cometly' }),
      });
      expect(paidRes.status).toBe(302);
      const paidLocation = paidRes.headers.get('location') ?? '';
      expect(paidLocation).not.toContain('sub_id=');
      expect(paidLocation).not.toContain('ref=');
      expect(paidLocation).not.toContain('coupon=');

      // HEAD & social preview bot short-circuit without throwing
      const headReq = new NextRequest('https://aff.mekongmind.com/api/track/cometly', {
        method: 'HEAD',
        headers: { 'user-agent': 'Slackbot-LinkExpanding 1.0' },
      });
      const headRes = await trackHead(headReq, {
        params: Promise.resolve({ id: 'cometly' }),
      });
      expect([200, 302]).toContain(headRes.status);
      expect(headRes.headers.get('X-Sophia-Variant-Bucket')).toMatch(/^[012]$/);

      // Unknown slug fails closed with 404
      const unknownReq = new NextRequest(
        'https://aff.mekongmind.com/api/track/nonexistent-brand-xyz-999',
        { method: 'GET' },
      );
      const unknownRes = await trackGet(unknownReq, {
        params: Promise.resolve({ id: 'nonexistent-brand-xyz-999' }),
      });
      expect(unknownRes.status).toBe(404);
    });

    it('resolves catalog deal Cometly for /[locale]/bridge/cometly with saas niche (TierTrapRoiCalculator) and fail-closed Paid-Traffic ToS', () => {
      const deal = resolveZaiCatalogDeal('cometly');
      expect(deal).not.toBeNull();
      expect(deal?.brandName.toLowerCase()).toContain('cometly');

      const verdict = classifyInboundAffiliateClick({
        method: 'GET',
        userAgent: 'Mozilla/5.0',
        searchParams: { gclid: 'Cj0KCQiA_paid' },
        vendorPolicy: { paidTrafficAllowed: false, blockedCountries: [] },
      });
      expect(verdict.allowAffiliateParams).toBe(false);

      const destUrl = verdict.allowAffiliateParams
        ? buildBridgeDestinationUrl(deal?.productUrl ?? 'https://cometly.com', 'clk_1', 'creator123')
        : (deal?.productUrl ?? 'https://cometly.com');
      expect(destUrl).not.toContain('ref=creator123');
      expect(destUrl).not.toContain('sub_id=');

      const data = buildBridgePageData({
        productId: 'cometly',
        locale: 'en',
        country: 'US',
        destinationUrl: destUrl,
        brandName: deal?.brandName,
        recommendedVanityCoupon: deal?.recommendedVanityCoupon,
      });
      expect(data.niche).toBe('saas');
      expect(data.title.toLowerCase()).toContain('cometly');
    });

    it('wires reconcileDualS2sConversionEvent and recordClawbackAdjustment inside processSaasCryptoPostback', async () => {
      const prior = fs.readFileSync(
        path.resolve(process.cwd(), 'migrations/0206_commission_events.sql'),
        'utf8',
      );
      const upgrade = fs.readFileSync(
        path.resolve(process.cwd(), 'migrations/0482_opc_affiliate_execution_truth.sql'),
        'utf8',
      );
      const fakeDb = createFakeD1([prior, upgrade]);
      const secret = 'w116_test_webhook_secret_123456';
      const rawBody = JSON.stringify({
        event: 'commission.updated',
        data: {
          id: 'sub_dub_w116',
          invoiceId: 'inv_w116_refund',
          partner: { id: 'prt_w116' },
          earnings: 5000,
          sale: { amount: 15000 },
          currency: 'usd',
          status: 'refunded',
          couponCode: 'partner20',
        },
      });
      const signature = await computeHmacSha256Hex(secret, rawBody);

      const reversalResult = await processSaasCryptoPostback({
        db: fakeDb as unknown as D1Database,
        tenantId: 'ws_w116_tenant',
        network: 'dub',
        rawBody,
        signature,
        secret,
      });

      expect(reversalResult.success).toBe(true);
      expect(reversalResult.isIdempotentDuplicate).toBe(false);
    });
  });

  describe('Cluster 2: All 14 Wave 111 & Wave 113 functions wired into Cloud MCP', () => {
    it('hydrates deepResearchDossier, removes fake first-person default hook, and emits agencyEdl + checkpointPreviewHtml in sophia_plan_1long_3short_funnel', () => {
      const res = executeSophiaMcpTool(
        'sophia_plan_1long_3short_funnel',
        {
          productName: 'Cometly',
          productUrl: 'https://www.cometly.com',
          locale: 'en',
          deepResearchDossier: {
            schema: 'zai.deep_research_dossier.v1',
            recommendedTargetCountry: 'US',
            videoFormatDecision: { presentationMode: 'kol_and_screen' },
            assignedKolProfile: {
              kolId: 'kol_us_growth_01',
              displayName: 'Alex Growth Lab',
              personaAngle: 'B2B SaaS attribution practitioner',
            },
            fourHookVariants: {
              resultFirst: 'Live attribution audit: tracking ROAS across 4 ad platforms.',
              switchFromExpensive: 'Cometly vs Hyros pricing math: where smaller teams overpay.',
              rapidStepByStep: 'Server-side CAPI setup in 3 minutes — real dashboard walkthrough.',
              contrarian: 'Why Meta Ads over-reports ROAS by 38% without server-side tracking.',
            },
            corroboratedClaims: [
              'Server-side CAPI tracking syncs with Meta and Google Ads',
              'Guaranteed 10x ROAS overnight',
            ],
            refutedClaims: ['Guaranteed 10x ROAS overnight'],
          },
        },
        TEST_MCP_CTX,
      );

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const data = res.data as {
        slots: Array<{ slotId: string; hook: string }>;
        hydratedDeepResearch: {
          recommendedTargetCountry?: string;
          presentationMode?: string;
          assignedKolProfile?: { kolId?: string };
          filteredRefutedClaimCount?: number;
        };
        agencyEdl: unknown;
        checkpointPreviewHtml: string;
      };
      expect(data.hydratedDeepResearch).toBeDefined();
      expect(data.hydratedDeepResearch.recommendedTargetCountry).toBe('US');
      expect(data.hydratedDeepResearch.presentationMode).toBe('kol_and_screen');
      expect(data.hydratedDeepResearch.assignedKolProfile?.kolId).toBe('kol_us_growth_01');
      expect(data.hydratedDeepResearch.filteredRefutedClaimCount).toBeGreaterThanOrEqual(1);
      expect(data.slots.find((s) => s.slotId === 'long_01')?.hook).toContain('Live attribution audit');
      expect(data.agencyEdl).toBeDefined();
      expect(String(data.checkpointPreviewHtml)).toContain('<html');

      // Also verify default (no dossier) long_01 hook has zero fake first-person claim
      const defaultRes = executeSophiaMcpTool(
        'sophia_plan_1long_3short_funnel',
        {
          productName: 'Cometly',
          productUrl: 'https://www.cometly.com',
          locale: 'vi',
        },
        TEST_MCP_CTX,
      );
      expect(defaultRes.ok).toBe(true);
      if (!defaultRes.ok) return;
      const defaultData = defaultRes.data as {
        slots: Array<{ slotId: string; hook: string }>;
        agencyEdl: unknown;
      };
      const longSlot = defaultData.slots.find((s) => s.slotId === 'long_01');
      expect(longSlot).toBeDefined();
      expect(longSlot?.hook).not.toContain('mình dùng');
      expect(longSlot?.hook).not.toContain('how I use');
      expect(defaultData.agencyEdl).toBeDefined();
    });

    it('wires agencyCopyGate, fiveDimensionTaste, and bofuRoiAndHonestFlawGate in sophia_score_video_conversion', () => {
      const res = executeSophiaMcpTool(
        'sophia_score_video_conversion',
        {
          hookText: 'Live screen proof: Cometly costs $199/mo vs $500/mo legacy tools, saving $301/mo.',
          fullTranscript:
            'Live screen proof: Cometly costs $199/mo vs $500/mo legacy tools, saving $301/mo. Honest flaw: requires manual UTM discipline during initial onboarding. Check the pinned link.',
          durationSec: 45,
          hasLiveUiProof: true,
          locale: 'en',
          bofuRoi: {
            incumbentMonthlyUsd: 500,
            targetMonthlyUsd: 199,
            claimedMonthlySavingsUsd: 301,
            honestFlawAnchor: {
              limitationSummary: 'Requires manual UTM discipline during initial onboarding.',
              whoShouldNotBuy: 'Early-stage stores spending under $3,000/mo on paid ads.',
              vocEvidenceSource: 'G2 verified review 2026',
              placementRatio: 0.65,
            },
          },
        },
        TEST_MCP_CTX,
      );

      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const data = res.data as Record<string, unknown>;
      expect(data.score).toBeTypeOf('number');
      expect(data.agencyCopyGate).toBeDefined();
      expect(data.fiveDimensionTaste).toBeDefined();
      expect(data.bofuRoiAndHonestFlawGate).toBeDefined();
    });

    it('wires interpolateCurrencyAndNumericWordTimings and computeAdaptiveRecastSpeedSegments in byok-fal-viral-pack-queue', () => {
      const text = 'Save $180/mo with 80.5% faster attribution sync today';
      const timings = buildProportionalWordTimings(text, 6.0);
      expect(timings.length).toBeGreaterThan(0);
      expect(timings[0].startSec).toBe(0);
      expect(timings[timings.length - 1].endSec).toBeCloseTo(6.0, 2);
      for (let i = 1; i < timings.length; i++) {
        expect(timings[i].startSec).toBeGreaterThanOrEqual(timings[i - 1].startSec);
      }

      const recastPlan = buildRecastSpeedPlanForSlot({
        wordTimings: timings,
        totalDurationSec: 6.0,
      });
      expect(recastPlan).toBeDefined();
      expect(recastPlan.segments.length).toBeGreaterThan(0);
    });

    it('wires HyperFrames vector seam ledger and 9:16 safe-zone audits in sophia_execute_marketing_campaign', () => {
      const res = executeSophiaMcpTool(
        'sophia_execute_marketing_campaign',
        {
          campaignId: 'cmp_w116_cometly',
          dealSlug: 'cometly',
          brandName: 'Cometly',
          productUrl: 'https://www.cometly.com',
          network: 'firstpromoter',
          humanApprovalProof: 'human_tty_approved_w116',
          disclosureText: 'Disclosure: We may earn a partner commission if you subscribe via this link.',
          verifiedClaims: [
            {
              claim: 'Server-side CAPI attribution syncs directly with Meta Ads Manager',
              evidenceSha256: VALID_SHA256,
              sourceUrl: 'https://www.cometly.com/features',
            },
          ],
          locale: 'en',
        },
        TEST_MCP_CTX,
      );
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const data = res.data as Record<string, unknown>;
      expect(data.hyperframesVectorSeamAudit).toBeDefined();
      expect(data.vertical916SafeZoneAudit).toBeDefined();
    });

    it('wires Wilson lower-bound ranking in sophia_pull_marketing_telemetry alongside UCB1', () => {
      const res = executeSophiaMcpTool(
        'sophia_pull_marketing_telemetry',
        {
          campaignId: 'cmp_w116',
          brandName: 'Cometly',
          network: 'firstpromoter',
          hookVariants: [
            {
              variantId: 'h1',
              subId: 'sub_h1',
              impressions3s: 1000,
              retainedAt3s: 620,
              bridgeClicks: 85,
              couponCopies: 40,
              outboundVendorClicks: 70,
              attributedRevenueUsd: 450,
            },
            {
              variantId: 'h2',
              subId: 'sub_h2',
              impressions3s: 50,
              retainedAt3s: 28,
              bridgeClicks: 6,
              couponCopies: 2,
              outboundVendorClicks: 4,
              attributedRevenueUsd: 0,
            },
          ],
        },
        TEST_MCP_CTX,
      );
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      const data = res.data as {
        wilsonRankedVariants: Array<{ variantId: string; wilsonLowerBound: number }>;
      };
      expect(Array.isArray(data.wilsonRankedVariants)).toBe(true);
      expect(data.wilsonRankedVariants).toHaveLength(2);
      expect(data.wilsonRankedVariants[0].variantId).toBe('h1');
      expect(data.wilsonRankedVariants[0].wilsonLowerBound).toBeGreaterThan(
        data.wilsonRankedVariants[1].wilsonLowerBound,
      );
    });
  });

  describe('Clusters 3, 4 & 5: Dossier hydration, CLI byte ceiling, dead module retirement, and zero stale FE/i18n counts', () => {
    it('keeps generated Zero-IP Master cli.mjs under 380,000 bytes and syntactically valid under node --check', () => {
      const script = buildZeroIpMasterZaiCliScript({
        defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
      });
      const byteLength = Buffer.byteLength(script, 'utf8');
      expect(byteLength).toBeLessThan(380_000);

      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w116-cli-check-'));
      const tmpFile = path.join(tmpDir, 'cli.mjs');
      try {
        fs.writeFileSync(tmpFile, script, 'utf8');
        execFileSync(process.execPath, ['--check', tmpFile], { stdio: 'pipe' });
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });

    it('contains 6-phase workflow dossier hydration logic in generated cli.mjs', () => {
      const script = buildZeroIpMasterZaiCliScript({
        defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
      });
      expect(script).toContain('DEEP_RESEARCH_WORKFLOW_DOSSIER_HYDRATED');
      expect(script).toContain('claude_native_workflow_6phase');
    });

    it('retires orphaned crypto-expansion.ts and mab-hook-optimizer.ts modules', () => {
      const appRoot = process.cwd();
      expect(fs.existsSync(path.join(appRoot, 'src/tree/affiliate/discovery/crypto-expansion.ts'))).toBe(false);
      expect(fs.existsSync(path.join(appRoot, 'src/tree/affiliate/optimization/mab-hook-optimizer.ts'))).toBe(false);
    });

    it('has zero stale 29 CLI / 48 Dual MCP / 58 .claude strings across messages/{vi,en}.json and PUBLIC_PRODUCT_TRUTH', () => {
      expect(PUBLIC_PRODUCT_TRUTH.counts.zaikitManifestEntries).toBe(59);
      expect(PUBLIC_PRODUCT_TRUTH.counts.zaiCliTopCommands).toBe(31);
      expect(PUBLIC_PRODUCT_TRUTH.counts.dualTotalMcpTools).toBe(51);

      const truthJson = JSON.stringify(PUBLIC_PRODUCT_TRUTH);
      expect(truthJson).not.toContain('58 .claude');
      expect(truthJson).not.toContain('58 mục .claude');
      expect(truthJson).not.toContain('29 CLI');
      expect(truthJson).not.toContain('48 Dual MCP');

      for (const localeFile of ['messages/vi.json', 'messages/en.json']) {
        const content = fs.readFileSync(path.join(process.cwd(), localeFile), 'utf8');
        expect(content, `${localeFile} contains stale 29 CLI`).not.toContain('29 CLI');
        expect(content, `${localeFile} contains stale 48 Dual MCP`).not.toContain('48 Dual MCP');
        expect(content, `${localeFile} contains stale 15 Sophia /api/mcp`).not.toContain('15 Sophia /api/mcp');
        expect(content, `${localeFile} contains stale 58 .claude`).not.toContain('58 .claude');
      }
    });
  });
});
