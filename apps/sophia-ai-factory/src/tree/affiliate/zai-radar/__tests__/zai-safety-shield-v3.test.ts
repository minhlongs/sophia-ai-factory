/**
 * ZAi Safety Shield v3 — Unit & Integration Tests
 *
 * Covers: SSRF-guarded 2-hop cross-subdomain signup/OAuth probe, robots.txt enforcement
 * on signup subdomains, Safari ITP 7-day JS cookie cap, partner-bound coupon Honey shield,
 * predatory clickwrap ToS hard-rejects (and fair clause pass), vendor liveness verification,
 * and deterministic 0..95.5 shieldScorePct ceiling.
 */

import { describe, it, expect, vi } from 'vitest';
import { ZAI_SAFETY_SHIELD_CEILING_PCT } from '../zai-radar-types';
import {
  computeRigorousDealEconomics,
  isS2sSignupLockNetwork,
  type ZaiSafetyShieldSignals,
} from '../zai-economics-engine';
import {
  detectOAuthButtons,
  fetchOptionalSignupPage,
  findSignupAppHref,
  hasFirstPartyRootCookie,
  probeSaasDomainEdgeSafe,
  scanSafetyShieldClauses,
  scoreProbedDeal,
} from '../zai-domain-probe';

describe('findSignupAppHref & SSRF subdomain spoofing guard', () => {
  it('discovers cross-subdomain app/auth/dashboard/console links and prefers them over same-origin /start', () => {
    const html = `
      <a href="/start">Start</a>
      <a href="https://app.brand.com/signup">Create Account</a>
    `;
    expect(findSignupAppHref(html, 'https://www.brand.com', 'brand.com')).toBe(
      'https://app.brand.com/signup',
    );

    expect(
      findSignupAppHref(
        '<a href="https://auth.brand.com/register">Auth</a>',
        'https://brand.com',
        'brand.com',
      ),
    ).toBe('https://auth.brand.com/register');

    expect(
      findSignupAppHref(
        '<a href="https://dashboard.brand.com/">Dashboard</a>',
        'https://brand.com',
        'brand.com',
      ),
    ).toBe('https://dashboard.brand.com/');

    expect(
      findSignupAppHref(
        '<a href="https://console.brand.com/get-started">Console</a>',
        'https://brand.com',
        'brand.com',
      ),
    ).toBe('https://console.brand.com/get-started');
  });

  it('discovers same-origin signup paths when no app subdomain link is present', () => {
    expect(
      findSignupAppHref('<a href="/get-started">Try Free</a>', 'https://www.brand.com', 'brand.com'),
    ).toBe('https://www.brand.com/get-started');

    expect(
      findSignupAppHref('<a href="/sign-up?plan=pro">Join</a>', 'https://brand.com', 'brand.com'),
    ).toBe('https://brand.com/sign-up?plan=pro');
  });

  it('ignores <link> assets, non-default ports, and prefers app-subdomain signup paths over bare app roots', () => {
    const html = `
      <head>
        <link rel="preconnect" href="https://app.brand.com" />
        <link rel="stylesheet" href="https://app.brand.com/app.css" />
      </head>
      <a href="https://app.brand.com:8443/signup">Non-standard port</a>
      <a href="https://app.brand.com/">App Root</a>
      <a href="https://app.brand.com/signup">Create Account</a>
    `;
    expect(findSignupAppHref(html, 'https://www.brand.com', 'brand.com')).toBe(
      'https://app.brand.com/signup',
    );
    expect(
      findSignupAppHref(
        '<link rel="stylesheet" href="https://app.brand.com/app.css" /><a href="https://app.brand.com:8443/signup">Port</a>',
        'https://www.brand.com',
        'brand.com',
      ),
    ).toBeNull();
  });

  it('rejects subdomain spoofing, external domains, private IPs, and non-HTTP schemes', () => {
    const spoofedHtml = `
      <a href="mailto:sales@brand.com">Email</a>
      <a href="javascript:void(0)">JS</a>
      <a href="#signup">Anchor</a>
      <a href="https://evil-brand.com/signup">Spoofed prefix</a>
      <a href="https://app.evil-brand.com/signup">Spoofed subdomain prefix</a>
      <a href="https://brand.com.evil.com/signup">Spoofed suffix</a>
      <a href="http://127.0.0.1/signup">Loopback</a>
      <a href="https://localhost/register">Localhost</a>
      <a href="https://169.254.169.254/start">Metadata</a>
      <a href="https://other.example/signup">External</a>
    `;
    expect(findSignupAppHref(spoofedHtml, 'https://www.brand.com', 'brand.com')).toBeNull();
    expect(findSignupAppHref('<a href="/signup">Go</a>', 'https://brand.com', '')).toBeNull();
    expect(findSignupAppHref('<a href="/signup">Go</a>', 'https://brand.com', 'localhost')).toBeNull();
  });
});

describe('hasFirstPartyRootCookie & detectOAuthButtons', () => {
  it('detects root-domain Set-Cookie and rejects spoofed or subdomain-scoped cookies', () => {
    expect(
      hasFirstPartyRootCookie(
        { 'set-cookie': '_ref=abc; Path=/; Domain=.brand.com; Secure; HttpOnly' },
        'brand.com',
      ),
    ).toBe(true);

    expect(
      hasFirstPartyRootCookie(
        { 'set-cookie': 'session=1; Path=/\naff_id=xyz; Domain=brand.com; SameSite=Lax' },
        'www.brand.com',
      ),
    ).toBe(true);

    expect(
      hasFirstPartyRootCookie(
        { 'set-cookie': '_ref=abc; Domain=.evil-brand.com; Path=/' },
        'brand.com',
      ),
    ).toBe(false);

    expect(
      hasFirstPartyRootCookie(
        { 'set-cookie': '_ref=abc; Domain=brand.com.evil.com; Path=/' },
        'brand.com',
      ),
    ).toBe(false);

    expect(
      hasFirstPartyRootCookie(
        { 'set-cookie': '_ref=abc; Domain=app.brand.com; Path=/' },
        'brand.com',
      ),
    ).toBe(false);

    expect(hasFirstPartyRootCookie(undefined, 'brand.com')).toBe(false);
    expect(hasFirstPartyRootCookie({ 'set-cookie': 'a=1; Domain=.brand.com' }, 'invalid')).toBe(false);
    expect(
      hasFirstPartyRootCookie(
        { 'set-cookie': '__cf_bm=abc123; Path=/; Domain=.brand.com; HttpOnly\n_cfuvid=xyz; Domain=.brand.com' },
        'brand.com',
      ),
    ).toBe(false);
  });

  it('detects Google and Apple OAuth buttons without false positives', () => {
    expect(detectOAuthButtons('<a href="https://accounts.google.com/o/oauth2/auth">OAuth</a>')).toBe(true);
    expect(detectOAuthButtons('<a href="https://appleid.apple.com/auth/authorize">Apple</a>')).toBe(true);
    expect(detectOAuthButtons('<button>Sign up with Google</button>')).toBe(true);
    expect(detectOAuthButtons('<button>Continue with Google</button>')).toBe(true);
    expect(detectOAuthButtons('<button>Continue with Apple</button>')).toBe(true);
    expect(detectOAuthButtons('<form><input type="email" /><button>Create account</button></form>')).toBe(false);
  });
});

describe('scanSafetyShieldClauses (Predatory ToS, Vendor Liveness, Coupons, Auth-Wall)', () => {
  it('flags predatory 90-day inactivity forfeiture but allows fair clauses preserving earned payouts', () => {
    const predatory = scanSafetyShieldClauses({
      html: '<p>90 days of inactivity will forfeit all unpaid commissions.</p>',
      plainText: '90 days of inactivity will forfeit all unpaid commissions.',
    });
    expect(predatory.predatoryClausesDetected).toContain('PREDATORY_INACTIVITY_FORFEITURE');

    const fair = scanSafetyShieldClauses({
      html: '<p>After 90 days of inactivity your account may be paused, but earned commissions will not be forfeited and remain payable.</p>',
      plainText:
        'After 90 days of inactivity your account may be paused, but earned commissions will not be forfeited and remain payable.',
    });
    const fairPassive = scanSafetyShieldClauses({
      html: '<p>After 90 days of inactivity, unpaid commissions will not be forfeited.</p>',
      plainText: 'After 90 days of inactivity, unpaid commissions will not be forfeited.',
    });
    expect(fairPassive.predatoryClausesDetected).not.toContain('PREDATORY_INACTIVITY_FORFEITURE');
  });

  it('flags retroactive commission cuts while respecting explicit non-retroactive guarantees', () => {
    const cut = scanSafetyShieldClauses({
      html: '',
      plainText: 'We reserve the right to retroactively reduce commission rates on existing active referrals.',
    });
    expect(cut.predatoryClausesDetected).toContain('RETROACTIVE_COMMISSION_CUT');

    const safe = scanSafetyShieldClauses({
      html: '',
      plainText: 'Rate updates are never retroactive and will not affect existing active referrals.',
    });
    expect(safe.predatoryClausesDetected).not.toContain('RETROACTIVE_COMMISSION_CUT');
  });

  it('flags AI avatar / review / comparison / coupon traffic bans', () => {
    const aiBan = scanSafetyShieldClauses({
      html: '',
      plainText: 'AI avatars and synthetic media are strictly prohibited in affiliate promotions.',
    });
    expect(aiBan.predatoryClausesDetected).toContain('AI_OR_REVIEW_TRAFFIC_PROHIBITED');

    const reviewBan = scanSafetyShieldClauses({
      html: '',
      plainText: 'We prohibit review sites and coupon traffic from joining our affiliate program.',
    });
    expect(reviewBan.predatoryClausesDetected).toContain('AI_OR_REVIEW_TRAFFIC_PROHIBITED');

    const legitimateMarketingCopy = scanSafetyShieldClauses({
      html: '',
      plainText: 'No credit card required. Read our 5-star review videos from customers and see why top review sites rate us #1.',
    });
    expect(legitimateMarketingCopy.predatoryClausesDetected).not.toContain('AI_OR_REVIEW_TRAFFIC_PROHIBITED');
  });

  it('flags excessive referral payout floors (> 3 paying customers) and allows <= 3', () => {
    const excessiveDigit = scanSafetyShieldClauses({
      html: '',
      plainText: 'Partners must refer at least 5 active paying customers before first payout.',
    });
    expect(excessiveDigit.predatoryClausesDetected).toContain('EXCESSIVE_REFERRAL_PAYOUT_FLOOR');

    const excessiveWord = scanSafetyShieldClauses({
      html: '',
      plainText: 'Requires four paying referrals prior to first withdrawal.',
    });
    expect(excessiveWord.predatoryClausesDetected).toContain('EXCESSIVE_REFERRAL_PAYOUT_FLOOR');

    const reasonable = scanSafetyShieldClauses({
      html: '',
      plainText: 'Requires at least 3 active paying customers before first payout.',
    });
    expect(reasonable.predatoryClausesDetected).not.toContain('EXCESSIVE_REFERRAL_PAYOUT_FLOOR');
  });

  it('verifies vendor liveness via corporate entity OR /terms + /privacy + (/docs|/changelog|/status)', () => {
    const corp = scanSafetyShieldClauses({
      html: '<footer>Acme Labs Inc.</footer>',
      plainText: 'Acme Labs Inc.',
    });
    expect(corp.vendorLivenessVerified).toBe(true);

    const gmbh = scanSafetyShieldClauses({
      html: '<footer>FlowTools GmbH</footer>',
      plainText: 'FlowTools GmbH',
    });
    expect(gmbh.vendorLivenessVerified).toBe(true);

    const links = scanSafetyShieldClauses({
      html: '<a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/changelog">Changelog</a>',
      plainText: 'Terms Privacy Changelog',
    });
    expect(links.vendorLivenessVerified).toBe(true);

    const missingOps = scanSafetyShieldClauses({
      html: '<a href="/terms">Terms</a><a href="/privacy">Privacy</a>',
      plainText: 'Terms Privacy',
    });
    expect(missingOps.vendorLivenessVerified).toBe(false);
  });

  it('detects partner-bound coupon protection and ToS behind auth wall', () => {
    const coupon = scanSafetyShieldClauses({
      html: '',
      plainText: 'Every partner receives a partner-assigned vanity code with coupon-based attribution.',
    });
    expect(coupon.partnerBoundCouponProtected).toBe(true);

    const authWall = scanSafetyShieldClauses({
      html: '',
      plainText: 'Please sign in to view affiliate terms and full commission agreement.',
    });
    expect(authWall.tosBehindAuthWall).toBe(true);
  });
});

describe('computeRigorousDealEconomics — Safety Shield v3 & Safari ITP 7-Day Cap', () => {
  const cleanSignals: ZaiSafetyShieldSignals = {
    signupUrlProbed: 'https://app.acme.com/signup',
    signupTrackingIntact: true,
    firstPartyRootCookieDetected: true,
    oauthReferralDropRisk: false,
    partnerBoundCouponProtected: false,
    predatoryClausesDetected: [],
    vendorLivenessVerified: true,
    tosBehindAuthWall: false,
  };

  it('remains 100% backward-compatible when safetySignals is omitted', () => {
    const result = computeRigorousDealEconomics({
      network: 'firstpromoter',
      fingerprintState: 'confirmed_active_integration',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 79,
      cookieDays: 90,
      freeTrialDays: 14,
      termsEstimated: false,
    });
    expect(result.safetyShield).toBeUndefined();
    expect(result.decision).toBe('PRIORITY');
    expect(isS2sSignupLockNetwork('firstpromoter')).toBe(true);
    expect(isS2sSignupLockNetwork('direct')).toBe(false);
  });

  it('enforces Safari ITP 7-day JS cookie cap for direct networks without root cookie, and shields via partner-bound coupon', () => {
    const itpVulnerable = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'currently_detected',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 79,
      cookieDays: 60,
      freeTrialDays: 14,
      termsEstimated: false,
      safetySignals: {
        ...cleanSignals,
        firstPartyRootCookieDetected: false,
        partnerBoundCouponProtected: false,
      },
    });

    const couponShielded = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'currently_detected',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 79,
      cookieDays: 60,
      freeTrialDays: 14,
      termsEstimated: false,
      safetySignals: {
        ...cleanSignals,
        firstPartyRootCookieDetected: false,
        partnerBoundCouponProtected: true,
      },
    });

    const s2sProtected = computeRigorousDealEconomics({
      network: 'firstpromoter',
      fingerprintState: 'confirmed_active_integration',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 79,
      cookieDays: 60,
      freeTrialDays: 14,
      termsEstimated: false,
      safetySignals: {
        ...cleanSignals,
        firstPartyRootCookieDetected: false,
      },
    });

    expect(itpVulnerable.safetyShield?.effectiveIosCookieDays).toBe(7);
    expect(couponShielded.safetyShield?.effectiveIosCookieDays).toBe(7);
    expect(s2sProtected.safetyShield?.effectiveIosCookieDays).toBe(60);

    // Vulnerable deal suffers -18 score penalty & EV haircut compared to coupon-shielded deal
    expect(itpVulnerable.weightedScore).toBeLessThan(couponShielded.weightedScore);
    expect(itpVulnerable.evBaseUsd).toBeLessThan(couponShielded.evBaseUsd);
    expect(itpVulnerable.safetyShield?.shieldScorePct).toBeLessThan(
      couponShielded.safetyShield?.shieldScorePct ?? 0,
    );
  });

  it('caps broken cross-subdomain signup tracking at <= 68 (never PRIORITY) and applies EV haircut', () => {
    const intact = computeRigorousDealEconomics({
      network: 'firstpromoter',
      fingerprintState: 'confirmed_active_integration',
      commissionRatePct: 35,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 99,
      cookieDays: 90,
      freeTrialDays: 14,
      termsEstimated: false,
      safetySignals: cleanSignals,
    });

    const leaky = computeRigorousDealEconomics({
      network: 'firstpromoter',
      fingerprintState: 'confirmed_active_integration',
      commissionRatePct: 35,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 99,
      cookieDays: 90,
      freeTrialDays: 14,
      termsEstimated: false,
      safetySignals: {
        ...cleanSignals,
        signupTrackingIntact: false,
        firstPartyRootCookieDetected: false,
      },
    });

    expect(intact.decision).toBe('PRIORITY');
    expect(intact.safetyShield?.shieldCeilingPct).toBe(ZAI_SAFETY_SHIELD_CEILING_PCT);
    expect(intact.safetyShield?.shieldScorePct).toBe(95.5);

    expect(leaky.weightedScore).toBeLessThanOrEqual(68);
    expect(leaky.decision).not.toBe('PRIORITY');
    expect(leaky.evBaseUsd).toBeLessThan(intact.evBaseUsd);
    expect(leaky.safetyShield?.shieldScorePct).toBeLessThanOrEqual(70.5);
  });

  it('penalizes OAuth drop risk, unverified liveness, auth-wall ToS, unknown fingerprint, and hard-rejects predatory clauses', () => {
    const risky = computeRigorousDealEconomics({
      network: 'direct',
      fingerprintState: 'unknown',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 49,
      cookieDays: 60,
      freeTrialDays: 0,
      termsEstimated: true,
      safetySignals: {
        signupUrlProbed: null,
        signupTrackingIntact: true,
        firstPartyRootCookieDetected: false,
        oauthReferralDropRisk: true,
        partnerBoundCouponProtected: false,
        predatoryClausesDetected: [],
        vendorLivenessVerified: false,
        tosBehindAuthWall: true,
      },
    });
    expect(risky.safetyShield?.shieldScorePct).toBeGreaterThanOrEqual(0);
    expect(risky.safetyShield?.shieldScorePct).toBeLessThan(60);

    const predatory = computeRigorousDealEconomics({
      network: 'firstpromoter',
      fingerprintState: 'confirmed_active_integration',
      commissionRatePct: 30,
      recurringMonths: 12,
      isRecurring: true,
      productPriceUsd: 79,
      cookieDays: 90,
      freeTrialDays: 14,
      termsEstimated: false,
      safetySignals: {
        ...cleanSignals,
        predatoryClausesDetected: ['RETROACTIVE_COMMISSION_CUT'],
      },
    });
    expect(predatory.decision).toBe('REJECT');
    expect(predatory.hardRejectReason).toBe('RETROACTIVE_COMMISSION_CUT');
    expect(predatory.safetyShield?.shieldScorePct).toBeLessThanOrEqual(50.5);
  });
});

describe('2-Hop Cross-Subdomain Signup Probe (fetchOptionalSignupPage & probeSaasDomainEdgeSafe)', () => {
  it('fetches signup subdomain robots.txt and stops passively if disallowed', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s === 'https://app.guarded.example/robots.txt') {
        return new Response('User-agent: *\nDisallow: /signup\n', { status: 200 });
      }
      return new Response('<html>Should not be fetched</html>', { status: 200 });
    });

    const result = await fetchOptionalSignupPage({
      landingHtml: '<a href="https://app.guarded.example/signup">Sign Up</a>',
      origin: 'https://www.guarded.example',
      domain: 'guarded.example',
      robotsTxt: 'User-agent: *\nAllow: /\n',
      fetchFn: fetchMock,
    });

    expect(result.signupUrlProbed).toBeNull();
    expect(result.signupHtml).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('https://app.guarded.example/robots.txt');
  });

  it('stops passively on same-origin robots disallow, anti-bot challenge, or timeout/network error', async () => {
    const sameOriginDisallowed = await fetchOptionalSignupPage({
      landingHtml: '<a href="/signup">Sign Up</a>',
      origin: 'https://same.example',
      domain: 'same.example',
      robotsTxt: 'User-agent: *\nDisallow: /signup\n',
      fetchFn: vi.fn(),
    });
    expect(sameOriginDisallowed.signupUrlProbed).toBeNull();

    const antibotRes = await fetchOptionalSignupPage({
      landingHtml: '<a href="/signup">Sign Up</a>',
      origin: 'https://bot.example',
      domain: 'bot.example',
      robotsTxt: '',
      fetchFn: vi.fn(async () => new Response('<div class="cf-turnstile"></div>', { status: 403 })),
    });
    expect(antibotRes.signupUrlProbed).toBeNull();

    const timeoutRes = await fetchOptionalSignupPage({
      landingHtml: '<a href="/signup">Sign Up</a>',
      origin: 'https://slow.example',
      domain: 'slow.example',
      robotsTxt: '',
      fetchFn: vi.fn(async () => {
        throw new Error('AbortError: timed out');
      }),
    });
    expect(timeoutRes.signupUrlProbed).toBeNull();
  });

  it('flags cross-subdomain tracking leak when app.brand.com/signup drops affiliate script & root cookie', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /', { status: 200 });
      if (s === 'https://app.leaky.example/signup') {
        return new Response(
          '<html><h1>Create Account</h1><button>Continue with Google</button><footer><a href="/partners">Partners</a></footer></html>',
          { status: 200 },
        );
      }
      return new Response(
        '<html><title>LeakySaaS</title><a href="https://app.leaky.example/signup">Sign Up</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/docs">Docs</a><p>Earn 35% recurring commission, 90-day cookie, $79/mo, 14-day free trial. LeakySaaS Inc.</p></html>',
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://www.leaky.example', {
      fetchFn: fetchMock,
      nowIso: '2026-12-24T00:00:00.000Z',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.deal.safetyShield?.signupUrlProbed).toBe('https://app.leaky.example/signup');
      expect(result.deal.safetyShield?.signupTrackingIntact).toBe(false);
      expect(result.deal.safetyShield?.oauthReferralDropRisk).toBe(true);
      expect(result.deal.safetyShield?.effectiveIosCookieDays).toBe(7);
      expect(result.deal.weightedScore).toBeLessThanOrEqual(68);
      expect(result.deal.decision).not.toBe('PRIORITY');
    }
  });

  it('passes cross-subdomain 2-hop probe at 95.5% ceiling when root-domain cookie + S2S script + liveness verified', async () => {
    const fetchMock = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /', { status: 200 });
      if (s === 'https://app.solid.example/signup') {
        return new Response(
          '<html><script src="https://cdn.firstpromoter.com/fpr.js"></script><button>Sign up with Google</button></html>',
          {
            status: 200,
            headers: {
              'set-cookie': '_fprom_tid=abc123; Path=/; Domain=.solid.example; Secure',
            },
          },
        );
      }
      return new Response(
        '<html><title>SolidSaaS</title><script src="https://cdn.firstpromoter.com/fpr.js"></script><a href="https://app.solid.example/signup">Get Started</a><p>Earn 30% recurring commission, 90-day cookie, $79/mo, 14-day free trial. Partner-assigned vanity code supported. SolidSaaS LLC.</p></html>',
        { status: 200 },
      );
    });

    const result = await probeSaasDomainEdgeSafe('https://www.solid.example', {
      fetchFn: fetchMock,
      nowIso: '2026-12-24T00:00:00.000Z',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.deal.decision).toBe('PRIORITY');
      expect(result.deal.safetyShield).toEqual({
        shieldCeilingPct: 95.5,
        shieldScorePct: 95.5,
        signupUrlProbed: 'https://app.solid.example/signup',
        signupTrackingIntact: true,
        firstPartyRootCookieDetected: true,
        effectiveIosCookieDays: 90,
        oauthReferralDropRisk: false,
        partnerBoundCouponProtected: true,
        predatoryClausesDetected: [],
        vendorLivenessVerified: true,
        tosBehindAuthWall: false,
      });
    }
  });

  it('hard-rejects probed deals with predatory ToS clauses immediately', () => {
    const deal = scoreProbedDeal({
      domain: 'predatory.example',
      origin: 'https://predatory.example',
      programUrl: 'https://predatory.example/affiliates',
      html: '<html><title>TrapSaaS</title><script src="https://cdn.firstpromoter.com/fpr.js"></script><p>30% recurring, 90-day cookie, $79/mo. 60-day inactivity will forfeit all accrued commissions.</p></html>',
      nowIso: '2026-12-24T00:00:00.000Z',
    });

    expect(deal.decision).toBe('REJECT');
    expect(deal.hardRejectReason).toBe('PREDATORY_INACTIVITY_FORFEITURE');
    expect(deal.safetyShield?.predatoryClausesDetected).toEqual(['PREDATORY_INACTIVITY_FORFEITURE']);
  });
});
