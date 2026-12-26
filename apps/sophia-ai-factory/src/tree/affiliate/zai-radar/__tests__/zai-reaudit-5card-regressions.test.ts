/**
 * ZAi MASTER 347 Live Re-Verification Probe — 5-Card & Hidden-Trap Regression Suite
 *
 * Reproduces and guards against the 5 real production re-audit failures:
 * 1. TweetHunter (302 apex->www redirect + evidenceUrl priority)
 * 2. Seobility (evidenceUrl /en/affiliates/ instead of app.seobility.net + RFC 9309 robots)
 * 3. Demio (evidenceUrl /become-an-affiliate instead of demio.firstpromoter.com + 25% extraction)
 * 4. Refgrow (sanitized programUrl, zero social-share URLs across all 347 catalog items)
 * 5. Rewardful (HTTP 200 marketing page with footer reCAPTCHA/Turnstile vs true interstitial)
 * Plus SSRF redirect-hop blocking and Anti-Phantom-Drift protection.
 */

import { describe, expect, it, vi } from 'vitest';
import type { D1Database } from '@/seed/db/client';
import {
  ZAI_MASTER_347_CATALOG,
  buildReauditCandidateUrls,
  createSafePublicRedirectFollower,
  detectAntiBotChallenge,
  findMaster347CatalogItem,
  isRobotsDisallowed,
  normalizeSaasDomainInput,
  probeSaasDomainEdgeSafe,
  reauditMasterCatalogDomain,
  sanitizeMasterBrandPortalUrl,
} from '../index';

function makeMockD1() {
  const store = new Map<string, string>();
  const db = {
    store,
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = {
        bind(...args: unknown[]) {
          params = args;
          return stmt;
        },
        async first<T>() {
          if (sql.includes('SELECT value FROM tenant_settings')) {
            const [tenantId, ns] = params as [string, string];
            const val = store.get(`${tenantId}::${ns}`);
            return (val ? { value: val } : null) as T | null;
          }
          return null;
        },
        async run() {
          if (sql.includes('INSERT INTO tenant_settings')) {
            const [, tenantId, ns, val] = params as [string, string, string, string];
            store.set(`${tenantId}::${ns}`, val);
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
  return db as unknown as D1Database & { store: Map<string, string> };
}

const LONG_MARKETING_COPY =
  'Build and scale your recurring SaaS affiliate program with direct Stripe integration, ' +
  'real-time attribution, self-serve partner dashboards, automated coupon tracking, and ' +
  'transparent payout workflows designed for modern B2B software founders and creators. '.repeat(5);

describe('ZAi MASTER 347 live re-verification probe regressions', () => {
  it('TweetHunter: follows safe 302 redirect to www.tweethunter.io/affiliates and succeeds', async () => {
    const db = makeMockD1();
    const item = findMaster347CatalogItem('tweethunter.io');
    expect(item).toBeDefined();
    expect(buildReauditCandidateUrls(item!)).toEqual([
      'https://tweethunter.io/affiliates',
      'https://tweethunter.io',
    ]);

    const seenUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      if (url.endsWith('/robots.txt')) {
        return new Response('User-agent: *\nAllow: /\n', { status: 200 });
      }
      if (url === 'https://tweethunter.io/affiliates') {
        return new Response(null, {
          status: 302,
          headers: { location: 'https://www.tweethunter.io/affiliates' },
        });
      }
      if (url === 'https://www.tweethunter.io/affiliates') {
        return new Response(
          `<html><title>TweetHunter Affiliates</title><script src="https://r.wdfl.co/rw.js"></script><p>Earn 40% recurring commission with a 60-day cookie on $49/mo plans.</p></html>`,
          { status: 200 },
        );
      }
      return new Response('<html><title>TweetHunter</title><a href="/pricing">Pricing</a></html>', {
        status: 200,
      });
    });

    const res = await reauditMasterCatalogDomain(db, 'tweethunter.io', {
      fetchFn: fetchMock,
      nowIso: '2026-12-26T12:00:00.000Z',
    });

    expect(res.ok).toBe(true);
    expect(seenUrls.some((u) => u.includes('getrewardful.com'))).toBe(false);
    expect(seenUrls).toContain('https://tweethunter.io/affiliates');
    expect(seenUrls).toContain('https://www.tweethunter.io/affiliates');
    if (res.ok) {
      expect(res.updatedItem.commissionRatePct).toBe(40);
      expect(res.updatedItem.cookieDays).toBe(60);
    }
  });

  it('Seobility: probes evidenceUrl (/en/affiliates/) instead of app.seobility.net and honors RFC 9309 Allow precedence', async () => {
    const db = makeMockD1();
    const item = findMaster347CatalogItem('seobility.net');
    expect(item).toBeDefined();
    expect(buildReauditCandidateUrls(item!)).toEqual([
      'https://www.seobility.net/en/affiliates/',
      'https://seobility.net',
    ]);

    const rfc9309Robots = [
      'User-agent: *',
      'Disallow: /',
      'Allow: /en/affiliates/',
      'Disallow: /en/affiliates/private/*.pdf$',
    ].join('\n');

    expect(isRobotsDisallowed(rfc9309Robots, '/')).toBe(true);
    expect(isRobotsDisallowed(rfc9309Robots, '/en/affiliates/')).toBe(false);
    expect(isRobotsDisallowed(rfc9309Robots, '/en/affiliates/private/secret.pdf')).toBe(true);
    expect(isRobotsDisallowed(rfc9309Robots, '/en/affiliates/private/secret.pdf.html')).toBe(false);

    const seenUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      if (url.endsWith('/robots.txt')) {
        return new Response(rfc9309Robots, { status: 200 });
      }
      if (url === 'https://www.seobility.net/en/affiliates/') {
        return new Response(
          '<html><title>Seobility Affiliate Program</title><p>Earn 30% recurring commission with a 90-day cookie on $50/mo SEO plans.</p></html>',
          { status: 200 },
        );
      }
      return new Response('Forbidden', { status: 403 });
    });

    const res = await reauditMasterCatalogDomain(db, 'seobility.net', {
      fetchFn: fetchMock,
      nowIso: '2026-12-26T12:05:00.000Z',
    });

    expect(res.ok).toBe(true);
    expect(seenUrls.some((u) => u.includes('app.seobility.net'))).toBe(false);
    expect(seenUrls).toContain('https://www.seobility.net/en/affiliates/');
    // Root was disallowed by robots.txt, so homepage best-effort fetch must NOT have run
    expect(seenUrls).not.toContain('https://www.seobility.net');
    if (res.ok) {
      expect(res.updatedItem.commissionRatePct).toBe(30);
      expect(res.updatedItem.cookieDays).toBe(90);
    }
  });

  it('Demio: probes evidenceUrl (/become-an-affiliate) instead of demio.firstpromoter.com and extracts 25%', async () => {
    const db = makeMockD1();
    const item = findMaster347CatalogItem('demio.com');
    expect(item).toBeDefined();
    expect(buildReauditCandidateUrls(item!)).toEqual([
      'https://www.demio.com/become-an-affiliate',
      'https://demio.com',
    ]);

    const seenUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      if (url.endsWith('/robots.txt')) {
        return new Response('User-agent: *\nAllow: /\n', { status: 200 });
      }
      if (url === 'https://www.demio.com/become-an-affiliate') {
        return new Response(
          '<html><title>Demio Affiliate Program</title><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>Earn 25% recurring commission with a 60-day cookie on $59/mo webinar plans.</p></html>',
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>Demio</title><a href="/become-an-affiliate">Become an affiliate</a><p>Save 15% on annual plans.</p></html>',
        { status: 200 },
      );
    });

    const res = await reauditMasterCatalogDomain(db, 'demio.com', {
      fetchFn: fetchMock,
      nowIso: '2026-12-26T12:10:00.000Z',
    });

    expect(res.ok).toBe(true);
    expect(seenUrls.some((u) => u.includes('demio.firstpromoter.com'))).toBe(false);
    expect(seenUrls).toContain('https://www.demio.com/become-an-affiliate');
    if (res.ok) {
      expect(res.updatedItem.commissionRatePct).toBe(25);
      expect(res.updatedItem.cookieDays).toBe(60);
    }
  });

  it('Refgrow: sanitizes social-share URLs across all 347 catalog items and probes refgrow.com cleanly', async () => {
    const db = makeMockD1();
    const refgrow = findMaster347CatalogItem('refgrow-com');
    expect(refgrow).toBeDefined();
    expect(refgrow?.programUrl).toBe('https://refgrow.com/');

    const socialDomains = [
      'x.com',
      'twitter.com',
      't.co',
      'facebook.com',
      'linkedin.com',
      'youtube.com',
      'instagram.com',
      'discord.gg',
      'discord.com',
    ];
    for (const item of ZAI_MASTER_347_CATALOG) {
      const host = new URL(item.programUrl).hostname.toLowerCase();
      for (const social of socialDomains) {
        expect(host === social || host.endsWith(`.${social}`)).toBe(false);
      }
    }

    expect(
      sanitizeMasterBrandPortalUrl(
        'https://x.com/intent/post?text=Hello',
        'https://refgrow.com/',
        'refgrow.com',
      ),
    ).toBe('https://refgrow.com/');
    expect(
      sanitizeMasterBrandPortalUrl('https://twitter.com/acme', 'invalid-url', 'acme.io'),
    ).toBe('https://acme.io');

    const seenUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(
        '<html><title>Refgrow</title><script src="https://r.wdfl.co/rw.js"></script><p>Earn 30% recurring commission on $39/mo plans.</p></html>',
        { status: 200 },
      );
    });

    const res = await reauditMasterCatalogDomain(db, 'refgrow.com', {
      fetchFn: fetchMock,
      nowIso: '2026-12-26T12:15:00.000Z',
    });

    expect(res.ok).toBe(true);
    expect(seenUrls.some((u) => u.includes('x.com'))).toBe(false);
    expect(seenUrls.some((u) => u.includes('refgrow.com'))).toBe(true);
  });

  it('Rewardful: allows HTTP 200 marketing page with footer captcha widget while still blocking true Turnstile interstitials', async () => {
    const db = makeMockD1();
    const marketingHtml = `
      <html>
        <head><title>Rewardful Affiliate Program | Grow SaaS Revenue</title></head>
        <body>
          <main>
            <h1>Rewardful Partner Program</h1>
            <p>${LONG_MARKETING_COPY}</p>
            <p>Earn 25% recurring commission with a 60-day cookie on $49/mo plans.</p>
          </main>
          <footer>
            <form class="newsletter">
              <div class="g-recaptcha" data-sitekey="abc"></div>
              <script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>
              <div class="cf-turnstile" data-sitekey="xyz"></div>
            </form>
          </footer>
        </body>
      </html>
    `;

    expect(detectAntiBotChallenge(200, marketingHtml)).toBe(false);

    const trueInterstitialHtml =
      '<html><head><title>Just a moment...</title></head><body><div class="cf-turnstile">Checking your browser</div></body></html>';
    expect(detectAntiBotChallenge(200, trueInterstitialHtml)).toBe(true);

    const hollowCaptchaHtml =
      '<html><head><title>Verify</title></head><body><div class="cf-turnstile">Please complete captcha</div></body></html>';
    expect(detectAntiBotChallenge(200, hollowCaptchaHtml)).toBe(true);

    expect(detectAntiBotChallenge(503, '<html><body>Service unavailable</body></html>')).toBe(true);

    const fetchMarketing = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(marketingHtml, { status: 200 });
    });

    const okRes = await reauditMasterCatalogDomain(db, 'rewardful.com', {
      fetchFn: fetchMarketing,
      nowIso: '2026-12-26T12:20:00.000Z',
    });
    expect(okRes.ok).toBe(true);

    const fetchInterstitial = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(trueInterstitialHtml, { status: 200 });
    });

    const blockedRes = await probeSaasDomainEdgeSafe('https://www.rewardful.com/affiliate-program', {
      fetchFn: fetchInterstitial,
    });
    expect(blockedRes.ok).toBe(false);
    if (!blockedRes.ok) {
      expect(blockedRes.code).toBe('ZAI_PASSIVE_ANTIBOT_STOP');
    }
  });

  it('SSRF redirect guard: immediately blocks 302 hops to cloud metadata, loopback, or blocked domains', async () => {
    const metadataFetch = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest/meta-data/' },
      });
    });

    const metadataRes = await probeSaasDomainEdgeSafe('https://safe-saas.example/affiliates', {
      fetchFn: metadataFetch,
    });
    expect(metadataRes.ok).toBe(false);
    if (!metadataRes.ok) {
      expect(metadataRes.code).toBe('ZAI_SSRF_BLOCKED');
    }

    const loopbackFollower = createSafePublicRedirectFollower({
      allowedBrandDomain: 'safe-saas.example',
      baseFetch: async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://127.0.0.1/internal' },
        }),
    });
    await expect(loopbackFollower('https://safe-saas.example/affiliates')).rejects.toThrow(
      /SSRF_BLOCKED/,
    );

    const socialFollower = createSafePublicRedirectFollower({
      allowedBrandDomain: 'safe-saas.example',
      baseFetch: async () =>
        new Response(null, {
          status: 302,
          headers: { location: 'https://x.com/safe_saas' },
        }),
    });
    await expect(socialFollower('https://safe-saas.example/affiliates')).rejects.toThrow(
      /SSRF_BLOCKED/,
    );
  });

  it('Anti-Phantom-Drift: preserves verified 30%/90d terms with changed=false when live page has JS-rendered commission & cookie', async () => {
    const db = makeMockD1();
    const seobility = findMaster347CatalogItem('seobility.net');
    expect(seobility?.commissionRatePct).toBe(30);
    expect(seobility?.cookieDays).toBe(90);

    const jsRenderedHtml = `
      <html>
        <head><title>Seobility Affiliates</title></head>
        <body>
          <main>
            <h1>Seobility Partner Program</h1>
            <p>${LONG_MARKETING_COPY}</p>
            <div id="commission-calculator-root">Loading live tiers...</div>
          </main>
        </body>
      </html>
    `;

    const fetchMock = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(jsRenderedHtml, { status: 200 });
    });

    const probeDirect = await probeSaasDomainEdgeSafe('https://www.seobility.net/en/affiliates/', {
      fetchFn: fetchMock,
      nowIso: '2026-12-26T12:30:00.000Z',
    });
    expect(probeDirect.ok).toBe(true);
    if (probeDirect.ok) {
      expect(probeDirect.deal.hasVerifiedRate).toBe(false);
      expect(probeDirect.deal.hasVerifiedCookie).toBe(false);
    }

    const res = await reauditMasterCatalogDomain(db, 'seobility.net', {
      fetchFn: fetchMock,
      nowIso: '2026-12-26T12:30:00.000Z',
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.changed).toBe(false);
      expect(res.newEvent).toBeNull();
      expect(res.updatedItem.commissionRatePct).toBe(30);
      expect(res.updatedItem.cookieDays).toBe(90);
      expect(res.updatedItem.commissionSummary).toBe(seobility?.commissionSummary);
      expect(res.updatedItem.lastVerifiedAtIso).toBe('2026-12-26T12:30:00.000Z');
      expect(res.updatedItem.evidenceSha256).toBeTruthy();
      expect(res.updatedItem.evidenceSha256).not.toBe(seobility?.evidenceSha256);
    }
  });

  it('preserves pathname and strips #hash in normalizeSaasDomainInput and falls back to root when evidenceUrl returns 404', async () => {
    const normalized = normalizeSaasDomainInput(
      'https://www.Demio.com/become-an-affiliate?ref=nav#faq',
    );
    expect(normalized).toEqual({
      ok: true,
      origin: 'https://www.demio.com',
      domain: 'demio.com',
      initialPath: '/become-an-affiliate?ref=nav',
      initialUrl: 'https://www.demio.com/become-an-affiliate?ref=nav',
    });

    const db = makeMockD1();
    const seenUrls: string[] = [];
    const fetchFallback = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      if (url === 'https://www.demio.com/become-an-affiliate') {
        return new Response('Not Found', { status: 404 });
      }
      return new Response(
        '<html><title>Demio</title><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>Earn 25% recurring commission, 60-day cookie, $59/mo.</p></html>',
        { status: 200 },
      );
    });

    const res = await reauditMasterCatalogDomain(db, 'demio.com', {
      fetchFn: fetchFallback,
      nowIso: '2026-12-26T12:35:00.000Z',
    });
    expect(res.ok).toBe(true);
    expect(seenUrls).toContain('https://www.demio.com/become-an-affiliate');
    expect(seenUrls).toContain('https://demio.com');
  });

  it('enforces SSRF guard on hop 0 and strips sensitive headers across cross-origin redirects', async () => {
    const baseFetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const headers = new Headers(init?.headers);
      if (headers.get('authorization') || headers.get('cookie')) {
        return new Response('leaked', { status: 500 });
      }
      return new Response('ok', { status: 200 });
    });

    const follower = createSafePublicRedirectFollower({
      allowedBrandDomain: 'acme.com',
      baseFetch,
    });

    // Hop 0 SSRF targets must be rejected before calling baseFetch
    await expect(follower('https://169.254.169.254/latest/meta-data/')).rejects.toThrow(
      /SSRF_BLOCKED/i,
    );
    await expect(follower('http://127.0.0.1/admin')).rejects.toThrow(/SSRF_BLOCKED/i);
    await expect(follower('https://evil.example/phish')).rejects.toThrow(/SSRF_BLOCKED/i);
    expect(baseFetch).not.toHaveBeenCalled();

    // Cross-origin redirect to allowed portal must strip Authorization/Cookie and set credentials: 'omit'
    const capturedInits: Array<{ url: string; init?: RequestInit }> = [];
    const redirectFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      capturedInits.push({ url, init });
      if (url === 'https://acme.com/affiliates') {
        return new Response(null, {
          status: 302,
          headers: { location: 'https://acme.firstpromoter.com/' },
        });
      }
      return new Response('portal ok', { status: 200 });
    });

    const crossOriginFollower = createSafePublicRedirectFollower({
      allowedBrandDomain: 'acme.com',
      baseFetch: redirectFetch,
    });
    const res = await crossOriginFollower('https://acme.com/affiliates', {
      headers: {
        Authorization: 'Bearer secret-token',
        Cookie: 'sid=123',
        'User-Agent': 'ZenAffiliateIntelligenceBot/1.0',
      },
    });
    expect(res.status).toBe(200);
    expect(capturedInits).toHaveLength(2);
    expect(capturedInits[0]?.init?.credentials).toBe('omit');
    expect(capturedInits[1]?.init?.credentials).toBe('omit');
    const secondHeaders = new Headers(capturedInits[1]?.init?.headers);
    expect(secondHeaders.get('authorization')).toBeNull();
    expect(secondHeaders.get('cookie')).toBeNull();
    expect(secondHeaders.get('user-agent')).toBe('ZenAffiliateIntelligenceBot/1.0');
  });

  it('enforces RFC 9309 specific User-agent precedence over wildcard * rules and avoids ReDoS wildcards', () => {
    const specificDisallowRobots = [
      'User-agent: *',
      'Allow: /affiliates',
      '',
      'User-agent: ZenAffiliateIntelligenceBot',
      'Disallow: /',
    ].join('\n');

    expect(isRobotsDisallowed(specificDisallowRobots, '/affiliates')).toBe(true);

    const specificAllowEmptyRobots = [
      'User-agent: *',
      'Disallow: /',
      '',
      'User-agent: ZenAffiliateIntelligenceBot',
      'Disallow:',
    ].join('\n');

    expect(isRobotsDisallowed(specificAllowEmptyRobots, '/affiliates')).toBe(false);

    // Adversarial repeated-wildcard rule must finish linearly without catastrophic backtracking
    const adversarialRobots = `User-agent: *\nDisallow: /${'*a'.repeat(30)}b$\n`;
    expect(isRobotsDisallowed(adversarialRobots, `/${'a'.repeat(40)}c`)).toBe(false);
  });

  it('preserves verified decision and auditBucket when cookie window changes without a verified live rate', async () => {
    const db = makeMockD1();
    const seobility = ZAI_MASTER_347_CATALOG.find((item) => item.domain === 'seobility.net');
    expect(seobility).toBeDefined();
    expect(seobility?.commissionRatePct).toBe(30);
    expect(seobility?.cookieDays).toBe(90);

    // Live page advertises 60-day cookie (shortened from 90d) but omits commission %
    const fetchShortenedCookieNoRate = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(
        '<html><title>Seobility Affiliate Program</title><body><p>Join our affiliate program with a 60-day cookie window and direct payouts.</p></body></html>',
        { status: 200 },
      );
    });

    const resShort = await reauditMasterCatalogDomain(db, 'seobility.net', {
      fetchFn: fetchShortenedCookieNoRate,
      nowIso: '2026-12-26T12:40:00.000Z',
    });
    expect(resShort.ok).toBe(true);
    if (resShort.ok) {
      expect(resShort.changed).toBe(true);
      expect(resShort.newEvent?.verdict).toBe('cookie_shortened');
      expect(resShort.updatedItem.commissionRatePct).toBe(30);
      expect(resShort.updatedItem.cookieDays).toBe(60);
      expect(resShort.updatedItem.decision).toBe(seobility?.decision);
      expect(resShort.updatedItem.auditBucket).toBe(seobility?.auditBucket);
      expect(resShort.newEvent?.newDecision).toBe(seobility?.decision);
    }

    // Extended cookie window without verified rate must emit terms_upgraded (not decision_changed)
    const db2 = makeMockD1();
    const fetchExtendedCookieNoRate = vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/robots.txt')) return new Response('Allow: /\n', { status: 200 });
      return new Response(
        '<html><title>Seobility Affiliate Program</title><body><p>Join our affiliate program with a 120-day cookie window and direct payouts.</p></body></html>',
        { status: 200 },
      );
    });

    const resExt = await reauditMasterCatalogDomain(db2, 'seobility.net', {
      fetchFn: fetchExtendedCookieNoRate,
      nowIso: '2026-12-26T12:45:00.000Z',
    });
    expect(resExt.ok).toBe(true);
    if (resExt.ok) {
      expect(resExt.changed).toBe(true);
      expect(resExt.newEvent?.verdict).toBe('terms_upgraded');
      expect(resExt.updatedItem.commissionRatePct).toBe(30);
      expect(resExt.updatedItem.cookieDays).toBe(120);
      expect(resExt.updatedItem.decision).toBe(seobility?.decision);
      expect(resExt.updatedItem.auditBucket).toBe(seobility?.auditBucket);
    }
  });
});
