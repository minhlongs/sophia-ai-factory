/**
 * ZAi Deep Economics Engine & 18-Signature Fingerprinting — Unit Tests
 *
 * Covers: all 18 network signatures across 7 networks, 4 fingerprint states,
 * Bear/Base/Bull churn + refund + attribution-loss math, S2S signup-lock boost,
 * COOKIE_SHORTER_THAN_TRIAL hard reject, strict termsEstimated ceiling,
 * break-even 4-beat views, probe tier routing, and deterministic 3-Angle Hook Packs.
 */

import { describe, it, expect } from 'vitest';
import {
  BLOCKED_INTERMEDIARY_NETWORKS,
  DIRECT_BRAND_SAAS_NETWORKS,
  isBlockedIntermediaryMarketplace,
  isDirectBrandSaasSettlement,
} from '../zai-radar-types';
import {
  ZAI_NETWORK_SIGNATURES,
  buildEvidenceHookPack,
  computeBreakEvenViews4Beat,
  computeRigorousDealEconomics,
  detectNetworkAndFingerprint,
} from '../zai-economics-engine';

describe('detectNetworkAndFingerprint (direct-brand + 13 blocked intermediary marketplaces & 4 states)', () => {
  const SIGNATURE_CASES: readonly {
    readonly id: string;
    readonly network: string;
    readonly html: string;
    readonly headers?: Record<string, string>;
    readonly expectedState: string;
  }[] = [
    {
      id: 'firstpromoter:fpr_js',
      network: 'firstpromoter',
      html: '<script src="https://cdn.firstpromoter.com/fpr.js"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'firstpromoter:fpr_init',
      network: 'firstpromoter',
      html: `<script>fpr('init', { cid: 'abc123' });</script>`,
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'firstpromoter:portal',
      network: 'firstpromoter',
      html: '<a href="https://acme.firstpromoter.com/signup">Affiliates</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'firstpromoter:param',
      network: 'firstpromoter',
      html: '<a href="https://acme.com/?fpr=sophia42">Ref</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'firstpromoter:cookie',
      network: 'firstpromoter',
      html: '<html><body>Clean page</body></html>',
      headers: { 'set-cookie': '_fprom_tid=xyz999; Path=/; Secure' },
      expectedState: 'currently_detected',
    },
    {
      id: 'rewardful:rw_js',
      network: 'rewardful',
      html: '<script async src="https://r.wdfl.co/rw.js" data-rewardful="123"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'rewardful:portal',
      network: 'rewardful',
      html: '<a href="https://tella.getrewardful.com/signup">Join</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'rewardful:via',
      network: 'rewardful',
      html: '<a href="https://tella.com/?via=creator">Try</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'tolt:tolt_js',
      network: 'tolt',
      html: '<script src="https://cdn.tolt.io/tolt.js" data-tolt="abc"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'tolt:portal',
      network: 'tolt',
      html: '<a href="https://acme.tolt.io/login">Affiliate Portal</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'promotekit:js',
      network: 'promotekit',
      html: '<script async src="https://cdn.promotekit.com/promotekit.js" data-promotekit="abc"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'promotekit:portal',
      network: 'promotekit',
      html: '<a href="https://acme.promotekit.com/signup">Affiliate Portal</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'partnerstack:gs_js',
      network: 'partnerstack',
      html: '<script src="https://gs.partnerstack.com/js/growsumo.min.js"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'partnerstack:portal',
      network: 'partnerstack',
      html: '<a href="https://dash.partnerstack.com/handshake/elevenlabs">Partners</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'impact:utt_js',
      network: 'impact',
      html: '<script src="https://utt.impactcdn.com/A123456.js"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'impact:portal',
      network: 'impact',
      html: '<a href="https://semrush.pxf.io/c/12345">Semrush Partner</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'dub:analytics_js',
      network: 'dub',
      html: '<script src="https://www.dubcdn.com/analytics/script.js"></script>',
      expectedState: 'confirmed_active_integration',
    },
    {
      id: 'dub:portal',
      network: 'dub',
      html: '<a href="https://partners.dub.co/n8n">Partner with us</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'cj:portal',
      network: 'cj',
      html: '<a href="https://www.anrdoezrs.net/click-12345-67890">CJ Affiliate</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'shareasale:portal',
      network: 'shareasale',
      html: '<a href="https://www.shareasale.com/r.cfm?b=123&u=456">ShareASale</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'awin:portal',
      network: 'awin',
      html: '<a href="https://www.awin1.com/cread.php?awinmid=123">Awin</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'clickbank:portal',
      network: 'clickbank',
      html: '<a href="https://abc123.hop.clickbank.net/">ClickBank</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'rakuten:portal',
      network: 'rakuten',
      html: '<a href="https://click.linksynergy.com/deeplink?id=123">Rakuten</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'digistore24:portal',
      network: 'digistore24',
      html: '<a href="https://www.digistore24.com/redir/12345/aff/">Digistore24</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'jvzoo:portal',
      network: 'jvzoo',
      html: '<a href="https://www.jvzoo.com/c/12345/67890">JVZoo</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'warriorplus:portal',
      network: 'warriorplus',
      html: '<a href="https://warriorplus.com/o2/a/abc/0">WarriorPlus</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'accesstrade:portal',
      network: 'accesstrade',
      html: '<a href="https://click.accesstrade.vn/adv.php?rk=123">AccessTrade</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'partnerize:portal',
      network: 'partnerize',
      html: '<a href="https://brand.prf.hn/click/camref:12345">Partnerize</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'direct:ref_param',
      network: 'direct',
      html: '<a href="https://saas.example/?ref=creator99">Sign up</a>',
      expectedState: 'currently_detected',
    },
    {
      id: 'direct:portal_path',
      network: 'direct',
      html: '<a href="/affiliates">Affiliate Program</a>',
      expectedState: 'currently_detected',
    },
  ];

  it('registers all 30 granular signatures and matches every single one accurately', () => {
    expect(ZAI_NETWORK_SIGNATURES).toHaveLength(30);
    for (const tc of SIGNATURE_CASES) {
      const result = detectNetworkAndFingerprint(tc.html, tc.headers);
      expect(result.matchedSignatures, `expected ${tc.id} to match`).toContain(tc.id);
      expect(result.network).toBe(tc.network);
      expect(result.fingerprintState).toBe(tc.expectedState);
    }
  });

  it('fails closed to blocked intermediary network when HTML mixes direct/firstpromoter signals with an intermediary marketplace, http://, or pscr.pt/evyy.net', () => {
    const mixed = detectNetworkAndFingerprint(
      '<a href="/affiliates">Affiliates</a><a href="https://acme.com/?via=test">Via</a><a href="https://app.partnerstack.com/apply/acme">Apply</a>',
    );
    expect(mixed.network).toBe('partnerstack');
    expect(isBlockedIntermediaryMarketplace(mixed.network)).toBe(true);
    expect(isDirectBrandSaasSettlement(mixed.network)).toBe(false);

    expect(detectNetworkAndFingerprint('<a href="http://go.pscr.pt/abc">PS</a>').network).toBe('partnerstack');
    expect(detectNetworkAndFingerprint('<a href="//brand.evyy.net/c/123/456">Imp</a>').network).toBe('impact');
  });

  it('does not falsely promote direct-only ref badge + /partners link to confirmed_active_integration', () => {
    const result = detectNetworkAndFingerprint(
      '<a href="https://producthunt.com/?ref=badge">Badge</a><a href="/partners">Partners</a>',
    );
    expect(result.network).toBe('direct');
    expect(result.fingerprintState).toBe('currently_detected');
  });

  it('upgrades portal_link + query_param/cookie_header combination to confirmed_active_integration', () => {
    const result = detectNetworkAndFingerprint(
      '<a href="https://acme.firstpromoter.com/signup">Join</a><a href="https://acme.com/?fpr=sophia">Try</a>',
    );
    expect(result.network).toBe('firstpromoter');
    expect(result.fingerprintState).toBe('confirmed_active_integration');
    expect(result.matchedSignatures).toEqual(['firstpromoter:portal', 'firstpromoter:param']);
    expect(result.detectedAffiliateHref).toBe('https://acme.firstpromoter.com/signup');
  });

  it('classifies passive archive or meta mentions as detected_historically and clean HTML as unknown', () => {
    const archived = detectNetworkAndFingerprint(
      '<html><head><meta name="affiliate-legacy" content="firstpromoter"></head><body>No live script</body></html>',
    );
    expect(archived.fingerprintState).toBe('detected_historically');
    expect(archived.matchedSignatures).toHaveLength(0);
    expect(archived.detectedAffiliateHref).toBeNull();

    const wayback = detectNetworkAndFingerprint(
      '<html><body>Snapshot from web.archive.org/web/20240101/https://old.example/affiliates</body></html>',
    );
    expect(wayback.fingerprintState).toBe('detected_historically');

    const unknown = detectNetworkAndFingerprint('<html><body><h1>Hello SaaS</h1></body></html>');
    expect(unknown.network).toBe('direct');
    expect(unknown.fingerprintState).toBe('unknown');
    expect(unknown.matchedSignatures).toHaveLength(0);
  });
});

describe('computeRigorousDealEconomics', () => {
  it('enforces Bear <= Base <= Bull ordering and applies S2S signup-lock attribution advantage', () => {
    const baseInput = {
      fingerprintState: 'confirmed_active_integration' as const,
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 79,
      cookieDays: 90,
      freeTrialDays: 14,
      termsEstimated: false,
    };

    const s2sDeal = computeRigorousDealEconomics({ ...baseInput, network: 'firstpromoter' });
    const directDeal = computeRigorousDealEconomics({ ...baseInput, network: 'direct' });

    expect(s2sDeal.evBearUsd).toBeGreaterThan(0);
    expect(s2sDeal.evBearUsd).toBeLessThanOrEqual(s2sDeal.evBaseUsd);
    expect(s2sDeal.evBaseUsd).toBeLessThanOrEqual(s2sDeal.evBullUsd);
    expect(s2sDeal.evBaseUsd).toBeGreaterThan(directDeal.evBaseUsd);
    expect(s2sDeal.weightedScore).toBeGreaterThanOrEqual(85);
    expect(s2sDeal.decision).toBe('PRIORITY');
    expect(s2sDeal.recommendedProbeTier).toBe('tier1_fal_4beat');
    expect(s2sDeal.breakEvenViews4Beat).toBeGreaterThanOrEqual(1);
    expect(s2sDeal.breakEvenViews4Beat).toBeLessThan(100);
  });

  it('enforces strict termsEstimated ceiling: score <= 82, never PRIORITY, tier0_browser_flow_free', () => {
    const estimated = computeRigorousDealEconomics({
      network: 'firstpromoter',
      fingerprintState: 'confirmed_active_integration',
      commissionRatePct: 50,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 99,
      cookieDays: 90,
      freeTrialDays: 0,
      termsEstimated: true,
    });

    expect(estimated.weightedScore).toBeLessThanOrEqual(82);
    expect(estimated.decision).not.toBe('PRIORITY');
    expect(estimated.decision).toBe('TEST');
    expect(estimated.recommendedProbeTier).toBe('tier0_browser_flow_free');
  });

  it('hard-rejects COOKIE_SHORTER_THAN_TRIAL and ZERO_COMMISSION and routes to tier0', () => {
    const shortCookie = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'currently_detected',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 49,
      cookieDays: 7,
      freeTrialDays: 14,
      termsEstimated: false,
    });
    expect(shortCookie.decision).toBe('REJECT');
    expect(shortCookie.hardRejectReason).toBe('COOKIE_SHORTER_THAN_TRIAL');
    expect(shortCookie.weightedScore).toBe(20);
    expect(shortCookie.recommendedProbeTier).toBe('tier0_browser_flow_free');

    const zeroComm = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'unknown',
      commissionRatePct: 0,
      recurringMonths: 1,
      isRecurring: false,
      productPriceUsd: 49,
      cookieDays: 60,
      freeTrialDays: 0,
      termsEstimated: false,
    });
    expect(zeroComm.decision).toBe('REJECT');
    expect(zeroComm.hardRejectReason).toBe('ZERO_COMMISSION');
    expect(zeroComm.evBaseUsd).toBe(0);
    expect(zeroComm.breakEvenViews4Beat).toBe(999_999);
  });

  it('routes low-EV RESEARCH or high-break-even deals to tier0_browser_flow_free', () => {
    const lowEv = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'unknown',
      commissionRatePct: 5,
      recurringMonths: 1,
      isRecurring: false,
      productPriceUsd: 10,
      cookieDays: 14,
      freeTrialDays: 0,
      termsEstimated: false,
    });

    expect(lowEv.decision).toBe('RESEARCH');
    expect(lowEv.breakEvenViews4Beat).toBeGreaterThan(2500);
    expect(lowEv.recommendedProbeTier).toBe('tier0_browser_flow_free');
  });

  it('guards non-finite recurringMonths, cookieDays, and freeTrialDays against NaN EVs or reject bypass', () => {
    const result = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'unknown',
      commissionRatePct: 25,
      recurringMonths: Number.NaN,
      isRecurring: true,
      productPriceUsd: 49,
      cookieDays: Number.NaN,
      freeTrialDays: 14,
      termsEstimated: false,
    });
    expect(Number.isFinite(result.evBaseUsd)).toBe(true);
    expect(result.decision).toBe('REJECT');
    expect(result.hardRejectReason).toBe('COOKIE_SHORTER_THAN_TRIAL');
  });

  it('hard-rejects ALL 13 blocked intermediary marketplaces with Rule #0 (score 15, REJECT) and accepts all 5 direct-brand networks', () => {
    expect(BLOCKED_INTERMEDIARY_NETWORKS).toHaveLength(13);
    expect(DIRECT_BRAND_SAAS_NETWORKS).toHaveLength(5);

    for (const blocked of BLOCKED_INTERMEDIARY_NETWORKS) {
      expect(isBlockedIntermediaryMarketplace(blocked)).toBe(true);
      expect(isDirectBrandSaasSettlement(blocked)).toBe(false);
      const result = computeRigorousDealEconomics({
        network: blocked,
        fingerprintState: 'confirmed_active_integration',
        commissionRatePct: 50,
        recurringMonths: 24,
        isRecurring: true,
        productPriceUsd: 99,
        cookieDays: 120,
        freeTrialDays: 0,
        termsEstimated: false,
      });
      expect(result.decision).toBe('REJECT');
      expect(result.weightedScore).toBe(15);
      expect(result.hardRejectReason).toBe(`INTERMEDIARY_MARKETPLACE_BLOCKED:${blocked}`);
      expect(result.recommendedProbeTier).toBe('tier0_browser_flow_free');
    }

    for (const allowed of DIRECT_BRAND_SAAS_NETWORKS) {
      expect(isDirectBrandSaasSettlement(allowed)).toBe(true);
      expect(isBlockedIntermediaryMarketplace(allowed)).toBe(false);
      const result = computeRigorousDealEconomics({
        network: allowed,
        fingerprintState: 'confirmed_active_integration',
        commissionRatePct: 30,
        recurringMonths: 12,
        isRecurring: true,
        productPriceUsd: 69,
        cookieDays: 90,
        freeTrialDays: 7,
        termsEstimated: false,
      });
      expect(result.decision).not.toBe('REJECT');
      expect(result.hardRejectReason).toBeNull();
    }
  });

  it('computes exact deterministic breakEvenViews4Beat', () => {
    // $0.30 / (100 * 0.008 * 0.025) = 0.30 / 0.02 = 15
    expect(computeBreakEvenViews4Beat(100)).toBe(15);
    expect(computeBreakEvenViews4Beat(0)).toBe(999_999);
    expect(computeBreakEvenViews4Beat(-5)).toBe(999_999);
    expect(computeBreakEvenViews4Beat(Number.NaN)).toBe(999_999);
  });
});

describe('buildEvidenceHookPack', () => {
  it('generates specific price, trial, and coupon anchored bilingual hooks', () => {
    const withTrial = buildEvidenceHookPack({
      brandName: 'AcmeAI',
      productPriceUsd: 79,
      commissionRatePct: 30,
      freeTrialDays: 14,
      recommendedVanityCoupon: 'ACME30',
    });

    expect(withTrial.priceSwitchVi).toContain('AcmeAI');
    expect(withTrial.priceSwitchVi).toContain('$79');
    expect(withTrial.priceSwitchVi).toContain('ACME30');
    expect(withTrial.priceSwitchEn).toContain('$79/mo');
    expect(withTrial.workflowProofVi).toContain('30%');
    expect(withTrial.workflowProofEn).toContain('30%');
    expect(withTrial.zeroRiskTrialVi).toContain('14 ngày');
    expect(withTrial.zeroRiskTrialEn).toContain('14 days');

    const noTrial = buildEvidenceHookPack({
      brandName: 'VoiceLab',
      productPriceUsd: 29,
      commissionRatePct: 22,
      freeTrialDays: 0,
      recommendedVanityCoupon: 'VOICE22',
    });
    expect(noTrial.zeroRiskTrialVi).toContain('$29');
    expect(noTrial.zeroRiskTrialEn).toContain('VOICE22');
  });
});
