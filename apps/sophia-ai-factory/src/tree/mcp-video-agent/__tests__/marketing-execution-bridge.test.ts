import { describe, it, expect } from 'vitest';
import {
  MARKETING_EXECUTION_TOOL_DESCRIPTORS,
  MARKETING_EXECUTION_TOOL_NAMES,
  detectBannedHypePhrase,
  handleCompileGeoSeoPack,
  handleExecuteMarketingCampaign,
  handlePullMarketingTelemetry,
  isSafePublicHttpsUrl,
  validateDirectBrandNetwork,
} from '@/tree/mcp-video-agent/marketing-execution';

const CTX = { ownerId: 'owner_wave23c_01', keyId: 'key_wave23c_01' };
const VALID_SHA256 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0';
const FIXED_NOW_UNIX = 1_766_534_400; // 2025-12-24T00:00:00Z

const BASE_CAMPAIGN_ARGS = {
  campaignId: 'camp_pictory_q1',
  dealSlug: 'pictory',
  brandName: 'Pictory',
  productUrl: 'https://pictory.ai/pricing',
  network: 'firstpromoter',
  humanApprovalProof: 'founder-approved-2026-12-24-ticket-701',
  disclosureText:
    '#ad Affiliate Disclosure: This video uses a direct-brand SaaS partner link at zero extra cost to you.',
  verifiedClaims: [
    {
      claim: 'Converts long scripts into captioned 1080p clips directly in the browser.',
      evidenceSha256: VALID_SHA256,
      sourceUrl: 'https://pictory.ai/features',
    },
  ],
  nowUnixSec: FIXED_NOW_UNIX,
};

describe('marketing-execution-schemas & guards', () => {
  it('exposes 3 MCP tool descriptors restricted to direct-brand networks', () => {
    expect(MARKETING_EXECUTION_TOOL_NAMES).toEqual([
      'sophia_execute_marketing_campaign',
      'sophia_compile_geo_seo_pack',
      'sophia_pull_marketing_telemetry',
    ]);
    expect(MARKETING_EXECUTION_TOOL_DESCRIPTORS).toHaveLength(3);
    const serialized = JSON.stringify(MARKETING_EXECUTION_TOOL_DESCRIPTORS);
    expect(serialized).toContain('firstpromoter');
    expect(serialized).not.toContain('partnerstack');
    expect(serialized).not.toContain('clickbank');
  });

  it('enforces SSRF-safe public https:// URLs including IPv6, CGNAT, and trailing-dot bypasses', () => {
    expect(isSafePublicHttpsUrl('https://pictory.ai/pricing')).toBe(true);
    expect(isSafePublicHttpsUrl('http://pictory.ai/pricing')).toBe(false);
    expect(isSafePublicHttpsUrl(`https://${'demoUser'}:${'demoSecret'}@pictory.ai`)).toBe(false);
    expect(isSafePublicHttpsUrl('https://localhost/admin')).toBe(false);
    expect(isSafePublicHttpsUrl('https://sub.localhost/admin')).toBe(false);
    expect(isSafePublicHttpsUrl('https://localhost./admin')).toBe(false);
    expect(isSafePublicHttpsUrl('https://127.0.0.1/internal')).toBe(false);
    expect(isSafePublicHttpsUrl('https://127.0.0.2/internal')).toBe(false);
    expect(isSafePublicHttpsUrl('https://0.0.0.0/meta')).toBe(false);
    expect(isSafePublicHttpsUrl('https://0.1.2.3/meta')).toBe(false);
    expect(isSafePublicHttpsUrl('https://100.64.0.1/cgnat')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[::1]/meta')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[::ffff:127.0.0.1]/')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[::ffff:169.254.169.254]/latest/meta-data')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[64:ff9b::169.254.169.254]/')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[fc00::1]/')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[fe80::1]/')).toBe(false);
    expect(isSafePublicHttpsUrl('https://[::]/')).toBe(false);
    expect(isSafePublicHttpsUrl('https://service.local/api')).toBe(false);
    expect(isSafePublicHttpsUrl('https://service.local./api')).toBe(false);
    expect(isSafePublicHttpsUrl('https://metadata.internal/latest')).toBe(false);
    expect(isSafePublicHttpsUrl('https://10.0.0.1/secret')).toBe(false);
    expect(isSafePublicHttpsUrl('https://192.168.1.10/secret')).toBe(false);
    expect(isSafePublicHttpsUrl('https://169.254.169.254/latest')).toBe(false);
    expect(isSafePublicHttpsUrl('https://172.16.0.5/secret')).toBe(false);
    expect(isSafePublicHttpsUrl('not-a-url')).toBe(false);
  });

  it('validates direct-brand networks and blocks intermediaries', () => {
    for (const net of ['direct', 'FirstPromoter', 'rewardful', 'tolt', 'promotekit']) {
      const res = validateDirectBrandNetwork(net);
      expect(res.ok).toBe(true);
    }
    for (const blocked of ['partnerstack', 'impact', 'clickbank', 'commissionjunction']) {
      const res = validateDirectBrandNetwork(blocked);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.message).toContain('Blocked intermediary marketplace');
    }
    const unknown = validateDirectBrandNetwork('mysterynet');
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.message).toContain('Unsupported network');
  });

  it('detects banned manipulative hype phrases including NFD-decomposed Vietnamese', () => {
    expect(detectBannedHypePhrase('Earn guaranteed millions this week!')).toBe('guaranteed millions');
    expect(detectBannedHypePhrase('Claim 100% free money now')).toBe('100% free money');
    expect(detectBannedHypePhrase('How to get rich overnight with AI')).toBe('get rich overnight');
    expect(detectBannedHypePhrase('Bí quyết kiếm tiền tỷ chắc chắn 2026')).toBe('kiếm tiền tỷ chắc chắn');
    expect(detectBannedHypePhrase('kiếm tiền tỷ chắc chắn'.normalize('NFD'))).toBe(
      'kiếm tiền tỷ chắc chắn',
    );
    expect(detectBannedHypePhrase('Urgent fake countdown timer')).toBe('fake countdown');
    expect(detectBannedHypePhrase('Verified 14-day free trial on official pricing page')).toBeNull();
  });
});

describe('handleExecuteMarketingCampaign', () => {
  it('compiles a complete EN campaign pack with 1-long+3-short, HyperFrames 60fps, UCB1, GEO, and prime schedule', () => {
    const res = handleExecuteMarketingCampaign(BASE_CAMPAIGN_ARGS, CTX);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const data = res.data as {
      ownerId: string;
      campaignId: string;
      settlementModel: string;
      payoutHandledBySophia: boolean;
      shopifyRequired: boolean;
      verifiedClaimCount: number;
      videoProductionPack: {
        packRatio: string;
        slots: Array<{
          slotId: string;
          resolution: string;
          conversionPreScore: { score: number; grade: 'A' | 'B' };
          verifiedClaimRef: { evidenceSha256: string };
        }>;
      };
      hyperframesMotionPack: {
        fps: number;
        license: string;
        blocks: Array<{ blockId: string; evidenceSha256?: string }>;
      };
      ucb1HookExperiment: {
        explorationConstant: number;
        cullThresholdImpressions: number;
        arms: Array<{ armSuffix: string; routingUrl: string }>;
      };
      geoHubAssets: { reviewUrl: string; reviewMarkdownUrl: string };
      primeSchedule: { videoLocale: string };
    };

    expect(data.ownerId).toBe(CTX.ownerId);
    expect(data.campaignId).toBe('camp_pictory_q1');
    expect(data.settlementModel).toBe('brand_direct_to_creator');
    expect(data.payoutHandledBySophia).toBe(false);
    expect(data.shopifyRequired).toBe(false);
    expect(data.verifiedClaimCount).toBe(1);

    expect(data.videoProductionPack.packRatio).toBe('1_long_3_short');
    expect(data.videoProductionPack.slots).toHaveLength(4);
    expect(data.videoProductionPack.slots[0]?.resolution).toBe('1920x1080');
    expect(data.videoProductionPack.slots[1]?.resolution).toBe('1080x1920');
    for (const slot of data.videoProductionPack.slots) {
      expect(slot.conversionPreScore.score).toBeGreaterThanOrEqual(80);
      expect(['A', 'B']).toContain(slot.conversionPreScore.grade);
      expect(slot.verifiedClaimRef.evidenceSha256).toBe(VALID_SHA256);
    }

    expect(data.hyperframesMotionPack.fps).toBe(60);
    expect(data.hyperframesMotionPack.license).toBe('Apache-2.0');
    const proofBlock = data.hyperframesMotionPack.blocks.find(
      (b) => b.blockId === 'verified_claim_proof_card',
    );
    expect(proofBlock?.evidenceSha256).toBe(VALID_SHA256);

    expect(data.ucb1HookExperiment.explorationConstant).toBe(1.414);
    expect(data.ucb1HookExperiment.cullThresholdImpressions).toBe(200);
    expect(data.ucb1HookExperiment.arms.map((a) => a.armSuffix)).toEqual([
      '_ab_h1',
      '_ab_h2',
      '_ab_h3',
    ]);
    expect(data.ucb1HookExperiment.arms[0]?.routingUrl).toContain('/api/track/pictory');
    expect(data.ucb1HookExperiment.arms[0]?.routingUrl).toContain('mode=coupon_micro_bridge');
    expect(data.geoHubAssets.reviewUrl).toContain('/en/review/pictory');
    expect(data.geoHubAssets.reviewMarkdownUrl).toContain('/en/review/pictory/md');
    expect(data.primeSchedule.videoLocale).toBe('en');
  });

  it('supports VI locale, custom hookVariants, direct_302_bypass, and global 12-locale geo_review_presell', () => {
    const viRes = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        locale: 'vi',
        vanityCoupon: 'SOPHIA25',
        routingMode: 'direct_302_bypass',
        hookVariants: [
          'Xem cách Pictory cắt 10 phút dựng video xuống còn 60 giây.',
          'Màn hình thật: dán kịch bản và xuất phụ đề tự động.',
        ],
      },
      CTX,
    );
    expect(viRes.ok).toBe(true);
    if (viRes.ok) {
      const data = viRes.data as {
        ucb1HookExperiment: { arms: Array<{ routingUrl: string; hookText: string }> };
        geoHubAssets: { reviewUrl: string };
      };
      expect(data.ucb1HookExperiment.arms[0]?.routingUrl).toContain('mode=direct_302_bypass');
      expect(data.ucb1HookExperiment.arms[0]?.hookText).toContain('Pictory');
      expect(data.geoHubAssets.reviewUrl).toContain('/vi/review/pictory');
    }

    const jaRes = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        dealSlug: undefined,
        nowUnixSec: undefined,
        brandName: '!!!',
        campaignId: '!!!',
        locale: 'ja',
        routingMode: 'geo_review_presell',
        hookVariants: [
          'Quick demo',
          'Watch live dashboard walkthrough in 30 seconds.',
          'Partner savings breakdown with transparent direct SaaS terms.',
          'Reserve hook 4 for post-cull UCB1 rotation.',
          'Reserve hook 5 for localized creator variant.',
        ],
      },
      CTX,
    );
    expect(jaRes.ok).toBe(true);
    if (jaRes.ok) {
      const data = jaRes.data as {
        dealSlug: string;
        ucb1HookExperiment: {
          arms: Array<{ routingUrl: string }>;
          reserveHookVariants: string[];
        };
        primeSchedule: { videoLocale: string };
      };
      expect(data.dealSlug).toBe('saas-offer');
      expect(data.ucb1HookExperiment.arms[0]?.routingUrl).toContain('/en/review/saas-offer');
      expect(data.ucb1HookExperiment.reserveHookVariants).toHaveLength(2);
      expect(data.primeSchedule.videoLocale).toBe('ja');
    }
  });

  it('rejects intermediary networks, missing approval, invalid sha256, and hype claims', () => {
    expect(handleExecuteMarketingCampaign(undefined, CTX).ok).toBe(false);

    const shortApproval = handleExecuteMarketingCampaign(
      { ...BASE_CAMPAIGN_ARGS, humanApprovalProof: 'ok' },
      CTX,
    );
    expect(shortApproval.ok).toBe(false);

    const badSha = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        verifiedClaims: [
          {
            claim: 'Valid factual claim',
            evidenceSha256: 'not-a-sha256',
            sourceUrl: 'https://pictory.ai/features',
          },
        ],
      },
      CTX,
    );
    expect(badSha.ok).toBe(false);

    for (const intermediary of ['partnerstack', 'impact', 'clickbank']) {
      const res = handleExecuteMarketingCampaign(
        { ...BASE_CAMPAIGN_ARGS, network: intermediary },
        CTX,
      );
      expect(res.ok).toBe(false);
    }

    const hypeClaim = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        verifiedClaims: [
          {
            claim: 'Make guaranteed millions using this workflow',
            evidenceSha256: VALID_SHA256,
            sourceUrl: 'https://pictory.ai/features',
          },
        ],
      },
      CTX,
    );
    expect(hypeClaim.ok).toBe(false);

    const hypeHook = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        hookVariants: ['How to get rich overnight with zero effort'],
      },
      CTX,
    );
    expect(hypeHook.ok).toBe(false);

    const hypeDisclosure = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        disclosureText: '#ad Affiliate Disclosure with fake countdown urgency timer.',
      },
      CTX,
    );
    expect(hypeDisclosure.ok).toBe(false);
  });
});

describe('handleCompileGeoSeoPack', () => {
  it('compiles Dual-Read GEO routes and includes SoftwareApplication offers only when price is supplied', () => {
    const withPrice = handleCompileGeoSeoPack(
      {
        brandName: 'Pictory',
        dealSlug: 'pictory',
        productUrl: 'https://pictory.ai',
        network: 'firstpromoter',
        locale: 'en',
        vanityCoupon: 'SOPHIA20',
        entryMonthlyPriceUsd: 25,
        freeTrialDays: 14,
        commissionTerms: '20% recurring lifetime',
        evidenceSha256: VALID_SHA256,
        disclosureText: '#ad Custom FTC disclosure verified by Sophia editorial team.',
      },
      CTX,
    );
    expect(withPrice.ok).toBe(true);
    if (!withPrice.ok) return;

    const data = withPrice.data as {
      zeroShopifyDependency: boolean;
      dualReadRoutes: Array<{ routeType: string; htmlUrl: string; markdownUrl: string }>;
      jsonLd: { '@graph': Array<Record<string, unknown>> };
      serializedJsonLd: string;
      disclosure: { position: string; text: string };
      couponBridgeCta: { maxPayloadBytes: number; bridgeUrl: string; ctaLabel: string };
    };

    expect(data.zeroShopifyDependency).toBe(true);
    expect(data.dualReadRoutes.map((r) => r.routeType)).toEqual(['review', 'compare', 'best', 'deals']);
    for (const route of data.dualReadRoutes) {
      expect(route.markdownUrl).toBe(`${route.htmlUrl}/md`);
    }

    const appNode = data.jsonLd['@graph'][0];
    expect(appNode?.['@type']).toBe('SoftwareApplication');
    expect(appNode?.offers).toEqual({
      '@type': 'Offer',
      price: 25,
      priceCurrency: 'USD',
      url: 'https://pictory.ai',
    });
    expect(data.jsonLd['@graph'][1]?.['@type']).toBe('FAQPage');
    expect(data.jsonLd['@graph'][2]?.['@type']).toBe('BreadcrumbList');
    expect(data.serializedJsonLd).not.toContain('</script>');
    expect(data.disclosure.position).toBe('above_the_fold');
    expect(data.couponBridgeCta.maxPayloadBytes).toBe(4096);
    expect(data.couponBridgeCta.bridgeUrl).toContain('coupon=SOPHIA20');
  });

  it('omits offers in JSON-LD when entryMonthlyPriceUsd is unknown and supports VI/EN zero-trial branches', () => {
    const viNoPrice = handleCompileGeoSeoPack(
      {
        brandName: 'Tolt',
        productUrl: 'https://tolt.io',
        network: 'tolt',
        locale: 'vi',
        freeTrialDays: 0,
        evidenceSha256: VALID_SHA256,
      },
      CTX,
    );
    expect(viNoPrice.ok).toBe(true);
    if (viNoPrice.ok) {
      const data = viNoPrice.data as {
        jsonLd: { '@graph': Array<Record<string, unknown>> };
        disclosure: { text: string };
        couponBridgeCta: { vanityCoupon: string | null; ctaLabel: string };
      };
      expect(data.jsonLd['@graph'][0]?.offers).toBeUndefined();
      expect(data.disclosure.text).toContain('Công bố Affiliate');
      expect(data.couponBridgeCta.vanityCoupon).toBeNull();
      expect(data.couponBridgeCta.ctaLabel).toContain('Mở trang đối tác');
    }

    const viWithCouponAndTrial = handleCompileGeoSeoPack(
      {
        brandName: 'Rewardful',
        productUrl: 'https://rewardful.com',
        network: 'rewardful',
        locale: 'vi',
        vanityCoupon: 'VN20',
        freeTrialDays: 7,
        commissionTerms: '30% recurring 12 months',
        evidenceSha256: VALID_SHA256,
      },
      CTX,
    );
    expect(viWithCouponAndTrial.ok).toBe(true);

    const enZeroTrial = handleCompileGeoSeoPack(
      {
        brandName: '!!!',
        productUrl: 'https://example.com',
        network: 'direct',
        locale: 'en',
        freeTrialDays: 0,
        evidenceSha256: VALID_SHA256,
      },
      CTX,
    );
    expect(enZeroTrial.ok).toBe(true);
  });

  it('rejects invalid sha256, intermediary networks, hype copy, and escapes </script> XSS in JSON-LD', () => {
    expect(handleCompileGeoSeoPack(undefined, CTX).ok).toBe(false);
    expect(
      handleCompileGeoSeoPack(
        {
          brandName: 'BadCo',
          productUrl: 'https://badco.com',
          network: 'partnerstack',
          evidenceSha256: VALID_SHA256,
        },
        CTX,
      ).ok,
    ).toBe(false);
    expect(
      handleCompileGeoSeoPack(
        {
          brandName: 'BadHash',
          productUrl: 'https://badhash.com',
          network: 'direct',
          evidenceSha256: '1234',
        },
        CTX,
      ).ok,
    ).toBe(false);

    const hypeGeo = handleCompileGeoSeoPack(
      {
        brandName: 'Pictory',
        productUrl: 'https://pictory.ai',
        network: 'firstpromoter',
        evidenceSha256: VALID_SHA256,
        commissionTerms: 'Earn guaranteed millions overnight',
      },
      CTX,
    );
    expect(hypeGeo.ok).toBe(false);

    const xssRes = handleCompileGeoSeoPack(
      {
        brandName: 'Pictory</script><img src=x>',
        dealSlug: 'pictory',
        productUrl: 'https://pictory.ai',
        network: 'firstpromoter',
        evidenceSha256: VALID_SHA256,
      },
      CTX,
    );
    expect(xssRes.ok).toBe(true);
    if (xssRes.ok) {
      const data = xssRes.data as { serializedJsonLd: string };
      expect(data.serializedJsonLd).toContain('\\u003c/script>');
      expect(data.serializedJsonLd).not.toContain('</script>');
    }
  });
});

describe('handlePullMarketingTelemetry', () => {
  it('ranks UCB1 winner, culls dead hooks, and diagnoses healthy funnel', () => {
    const res = handlePullMarketingTelemetry(
      {
        campaignId: 'camp_01',
        brandName: 'Pictory',
        network: 'firstpromoter',
        expectedUsd: 200,
        reportedPortalUsd: 198,
        locale: 'en',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 'pictory_ab_h1',
            impressions3s: 600,
            retainedAt3s: 360,
            bridgeClicks: 40,
            couponCopies: 28,
            outboundVendorClicks: 25,
            attributedRevenueUsd: 180,
          },
          {
            variantId: 'h2',
            subId: 'pictory_ab_h2',
            impressions3s: 400,
            retainedAt3s: 200,
            bridgeClicks: 20,
            couponCopies: 10,
            outboundVendorClicks: 10,
            attributedRevenueUsd: 20,
          },
          {
            variantId: 'h3_dead_retention',
            subId: 'pictory_ab_h3',
            impressions3s: 250,
            retainedAt3s: 60,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 0,
          },
          {
            variantId: 'h4_dead_zero_clicks',
            subId: 'pictory_ab_h4',
            impressions3s: 220,
            retainedAt3s: 110,
            bridgeClicks: 3,
            couponCopies: 1,
            outboundVendorClicks: 0,
            attributedRevenueUsd: 0,
          },
        ],
      },
      CTX,
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const data = res.data as {
      winningVariantId: string | null;
      culledDeadHookIds: string[];
      funnelMetrics: { hookRetention3sPct: number; bridgeCtrPct: number; epcUsd: number };
      reconciliation: { varianceUsd: number; variancePct: number };
      bottleneckDiagnosis: { code: string };
    };

    expect(data.winningVariantId).toBe('h1');
    expect(data.culledDeadHookIds).toEqual(['h3_dead_retention', 'h4_dead_zero_clicks']);
    expect(data.funnelMetrics.hookRetention3sPct).toBeGreaterThan(35);
    expect(data.funnelMetrics.epcUsd).toBeGreaterThan(0);
    expect(data.reconciliation.varianceUsd).toBe(-2);
    expect(data.reconciliation.variancePct).toBe(-1);
    expect(data.bottleneckDiagnosis.code).toBe('FUNNEL_HEALTHY_SCALE_WINNER');
  });

  it('handles unexplored arms (EXPLORE_PRIORITY), all-culled arms, and tie-breaking', () => {
    const unexplored = handlePullMarketingTelemetry(
      {
        campaignId: 'camp_new',
        brandName: 'Tolt',
        network: 'tolt',
        locale: 'vi',
        reportedPortalUsd: 15,
        hookVariants: [
          {
            variantId: 'h_zero',
            subId: 'tolt_h1',
            impressions3s: 0,
            retainedAt3s: 0,
            bridgeClicks: 0,
            couponCopies: 0,
            outboundVendorClicks: 0,
            attributedRevenueUsd: 0,
          },
        ],
      },
      CTX,
    );
    expect(unexplored.ok).toBe(true);
    if (unexplored.ok) {
      const data = unexplored.data as {
        winningVariantId: string | null;
        reconciliation: { variancePct: number };
        variants: Array<{ ucb1Score: number | string }>;
        bottleneckDiagnosis: { code: string };
      };
      expect(data.variants[0]?.ucb1Score).toBe('EXPLORE_PRIORITY');
      expect(data.winningVariantId).toBe('h_zero');
      expect(data.reconciliation.variancePct).toBe(100);
      expect(data.bottleneckDiagnosis.code).toBe('STAGE_0_INSUFFICIENT_DATA');
    }

    const allCulled = handlePullMarketingTelemetry(
      {
        campaignId: 'camp_dead',
        brandName: 'Tolt',
        network: 'tolt',
        hookVariants: [
          {
            variantId: 'h_dead',
            subId: 'tolt_dead',
            impressions3s: 300,
            retainedAt3s: 50,
            bridgeClicks: 0,
            couponCopies: 0,
            outboundVendorClicks: 0,
            attributedRevenueUsd: 0,
          },
        ],
      },
      CTX,
    );
    expect(allCulled.ok).toBe(true);
    if (allCulled.ok) {
      const data = allCulled.data as {
        winningVariantId: string | null;
        culledDeadHookIds: string[];
        bottleneckDiagnosis: { code: string };
      };
      expect(data.winningVariantId).toBeNull();
      expect(data.culledDeadHookIds).toEqual(['h_dead']);
      expect(data.bottleneckDiagnosis.code).toBe('STAGE_1_DEAD_HOOK_3S');
    }

    const tieBreak = handlePullMarketingTelemetry(
      {
        campaignId: 'camp_tie',
        brandName: 'Tolt',
        network: 'tolt',
        hookVariants: [
          {
            variantId: 'h_a',
            subId: 'a',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 10,
          },
          {
            variantId: 'h_b',
            subId: 'b',
            impressions3s: 100,
            retainedAt3s: 70,
            bridgeClicks: 10,
            couponCopies: 5,
            outboundVendorClicks: 4,
            attributedRevenueUsd: 20,
          },
          {
            variantId: 'h_c',
            subId: 'c',
            impressions3s: 100,
            retainedAt3s: 80,
            bridgeClicks: 10,
            couponCopies: 5,
            outboundVendorClicks: 4,
            attributedRevenueUsd: 20,
          },
        ],
      },
      CTX,
    );
    expect(tieBreak.ok).toBe(true);
    if (tieBreak.ok) {
      const data = tieBreak.data as { winningVariantId: string };
      expect(data.winningVariantId).toBe('h_c');
    }
  });

  it('diagnoses every funnel bottleneck stage in both EN and VI', () => {
    const scenarios = [
      {
        expectedCode: 'STAGE_0_INSUFFICIENT_DATA',
        args: {
          hookVariants: [
            {
              variantId: 'v1',
              subId: 's1',
              impressions3s: 0,
              retainedAt3s: 0,
              bridgeClicks: 0,
              couponCopies: 0,
              outboundVendorClicks: 0,
              attributedRevenueUsd: 0,
            },
          ],
        },
      },
      {
        expectedCode: 'STAGE_1_DEAD_HOOK_3S',
        args: {
          hookVariants: [
            {
              variantId: 'v1',
              subId: 's1',
              impressions3s: 100,
              retainedAt3s: 20,
              bridgeClicks: 5,
              couponCopies: 2,
              outboundVendorClicks: 2,
              attributedRevenueUsd: 10,
            },
          ],
        },
      },
      {
        expectedCode: 'STAGE_2_LOW_BRIDGE_CTR',
        args: {
          hookVariants: [
            {
              variantId: 'v1',
              subId: 's1',
              impressions3s: 1000,
              retainedAt3s: 500,
              bridgeClicks: 5,
              couponCopies: 3,
              outboundVendorClicks: 3,
              attributedRevenueUsd: 30,
            },
          ],
        },
      },
      {
        expectedCode: 'STAGE_3_COUPON_BRIDGE_DROPOFF',
        args: {
          hookVariants: [
            {
              variantId: 'v1',
              subId: 's1',
              impressions3s: 500,
              retainedAt3s: 250,
              bridgeClicks: 50,
              couponCopies: 40,
              outboundVendorClicks: 5,
              attributedRevenueUsd: 25,
            },
          ],
        },
      },
      {
        expectedCode: 'STAGE_4_ATTRIBUTION_RECONCILIATION_GAP',
        args: {
          expectedUsd: 500,
          reportedPortalUsd: 300,
          hookVariants: [
            {
              variantId: 'v1',
              subId: 's1',
              impressions3s: 500,
              retainedAt3s: 260,
              bridgeClicks: 30,
              couponCopies: 20,
              outboundVendorClicks: 15,
              attributedRevenueUsd: 500,
            },
          ],
        },
      },
      {
        expectedCode: 'FUNNEL_HEALTHY_SCALE_WINNER',
        args: {
          expectedUsd: 500,
          reportedPortalUsd: 500,
          hookVariants: [
            {
              variantId: 'v1',
              subId: 's1',
              impressions3s: 500,
              retainedAt3s: 280,
              bridgeClicks: 30,
              couponCopies: 20,
              outboundVendorClicks: 18,
              attributedRevenueUsd: 500,
            },
          ],
        },
      },
    ];

    for (const locale of ['en', 'vi'] as const) {
      for (const scenario of scenarios) {
        const res = handlePullMarketingTelemetry(
          {
            campaignId: `camp_${scenario.expectedCode}_${locale}`,
            brandName: 'Pictory',
            network: 'direct',
            locale,
            ...scenario.args,
          },
          CTX,
        );
        expect(res.ok).toBe(true);
        if (res.ok) {
          const data = res.data as { bottleneckDiagnosis: { code: string; summary: string } };
          expect(data.bottleneckDiagnosis.code).toBe(scenario.expectedCode);
          expect(data.bottleneckDiagnosis.summary.length).toBeGreaterThan(10);
        }
      }
    }
  });

  it('rejects intermediary networks, invalid schemas, and impossible funnel inversions', () => {
    expect(handlePullMarketingTelemetry(undefined, CTX).ok).toBe(false);

    const intermediary = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'impact',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 's1',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 10,
          },
        ],
      },
      CTX,
    );
    expect(intermediary.ok).toBe(false);

    const badRetention = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'direct',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 's1',
            impressions3s: 50,
            retainedAt3s: 60,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 10,
          },
        ],
      },
      CTX,
    );
    expect(badRetention.ok).toBe(false);
    if (!badRetention.ok) expect(badRetention.message).toContain('retainedAt3s');

    const badCoupons = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'direct',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 's1',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 8,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 10,
          },
        ],
      },
      CTX,
    );
    expect(badCoupons.ok).toBe(false);
    if (!badCoupons.ok) expect(badCoupons.message).toContain('couponCopies');

    const badBridgeClicks = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'direct',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 's1',
            impressions3s: 10,
            retainedAt3s: 5,
            bridgeClicks: 20,
            couponCopies: 1,
            outboundVendorClicks: 1,
            attributedRevenueUsd: 10,
          },
        ],
      },
      CTX,
    );
    expect(badBridgeClicks.ok).toBe(false);
    if (!badBridgeClicks.ok) expect(badBridgeClicks.message).toContain('bridgeClicks');

    const badOutbound = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'direct',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 's1',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 9,
            attributedRevenueUsd: 10,
          },
        ],
      },
      CTX,
    );
    expect(badOutbound.ok).toBe(false);
    if (!badOutbound.ok) expect(badOutbound.message).toContain('outboundVendorClicks');

    const duplicateVariant = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'direct',
        hookVariants: [
          {
            variantId: 'dup',
            subId: 's1',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 10,
          },
          {
            variantId: 'dup',
            subId: 's2',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 10,
          },
        ],
      },
      CTX,
    );
    expect(duplicateVariant.ok).toBe(false);
    if (!duplicateVariant.ok) expect(duplicateVariant.message).toContain('Duplicate variantId');

    const overflowRevenue = handlePullMarketingTelemetry(
      {
        campaignId: 'c1',
        brandName: 'Brand',
        network: 'direct',
        hookVariants: [
          {
            variantId: 'h1',
            subId: 's1',
            impressions3s: 100,
            retainedAt3s: 50,
            bridgeClicks: 5,
            couponCopies: 2,
            outboundVendorClicks: 2,
            attributedRevenueUsd: 1e308,
          },
        ],
      },
      CTX,
    );
    expect(overflowRevenue.ok).toBe(false);
  });
});

describe('authoredCreativeOverrides (Claude Code Director Passthrough)', () => {
  it('preserves 100% verbatim Claude Code authored hooks, transcripts, CTAs, B-roll prompts, and HyperFrames kinetic copy', () => {
    const authoredHook = 'Stop wasting 4 hours editing — watch Pictory turn 1 script into 3 Shorts live.';
    const authoredTranscript =
      'Stop wasting 4 hours editing — watch Pictory turn 1 script into 3 Shorts live. Here on the real dashboard screen, every caption aligns automatically. Apply code CREATOR25 in the pinned comment.';
    const authoredCta = 'Grab partner code CREATOR25 in the pinned comment right now.';
    const authoredBroll = [
      'Close-up 1.85x zoom on Pictory browser timeline auto-captioning a real script',
      'Split-screen 60/40 founder talking head above live dashboard export progress bar',
    ];

    const res = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        vanityCoupon: 'CREATOR25',
        authoredCreativeOverrides: {
          slots: [
            {
              slotId: 'short_01',
              spokenHook: authoredHook,
              fullTranscript: authoredTranscript,
              cta: authoredCta,
              brollVisualPrompts: authoredBroll,
            },
          ],
          hyperframesKineticCopy: {
            hookBannerText: '1 SCRIPT -> 3 SHORTS IN 90s',
            proofCalloutText: 'Verified Browser Captioning · Zero Watermark',
            couponToastText: 'CODE: CREATOR25 · PINNED LINK',
          },
        },
      },
      CTX,
    );

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const data = res.data as {
      creativeSource: string;
      videoProductionPack: {
        creativeSource: string;
        slots: Array<{
          slotId: string;
          creativeSource: string;
          hook: string;
          spokenTranscript: string;
          cta?: string;
          brollVisualPrompts?: string[];
          conversionPreScore: { score: number; grade: 'A' | 'B' };
        }>;
      };
      hyperframesMotionPack: {
        creativeSource: string;
        hyperframesKineticCopy?: {
          hookBannerText?: string;
          proofCalloutText?: string;
          couponToastText?: string;
        };
        blocks: Array<{ blockId: string; purpose: string; authoredText?: string; creativeSource?: string }>;
      };
    };

    expect(data.creativeSource).toBe('claude_code_director_override');
    expect(data.videoProductionPack.creativeSource).toBe('claude_code_director_override');

    const short1 = data.videoProductionPack.slots.find((s) => s.slotId === 'short_01');
    const long1 = data.videoProductionPack.slots.find((s) => s.slotId === 'long_01');
    expect(short1?.creativeSource).toBe('claude_code_director_override');
    expect(short1?.hook).toBe(authoredHook);
    expect(short1?.spokenTranscript).toBe(authoredTranscript);
    expect(short1?.cta).toBe(authoredCta);
    expect(short1?.brollVisualPrompts).toEqual(authoredBroll);
    expect(short1?.conversionPreScore.grade).toBe('A');
    expect(long1?.creativeSource).toBe('sophia_verified_template');

    expect(data.hyperframesMotionPack.creativeSource).toBe('claude_code_director_override');
    expect(data.hyperframesMotionPack.hyperframesKineticCopy?.hookBannerText).toBe(
      '1 SCRIPT -> 3 SHORTS IN 90s',
    );
    const hookBlock = data.hyperframesMotionPack.blocks.find((b) => b.blockId === 'hook_kinetic_banner');
    const zoomBlock = data.hyperframesMotionPack.blocks.find((b) => b.blockId === 'live_ui_callout_zoom');
    const couponBlock = data.hyperframesMotionPack.blocks.find(
      (b) => b.blockId === 'coupon_lower_third_toast',
    );
    expect(hookBlock?.authoredText).toBe('1 SCRIPT -> 3 SHORTS IN 90s');
    expect(zoomBlock?.authoredText).toBe('Verified Browser Captioning · Zero Watermark');
    expect(couponBlock?.authoredText).toBe('CODE: CREATOR25 · PINNED LINK');
  });

  it('rejects manipulative hype or fake scarcity inside authoredCreativeOverrides (NFC-normalized)', () => {
    const badTranscript = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        authoredCreativeOverrides: {
          slots: [
            {
              slotId: 'long_01',
              fullTranscript:
                'Watch this live screen demo and earn guaranteed millions from affiliate videos this weekend.',
            },
          ],
        },
      },
      CTX,
    );
    expect(badTranscript.ok).toBe(false);
    if (!badTranscript.ok) {
      expect(badTranscript.code).toBe('INVALID_PARAMS');
      expect(badTranscript.message).toContain('guaranteed millions');
    }

    const badKinetic = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        authoredCreativeOverrides: {
          hyperframesKineticCopy: {
            hookBannerText: 'Bí quyết ' + 'kiếm tiền tỷ chắc chắn'.normalize('NFD'),
          },
        },
      },
      CTX,
    );
    expect(badKinetic.ok).toBe(false);
    if (!badKinetic.ok) {
      expect(badKinetic.code).toBe('INVALID_PARAMS');
      expect(badKinetic.message).toContain('kiếm tiền tỷ chắc chắn');
    }

    const badBroll = handleExecuteMarketingCampaign(
      {
        ...BASE_CAMPAIGN_ARGS,
        authoredCreativeOverrides: {
          slots: [
            {
              slotId: 'short_02',
              brollVisualPrompts: ['Show a fake countdown timer blinking red on screen'],
            },
          ],
        },
      },
      CTX,
    );
    expect(badBroll.ok).toBe(false);
    if (!badBroll.ok) {
      expect(badBroll.message).toContain('fake countdown');
    }
  });
});
