/**
 * ZAi Edge-Safe Live SaaS Domain Probe & Bear/Base/Bull Scorer
 *
 * Strictly SSRF-guarded (`assertSafePublicHttpsUrl` + `fetchRejectRedirects`),
 * respects `/robots.txt`, stops passively on HTTP 401/403/429 or CAPTCHA/Turnstile,
 * detects 4-state affiliate tracking fingerprints, and scores deals with 6 hard-reject rules.
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar/zai-domain-probe
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import type { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  isBlockedIntermediaryMarketplace,
  type ZaiDomainProbeResult,
  type ZaiRadarDeal,
} from './zai-radar-types';
import {
  buildEvidenceHookPack,
  computeRigorousDealEconomics,
  detectNetworkAndFingerprint,
  isS2sSignupLockNetwork,
} from './zai-economics-engine';

const ROBOTS_TIMEOUT_MS = 3500;
const HTML_TIMEOUT_MS = 4000;
const PRICING_TIMEOUT_MS = 2500;
const SIGNUP_TIMEOUT_MS = 2500;
const MAX_HTML_SLICE_CHARS = 200 * 1024;
const USER_AGENT = 'ZenAffiliateIntelligenceBot/1.0 (+https://aff.mekongmind.com/zai)';

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const DIRECT_BRAND_PORTAL_SUFFIXES: readonly string[] = [
  '.firstpromoter.com',
  '.getrewardful.com',
  '.tolt.io',
  '.promotekit.com',
];
const BLOCKED_REDIRECT_DOMAINS: readonly string[] = [
  'x.com',
  'twitter.com',
  't.co',
  'facebook.com',
  'linkedin.com',
  'youtube.com',
  'instagram.com',
  'discord.gg',
  'discord.com',
  'partnerstack.com',
  'impact.com',
  'impactcdn.com',
  'dub.co',
  'dub.sh',
  'cj.com',
  'dpbolvw.net',
  'shareasale.com',
  'awin.com',
  'awin1.com',
  'clickbank.net',
  'clickbank.com',
  'rakuten.com',
  'linksynergy.com',
  'digistore24.com',
  'jvzoo.com',
  'warriorplus.com',
  'accesstrade.vn',
  'accesstrade.global',
  'partnerize.com',
  'prf.hn',
];

const INTERSTITIAL_TITLE_RE =
  /\b(?:just a moment|attention required|verify you are human|security check|access denied|bot verification|checking your browser|ddos-guard)\b/i;

const ACTIVE_INTERSTITIAL_DOM_PATTERNS: readonly RegExp[] = [
  /id=["']challenge-(?:running|form|stage|error-title)["']/i,
  /cf-chl-bypass/i,
  /_cf_chl_opt/i,
  /\/cdn-cgi\/challenge-platform\/h\//i,
];

const EMBEDDED_CAPTCHA_WIDGET_RE =
  /g-recaptcha|h-captcha|cf-turnstile|challenges\.cloudflare\.com/i;

const SCAM_KEYWORDS = /\b(ponzi|pyramid scheme|guaranteed 1000%|get rich quick|mlm downline)\b/i;
const PROHIBITED_VERTICAL = /\b(online casino|sports betting|adult webcam|escort service)\b/i;

function isBlockedRedirectHost(hostname: string): boolean {
  return BLOCKED_REDIRECT_DOMAINS.some(
    (blocked) => hostname === blocked || hostname.endsWith(`.${blocked}`),
  );
}

function isAllowedRedirectHost(nextHost: string, allowedBrandDomain: string): boolean {
  const host = nextHost.trim().toLowerCase();
  const brand = allowedBrandDomain.trim().toLowerCase().replace(/^www\./, '');
  if (!host || !brand || isBlockedRedirectHost(host)) return false;
  if (host === brand || host.endsWith(`.${brand}`)) return true;
  return DIRECT_BRAND_PORTAL_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length,
  );
}

function stripSensitiveCrossOriginHeaders(headers?: HeadersInit): Headers | undefined {
  if (!headers) return undefined;
  const sanitized = new Headers(headers);
  sanitized.delete('authorization');
  sanitized.delete('cookie');
  sanitized.delete('proxy-authorization');
  return sanitized;
}

function assertAllowedBrandUrl(rawUrl: string, brand: string, label: string): URL {
  const parsed = assertSafePublicHttpsUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (!isAllowedRedirectHost(host, brand)) {
    throw new Error(
      `SSRF_BLOCKED: ${label} host "${host}" is outside allowed brand domain "${brand}"`,
    );
  }
  return parsed;
}

function resolveNextRedirectUrl(location: string, currentUrl: string, brand: string): URL {
  let next: URL;
  try {
    next = new URL(location, currentUrl);
  } catch {
    throw new Error(`SSRF_BLOCKED: Malformed redirect Location "${location}"`);
  }
  return assertAllowedBrandUrl(next.toString(), brand, 'Redirect');
}

export function createSafePublicRedirectFollower(options: {
  readonly allowedBrandDomain: string;
  readonly baseFetch?: typeof fetch;
  readonly maxHops?: number;
}): typeof fetchRejectRedirects {
  const baseFetch = options.baseFetch ?? fetch;
  const maxHops = Math.max(0, Math.min(8, Math.floor(options.maxHops ?? 4)));
  const brand = options.allowedBrandDomain.trim().toLowerCase().replace(/^www\./, '');

  return async (input, init) => {
    const rawInitialUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const initialParsed = assertAllowedBrandUrl(rawInitialUrl, brand, 'Initial');

    let currentUrl = rawInitialUrl;
    let currentOrigin = initialParsed.origin;
    let currentHeaders: HeadersInit | undefined = init?.headers;

    for (let hop = 0; hop <= maxHops; hop += 1) {
      const res = await baseFetch(currentUrl, {
        ...init,
        headers: currentHeaders,
        credentials: 'omit',
        redirect: 'manual',
      });

      if (!REDIRECT_STATUSES.has(res.status)) return res;

      const location = res.headers.get('location');
      await res.body?.cancel().catch(() => undefined);
      if (!location) {
        throw new Error(`HTTP redirect rejected: ${res.status} (missing Location header)`);
      }
      if (hop >= maxHops) {
        throw new Error(`HTTP redirect rejected: exceeded max hops (${maxHops})`);
      }

      const next = resolveNextRedirectUrl(location, currentUrl, brand);
      if (next.origin !== currentOrigin) {
        currentHeaders = stripSensitiveCrossOriginHeaders(currentHeaders);
      }
      currentUrl = next.toString();
      currentOrigin = next.origin;
    }

    throw new Error(`HTTP redirect rejected: exceeded max hops (${maxHops})`);
  };
}

export function normalizeSaasDomainInput(raw: string):
  | { ok: true; origin: string; domain: string; initialPath: string; initialUrl: string }
  | { ok: false; code: 'ZAI_INVALID_URL' | 'ZAI_SSRF_BLOCKED'; message: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { ok: false, code: 'ZAI_INVALID_URL', message: 'Please enter a valid SaaS URL or domain.' };
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = assertSafePublicHttpsUrl(withScheme);
    const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (!domain.includes('.')) {
      return { ok: false, code: 'ZAI_INVALID_URL', message: 'Domain must include a public TLD.' };
    }
    const origin = `https://${parsed.hostname.toLowerCase()}`;
    const pathname = parsed.pathname || '/';
    const initialPath = pathname !== '/' ? `${pathname}${parsed.search}` : '/';
    const initialUrl = `${origin}${pathname}${parsed.search}`;
    return { ok: true, origin, domain, initialPath, initialUrl };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Invalid URL';
    if (msg.startsWith('SSRF_BLOCKED:')) {
      const code = msg.includes('Malformed URL') ? 'ZAI_INVALID_URL' : 'ZAI_SSRF_BLOCKED';
      return { ok: false, code, message: msg };
    }
    return { ok: false, code: 'ZAI_INVALID_URL', message: msg };
  }
}

function parseRobotsLine(rawLine: string): { directive: string; value: string } | null {
  const line = rawLine.split('#')[0]?.trim() ?? '';
  if (!line) return null;
  const [directiveRaw, ...rest] = line.split(':');
  const directive = directiveRaw?.trim().toLowerCase() ?? '';
  return directive ? { directive, value: rest.join(':').trim() } : null;
}

function matchWildcardSegments(targetPath: string, segments: readonly string[], endAnchored: boolean): boolean {
  let cursor = 0;
  const lastIdx = segments.length - 1;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i] ?? '';
    if (!seg) continue;
    if (i === 0) {
      if (!targetPath.startsWith(seg)) return false;
      cursor = seg.length;
      continue;
    }
    if (endAnchored && i === lastIdx) {
      return targetPath.length - cursor >= seg.length && targetPath.endsWith(seg);
    }
    const found = targetPath.indexOf(seg, cursor);
    if (found === -1) return false;
    cursor = found + seg.length;
  }
  return !endAnchored || segments[lastIdx] === '' || cursor === targetPath.length;
}

function matchesRobotsRule(targetPath: string, rawRule: string): boolean {
  if (!rawRule) return false;
  const endAnchored = rawRule.endsWith('$');
  const core = (endAnchored ? rawRule.slice(0, -1) : rawRule).replace(/\*+/g, '*');
  if (!core) return false;
  if (!core.includes('*')) {
    return endAnchored ? targetPath === core : targetPath.startsWith(core);
  }
  return matchWildcardSegments(targetPath, core.split('*'), endAnchored);
}

interface RobotsRule {
  readonly directive: 'allow' | 'disallow';
  readonly value: string;
}

interface RobotsParserState {
  specificMatched: boolean;
  groupSpecific: boolean;
  groupWildcard: boolean;
  seenRuleInGroup: boolean;
  readonly specificRules: RobotsRule[];
  readonly wildcardRules: RobotsRule[];
}

function processRobotsDirective(state: RobotsParserState, directive: string, value: string): void {
  if (directive === 'user-agent') {
    if (state.seenRuleInGroup) {
      state.groupSpecific = false;
      state.groupWildcard = false;
      state.seenRuleInGroup = false;
    }
    const ua = value.toLowerCase();
    if (ua.includes('zenaffiliateintelligencebot')) {
      state.groupSpecific = true;
      state.specificMatched = true;
    } else if (ua === '*') {
      state.groupWildcard = true;
    }
    return;
  }
  if (directive !== 'disallow' && directive !== 'allow') return;
  state.seenRuleInGroup = true;
  if (!value) return;
  const rule: RobotsRule = { directive, value };
  if (state.groupSpecific) state.specificRules.push(rule);
  if (state.groupWildcard) state.wildcardRules.push(rule);
}

function collectApplicableRobotsRules(robotsTxt: string): readonly RobotsRule[] {
  const state: RobotsParserState = {
    specificMatched: false,
    groupSpecific: false,
    groupWildcard: false,
    seenRuleInGroup: false,
    specificRules: [],
    wildcardRules: [],
  };

  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const parsed = parseRobotsLine(rawLine);
    if (parsed) processRobotsDirective(state, parsed.directive, parsed.value);
  }
  return state.specificMatched ? state.specificRules : state.wildcardRules;
}

export function isRobotsDisallowed(robotsTxt: string, targetPath: string = '/'): boolean {
  const normalizedTarget = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  let longestAllow = 0;
  let longestDisallow = 0;

  for (const rule of collectApplicableRobotsRules(robotsTxt)) {
    if (!matchesRobotsRule(normalizedTarget, rule.value)) continue;
    if (rule.directive === 'allow') {
      longestAllow = Math.max(longestAllow, rule.value.length);
    } else {
      longestDisallow = Math.max(longestDisallow, rule.value.length);
    }
  }

  return longestDisallow > 0 && longestAllow < longestDisallow;
}

export function detectAntiBotChallenge(status: number, body: string): boolean {
  if (status === 401 || status === 403 || status === 429 || status === 503) return true;
  if (status >= 200 && status < 300) {
    const titleMatch = /<title[^>]*>([\s\S]{0,200}?)<\/title>/i.exec(body);
    if (titleMatch?.[1] && INTERSTITIAL_TITLE_RE.test(titleMatch[1])) return true;
    if (ACTIVE_INTERSTITIAL_DOM_PATTERNS.some((pattern) => pattern.test(body))) return true;
    if (EMBEDDED_CAPTCHA_WIDGET_RE.test(body) && stripHtmlToPlainText(body).length < 500) {
      return true;
    }
  }
  return false;
}

function extractTitle(html: string, domain: string): string {
  const match = /<title[^>]*>([^<]{2,100})<\/title>/i.exec(html);
  const raw = match?.[1]?.replace(/\s+/g, ' ').trim();
  if (!raw) return domain.split('.')[0]?.replace(/^./, (c) => c.toUpperCase()) || domain;
  return raw.split(/[|\-–—:]/)[0]?.trim().slice(0, 60) || domain;
}

const MAX_SCORING_PLAIN_TEXT_CHARS = 64 * 1024;

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SCORING_PLAIN_TEXT_CHARS);
}

function stripHtmlToExcerpt(html: string): string {
  return stripHtmlToPlainText(html).slice(0, 1200);
}

function resolveSameOriginHref(rawHref: string, origin: string): string | null {
  try {
    const candidate = new URL(rawHref, origin);
    if (candidate.origin !== origin) return null;
    assertSafePublicHttpsUrl(candidate.toString());
    return candidate.toString();
  } catch {
    return null;
  }
}

const AFFILIATE_HREF_RE =
  /href=["']((?:https?:\/\/[^"'?#\s]+)?(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:become-an-affiliate|become-a-partner|affiliate-success-kit|affiliates?|partners?|affiliate-program|partner-program|referral-program|refer)(?:\/[^"'?#\s]*)?(?:\?[^"'#\s]*)?(?:#[^"'\s]*)?)["']/gi;

const PRICING_HREF_RE =
  /href=["']((?:https?:\/\/[^"'?#\s]+)?\/pricing(?:\/[^"'?#\s]*)?(?:\?[^"'#\s]*)?(?:#[^"'\s]*)?)["']/gi;

function findFirstSameOriginHref(html: string, origin: string, pattern: RegExp): string | null {
  for (const match of html.matchAll(pattern)) {
    const rawHref = match[1];
    if (!rawHref) continue;
    const resolved = resolveSameOriginHref(rawHref, origin);
    if (resolved) return resolved;
  }
  return null;
}

function findAffiliateSubpath(html: string, origin: string): string | null {
  return findFirstSameOriginHref(html, origin, AFFILIATE_HREF_RE);
}

function findPricingSubpath(html: string, origin: string): string | null {
  return findFirstSameOriginHref(html, origin, PRICING_HREF_RE);
}

const ANCHOR_HREF_RE = /<a\b[^>]*\bhref=["']([^"'\s]+)["']/gi;
const SIGNUP_PATH_RE = /^\/(?:signup|sign-up|register|get-started|start)(?:\/|$)/i;
const APP_SUBDOMAIN_RE = /^(?:app|auth|dashboard|console)\./i;
const STATIC_ASSET_EXT_RE = /\.(?:css|js|mjs|ico|png|jpe?g|svg|webp|woff2?|xml|json)$/i;

function isExactOrSubdomainOf(candidateHost: string, normalizedDomain: string): boolean {
  return candidateHost === normalizedDomain || candidateHost.endsWith(`.${normalizedDomain}`);
}

type SignupCandidateKind = 'app_signup' | 'app_root' | 'same_domain_signup';

function classifySignupCandidate(
  rawHref: string,
  origin: string,
  normalizedDomain: string,
): { readonly kind: SignupCandidateKind; readonly url: string } | null {
  if (!rawHref || /^(?:mailto:|tel:|javascript:|#)/i.test(rawHref)) return null;
  try {
    const candidate = new URL(rawHref, origin);
    const candidateHost = candidate.hostname.toLowerCase();
    if (candidate.port || !isExactOrSubdomainOf(candidateHost, normalizedDomain)) return null;
    if (STATIC_ASSET_EXT_RE.test(candidate.pathname)) return null;
    assertSafePublicHttpsUrl(candidate.toString());

    const isAppSubdomain = APP_SUBDOMAIN_RE.test(candidateHost);
    const isSignupPath = SIGNUP_PATH_RE.test(candidate.pathname);
    if (isAppSubdomain && isSignupPath) return { kind: 'app_signup', url: candidate.toString() };
    if (isAppSubdomain) return { kind: 'app_root', url: candidate.toString() };
    if (isSignupPath) return { kind: 'same_domain_signup', url: candidate.toString() };
    return null;
  } catch {
    return null;
  }
}

export function findSignupAppHref(html: string, origin: string, domain: string): string | null {
  const normalizedDomain = domain.trim().toLowerCase().replace(/^www\./, '');
  if (!normalizedDomain || !normalizedDomain.includes('.')) return null;

  let appSubdomainFallback: string | null = null;
  let sameDomainFallback: string | null = null;
  for (const match of html.matchAll(ANCHOR_HREF_RE)) {
    const classified = classifySignupCandidate(match[1]?.trim() ?? '', origin, normalizedDomain);
    if (!classified) continue;
    if (classified.kind === 'app_signup') return classified.url;
    if (classified.kind === 'app_root') appSubdomainFallback ??= classified.url;
    else sameDomainFallback ??= classified.url;
  }
  return appSubdomainFallback ?? sameDomainFallback;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const IGNORED_INFRA_COOKIE_RE = /^\s*(?:__cf_bm|_cfuvid|cf_clearance)=/i;

export function hasFirstPartyRootCookie(
  headers: Readonly<Record<string, string>> | undefined,
  domain: string,
): boolean {
  const setCookie = headers?.['set-cookie'];
  if (!setCookie) return false;
  const normalizedDomain = domain.trim().toLowerCase().replace(/^www\./, '');
  if (!normalizedDomain || !normalizedDomain.includes('.')) return false;
  const pattern = new RegExp(`(?:^|[;,\\s])domain\\s*=\\s*\\.?${escapeRegExp(normalizedDomain)}(?=[;\\s,\\r\\n]|$)`, 'i');
  return setCookie
    .split(/\r?\n/)
    .some((line) => !IGNORED_INFRA_COOKIE_RE.test(line) && pattern.test(line));
}

const OAUTH_BUTTON_RE =
  /accounts\.google\.com|appleid\.apple\.com|\b(?:sign\s*up|continue|sign\s*in|log\s*in)\s+with\s+(?:google|apple)\b/i;

export function detectOAuthButtons(html: string): boolean {
  return OAUTH_BUTTON_RE.test(html);
}

const INACTIVITY_WINDOW_RE =
  /\b(?:\d{1,3}\s*[- ]?day[s]?|\d{1,2}\s*[- ]?month[s]?)\b[\s\S]{0,60}\binactiv\w*|\binactiv\w*[\s\S]{0,60}\b(?:\d{1,3}\s*[- ]?day[s]?|\d{1,2}\s*[- ]?month[s]?)\b/i;
const INACTIVITY_FORFEIT_RE =
  /\b(?:forfeit\w*|void\w*|revok\w*|clawback|cancel\w*|expir\w*|los[et]\w*)\b[\s\S]{0,50}\b(?:unpaid|accrued|pending|earned)?\s*(?:commission|payout|earning|balance)s?\b|\b(?:unpaid|accrued|pending)\s+(?:commission|payout|earning|balance)s?\b[\s\S]{0,50}\b(?:will\s+be\s+|are\s+)?(?:forfeit\w*|void\w*|revok\w*|cancel\w*|expir\w*|lost)\b/i;
const FAIR_INACTIVITY_GUARD_RE =
  /\b(?:not|never|no)\s+(?:be\s+)?(?:forfeit\w*|void\w*|revok\w*|lose|lost|cancel\w*)\b|\b(?:preserv\w*|retain\w*|remain\s+payable|still\s+be\s+paid|paid\s+in\s+full)\b[\s\S]{0,40}\b(?:earned|accrued|unpaid|commission|payout)s?\b/i;

const RETROACTIVE_CUT_RE =
  /\b(?:retroactive(?:ly)?)\b[\s\S]{0,80}\b(?:reduc\w*|cut\w*|lower\w*|decreas\w*|chang\w*|modif\w*|alter\w*|slash\w*)\b[\s\S]{0,60}\b(?:commission|rate|payout|revshare|revenue\s+share)s?\b|\b(?:reduc\w*|cut\w*|lower\w*|decreas\w*|modif\w*|chang\w*)\b[\s\S]{0,40}\b(?:commission|rate|payout)s?\b[\s\S]{0,40}\b(?:retroactive(?:ly)?|for\s+existing\s+(?:active\s+)?referrals|on\s+existing\s+(?:active\s+)?referrals)\b/i;
const RETROACTIVE_NEGATION_RE =
  /\b(?:not|never|no)\s+retroactive(?:ly)?\b|\bwill\s+not\s+(?:affect|reduce|cut|change)\s+existing\b/i;

const BANNED_TRAFFIC_NOUNS =
  '(?:ai\\s+avatars?|synthetic\\s+media|ai[- ]generated\\s+(?:video|content|avatar)s?|review\\s+(?:sites?|traffic|videos?)|comparison\\s+(?:sites?|traffic)|coupon\\s+(?:sites?|traffic))';
const AI_OR_REVIEW_BAN_RE = new RegExp(
  `\\b(?:prohibit\\w*|forbid\\w*|ban(?:ned|s|ning)?|not\\s+allow\\w*|disallow\\w*)\\b[\\s\\S]{0,60}\\b${BANNED_TRAFFIC_NOUNS}\\b|\\bno\\s+${BANNED_TRAFFIC_NOUNS}\\b|\\b${BANNED_TRAFFIC_NOUNS}\\b[\\s\\S]{0,50}\\b(?:are\\s+)?(?:strictly\\s+)?(?:prohibited|forbidden|banned|not\\s+permitted|not\\s+allowed|disallowed)\\b`,
  'i',
);

const PAYOUT_FLOOR_RE =
  /(?:minimum(?:\s+of)?|at\s+least|require[sd]?|must\s+(?:have|refer)|need\s+at\s+least)\s+(\d{1,3}|four|five|six|seven|eight|nine|ten)\s+(?:active\s+)?(?:paying\s+)?(?:customers?|referrals?|sales?|conversions?|subscribers?)\b[\s\S]{0,40}\b(?:before|prior\s+to|to\s+(?:unlock|qualify|request|receive|withdraw))\b[\s\S]{0,30}\b(?:first\s+)?(?:payout|withdrawal|commission)s?\b/gi;

const WORD_NUMBERS: Readonly<Record<string, number>> = {
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const CORP_ENTITY_RE = /\b(?:Inc\.|LLC|Ltd\.|GmbH|Corp\.|Pte\.?\s+Ltd\.?|\bInc\b|\bLtd\b|\bCorp\b)/;
const TERMS_LINK_RE = /href=["'][^"']*\/(?:legal\/)?terms(?:[-/]of[-/]service)?(?:\/|["'?#])/i;
const PRIVACY_LINK_RE = /href=["'][^"']*\/(?:legal\/)?privacy(?:-policy)?(?:\/|["'?#])/i;
const OPS_LINK_RE = /href=["'][^"']*\/(?:docs|documentation|changelog|status)(?:\/|["'?#])/i;

const PARTNER_COUPON_RE =
  /\b(?:partner[- ]bound\s+(?:coupon|code)s?|vanity\s+(?:coupon|promo|discount)\s+codes?|partner[- ]assigned\s+(?:promo|coupon|vanity)\s+codes?|coupon[- ]based\s+attribution|promo\s+code\s+attribution|custom\s+(?:coupon|promo|discount)\s+codes?\s+(?:attribution|tracking|assigned|linked|tied))\b/i;

const TOS_AUTH_WALL_RE =
  /\b(?:log\s*in|sign\s*in|create\s+an\s+account|register|approved\s+partners?\s+only)\b[\s\S]{0,60}\b(?:to\s+view|to\s+read|to\s+access|for\s+full)\b[\s\S]{0,40}\b(?:terms|agreement|commission\s+terms|affiliate\s+terms|tos)\b|\b(?:affiliate\s+terms|partner\s+agreement|terms\s+of\s+service)\b[\s\S]{0,50}\b(?:available\s+(?:after|upon)\s+(?:login|sign[- ]?in|approval)|behind\s+login|inside\s+(?:the\s+)?(?:partner\s+)?dashboard\s+only)\b/i;

function parseCountToken(raw: string): number {
  const lower = raw.toLowerCase();
  return WORD_NUMBERS[lower] ?? Number(lower);
}

export interface ZaiSafetyClauseScan {
  readonly predatoryClausesDetected: readonly string[];
  readonly vendorLivenessVerified: boolean;
  readonly partnerBoundCouponProtected: boolean;
  readonly tosBehindAuthWall: boolean;
}

export function scanSafetyShieldClauses(params: {
  readonly html: string;
  readonly plainText: string;
}): ZaiSafetyClauseScan {
  const predatory: string[] = [];
  const sentences = params.plainText.split(/(?<=[.!?])\s+|\n+/);

  const hasPredatoryInactivity = sentences.some(
    (s) => INACTIVITY_WINDOW_RE.test(s) && INACTIVITY_FORFEIT_RE.test(s) && !FAIR_INACTIVITY_GUARD_RE.test(s),
  );
  if (hasPredatoryInactivity) predatory.push('PREDATORY_INACTIVITY_FORFEITURE');

  const hasRetroactiveCut = sentences.some(
    (s) => RETROACTIVE_CUT_RE.test(s) && !RETROACTIVE_NEGATION_RE.test(s),
  );
  if (hasRetroactiveCut) predatory.push('RETROACTIVE_COMMISSION_CUT');

  if (sentences.some((s) => AI_OR_REVIEW_BAN_RE.test(s))) {
    predatory.push('AI_OR_REVIEW_TRAFFIC_PROHIBITED');
  }

  for (const match of params.plainText.matchAll(PAYOUT_FLOOR_RE)) {
    const count = match[1] ? parseCountToken(match[1]) : 0;
    if (Number.isFinite(count) && count > 3) {
      predatory.push('EXCESSIVE_REFERRAL_PAYOUT_FLOOR');
      break;
    }
  }

  const hasCorpEntity = CORP_ENTITY_RE.test(params.plainText);
  const hasLegalAndOpsLinks =
    TERMS_LINK_RE.test(params.html) && PRIVACY_LINK_RE.test(params.html) && OPS_LINK_RE.test(params.html);

  return {
    predatoryClausesDetected: predatory,
    vendorLivenessVerified: hasCorpEntity || hasLegalAndOpsLinks,
    partnerBoundCouponProtected: PARTNER_COUPON_RE.test(params.plainText),
    tosBehindAuthWall: TOS_AUTH_WALL_RE.test(params.plainText),
  };
}

function isAllowedTextContentType(contentType: string | null): boolean {
  if (!contentType) return true;
  const lower = contentType.toLowerCase();
  return (
    lower.includes('text/') ||
    lower.includes('application/xhtml') ||
    lower.includes('application/xml') ||
    lower.includes('application/json')
  );
}

async function readBoundedResponseText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body || typeof res.body.getReader !== 'function') {
    const fallback = await res.text();
    return fallback.slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let totalBytes = 0;
  let output = '';
  try {
    while (totalBytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - totalBytes;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      totalBytes += slice.byteLength;
      output += decoder.decode(slice, { stream: true });
      if (totalBytes >= maxBytes) break;
    }
    output += decoder.decode();
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return output;
}

function extractResponseHeaders(res: Response): Record<string, string> {
  const captured: Record<string, string> = {};
  res.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie' || lower.startsWith('x-')) {
      captured[lower] = captured[lower] ? `${captured[lower]}\n${value}` : value;
    }
  });
  return captured;
}

async function fetchTextWithTimeout(
  url: string,
  timeoutMs: number,
  fetchFn: typeof fetchRejectRedirects,
): Promise<{ status: number; text: string; headers: Record<string, string> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,text/plain;q=0.9,*/*;q=0.8' },
      signal: controller.signal,
    });
    const headers = extractResponseHeaders(res);
    if (!isAllowedTextContentType(res.headers.get('content-type'))) {
      await res.body?.cancel().catch(() => undefined);
      return { status: res.status, text: '', headers };
    }
    const text = await readBoundedResponseText(res, MAX_HTML_SLICE_CHARS);
    return { status: res.status, text, headers };
  } finally {
    clearTimeout(timer);
  }
}

const PRICE_WITH_PERIOD_RE = /\$\s*(\d{1,4})(?:\.\d{1,2})?\s*(?:\/\s*(?:mo|month)|per\s*month)\b/i;
const PRICE_FALLBACK_RE = /\$\s*(\d{2,4})(?:\.\d{1,2})?\b/i;

function matchMonthlyPrice(plainText: string): number | null {
  const periodMatch = PRICE_WITH_PERIOD_RE.exec(plainText);
  if (periodMatch?.[1]) {
    const val = Number(periodMatch[1]);
    if (Number.isFinite(val) && val >= 1) return Math.min(999, Math.max(9, val));
  }
  const fallbackMatch = PRICE_FALLBACK_RE.exec(plainText);
  if (fallbackMatch?.[1]) {
    const val = Number(fallbackMatch[1]);
    if (Number.isFinite(val) && val >= 9) return Math.min(999, Math.max(9, val));
  }
  return null;
}

function extractCommissionMetrics(plainText: string) {
  const pctMatch = /(\d{1,2})\s*%\s*(?:recurring|commission|revshare|revenue share)?/i.exec(plainText);
  const parsedRate = pctMatch ? Number(pctMatch[1]) : null;
  const hasVerifiedRate = parsedRate !== null && parsedRate >= 5 && parsedRate <= 75;
  const commissionRatePct = hasVerifiedRate ? parsedRate : 20;
  const isRecurring = /\b(recurring|mrr|lifetime|monthly)\b/i.test(plainText);
  const recurringMonths = isRecurring ? 12 : 1;

  const cookieMatch = /(\d{1,3})\s*[- ]?day[s]?\s*cookie/i.exec(plainText);
  const hasVerifiedCookie = Boolean(cookieMatch);
  const cookieDays = cookieMatch ? Math.min(365, Math.max(1, Number(cookieMatch[1]))) : 60;

  const trialMatch = /(\d{1,2})\s*[- ]?day[s]?\s*(?:free\s*)?trial/i.exec(plainText);
  const freeTrialDays = trialMatch ? Math.min(90, Math.max(0, Number(trialMatch[1]))) : 0;

  const matchedPrice = matchMonthlyPrice(plainText);
  const productPriceUsd = matchedPrice ?? 49;
  const termsEstimated = !hasVerifiedRate || !hasVerifiedCookie || matchedPrice === null;

  return {
    commissionRatePct,
    hasVerifiedRate,
    isRecurring,
    recurringMonths,
    cookieDays,
    hasVerifiedCookie,
    freeTrialDays,
    productPriceUsd,
    termsEstimated,
  };
}

function evaluateHardReject(params: {
  readonly plainText: string;
  readonly cookieDays: number;
  readonly freeTrialDays: number;
  readonly commissionRatePct: number;
}): string | null {
  if (SCAM_KEYWORDS.test(params.plainText)) return 'SCAM_OR_MLM_SIGNAL';
  if (PROHIBITED_VERTICAL.test(params.plainText)) return 'PROHIBITED_VERTICAL';
  if (params.cookieDays < params.freeTrialDays) return 'COOKIE_SHORTER_THAN_TRIAL';
  if (params.commissionRatePct <= 0) return 'ZERO_COMMISSION';
  if (params.plainText.length < 20) return 'EMPTY_CONTENT';
  return null;
}

function evaluateSignupTrackingIntegrity(params: {
  readonly origin: string;
  readonly signupUrlProbed: string | null;
  readonly signupHtml: string | null;
  readonly signupHeaders?: Readonly<Record<string, string>>;
  readonly firstPartyRootCookieDetected: boolean;
}): boolean {
  if (!params.signupUrlProbed || !params.signupHtml) return true;
  try {
    const landingHost = new URL(params.origin).hostname.toLowerCase();
    const signupHost = new URL(params.signupUrlProbed).hostname.toLowerCase();
    if (signupHost === landingHost) return true;
    if (params.firstPartyRootCookieDetected) return true;
    const signupFp = detectNetworkAndFingerprint(params.signupHtml, params.signupHeaders);
    return (
      signupFp.fingerprintState === 'confirmed_active_integration' ||
      signupFp.matchedSignatures.some((id) => id !== 'direct:portal_path')
    );
  } catch {
    return true;
  }
}

export function scoreProbedDeal(params: {
  readonly domain: string;
  readonly origin: string;
  readonly programUrl: string;
  readonly html: string;
  readonly nowIso: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly recommendedLandingPath?: string;
  readonly signupUrlProbed?: string | null;
  readonly signupHtml?: string | null;
  readonly signupHeaders?: Readonly<Record<string, string>>;
}): ZaiRadarDeal {
  const {
    domain,
    origin,
    programUrl,
    html,
    nowIso,
    headers,
    recommendedLandingPath,
    signupUrlProbed = null,
    signupHtml = null,
    signupHeaders,
  } = params;
  const brandName = extractTitle(html, domain);
  const { network, fingerprintState, matchedSignatures } = detectNetworkAndFingerprint(html, headers);
  const plainText = stripHtmlToPlainText(html);
  const metrics = extractCommissionMetrics(plainText);
  const clauseScan = scanSafetyShieldClauses({ html, plainText });
  const preHardReject =
    evaluateHardReject({
      plainText,
      cookieDays: metrics.cookieDays,
      freeTrialDays: metrics.freeTrialDays,
      commissionRatePct: metrics.commissionRatePct,
    }) ??
    clauseScan.predatoryClausesDetected[0] ??
    null;

  const allHeaders = signupHeaders ? mergeHeaders(headers ?? {}, signupHeaders) : headers;
  const firstPartyRootCookieDetected = hasFirstPartyRootCookie(allHeaders, domain);
  const signupTrackingIntact = evaluateSignupTrackingIntegrity({
    origin,
    signupUrlProbed,
    signupHtml,
    signupHeaders,
    firstPartyRootCookieDetected,
  });
  const oauthSourceHtml = signupHtml ?? html;
  const oauthReferralDropRisk =
    detectOAuthButtons(oauthSourceHtml) &&
    !isS2sSignupLockNetwork(network) &&
    !firstPartyRootCookieDetected;

  const economics = computeRigorousDealEconomics({
    network,
    fingerprintState,
    commissionRatePct: metrics.commissionRatePct,
    recurringMonths: metrics.recurringMonths,
    isRecurring: metrics.isRecurring,
    productPriceUsd: metrics.productPriceUsd,
    cookieDays: metrics.cookieDays,
    freeTrialDays: metrics.freeTrialDays,
    termsEstimated: metrics.termsEstimated,
    existingHardRejectReason: preHardReject,
    safetySignals: {
      signupUrlProbed,
      signupTrackingIntact,
      firstPartyRootCookieDetected,
      oauthReferralDropRisk,
      partnerBoundCouponProtected: clauseScan.partnerBoundCouponProtected,
      predatoryClausesDetected: clauseScan.predatoryClausesDetected,
      vendorLivenessVerified: clauseScan.vendorLivenessVerified,
      tosBehindAuthWall: clauseScan.tosBehindAuthWall,
    },
  });

  const slug = domain.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const couponBase = slug.replace(/-/g, '').toUpperCase().slice(0, 6) || 'SAAS';
  const recommendedVanityCoupon = `${couponBase}${metrics.commissionRatePct}`;
  const hookPack = buildEvidenceHookPack({
    brandName,
    productPriceUsd: metrics.productPriceUsd,
    commissionRatePct: metrics.commissionRatePct,
    freeTrialDays: metrics.freeTrialDays,
    recommendedVanityCoupon,
  });

  const pricingHref = findPricingSubpath(html, origin);
  const landingPath = recommendedLandingPath ?? (pricingHref ? new URL(pricingHref).pathname : '/');
  const isIntermediary = isBlockedIntermediaryMarketplace(network);

  return {
    slug,
    brandName,
    domain,
    productUrl: origin,
    programUrl,
    network,
    fingerprintState,
    commissionTerms: `${metrics.commissionRatePct}% ${metrics.isRecurring ? 'recurring' : 'one-time'}${metrics.termsEstimated ? ' (estimated)' : ''}`,
    commissionRatePct: metrics.commissionRatePct,
    recurringMonths: metrics.recurringMonths,
    productPriceUsd: metrics.productPriceUsd,
    estimatedCommissionUsd: economics.estimatedCommissionUsd,
    cookieDays: metrics.cookieDays,
    freeTrialDays: metrics.freeTrialDays,
    evBearUsd: economics.evBearUsd,
    evBaseUsd: economics.evBaseUsd,
    evBullUsd: economics.evBullUsd,
    weightedScore: economics.weightedScore,
    decision: economics.decision,
    hardRejectReason: economics.hardRejectReason,
    evidenceUrl: programUrl,
    evidenceCapturedAtIso: nowIso,
    recommendedVanityCoupon,
    hookAngleVi: `Đánh giá thực tế ${brandName}: có đáng bỏ $${metrics.productPriceUsd}/tháng để thay workflow thủ công không?`,
    hookAngleEn: `Honest ${brandName} breakdown: is $${metrics.productPriceUsd}/mo worth replacing your manual stack?`,
    termsEstimated: metrics.termsEstimated,
    hasVerifiedRate: metrics.hasVerifiedRate,
    hasVerifiedCookie: metrics.hasVerifiedCookie,
    recommendedLandingPath: landingPath,
    matchedSignatures,
    breakEvenViews4Beat: economics.breakEvenViews4Beat,
    recommendedProbeTier: economics.recommendedProbeTier,
    hookPack,
    settlementModel: isIntermediary
      ? 'intermediary_marketplace_blocked'
      : 'brand_direct_to_creator',
    payoutCustodyMode: 'reconciliation_only_self_withdraw_on_saas',
    ...(isIntermediary ? {} : { directWithdrawalPortalUrl: programUrl }),
    ...(economics.safetyShield ? { safetyShield: economics.safetyShield } : {}),
  };
}

async function fetchRobotsText(
  origin: string,
  fetchFn: typeof fetchRejectRedirects,
): Promise<string> {
  try {
    const res = await fetchTextWithTimeout(`${origin}/robots.txt`, ROBOTS_TIMEOUT_MS, fetchFn);
    return res.status === 200 ? res.text : '';
  } catch {
    return '';
  }
}

async function fetchOptionalAffiliatePage(params: {
  readonly landingHtml: string;
  readonly origin: string;
  readonly robotsTxt: string;
  readonly fetchFn: typeof fetchRejectRedirects;
}): Promise<{ combinedHtml: string; programUrl: string; headers: Record<string, string> }> {
  const affiliateLink = findAffiliateSubpath(params.landingHtml, params.origin);
  if (!affiliateLink) return { combinedHtml: params.landingHtml, programUrl: params.origin, headers: {} };
  if (isRobotsDisallowed(params.robotsTxt, new URL(affiliateLink).pathname)) {
    return { combinedHtml: params.landingHtml, programUrl: params.origin, headers: {} };
  }
  try {
    const subRes = await fetchTextWithTimeout(affiliateLink, HTML_TIMEOUT_MS, params.fetchFn);
    if (subRes.status === 200 && !detectAntiBotChallenge(subRes.status, subRes.text)) {
      return {
        combinedHtml: `${params.landingHtml}\n${subRes.text}`,
        programUrl: affiliateLink,
        headers: subRes.headers,
      };
    }
  } catch {
    // Keep landing HTML on secondary page error
  }
  return { combinedHtml: params.landingHtml, programUrl: params.origin, headers: {} };
}

async function fetchOptionalPricingPage(params: {
  readonly landingHtml: string;
  readonly combinedHtml: string;
  readonly origin: string;
  readonly robotsTxt: string;
  readonly fetchFn: typeof fetchRejectRedirects;
}): Promise<{ combinedHtml: string; headers: Record<string, string>; recommendedLandingPath: string }> {
  const pricingLink = findPricingSubpath(params.landingHtml, params.origin);
  if (!pricingLink) {
    return { combinedHtml: params.combinedHtml, headers: {}, recommendedLandingPath: '/' };
  }
  const pricingPath = new URL(pricingLink).pathname;

  // Already have a real price from homepage or affiliate page — skip extra network call
  if (matchMonthlyPrice(stripHtmlToPlainText(params.combinedHtml)) !== null) {
    return { combinedHtml: params.combinedHtml, headers: {}, recommendedLandingPath: pricingPath };
  }

  if (isRobotsDisallowed(params.robotsTxt, pricingPath)) {
    return { combinedHtml: params.combinedHtml, headers: {}, recommendedLandingPath: '/' };
  }

  try {
    const pricingRes = await fetchTextWithTimeout(pricingLink, PRICING_TIMEOUT_MS, params.fetchFn);
    if (pricingRes.status === 200 && !detectAntiBotChallenge(pricingRes.status, pricingRes.text)) {
      return {
        combinedHtml: `${params.combinedHtml}\n${pricingRes.text}`,
        headers: pricingRes.headers,
        recommendedLandingPath: pricingPath,
      };
    }
  } catch {
    // Passive ignore on /pricing error or timeout — never fail the main probe
  }

  return { combinedHtml: params.combinedHtml, headers: {}, recommendedLandingPath: pricingPath };
}

export async function fetchOptionalSignupPage(params: {
  readonly landingHtml: string;
  readonly origin: string;
  readonly domain: string;
  readonly robotsTxt: string;
  readonly fetchFn: typeof fetchRejectRedirects;
}): Promise<{
  readonly signupUrlProbed: string | null;
  readonly signupHtml: string | null;
  readonly signupHeaders: Record<string, string>;
}> {
  const signupUrl = findSignupAppHref(params.landingHtml, params.origin, params.domain);
  if (!signupUrl) {
    return { signupUrlProbed: null, signupHtml: null, signupHeaders: {} };
  }

  const signupParsed = new URL(signupUrl);
  const originParsed = new URL(params.origin);
  const isDifferentHost = signupParsed.hostname.toLowerCase() !== originParsed.hostname.toLowerCase();

  if (isDifferentHost) {
    const signupRobotsTxt = await fetchRobotsText(signupParsed.origin, params.fetchFn);
    if (signupRobotsTxt && isRobotsDisallowed(signupRobotsTxt, signupParsed.pathname)) {
      return { signupUrlProbed: null, signupHtml: null, signupHeaders: {} };
    }
  } else if (params.robotsTxt && isRobotsDisallowed(params.robotsTxt, signupParsed.pathname)) {
    return { signupUrlProbed: null, signupHtml: null, signupHeaders: {} };
  }

  try {
    const signupRes = await fetchTextWithTimeout(signupUrl, SIGNUP_TIMEOUT_MS, params.fetchFn);
    if (signupRes.status === 200 && !detectAntiBotChallenge(signupRes.status, signupRes.text)) {
      return {
        signupUrlProbed: signupUrl,
        signupHtml: signupRes.text,
        signupHeaders: signupRes.headers,
      };
    }
  } catch {
    // Passive ignore on 2-hop signup timeout or network error — never fail the main probe
  }

  return { signupUrlProbed: null, signupHtml: null, signupHeaders: {} };
}

function mergeHeaders(...sources: ReadonlyArray<Readonly<Record<string, string>>>): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const source of sources) {
    for (const [key, value] of Object.entries(source)) {
      merged[key] = merged[key] ? `${merged[key]}\n${value}` : value;
    }
  }
  return merged;
}

async function fetchBestEffortHomepage(params: {
  readonly origin: string;
  readonly robotsTxt: string;
  readonly fetchFn: typeof fetchRejectRedirects;
}): Promise<{ readonly html: string; readonly headers: Record<string, string> }> {
  if (params.robotsTxt && isRobotsDisallowed(params.robotsTxt, '/')) {
    return { html: '', headers: {} };
  }
  try {
    const homeRes = await fetchTextWithTimeout(params.origin, HTML_TIMEOUT_MS, params.fetchFn);
    if (homeRes.status === 200 && !detectAntiBotChallenge(homeRes.status, homeRes.text)) {
      return { html: homeRes.text, headers: homeRes.headers };
    }
  } catch {
    // Best-effort homepage fetch — never fail an explicit policy page probe
  }
  return { html: '', headers: {} };
}

async function fetchPrimaryProbeDocument(params: {
  readonly primaryUrl: string;
  readonly domain: string;
  readonly fetchFn: typeof fetchRejectRedirects;
}): Promise<
  | { readonly ok: true; readonly html: string; readonly headers: Record<string, string> }
  | Extract<ZaiDomainProbeResult, { readonly ok: false }>
> {
  try {
    const res = await fetchTextWithTimeout(params.primaryUrl, HTML_TIMEOUT_MS, params.fetchFn);
    if (detectAntiBotChallenge(res.status, res.text)) {
      return {
        ok: false,
        code: 'ZAI_PASSIVE_ANTIBOT_STOP',
        message: `Passive stop: ${params.domain} returned HTTP ${res.status} or anti-bot challenge.`,
      };
    }
    if (res.status >= 400) {
      return {
        ok: false,
        code: 'ZAI_FETCH_FAILED',
        message: `Target ${params.domain} returned HTTP ${res.status}.`,
      };
    }
    return { ok: true, html: res.text, headers: res.headers };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reach target SaaS domain.';
    return {
      ok: false,
      code: message.startsWith('SSRF_BLOCKED:') ? 'ZAI_SSRF_BLOCKED' : 'ZAI_FETCH_FAILED',
      message,
    };
  }
}

export async function probeSaasDomainEdgeSafe(
  rawUrl: string,
  options?: { readonly fetchFn?: typeof fetchRejectRedirects; readonly nowIso?: string },
): Promise<ZaiDomainProbeResult> {
  const normalized = normalizeSaasDomainInput(rawUrl);
  if (!normalized.ok) return normalized;

  const fetchFn = createSafePublicRedirectFollower({
    allowedBrandDomain: normalized.domain,
    baseFetch: options?.fetchFn,
  });
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const hasExplicitSubpath = normalized.initialPath !== '/';
  const primaryUrl = hasExplicitSubpath ? normalized.initialUrl : normalized.origin;
  const primaryPath = hasExplicitSubpath ? normalized.initialPath : '/';

  const robotsTxt = await fetchRobotsText(normalized.origin, fetchFn);
  if (robotsTxt && isRobotsDisallowed(robotsTxt, primaryPath)) {
    return {
      ok: false,
      code: 'ZAI_ROBOTS_DISALLOWED',
      message: `Passive stop: ${normalized.domain}/robots.txt disallows automated crawling.`,
    };
  }

  const primaryDoc = await fetchPrimaryProbeDocument({
    primaryUrl,
    domain: normalized.domain,
    fetchFn,
  });
  if (!primaryDoc.ok) return primaryDoc;

  if (hasExplicitSubpath) {
    const homepage = await fetchBestEffortHomepage({
      origin: normalized.origin,
      robotsTxt,
      fetchFn,
    });
    const baseCombinedHtml = homepage.html ? `${primaryDoc.html}\n${homepage.html}` : primaryDoc.html;
    const [signupResult, pricingResult] = await Promise.all([
      fetchOptionalSignupPage({
        landingHtml: baseCombinedHtml,
        origin: normalized.origin,
        domain: normalized.domain,
        robotsTxt,
        fetchFn,
      }),
      fetchOptionalPricingPage({
        landingHtml: baseCombinedHtml,
        combinedHtml: baseCombinedHtml,
        origin: normalized.origin,
        robotsTxt,
        fetchFn,
      }),
    ]);

    const mergedHeaders = mergeHeaders(primaryDoc.headers, homepage.headers, pricingResult.headers);
    const deal = scoreProbedDeal({
      domain: normalized.domain,
      origin: normalized.origin,
      programUrl: normalized.initialUrl,
      html: pricingResult.combinedHtml,
      nowIso,
      headers: mergedHeaders,
      recommendedLandingPath: pricingResult.recommendedLandingPath,
      signupUrlProbed: signupResult.signupUrlProbed,
      signupHtml: signupResult.signupHtml,
      signupHeaders: signupResult.signupHeaders,
    });

    return { ok: true, deal, excerpt: stripHtmlToExcerpt(pricingResult.combinedHtml) };
  }

  const [affiliateResult, signupResult] = await Promise.all([
    fetchOptionalAffiliatePage({
      landingHtml: primaryDoc.html,
      origin: normalized.origin,
      robotsTxt,
      fetchFn,
    }),
    fetchOptionalSignupPage({
      landingHtml: primaryDoc.html,
      origin: normalized.origin,
      domain: normalized.domain,
      robotsTxt,
      fetchFn,
    }),
  ]);

  const pricingResult = await fetchOptionalPricingPage({
    landingHtml: primaryDoc.html,
    combinedHtml: affiliateResult.combinedHtml,
    origin: normalized.origin,
    robotsTxt,
    fetchFn,
  });

  const mergedHeaders = mergeHeaders(primaryDoc.headers, affiliateResult.headers, pricingResult.headers);

  const deal = scoreProbedDeal({
    domain: normalized.domain,
    origin: normalized.origin,
    programUrl: affiliateResult.programUrl,
    html: pricingResult.combinedHtml,
    nowIso,
    headers: mergedHeaders,
    recommendedLandingPath: pricingResult.recommendedLandingPath,
    signupUrlProbed: signupResult.signupUrlProbed,
    signupHtml: signupResult.signupHtml,
    signupHeaders: signupResult.signupHeaders,
  });

  return { ok: true, deal, excerpt: stripHtmlToExcerpt(pricingResult.combinedHtml) };
}
