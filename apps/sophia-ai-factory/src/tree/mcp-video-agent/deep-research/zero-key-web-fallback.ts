/**
 * Wave 112 — $0.00 Zero-Key Web Fallback Cascade & Smart Upgrade-Aware Cache Helpers
 *
 * Pure `tree`-layer zero-dependency module (zero `@/forest` or `@/land` imports).
 * Provides:
 *   1. `fetchSafePublicHttpsTextWithManualRedirects` — SSRF-safe public HTTPS fetch with manual
 *      redirect hop validation (<= 3 hops), 96 KB body cap, 6s timeout, anti-bot/CAPTCHA
 *      fail-closed detection, HTML stripping, and prompt-injection sanitization.
 *   2. `runDirectWebMacroFallback` — $0.00 fallback when `FIRECRAWL_API_KEY` is absent.
 *   3. `runPublicRedditMicroFallback` — $0.00 fallback when `SCRAPECREATORS_API_KEY` is absent.
 *   4. `shouldInvalidateDeepResearchCache` — prevents 0-evidence cache poisoning and auto-upgrades
 *      cached dossiers the instant a new BYOK provider key is configured.
 *
 * @module tree/mcp-video-agent/deep-research/zero-key-web-fallback
 */

import {
  isSafePublicResearchTargetUrl,
  sanitizeUntrustedScrapedText,
} from './deep-research-sanitizer';
import type {
  DeepResearchDossierV1,
  RawBuyerPainItem,
  VerbatimWebSourceItem,
} from './deep-research-types';

export type DeepResearchByokProviderName = 'firecrawl' | 'scrapecreators' | 'monid';

export const ZERO_KEY_MAX_REDIRECT_HOPS = 3;
export const ZERO_KEY_HTML_MAX_BYTES = 96 * 1024;
export const ZERO_KEY_REDDIT_MAX_BYTES = 256 * 1024;
export const ZERO_KEY_DEFAULT_TIMEOUT_MS = 6_000;

const BOT_WALL_INTERSTITIAL_RE =
  /verify you are human|just a moment\.{3}|checking your browser|attention required!\s*\|\s*cloudflare|enable javascript and cookies to continue/i;
const BOT_WALL_WIDGET_RE = /cf-turnstile|g-recaptcha|hcaptcha/i;

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);
const CHALLENGE_HTTP_STATUS_CODES = new Set([403, 503]);

export interface SafePublicHttpsTextOptions {
  readonly maxRedirects?: number;
  readonly maxBytes?: number;
  readonly timeoutMs?: number;
  readonly userAgent?: string;
}

export interface SafePublicHttpsTextResult {
  readonly ok: boolean;
  readonly finalUrl: string;
  readonly status: number;
  readonly title: string;
  readonly metaDescription: string;
  readonly text: string;
  readonly pricingTiers: readonly string[];
  readonly botWallDetected: boolean;
  readonly blockedBySsrf: boolean;
  readonly reason: string;
}

function makeFailureResult(
  finalUrl: string,
  status: number,
  reason: string,
  flags?: { readonly botWallDetected?: boolean; readonly blockedBySsrf?: boolean; readonly title?: string; readonly metaDescription?: string },
): SafePublicHttpsTextResult {
  return {
    ok: false,
    finalUrl,
    status,
    title: flags?.title ?? '',
    metaDescription: flags?.metaDescription ?? '',
    text: '',
    pricingTiers: [],
    botWallDetected: flags?.botWallDetected ?? false,
    blockedBySsrf: flags?.blockedBySsrf ?? false,
    reason,
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function extractTitleAndMeta(html: string): { title: string; metaDescription: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]
    ? sanitizeUntrustedScrapedText(decodeHtmlEntities(titleMatch[1]), 140)
    : '';

  const metaMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i) ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i);
  const metaDescription = metaMatch?.[1]
    ? sanitizeUntrustedScrapedText(decodeHtmlEntities(metaMatch[1]), 240)
    : '';

  return { title, metaDescription };
}

function stripHtmlToReadableText(html: string): string {
  const withoutBlocks = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const withoutTags = withoutBlocks.replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

function extractPricingTokens(text: string): string[] {
  const matches = text.match(/\$\d{1,4}(?:\.\d{2})?(?:\/(?:mo|month|yr|year|seat|user|\w+))?/gi) ?? [];
  const tiers: string[] = [];
  for (const token of matches) {
    if (!tiers.includes(token)) tiers.push(token);
    if (tiers.length >= 6) break;
  }
  return tiers;
}

async function readStreamCapped(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  maxBytes: number,
): Promise<string> {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let totalBytes = 0;
  let output = '';
  try {
    while (totalBytes < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const slice = value.subarray(0, maxBytes - totalBytes);
      totalBytes += slice.byteLength;
      output += decoder.decode(slice, { stream: true });
    }
    if (totalBytes >= maxBytes) {
      await reader.cancel().catch(() => undefined);
    }
    return output + decoder.decode();
  } catch {
    return output;
  }
}

async function readResponseTextCapped(res: Response, maxBytes: number): Promise<string> {
  if (res.body && typeof res.body.getReader === 'function') {
    return readStreamCapped(res.body.getReader(), maxBytes);
  }
  const full = await res.text();
  return full.length > maxBytes ? full.slice(0, maxBytes) : full;
}

function resolveNextSafeRedirectUrl(
  currentUrl: string,
  res: Response,
  hop: number,
  maxRedirects: number,
): { readonly nextUrl: string | null; readonly failure: SafePublicHttpsTextResult | null } {
  const location = res.headers?.get('location') ?? '';
  if (!location || hop >= maxRedirects) {
    const reason = hop >= maxRedirects ? 'REDIRECT_LIMIT_EXCEEDED' : 'REDIRECT_MISSING_LOCATION';
    return { nextUrl: null, failure: makeFailureResult(currentUrl, res.status, reason, { blockedBySsrf: true }) };
  }
  let nextUrl: string;
  try {
    nextUrl = new URL(location, currentUrl).toString();
  } catch {
    return {
      nextUrl: null,
      failure: makeFailureResult(currentUrl, res.status, 'REDIRECT_INVALID_URL', { blockedBySsrf: true }),
    };
  }
  if (!isSafePublicResearchTargetUrl(nextUrl)) {
    return {
      nextUrl: null,
      failure: makeFailureResult(nextUrl, res.status, 'REDIRECT_BLOCKED_BY_SSRF', { blockedBySsrf: true }),
    };
  }
  return { nextUrl, failure: null };
}

async function cancelResponseBody(res: Response): Promise<void> {
  try {
    await res.body?.cancel();
  } catch {
    // ignore body cancellation errors
  }
}

function isBotWallPage(rawBody: string, strippedText: string, status: number): boolean {
  if (BOT_WALL_INTERSTITIAL_RE.test(rawBody) || BOT_WALL_INTERSTITIAL_RE.test(strippedText)) {
    return true;
  }
  if (BOT_WALL_WIDGET_RE.test(rawBody)) {
    return CHALLENGE_HTTP_STATUS_CODES.has(status) || strippedText.length < 400;
  }
  return false;
}

function parseSafeHtmlResponse(
  finalUrl: string,
  status: number,
  rawBody: string,
): SafePublicHttpsTextResult {
  const { title, metaDescription } = extractTitleAndMeta(rawBody);
  const stripped = stripHtmlToReadableText(rawBody);

  if (isBotWallPage(rawBody, stripped, status)) {
    return makeFailureResult(finalUrl, status, 'BOT_WALL_DETECTED', {
      botWallDetected: true,
      title,
      metaDescription,
    });
  }

  const combinedForSanitize = [title, metaDescription, stripped].filter(Boolean).join(' — ');
  const sanitizedText = sanitizeUntrustedScrapedText(combinedForSanitize, 2_000);
  const pricingTiers = extractPricingTokens(sanitizedText);

  return {
    ok: sanitizedText.length > 0,
    finalUrl,
    status,
    title,
    metaDescription,
    text: sanitizedText,
    pricingTiers,
    botWallDetected: false,
    blockedBySsrf: false,
    reason: sanitizedText.length > 0 ? 'OK' : 'EMPTY_BODY',
  };
}

async function handleNonOkHtmlResponse(
  res: Response,
  currentUrl: string,
  maxBytes: number,
): Promise<SafePublicHttpsTextResult> {
  const cfMitigated = (res.headers?.get('cf-mitigated') ?? '').toLowerCase();
  if (cfMitigated === 'challenge') {
    await cancelResponseBody(res);
    return makeFailureResult(currentUrl, res.status, 'BOT_WALL_DETECTED', { botWallDetected: true });
  }
  if (CHALLENGE_HTTP_STATUS_CODES.has(res.status)) {
    const sniff = await readResponseTextCapped(res, Math.min(maxBytes, 16 * 1024));
    if (isBotWallPage(sniff, stripHtmlToReadableText(sniff), res.status)) {
      return makeFailureResult(currentUrl, res.status, 'BOT_WALL_DETECTED', { botWallDetected: true });
    }
    return makeFailureResult(currentUrl, res.status, `HTTP_${res.status}`);
  }
  await cancelResponseBody(res);
  return makeFailureResult(currentUrl, res.status, `HTTP_${res.status}`);
}

/**
 * Fetches a public HTTPS page with strict manual redirect hop validation (SSRF guard),
 * bounded body size, timeout, fail-closed anti-bot/CAPTCHA detection, and sanitization.
 */
export async function fetchSafePublicHttpsTextWithManualRedirects(
  fetchImpl: typeof fetch,
  initialUrl: string,
  opts?: SafePublicHttpsTextOptions,
): Promise<SafePublicHttpsTextResult> {
  const maxRedirects = opts?.maxRedirects ?? ZERO_KEY_MAX_REDIRECT_HOPS;
  const maxBytes = opts?.maxBytes ?? ZERO_KEY_HTML_MAX_BYTES;
  const timeoutMs = opts?.timeoutMs ?? ZERO_KEY_DEFAULT_TIMEOUT_MS;
  const userAgent = opts?.userAgent ?? 'SophiaDeepResearchBot/1.0 (+https://aff.mekongmind.com)';

  if (!isSafePublicResearchTargetUrl(initialUrl)) {
    return makeFailureResult(initialUrl, 0, 'INITIAL_URL_BLOCKED_BY_SSRF', { blockedBySsrf: true });
  }

  let currentUrl = initialUrl.trim();
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    let res: Response;
    try {
      res = await fetchImpl(currentUrl, {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
          'User-Agent': userAgent,
        },
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      return makeFailureResult(currentUrl, 0, 'NETWORK_OR_TIMEOUT_ERROR');
    }

    if (REDIRECT_STATUS_CODES.has(res.status)) {
      const resolved = resolveNextSafeRedirectUrl(currentUrl, res, hop, maxRedirects);
      await cancelResponseBody(res);
      if (resolved.failure || !resolved.nextUrl) {
        return resolved.failure ?? makeFailureResult(currentUrl, res.status, 'REDIRECT_BLOCKED_BY_SSRF', { blockedBySsrf: true });
      }
      currentUrl = resolved.nextUrl;
      continue;
    }

    if (!res.ok) {
      return handleNonOkHtmlResponse(res, currentUrl, maxBytes);
    }

    const rawBody = await readResponseTextCapped(res, maxBytes);
    return parseSafeHtmlResponse(currentUrl, res.status, rawBody);
  }

  return makeFailureResult(currentUrl, 0, 'REDIRECT_LIMIT_EXCEEDED', { blockedBySsrf: true });
}

export interface DirectWebMacroFallbackResult {
  readonly calls: number;
  readonly sources: VerbatimWebSourceItem[];
  readonly discoveredUrls: string[];
  readonly pricingTiers: string[];
  readonly combinedText: string;
  readonly botWallSkippedUrls: string[];
}

/**
 * $0.00 macro fallback when `FIRECRAWL_API_KEY` is absent:
 * probes `[targetUrl, origin/pricing, origin/affiliates]` via SSRF-safe manual-redirect fetch.
 */
export async function runDirectWebMacroFallback(params: {
  readonly targetUrl: string;
  readonly fetchImpl: typeof fetch;
}): Promise<DirectWebMacroFallbackResult> {
  if (!isSafePublicResearchTargetUrl(params.targetUrl)) {
    return {
      calls: 0,
      sources: [],
      discoveredUrls: [],
      pricingTiers: [],
      combinedText: '',
      botWallSkippedUrls: [],
    };
  }

  const origin = new URL(params.targetUrl).origin;
  const targets: ReadonlyArray<{ url: string; sourceType: VerbatimWebSourceItem['sourceType'] }> = [
    { url: params.targetUrl, sourceType: 'landing' },
    { url: `${origin}/pricing`, sourceType: 'pricing' },
    { url: `${origin}/affiliates`, sourceType: 'affiliate_tos' },
  ];

  const sources: VerbatimWebSourceItem[] = [];
  const discoveredUrls: string[] = [];
  const pricingTiers: string[] = [];
  const textChunks: string[] = [];
  const botWallSkippedUrls: string[] = [];
  let calls = 0;

  for (const page of targets) {
    calls += 1;
    const res = await fetchSafePublicHttpsTextWithManualRedirects(params.fetchImpl, page.url);
    if (res.botWallDetected) {
      botWallSkippedUrls.push(page.url);
      continue;
    }
    if (!res.ok || !res.text) continue;

    if (!discoveredUrls.includes(res.finalUrl)) discoveredUrls.push(res.finalUrl);
    textChunks.push(res.text);
    for (const tier of res.pricingTiers) {
      if (!pricingTiers.includes(tier) && pricingTiers.length < 6) {
        pricingTiers.push(tier);
      }
    }
    sources.push({
      title: res.title || page.sourceType,
      url: res.finalUrl,
      verbatimExcerpt: sanitizeUntrustedScrapedText(res.text, 360),
      sourceType: page.sourceType,
      provider: 'direct_web_fallback',
    });
  }

  return {
    calls,
    sources,
    discoveredUrls: discoveredUrls.length > 0 ? discoveredUrls : [params.targetUrl],
    pricingTiers,
    combinedText: textChunks.join('\n'),
    botWallSkippedUrls,
  };
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function resolveRedditPostUrl(post: Record<string, unknown>): string {
  const permalink = typeof post.permalink === 'string' ? post.permalink.trim() : '';
  if (permalink.startsWith('/')) return `https://www.reddit.com${permalink}`;
  if (typeof post.url === 'string' && post.url.startsWith('https://')) return post.url;
  return 'https://www.reddit.com';
}

function parseRedditChildToPainItem(child: unknown): RawBuyerPainItem | null {
  const post = asRecord(asRecord(child)?.data);
  if (!post) return null;
  const title = typeof post.title === 'string' ? post.title.trim() : '';
  const selftext = typeof post.selftext === 'string' ? post.selftext.trim() : '';
  const sanitizedQuote = sanitizeUntrustedScrapedText([title, selftext].filter(Boolean).join(' — '), 240);
  if (!sanitizedQuote) return null;

  return {
    platform: 'reddit',
    url: resolveRedditPostUrl(post),
    sentiment: /\blove\b|\bgreat\b|\bworth\s+it\b|\bsaved\s+us\b/i.test(sanitizedQuote) ? 'praise' : 'pain',
    sanitizedQuote,
  };
}

/**
 * $0.00 micro VoC fallback when `SCRAPECREATORS_API_KEY` is absent:
 * queries public Reddit JSON search with `redirect: 'error'`, 6s timeout, and 64 KB cap.
 */
export async function runPublicRedditMicroFallback(params: {
  readonly brandName: string;
  readonly fetchImpl: typeof fetch;
}): Promise<RawBuyerPainItem[]> {
  const trimmedBrand = params.brandName.trim();
  if (!trimmedBrand) return [];

  const searchUrl = `https://www.reddit.com/search.json?q=${encodeURIComponent(trimmedBrand)}&sort=relevance&limit=5&raw_json=1`;
  let res: Response;
  try {
    res = await params.fetchImpl(searchUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SophiaDeepResearchBot/1.0',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(ZERO_KEY_DEFAULT_TIMEOUT_MS),
    });
  } catch {
    return [];
  }

  if (!res.ok) {
    await cancelResponseBody(res);
    return [];
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    const raw = await readResponseTextCapped(res, ZERO_KEY_REDDIT_MAX_BYTES);
    parsed = asRecord(JSON.parse(raw));
  } catch {
    return [];
  }

  const children = asRecord(parsed?.data)?.children;
  if (!Array.isArray(children)) return [];

  const pains: RawBuyerPainItem[] = [];
  for (const child of children.slice(0, 5)) {
    const item = parseRedditChildToPainItem(child);
    if (item) pains.push(item);
  }
  return pains;
}

/**
 * Determines whether a cached Deep-Research dossier must be bypassed and refreshed:
 * - Always invalidates missing or 0-evidence skeletons (`verbatimWebSources` and `rawBuyerPains` both empty).
 * - Automatically invalidates when any currently configured BYOK provider (`firecrawl`, `scrapecreators`, `monid`)
 *   was not present in `cachedDossier.providersUsed` (automatic cache upgrade on key addition).
 */
export function shouldInvalidateDeepResearchCache(params: {
  readonly cachedDossier:
    | Pick<DeepResearchDossierV1, 'verbatimWebSources' | 'rawBuyerPains' | 'providersUsed'>
    | null
    | undefined;
  readonly availableProviders: readonly DeepResearchByokProviderName[];
}): boolean {
  const { cachedDossier, availableProviders } = params;
  if (!cachedDossier) return true;

  const hasWebSources =
    Array.isArray(cachedDossier.verbatimWebSources) && cachedDossier.verbatimWebSources.length > 0;
  const hasBuyerPains =
    Array.isArray(cachedDossier.rawBuyerPains) && cachedDossier.rawBuyerPains.length > 0;
  if (!hasWebSources && !hasBuyerPains) return true;

  const usedSet = new Set<string>(
    Array.isArray(cachedDossier.providersUsed) ? cachedDossier.providersUsed : [],
  );
  for (const provider of availableProviders) {
    if (!usedSet.has(provider)) return true;
  }

  return false;
}
