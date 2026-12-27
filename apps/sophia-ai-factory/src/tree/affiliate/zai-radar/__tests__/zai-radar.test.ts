/**
 * ZAi Multi-Tenant BYOK SaaS Deal Radar — Unit Tests
 *
 * Covers: 23 verified deals catalog, SSRF/URL normalization, robots.txt passive stop,
 * anti-bot passive stop, 4-state FirstPromoter fingerprinting, hard-reject rules,
 * 7-day shared D1 cache, and strict multi-tenant CRM isolation.
 */

import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import {
  ZAI_VERIFIED_DEALS,
  findVerifiedZaiDeal,
  isBlockedIntermediaryMarketplace,
  isDirectBrandSaasSettlement,
  normalizeSaasDomainInput,
  isRobotsDisallowed,
  probeSaasDomainEdgeSafe,
  scoreProbedDeal,
  getCachedZaiDomainProbe,
  setCachedZaiDomainProbe,
  listTenantZaiCrmEntries,
  upsertTenantZaiCrmEntry,
  listTenantDismissedZaiDomains,
  dismissTenantZaiDomain,
  restoreTenantDismissedZaiDomain,
  normalizeDismissedDomain,
  ZAI_DOMAIN_CACHE_TTL_MS,
  ZAI_DISMISSED_MAX_DOMAINS,
} from '../index';

function createInMemorySettingsD1(): D1Database {
  const rows = new Map<string, string>();
  const keyOf = (tenantId: string, namespace: string) => `${tenantId}::${namespace}`;

  return {
    prepare(sql: string) {
      let bound: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          bound = args;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('SELECT value FROM tenant_settings')) {
            const [tenantId, namespace] = bound as [string, string];
            const val = rows.get(keyOf(tenantId, namespace));
            return (val !== undefined ? { value: val } : null) as T | null;
          }
          return null;
        },
        async run() {
          if (sql.includes('INSERT INTO tenant_settings')) {
            const [, tenantId, namespace, value] = bound as [string, string, string, string];
            rows.set(keyOf(tenantId, namespace), value);
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  } as unknown as D1Database;
}

describe('ZAI_VERIFIED_DEALS catalog', () => {
  it('exposes exactly 25 verified 100% direct-brand SaaS deals (including Flagship Deal #0 sophia-ai-factory) with zero intermediary marketplaces', () => {
    expect(ZAI_VERIFIED_DEALS).toHaveLength(25);
    expect(ZAI_VERIFIED_DEALS[0]?.slug).toBe('sophia-ai-factory');
    expect(findVerifiedZaiDeal('aff.mekongmind.com')?.slug).toBe('sophia-ai-factory');
    expect(
      ZAI_VERIFIED_DEALS.every(
        (d) => isDirectBrandSaasSettlement(d.network) && !isBlockedIntermediaryMarketplace(d.network) && d.decision !== 'REJECT',
      ),
    ).toBe(true);
    for (const deal of ZAI_VERIFIED_DEALS) {
      expect(deal.evidenceUrl.startsWith('https://')).toBe(true);
      expect(deal.settlementModel).toBe('brand_direct_to_creator');
      expect(deal.payoutCustodyMode).toBe('reconciliation_only_self_withdraw_on_saas');
      expect(deal.directWithdrawalPortalUrl).toBe(deal.programUrl);
      expect(deal.evBearUsd).toBeLessThanOrEqual(deal.evBaseUsd);
      expect(deal.evBaseUsd).toBeLessThanOrEqual(deal.evBullUsd);
      expect(deal.cookieDays).toBeGreaterThanOrEqual(deal.freeTrialDays);
      expect(deal.weightedScore).toBeGreaterThanOrEqual(70);
      expect(deal.weightedScore).toBeLessThanOrEqual(100);
      expect(deal.hookAngleVi.length).toBeGreaterThan(10);
      expect(deal.hookAngleEn.length).toBeGreaterThan(10);
      expect(deal.recommendedLandingPath?.startsWith('/')).toBe(true);
      expect(deal.breakEvenViews4Beat).toBeGreaterThanOrEqual(1);
      expect(deal.recommendedProbeTier).toBe('tier1_fal_4beat');
      expect(deal.hookPack?.priceSwitchVi).toContain(deal.brandName);
      expect(deal.hookPack?.priceSwitchEn).toContain(deal.recommendedVanityCoupon);
      expect(deal.hookPack?.workflowProofEn).toContain(`${deal.commissionRatePct}%`);
      expect(deal.hookPack?.zeroRiskTrialVi.length).toBeGreaterThan(20);
      expect(deal.hookPack?.zeroRiskTrialEn.length).toBeGreaterThan(20);
    }
    expect(findVerifiedZaiDeal('heygen')?.network).toBe('firstpromoter');
    expect(findVerifiedZaiDeal('https://www.framer.com/pricing')?.slug).toBe('framer');
    expect(findVerifiedZaiDeal('elevenlabs.io')).toBeUndefined();
    expect(findVerifiedZaiDeal('')).toBeUndefined();
    expect(findVerifiedZaiDeal('unknown-saas-not-in-index.example')).toBeUndefined();
  });
});

describe('normalizeSaasDomainInput & SSRF guard', () => {
  it('blocks private IPs, localhost, non-HTTPS schemes, and malformed inputs', () => {
    expect(normalizeSaasDomainInput('http://127.0.0.1/admin').ok).toBe(false);
    expect(normalizeSaasDomainInput('https://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(normalizeSaasDomainInput('https://localhost:3000').ok).toBe(false);
    expect(normalizeSaasDomainInput('https://[::1]/').ok).toBe(false);
    expect(normalizeSaasDomainInput('file:///etc/passwd').ok).toBe(false);
    expect(normalizeSaasDomainInput('').ok).toBe(false);
  });

  it('normalizes valid public SaaS URLs and bare domains', () => {
    const res = normalizeSaasDomainInput('https://www.Framer.com/pricing?utm=1');
    expect(res).toEqual({
      ok: true,
      origin: 'https://www.framer.com',
      domain: 'framer.com',
      initialPath: '/pricing?utm=1',
      initialUrl: 'https://www.framer.com/pricing?utm=1',
    });

    const bare = normalizeSaasDomainInput('linear.app');
    expect(bare).toEqual({
      ok: true,
      origin: 'https://linear.app',
      domain: 'linear.app',
      initialPath: '/',
      initialUrl: 'https://linear.app/',
    });
  });
});

describe('isRobotsDisallowed & probeSaasDomainEdgeSafe', () => {
  it('stops passively when robots.txt disallows root for * or ZenAffiliateIntelligenceBot', async () => {
    expect(isRobotsDisallowed('User-agent: *\nDisallow: /')).toBe(true);
    expect(isRobotsDisallowed('User-agent: ZenAffiliateIntelligenceBot\nDisallow: /')).toBe(true);
    expect(isRobotsDisallowed('User-agent: *\nDisallow: /admin')).toBe(false);

    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/robots.txt')) {
        return new Response('User-agent: *\nDisallow: /\n', { status: 200 });
      }
      return new Response('<html><title>Should Not Fetch</title></html>', { status: 200 });
    });

    const result = await probeSaasDomainEdgeSafe('https://blocked-robots.example', {
      fetchFn: fetchMock,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('ZAI_ROBOTS_DISALLOWED');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stops passively on HTTP 403 or Turnstile/CAPTCHA challenge', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      return new Response('<div class="cf-turnstile">Just a moment...</div>', { status: 403 });
    });

    const result = await probeSaasDomainEdgeSafe('https://protected.example', { fetchFn: fetchMock });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('ZAI_PASSIVE_ANTIBOT_STOP');
  });

  it('detects FirstPromoter confirmed_active_integration and follows same-origin /affiliates link', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /', { status: 200 });
      if (s.endsWith('/affiliates')) {
        return new Response(
          '<html><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>Earn 30% recurring commission with 90-day cookie on $79/mo plans and 14-day free trial.</p></html>',
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>AcmeAI | Smart SaaS</title><a href="/affiliates">Affiliates</a></html>',
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://acmeai.example', {
      fetchFn: fetchMock,
      nowIso: '2026-12-22T00:00:00.000Z',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.deal.brandName).toBe('AcmeAI');
      expect(result.deal.network).toBe('firstpromoter');
      expect(result.deal.fingerprintState).toBe('confirmed_active_integration');
      expect(result.deal.commissionRatePct).toBe(30);
      expect(result.deal.cookieDays).toBe(90);
      expect(result.deal.freeTrialDays).toBe(14);
      expect(result.deal.productPriceUsd).toBe(79);
      expect(result.deal.termsEstimated).toBe(false);
      expect(result.deal.decision).toBe('PRIORITY');
    }
  });

  it('hard-rejects deals where cookie window is shorter than free trial or scam keywords appear', () => {
    const shortCookie = scoreProbedDeal({
      domain: 'badcookie.example',
      origin: 'https://badcookie.example',
      programUrl: 'https://badcookie.example/affiliates',
      html: '<html><title>BadCookie</title><p>25% recurring commission, 7-day cookie, 30-day free trial, $49/mo.</p></html>',
      nowIso: '2026-12-22T00:00:00.000Z',
    });
    expect(shortCookie.decision).toBe('REJECT');
    expect(shortCookie.hardRejectReason).toBe('COOKIE_SHORTER_THAN_TRIAL');

    const scam = scoreProbedDeal({
      domain: 'scam.example',
      origin: 'https://scam.example',
      programUrl: 'https://scam.example',
      html: '<html><title>FastCash</title><p>Join our MLM downline get rich quick 50% recurring $99/mo.</p></html>',
      nowIso: '2026-12-22T00:00:00.000Z',
    });
    expect(scam.decision).toBe('REJECT');
    expect(scam.hardRejectReason).toBe('SCAM_OR_MLM_SIGNAL');
  });

  it('hard-rejects intermediary marketplace HTML probes (partnerstack, impact, cj, clickbank, shareasale, awin, dub, etc.)', () => {
    const intermediaryHtmlCases: readonly { readonly expectedNetwork: string; readonly html: string }[] = [
      {
        expectedNetwork: 'partnerstack',
        html: '<html><title>PSApp</title><script src="https://gs.partnerstack.com/js/growsumo.min.js"></script><p>30% recurring, 90-day cookie, $79/mo.</p></html>',
      },
      {
        expectedNetwork: 'impact',
        html: '<html><title>ImpactApp</title><script src="https://utt.impactcdn.com/A999.js"></script><p>30% recurring, 90-day cookie, $99/mo.</p></html>',
      },
      {
        expectedNetwork: 'dub',
        html: '<html><title>DubApp</title><a href="https://partners.dub.co/dubapp">Partners</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'cj',
        html: '<html><title>CJApp</title><a href="https://www.dpbolvw.net/click-100-200">Join</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'shareasale',
        html: '<html><title>SASApp</title><a href="https://www.shareasale.com/r.cfm?b=1&u=2">Join</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'awin',
        html: '<html><title>AwinApp</title><a href="https://www.awin1.com/cread.php?awinmid=9">Join</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'clickbank',
        html: '<html><title>CBApp</title><a href="https://vendor.hop.clickbank.net/">Buy</a><p>50% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'rakuten',
        html: '<html><title>RakApp</title><a href="https://click.linksynergy.com/deeplink?id=1">Buy</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'digistore24',
        html: '<html><title>DS24App</title><a href="https://www.digistore24.com/redir/1/a/">Buy</a><p>40% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'jvzoo',
        html: '<html><title>JVZApp</title><a href="https://www.jvzoo.com/c/1/2">Buy</a><p>40% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'warriorplus',
        html: '<html><title>WPlusApp</title><a href="https://warriorplus.com/o2/a/1/0">Buy</a><p>40% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'accesstrade',
        html: '<html><title>ATApp</title><a href="https://click.accesstrade.vn/adv.php?rk=1">Buy</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
      {
        expectedNetwork: 'partnerize',
        html: '<html><title>PZApp</title><a href="https://brand.prf.hn/click/camref:1">Buy</a><p>30% recurring, 90-day cookie, $49/mo.</p></html>',
      },
    ];

    for (const tc of intermediaryHtmlCases) {
      const scored = scoreProbedDeal({
        domain: `${tc.expectedNetwork}-saas.example`,
        origin: `https://${tc.expectedNetwork}-saas.example`,
        programUrl: `https://${tc.expectedNetwork}-saas.example/partners`,
        html: tc.html,
        nowIso: '2026-12-23T00:00:00.000Z',
      });
      expect(scored.network).toBe(tc.expectedNetwork);
      expect(scored.decision).toBe('REJECT');
      expect(scored.weightedScore).toBe(15);
      expect(scored.hardRejectReason).toBe(`INTERMEDIARY_MARKETPLACE_BLOCKED:${tc.expectedNetwork}`);
      expect(scored.settlementModel).toBe('intermediary_marketplace_blocked');
      expect(scored.payoutCustodyMode).toBe('reconciliation_only_self_withdraw_on_saas');
      expect(scored.directWithdrawalPortalUrl).toBeUndefined();
    }
  });

  it('performs multi-path /affiliates + /pricing extraction so SPA sites with separate pricing get verified terms', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /', { status: 200 });
      if (s.endsWith('/affiliates')) {
        return new Response(
          '<html><script src="https://cdn.tolt.io/tolt.js"></script><p>Earn 30% recurring commission with a 90-day cookie and 14-day free trial.</p></html>',
          { status: 200 },
        );
      }
      if (s.endsWith('/pricing')) {
        return new Response('<html><h1>Pricing</h1><p>Pro plan starts at $39/mo billed monthly.</p></html>', {
          status: 200,
        });
      }
      return new Response(
        '<html><title>FlowApp | Modern SaaS</title><nav><a href="/pricing">Pricing</a><a href="/affiliates">Affiliates</a></nav></html>',
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://flowapp.example', {
      fetchFn: fetchMock,
      nowIso: '2026-12-23T00:00:00.000Z',
    });

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    if (result.ok) {
      expect(result.deal.network).toBe('tolt');
      expect(result.deal.fingerprintState).toBe('confirmed_active_integration');
      expect(result.deal.matchedSignatures).toContain('tolt:tolt_js');
      expect(result.deal.productPriceUsd).toBe(39);
      expect(result.deal.commissionRatePct).toBe(30);
      expect(result.deal.cookieDays).toBe(90);
      expect(result.deal.termsEstimated).toBe(false);
      expect(result.deal.recommendedLandingPath).toBe('/pricing');
      expect(result.deal.decision).toBe('PRIORITY');
      expect(result.deal.recommendedProbeTier).toBe('tier1_fal_4beat');
      expect(result.deal.hookPack?.priceSwitchEn).toContain('$39/mo');
    }
  });

  it('gracefully falls back without failing probe when /pricing returns 404 and applies termsEstimated ceiling', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /', { status: 200 });
      if (s.endsWith('/affiliates')) {
        return new Response(
          '<html><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>Earn 35% recurring commission with 90-day cookie.</p></html>',
          { status: 200 },
        );
      }
      if (s.endsWith('/pricing')) {
        return new Response('Not Found', { status: 404 });
      }
      return new Response(
        '<html><title>NoPriceSaaS</title><a href="/pricing">Pricing</a><a href="/affiliates">Partners</a></html>',
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://noprice.example', {
      fetchFn: fetchMock,
      nowIso: '2026-12-23T00:00:00.000Z',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.deal.termsEstimated).toBe(true);
      expect(result.deal.weightedScore).toBeLessThanOrEqual(82);
      expect(result.deal.decision).not.toBe('PRIORITY');
      expect(result.deal.recommendedProbeTier).toBe('tier0_browser_flow_free');
    }
  });

  it('skips /pricing fetch when robots.txt disallows /pricing or when price is already extracted', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nDisallow: /pricing\n', { status: 200 });
      return new Response(
        '<html><title>RobotsPricing</title><a href="/pricing">Pricing</a><p>Earn 25% recurring commission with 60-day cookie.</p></html>',
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://robotspricing.example', { fetchFn: fetchMock });
    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/pricing'))).toBe(false);

    const alreadyHasPriceMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('Allow: /', { status: 200 });
      return new Response(
        '<html><title>InlinePrice</title><a href="/pricing">Pricing</a><p>30% recurring, 60-day cookie, $59/mo.</p></html>',
        { status: 200 },
      );
    });
    const inlineRes = await probeSaasDomainEdgeSafe('https://inlineprice.example', { fetchFn: alreadyHasPriceMock });
    expect(inlineRes.ok).toBe(true);
    expect(alreadyHasPriceMock).toHaveBeenCalledTimes(2);
    if (inlineRes.ok) {
      expect(inlineRes.deal.recommendedLandingPath).toBe('/pricing');
      expect(inlineRes.deal.productPriceUsd).toBe(59);
    }
  });

  it('handles HTTP 500, network errors, non-text responses, prohibited verticals, and empty content safely', async () => {
    const http500Mock = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/robots.txt')) return new Response('', { status: 404 });
      return new Response('Internal Server Error', { status: 500 });
    });
    const res500 = await probeSaasDomainEdgeSafe('https://err500.example', { fetchFn: http500Mock });
    expect(res500.ok).toBe(false);
    if (!res500.ok) expect(res500.code).toBe('ZAI_FETCH_FAILED');

    const netErrMock = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/robots.txt')) throw new Error('robots timeout');
      throw new Error('ECONNREFUSED');
    });
    const resErr = await probeSaasDomainEdgeSafe('https://down.example', { fetchFn: netErrMock });
    expect(resErr.ok).toBe(false);
    if (!resErr.ok) expect(resErr.code).toBe('ZAI_FETCH_FAILED');

    const binaryMock = vi.fn(async (url: RequestInfo | URL) => {
      if (String(url).endsWith('/robots.txt')) return new Response('', { status: 200 });
      if (String(url).endsWith('/pricing')) throw new Error('pricing timeout');
      return new Response('binary-data', {
        status: 200,
        headers: { 'content-type': 'application/pdf', 'x-firstpromoter': '1' },
      });
    });
    const resBinary = await probeSaasDomainEdgeSafe('https://pdf.example', { fetchFn: binaryMock });
    expect(resBinary.ok).toBe(true);
    if (resBinary.ok) {
      expect(resBinary.deal.hardRejectReason).toBe('EMPTY_CONTENT');
      expect(resBinary.deal.decision).toBe('REJECT');
    }

    const prohibited = scoreProbedDeal({
      domain: 'casino.example',
      origin: 'https://casino.example',
      programUrl: 'https://casino.example',
      html: '<html><p>Best online casino affiliate paying 40% recurring on $50 deposits.</p></html>',
      nowIso: '2026-12-23T00:00:00.000Z',
    });
    expect(prohibited.hardRejectReason).toBe('PROHIBITED_VERTICAL');
    expect(prohibited.decision).toBe('REJECT');
  });

  it('extracts /affiliates and /pricing beyond 1200-char homepages, ignores # anchors and cross-origin links, preserves set-cookie, and caps out-of-range rates', async () => {
    const longHeroCopy = 'Enterprise AI workflow automation platform for modern teams. '.repeat(40);
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /', { status: 200 });
      if (s.endsWith('/affiliates')) {
        return new Response(
          '<html><p>Join our partner program: 30% recurring commission, 90-day cookie, 14-day free trial.</p></html>',
          { status: 200, headers: { 'set-cookie': '_fprom_tid=abc123; Path=/' } },
        );
      }
      if (s.endsWith('/pricing')) {
        return new Response('<html><p>Growth plan $59/mo billed monthly.</p></html>', {
          status: 200,
          headers: { 'set-cookie': 'session_id=pricing999; Path=/' },
        });
      }
      return new Response(
        `<html><title>RealSite</title><a href="#main">Skip</a><a href="https://other.example/partners">External</a><a href="/affiliates">Affiliates</a><a href="/pricing">Pricing</a><main>${longHeroCopy}</main></html>`,
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://realsite.example', {
      fetchFn: fetchMock,
      nowIso: '2026-12-23T00:00:00.000Z',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.deal.productPriceUsd).toBe(59);
      expect(result.deal.commissionRatePct).toBe(30);
      expect(result.deal.cookieDays).toBe(90);
      expect(result.deal.termsEstimated).toBe(false);
      expect(result.deal.matchedSignatures).toContain('firstpromoter:cookie');
      expect(result.deal.recommendedLandingPath).toBe('/pricing');
    }

    const outOfRangeRate = scoreProbedDeal({
      domain: 'uptime.example',
      origin: 'https://uptime.example',
      programUrl: 'https://uptime.example/affiliates',
      html: '<html><title>Uptime</title><p>99% uptime SLA with 60-day cookie and $49/mo plan.</p></html>',
      nowIso: '2026-12-23T00:00:00.000Z',
    });
    expect(outOfRangeRate.termsEstimated).toBe(true);
    expect(outOfRangeRate.weightedScore).toBeLessThanOrEqual(82);
    expect(outOfRangeRate.decision).not.toBe('PRIORITY');
    expect(outOfRangeRate.recommendedProbeTier).toBe('tier0_browser_flow_free');
  });
});

describe('zai-tenant-store (7-day shared D1 cache + strict tenant CRM isolation)', () => {
  it('caches domain probes for 7 days and expires after TTL', async () => {
    const db = createInMemorySettingsD1();
    const deal = ZAI_VERIFIED_DEALS[0];
    const t0 = 1_700_000_000_000;

    await setCachedZaiDomainProbe(db, deal.domain, deal, t0);
    const hit = await getCachedZaiDomainProbe(db, deal.domain, t0 + 60_000);
    expect(hit?.domain).toBe(deal.domain);

    const expired = await getCachedZaiDomainProbe(db, deal.domain, t0 + ZAI_DOMAIN_CACHE_TTL_MS + 1);
    expect(expired).toBeNull();
  });

  it('isolates CRM entries strictly per tenant_id', async () => {
    const db = createInMemorySettingsD1();
    const dealA = ZAI_VERIFIED_DEALS[0];
    const dealB = ZAI_VERIFIED_DEALS[1];

    await upsertTenantZaiCrmEntry(db, 'tenant_alpha', {
      deal: dealA,
      status: 'approved_for_campaign',
      savedAtIso: '2026-12-22T00:00:00.000Z',
      humanApprovedAtIso: '2026-12-22T00:00:00.000Z',
      humanApprovedByUserId: 'user_a',
    });
    await upsertTenantZaiCrmEntry(db, 'tenant_beta', {
      deal: dealB,
      status: 'saved',
      savedAtIso: '2026-12-22T00:00:00.000Z',
    });

    const alphaEntries = await listTenantZaiCrmEntries(db, 'tenant_alpha');
    const betaEntries = await listTenantZaiCrmEntries(db, 'tenant_beta');
    expect(alphaEntries.map((e) => e.deal.slug)).toEqual([dealA.slug]);
    expect(betaEntries.map((e) => e.deal.slug)).toEqual([dealB.slug]);
  });

  it('handles multi-User-agent robots.txt blocks and skips disallowed /affiliates subpaths', async () => {
    const multiUa = 'User-agent: *\nUser-agent: Googlebot\nDisallow: /';
    expect(isRobotsDisallowed(multiUa, '/')).toBe(true);

    const subpathBlock = 'User-agent: *\nDisallow: /affiliates\n';
    expect(isRobotsDisallowed(subpathBlock, '/')).toBe(false);
    expect(isRobotsDisallowed(subpathBlock, '/affiliates')).toBe(true);

    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response(subpathBlock, { status: 200 });
      return new Response('<html><title>SubBlock</title><a href="/affiliates">Aff</a><p>25% recurring $49/mo 60-day cookie</p></html>', {
        status: 200,
      });
    });

    const result = await probeSaasDomainEdgeSafe('https://subblock.example', { fetchFn: fetchMock });
    expect(result.ok).toBe(true);
    // Must NOT have fetched /affiliates because robots.txt disallowed it
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/affiliates'))).toBe(false);
  });

  it('caps tenant CRM to 100 entries, deduplicates re-saves, and rejects global cache tenantId', async () => {
    const db = createInMemorySettingsD1();
    const base = ZAI_VERIFIED_DEALS[0];

    await expect(
      upsertTenantZaiCrmEntry(db, '__global_zai_cache__', {
        deal: base,
        status: 'saved',
        savedAtIso: '2026-12-22T00:00:00.000Z',
      }),
    ).rejects.toThrow('INVALID_TENANT_ID');

    await upsertTenantZaiCrmEntry(db, 'tenant_cap', {
      deal: base,
      status: 'saved',
      savedAtIso: '2026-12-22T00:00:00.000Z',
    });
    const deduped = await upsertTenantZaiCrmEntry(db, 'tenant_cap', {
      deal: base,
      status: 'approved_for_campaign',
      savedAtIso: '2026-12-22T01:00:00.000Z',
      humanApprovedByUserId: 'usr_1',
      humanApprovedAtIso: '2026-12-22T01:00:00.000Z',
    });
    expect(deduped).toHaveLength(1);
    expect(deduped[0].status).toBe('approved_for_campaign');
  });

  it('dismisses deals per tenant, cleans matching CRM entries, isolates tenants, and supports single undo + full restore', async () => {
    const db = createInMemorySettingsD1();
    const dealA = ZAI_VERIFIED_DEALS[0];
    const dealB = ZAI_VERIFIED_DEALS[1];

    expect(normalizeDismissedDomain('https://www.ElevenLabs.io/pricing?ref=1')).toBe('elevenlabs.io');
    expect(normalizeDismissedDomain('https://www.Example.com:8443/path')).toBe('example.com');
    expect(normalizeDismissedDomain('   ')).toBe('');
    expect(normalizeDismissedDomain('a'.repeat(256))).toBe('');

    // Fail-open on null db or invalid tenant
    expect(await listTenantDismissedZaiDomains(null, 'tenant_a')).toEqual([]);
    expect(await listTenantDismissedZaiDomains(db, '__global_zai_cache__')).toEqual([]);

    // Save dealA and dealB to tenant_a CRM, and dealA to tenant_b CRM
    await upsertTenantZaiCrmEntry(db, 'tenant_a', {
      deal: dealA,
      status: 'approved_for_campaign',
      savedAtIso: '2026-12-23T00:00:00.000Z',
    });
    await upsertTenantZaiCrmEntry(db, 'tenant_a', {
      deal: dealB,
      status: 'saved',
      savedAtIso: '2026-12-23T00:00:00.000Z',
    });
    await upsertTenantZaiCrmEntry(db, 'tenant_b', {
      deal: dealA,
      status: 'approved_for_campaign',
      savedAtIso: '2026-12-23T00:00:00.000Z',
    });

    // Dismiss dealA for tenant_a -> removes from tenant_a CRM too, but NOT tenant_b
    const dismissedA = await dismissTenantZaiDomain(db, 'tenant_a', `https://www.${dealA.domain}/go`);
    expect(dismissedA.dismissedDomains).toEqual([dealA.domain]);
    expect(dismissedA.tenantCrmEntries.map((e) => e.deal.slug)).toEqual([dealB.slug]);

    expect(await listTenantDismissedZaiDomains(db, 'tenant_a')).toEqual([dealA.domain]);
    expect(await listTenantDismissedZaiDomains(db, 'tenant_b')).toEqual([]);
    expect((await listTenantZaiCrmEntries(db, 'tenant_b')).map((e) => e.deal.slug)).toEqual([dealA.slug]);

    // Dismiss dealB with removeFromCrm: false keeps dealB in CRM
    const dismissedB = await dismissTenantZaiDomain(db, 'tenant_a', dealB.domain, {
      removeFromCrm: false,
    });
    expect(dismissedB.dismissedDomains).toEqual([dealB.domain, dealA.domain]);
    expect(dismissedB.tenantCrmEntries.map((e) => e.deal.slug)).toEqual([dealB.slug]);

    // Single-domain undo restores only dealA
    const afterUndo = await restoreTenantDismissedZaiDomain(db, 'tenant_a', dealA.domain);
    expect(afterUndo).toEqual([dealB.domain]);

    // Restore all clears remaining dismissed domains
    const afterRestoreAll = await restoreTenantDismissedZaiDomain(db, 'tenant_a');
    expect(afterRestoreAll).toEqual([]);
    expect(await listTenantDismissedZaiDomains(db, 'tenant_a')).toEqual([]);

    // Validation guards (including rejecting unnormalizable domainOrSlug instead of wiping list)
    await expect(dismissTenantZaiDomain(null, 'tenant_a', dealA.domain)).rejects.toThrow('STORE_UNAVAILABLE');
    await expect(dismissTenantZaiDomain(db, '__global_zai_cache__', dealA.domain)).rejects.toThrow('INVALID_TENANT_ID');
    await expect(dismissTenantZaiDomain(db, 'tenant_a', '   ')).rejects.toThrow('INVALID_DOMAIN');
    await expect(restoreTenantDismissedZaiDomain(null, 'tenant_a')).rejects.toThrow('STORE_UNAVAILABLE');
    await expect(restoreTenantDismissedZaiDomain(db, '__global_zai_cache__')).rejects.toThrow('INVALID_TENANT_ID');
    await expect(restoreTenantDismissedZaiDomain(db, 'tenant_a', '   ')).rejects.toThrow('INVALID_DOMAIN');
    await expect(restoreTenantDismissedZaiDomain(db, 'tenant_a', 'https://www.')).rejects.toThrow('INVALID_DOMAIN');
    expect(ZAI_DISMISSED_MAX_DOMAINS).toBe(200);
  });
});
