/**
 * Wave 109 — Worker-RAM 2-Pass Deep-Research Engine (`Firecrawl` × `ScrapeCreators` × `Monid.ai`)
 *
 * Decrypts optional MASTER BYOK keys in Cloudflare Worker RAM via `lookupUserApiKey(ownerId, provider)`.
 * Executes:
 *   - Pass 1 (Macro Scout): Firecrawl `/v2/map` + `/v2/scrape` on target URL, `/pricing`, `/affiliates`
 *     + Monid `/v1/discover` (free) -> `/v1/inspect` (free price cap) -> `/v1/run` (only if <= cap)
 *     + deterministic 10-country PurchasingPower * CheckoutFit scorecard -> `recommendedTargetCountry`.
 *   - Pass 2 (Micro Native Dive): ScrapeCreators TikTok/YouTube/Reddit/Ad-Library using native
 *     non-translated queries for `recommendedTargetCountry`.
 *
 * Layer: tree (imports seed + tree only)
 * @module tree/mcp-video-agent/deep-research/byok-deep-research-worker-engine
 */

import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import {
  assertAllowedDeepResearchProviderUrl,
  isSafePublicResearchTargetUrl,
  sanitizeUntrustedScrapedText,
} from './deep-research-sanitizer';
import {
  buildNativeQueriesForCountry,
  buildStrategySectionsForDossier,
  parseAffiliateEconomicsFromText,
  scoreTenCountriesDeterministically,
} from './deep-research-geo-and-synthesis';
import {
  normalizeAndMergePtsVideoChunks,
  parsePtsTaggedCaptionLines,
} from './pts-temporal-chunk-autopsy';
import {
  DEEP_RESEARCH_DOSSIER_SCHEMA,
  type CompetitorLongRunningAdItem,
  type DeepResearchCitationItem,
  type DeepResearchDossierV1,
  type DeepResearchRequestV1,
  type MonidBudgetGuardSummary,
  type NativeCreatorVideoRef,
  type OutlierViralAutopsyItem,
  type RawBuyerPainItem,
  type VerbatimWebSourceItem,
} from './deep-research-types';
import {
  runDirectWebMacroFallback,
  runPublicRedditMicroFallback,
} from './zero-key-web-fallback';

export interface ByokDeepResearchDeps {
  readonly lookupKey?: typeof lookupUserApiKey;
  readonly fetchImpl?: typeof fetch;
  readonly nowIso?: () => string;
}

interface JsonFetchResult {
  readonly ok: boolean;
  readonly status: number;
  readonly json: Record<string, unknown> | null;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asString(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function asNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

async function safeProviderJsonFetch(
  fetchImpl: typeof fetch,
  url: string,
  init: {
    readonly method: 'GET' | 'POST';
    readonly headers: Record<string, string>;
    readonly body?: string;
    readonly timeoutMs?: number;
  },
): Promise<JsonFetchResult> {
  const safeUrl = assertAllowedDeepResearchProviderUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 8_000);
  try {
    const res = await fetchImpl(safeUrl, {
      method: init.method,
      headers: init.headers,
      body: init.body,
      redirect: 'error',
      signal: controller.signal,
    });
    const text = await res.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = asRecord(JSON.parse(text));
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, json: parsed };
  } catch {
    return { ok: false, status: 0, json: null };
  } finally {
    clearTimeout(timer);
  }
}

function collectSafeDiscoveredUrls(targetUrl: string, rawLinks: unknown): string[] {
  const discovered = new Set<string>([targetUrl]);
  if (Array.isArray(rawLinks)) {
    for (const link of rawLinks) {
      const s = asString(link);
      if (s && isSafePublicResearchTargetUrl(s)) discovered.add(s);
    }
  }
  return Array.from(discovered).slice(0, 10);
}

function appendPricingMatches(md: string, pricingTiers: string[]): void {
  const priceMatches = md.match(/\$\d{1,4}(?:\/\w+)?/g) ?? [];
  for (const p of priceMatches.slice(0, 6)) {
    if (!pricingTiers.includes(p)) pricingTiers.push(p);
  }
}

async function runFirecrawlMacroPass(params: {
  readonly apiKey: string;
  readonly targetUrl: string;
  readonly fetchImpl: typeof fetch;
}): Promise<{
  readonly calls: number;
  readonly sources: VerbatimWebSourceItem[];
  readonly discoveredUrls: string[];
  readonly pricingTiers: string[];
  readonly combinedText: string;
}> {
  const origin = new URL(params.targetUrl).origin;
  const headers = {
    Authorization: `Bearer ${params.apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  let calls = 0;
  const mapRes = await safeProviderJsonFetch(params.fetchImpl, 'https://api.firecrawl.dev/v2/map', {
    method: 'POST',
    headers,
    body: JSON.stringify({ url: origin, limit: 12 }),
  });
  calls += 1;
  const discoveredUrls = collectSafeDiscoveredUrls(params.targetUrl, mapRes.json?.links);

  const targetPages: Array<{ url: string; sourceType: VerbatimWebSourceItem['sourceType'] }> = [
    { url: params.targetUrl, sourceType: 'landing' },
    { url: `${origin}/pricing`, sourceType: 'pricing' },
    { url: `${origin}/affiliates`, sourceType: 'affiliate_tos' },
  ];

  const sources: VerbatimWebSourceItem[] = [];
  const textChunks: string[] = [];
  const pricingTiers: string[] = [];

  for (const page of targetPages) {
    const scrapeRes = await safeProviderJsonFetch(
      params.fetchImpl,
      'https://api.firecrawl.dev/v2/scrape',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ url: page.url, formats: ['markdown'] }),
      },
    );
    calls += 1;
    const dataRec = asRecord(scrapeRes.json?.data);
    const md = asString(dataRec?.markdown || scrapeRes.json?.markdown);
    if (!md) continue;
    textChunks.push(md);
    const metaRec = asRecord(dataRec?.metadata);
    sources.push({
      title: sanitizeUntrustedScrapedText(asString(metaRec?.title) || page.sourceType, 120),
      url: page.url,
      verbatimExcerpt: sanitizeUntrustedScrapedText(md, 360),
      sourceType: page.sourceType,
      provider: 'firecrawl',
    });
    if (page.sourceType === 'pricing') appendPricingMatches(md, pricingTiers);
  }

  return {
    calls,
    sources,
    discoveredUrls,
    pricingTiers,
    combinedText: textChunks.join('\n'),
  };
}

async function runMonidMacroPass(params: {
  readonly apiKey: string;
  readonly brandName: string;
  readonly maxSpendCents: number;
  readonly maxPerCallUsd: number;
  readonly fetchImpl: typeof fetch;
}): Promise<{
  readonly calls: number;
  readonly guard: MonidBudgetGuardSummary;
  readonly sources: VerbatimWebSourceItem[];
}> {
  const headers = {
    Authorization: `Bearer ${params.apiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  let calls = 0;
  const discoverRes = await safeProviderJsonFetch(
    params.fetchImpl,
    'https://api.monid.ai/v1/discover',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: `${params.brandName} saas market demand`, limit: 3 }),
    },
  );
  calls += 1;
  const endpoints = Array.isArray(discoverRes.json?.endpoints)
    ? discoverRes.json.endpoints
    : Array.isArray(discoverRes.json?.results)
      ? discoverRes.json.results
      : [];
  const firstEndpoint = asRecord(endpoints[0]);
  const endpointId = asString(firstEndpoint?.id || firstEndpoint?.endpointId);
  if (!endpointId) {
    return {
      calls,
      sources: [],
      guard: {
        maxSpendCents: params.maxSpendCents,
        maxPerCallUsd: params.maxPerCallUsd,
        spentCents: 0,
        discoverCalled: true,
        inspectCalled: false,
        runCalled: false,
        blockedByPriceCap: false,
        reason: 'Monid /v1/discover returned no matching endpoint; skipped paid /v1/run ($0.00 spent).',
      },
    };
  }

  const inspectRes = await safeProviderJsonFetch(
    params.fetchImpl,
    'https://api.monid.ai/v1/inspect',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ endpointId }),
    },
  );
  calls += 1;
  const parsedPriceUsd =
    asNumber(inspectRes.json?.priceUsd) ??
    asNumber(inspectRes.json?.costUsd) ??
    asNumber(asRecord(inspectRes.json?.pricing)?.perCallUsd);

  if (!inspectRes.ok || parsedPriceUsd === null || parsedPriceUsd < 0) {
    return {
      calls,
      sources: [],
      guard: {
        maxSpendCents: params.maxSpendCents,
        maxPerCallUsd: params.maxPerCallUsd,
        spentCents: 0,
        discoverCalled: true,
        inspectCalled: true,
        runCalled: false,
        blockedByPriceCap: true,
        reason: 'Blocked Monid /v1/run (fail-closed): /v1/inspect failed or omitted a valid non-negative price.',
      },
    };
  }
  const priceUsd = parsedPriceUsd;
  const priceCents = Math.round(priceUsd * 100);

  if (priceUsd > params.maxPerCallUsd || priceCents > params.maxSpendCents) {
    return {
      calls,
      sources: [],
      guard: {
        maxSpendCents: params.maxSpendCents,
        maxPerCallUsd: params.maxPerCallUsd,
        spentCents: 0,
        discoverCalled: true,
        inspectCalled: true,
        runCalled: false,
        blockedByPriceCap: true,
        reason: `Blocked Monid /v1/run: endpoint price $${priceUsd.toFixed(2)} exceeds cap ($${params.maxPerCallUsd.toFixed(2)}/call or ${params.maxSpendCents}c budget).`,
      },
    };
  }

  const runRes = await safeProviderJsonFetch(params.fetchImpl, 'https://api.monid.ai/v1/run', {
    method: 'POST',
    headers,
    body: JSON.stringify({ endpointId, input: { query: params.brandName } }),
  });
  calls += 1;
  const excerpt = sanitizeUntrustedScrapedText(
    asString(runRes.json?.summary) || JSON.stringify(runRes.json ?? {}),
    320,
  );
  return {
    calls,
    sources: excerpt
      ? [
          {
            title: `Monid Market Intel (${endpointId})`,
            url: 'https://api.monid.ai/v1/run',
            verbatimExcerpt: excerpt,
            sourceType: 'market_intel',
            provider: 'monid',
          },
        ]
      : [],
    guard: {
      maxSpendCents: params.maxSpendCents,
      maxPerCallUsd: params.maxPerCallUsd,
      spentCents: runRes.ok ? priceCents : 0,
      discoverCalled: true,
      inspectCalled: true,
      runCalled: true,
      blockedByPriceCap: false,
      reason: runRes.ok
        ? `Executed Monid /v1/run within cap (${priceCents}c spent).`
        : 'Monid /v1/run returned non-2xx; degraded gracefully.',
    },
  };
}

function parseAndSanitizeScrapedPtsChunks(rawText: string) {
  return parsePtsTaggedCaptionLines(rawText)
    .slice(0, 20)
    .map((chunk) => ({
      startPtsSec: chunk.startPtsSec,
      endPtsSec: chunk.endPtsSec,
      subject: sanitizeUntrustedScrapedText(chunk.subject, 60) || 'scene',
      visualAction: sanitizeUntrustedScrapedText(chunk.visualAction, 180),
      ...(chunk.onScreenText ? { onScreenText: sanitizeUntrustedScrapedText(chunk.onScreenText, 120) } : {}),
      ...(chunk.spokenBeat ? { spokenBeat: sanitizeUntrustedScrapedText(chunk.spokenBeat, 180) } : {}),
    }))
    .filter((chunk) => chunk.visualAction.length > 0);
}

function parseTikTokOutliers(
  json: Record<string, unknown> | null,
  fallbackQuery: string,
): { readonly creatorRefs: NativeCreatorVideoRef[]; readonly outliers: OutlierViralAutopsyItem[] } {
  const creatorRefs: NativeCreatorVideoRef[] = [];
  const outliers: OutlierViralAutopsyItem[] = [];
  const items = Array.isArray(json?.search_item_list)
    ? json.search_item_list
    : Array.isArray(json?.videos)
      ? json.videos
      : [];
  for (const raw of items.slice(0, 5)) {
    const rec = asRecord(raw);
    if (!rec) continue;
    const url = asString(rec.url || rec.share_url) || 'https://www.tiktok.com';
    const title = sanitizeUntrustedScrapedText(asString(rec.desc || rec.title) || fallbackQuery, 140);
    const views = asNumber(rec.play_count ?? rec.views) ?? 15_000;
    const baseline = asNumber(rec.channel_baseline_views) ?? Math.max(1_000, Math.round(views / 4));
    const multiplier = Number((views / Math.max(1, baseline)).toFixed(1));
    creatorRefs.push({
      platform: 'tiktok',
      url,
      title,
      creatorHandle: sanitizeUntrustedScrapedText(asString(rec.author || rec.creator) || 'native_creator', 40),
      views,
    });
    if (multiplier >= 3) {
      const rawTimelineText = asString(rec.pts_captions || rec.transcript_timeline || '');
      const parsedChunks = parseAndSanitizeScrapedPtsChunks(rawTimelineText);
      const ptsAutopsy = normalizeAndMergePtsVideoChunks(
        parsedChunks.length > 0
          ? parsedChunks
          : [
              {
                startPtsSec: 0,
                endPtsSec: 1.5,
                subject: 'subject:hook_opener',
                visualAction: title,
              },
              {
                startPtsSec: 1.5,
                endPtsSec: 3.0,
                subject: 'subject:product_proof',
                visualAction: 'Live product UI proof before scroll-away threshold.',
              },
              {
                startPtsSec: 3.0,
                endPtsSec: 15.0,
                subject: 'subject:workflow_walkthrough',
                visualAction: 'Step-by-step workflow walkthrough leading into CTA.',
              },
            ],
      );
      outliers.push({
        platform: 'tiktok',
        url,
        views,
        channelBaselineViews: baseline,
        outlierMultiplier: multiplier,
        whyItPopped: `Outperformed channel baseline by ${multiplier}x with direct proof opener.`,
        structureToBorrow: '0-3s pain hook -> 4-15s live product walkthrough -> clear CTA.',
        borrowStructureNeverCopyText: true,
        ptsTimelineSegments: ptsAutopsy.segments,
      });
    }
  }
  return { creatorRefs, outliers };
}

function parseRedditBuyerPains(json: Record<string, unknown> | null): RawBuyerPainItem[] {
  const items = Array.isArray(json?.posts) ? json.posts : Array.isArray(json?.data) ? json.data : [];
  const pains: RawBuyerPainItem[] = [];
  for (const raw of items.slice(0, 6)) {
    const rec = asRecord(raw);
    if (!rec) continue;
    const quote = sanitizeUntrustedScrapedText(asString(rec.selftext || rec.body || rec.title), 260);
    if (!quote) continue;
    pains.push({
      platform: 'reddit',
      url: asString(rec.url || rec.permalink) || 'https://www.reddit.com',
      sentiment: /\blove\b|\bgreat\b|\bworth\s+it\b|\bsaved\s+us\b/i.test(quote) ? 'praise' : 'pain',
      sanitizedQuote: quote,
    });
  }
  return pains;
}

function parseCompetitorAds(
  json: Record<string, unknown> | null,
  brandName: string,
): CompetitorLongRunningAdItem[] {
  const items = Array.isArray(json?.ads) ? json.ads : Array.isArray(json?.data) ? json.data : [];
  const ads: CompetitorLongRunningAdItem[] = [];
  for (const raw of items.slice(0, 5)) {
    const rec = asRecord(raw);
    if (!rec) continue;
    const first3Sec = sanitizeUntrustedScrapedText(
      asString(rec.hook || rec.ad_text || rec.title) || 'Opens with direct UI result in first 3 seconds.',
      180,
    );
    const rawAdTimeline = asString(rec.pts_captions || rec.transcript_timeline || '');
    const parsedAdChunks = parseAndSanitizeScrapedPtsChunks(rawAdTimeline);
    const adPtsAutopsy = normalizeAndMergePtsVideoChunks(
      parsedAdChunks.length > 0
        ? parsedAdChunks
        : [
            {
              startPtsSec: 0,
              endPtsSec: 1.5,
              subject: 'subject:ad_hook',
              visualAction: first3Sec,
            },
            {
              startPtsSec: 1.5,
              endPtsSec: 3.0,
              subject: 'subject:ad_proof',
              visualAction: 'Direct product proof visual inside first 3 seconds.',
            },
          ],
    );
    ads.push({
      advertiser: sanitizeUntrustedScrapedText(asString(rec.advertiser || rec.brand) || brandName, 60),
      platform: 'tiktok',
      url: asString(rec.url) || 'https://library.tiktok.com',
      first3SecondsBreakdown: first3Sec,
      longevitySignal: sanitizeUntrustedScrapedText(
        asString(rec.longevity || rec.days_active) || 'Active ad library creative',
        60,
      ),
      ptsTimelineSegments: adPtsAutopsy.segments,
    });
  }
  return ads;
}

async function runScrapeCreatorsMicroPass(params: {
  readonly apiKey: string;
  readonly brandName: string;
  readonly countryCode: string;
  readonly nativeQuery: string;
  readonly fetchImpl: typeof fetch;
}): Promise<{
  readonly calls: number;
  readonly creatorRefs: NativeCreatorVideoRef[];
  readonly outliers: OutlierViralAutopsyItem[];
  readonly buyerPains: RawBuyerPainItem[];
  readonly competitorAds: CompetitorLongRunningAdItem[];
}> {
  const headers = { 'x-api-key': params.apiKey, Accept: 'application/json' };
  const q = encodeURIComponent(params.nativeQuery);
  const bq = encodeURIComponent(params.brandName);
  const cc = encodeURIComponent(params.countryCode);

  const [ttRes, redditRes, adRes] = await Promise.all([
    safeProviderJsonFetch(
      params.fetchImpl,
      `https://api.scrapecreators.com/v1/tiktok/search/keyword?query=${q}&region=${cc}`,
      { method: 'GET', headers },
    ),
    safeProviderJsonFetch(
      params.fetchImpl,
      `https://api.scrapecreators.com/v1/reddit/subreddit/search?query=${bq}&sort=relevance`,
      { method: 'GET', headers },
    ),
    safeProviderJsonFetch(
      params.fetchImpl,
      `https://api.scrapecreators.com/v1/tiktok/adLibrary/search?query=${bq}&country=${cc}`,
      { method: 'GET', headers },
    ),
  ]);

  const { creatorRefs, outliers } = parseTikTokOutliers(ttRes.json, params.nativeQuery);
  return {
    calls: 3,
    creatorRefs,
    outliers,
    buyerPains: parseRedditBuyerPains(redditRes.json),
    competitorAds: parseCompetitorAds(adRes.json, params.brandName),
  };
}

function buildDeepResearchCitations(params: {
  readonly verbatimSources: readonly VerbatimWebSourceItem[];
  readonly affiliateEconomicsAndTos: ReturnType<typeof parseAffiliateEconomicsFromText>;
  readonly safeTargetUrl: string;
  readonly providersUsed: readonly ('firecrawl' | 'scrapecreators' | 'monid')[];
  readonly buyerPainsCount: number;
}): DeepResearchCitationItem[] {
  const citations: DeepResearchCitationItem[] = params.verbatimSources.slice(0, 6).map((s) => ({
    claim: `${s.sourceType}: ${s.title}`,
    url: s.url,
    provenance: 'sourced_fact' as const,
  }));

  if (params.affiliateEconomicsAndTos.dealSafetyVerdict === 'COOKIE_SHORTER_THAN_TRIAL_TRAP') {
    citations.push({
      claim: `Cookie window (${params.affiliateEconomicsAndTos.cookieDays}d) is shorter than free trial (${params.affiliateEconomicsAndTos.freeTrialDays}d).`,
      url: `${new URL(params.safeTargetUrl).origin}/affiliates`,
      provenance: 'cross_checked_conflict',
    });
  }

  if (params.providersUsed.length === 0) {
    const hasZeroKeyEvidence = params.verbatimSources.length > 0 || params.buyerPainsCount > 0;
    citations.push({
      claim: hasZeroKeyEvidence
        ? 'Public web/Reddit excerpts gathered via $0.00 zero-key fallback; paid social/ad-library metrics deferred until optional BYOK keys are configured.'
        : 'No optional Deep Research BYOK keys configured; live crawl and social autopsy deferred.',
      url: null,
      provenance: 'unresolved_gap',
    });
  }

  return citations;
}

async function runWebMacroStage(params: {
  readonly targetUrlValid: boolean;
  readonly safeTargetUrl: string;
  readonly zeroKeyFallbackEnabled: boolean;
  readonly fcKey: string;
  readonly fetchImpl: typeof fetch;
}): Promise<{
  readonly providerUsed: 'firecrawl' | null;
  readonly calls: number;
  readonly sources: VerbatimWebSourceItem[];
  readonly discoveredUrls: string[];
  readonly pricingTiers: string[];
  readonly combinedText: string;
  readonly botWallSkippedUrls: string[];
  readonly usedDirectWebFallback: boolean;
}> {
  if (!params.targetUrlValid) {
    return {
      providerUsed: null,
      calls: 0,
      sources: [],
      discoveredUrls: [],
      pricingTiers: [],
      combinedText: '',
      botWallSkippedUrls: [],
      usedDirectWebFallback: false,
    };
  }
  if (params.fcKey) {
    const fc = await runFirecrawlMacroPass({
      apiKey: params.fcKey,
      targetUrl: params.safeTargetUrl,
      fetchImpl: params.fetchImpl,
    });
    return {
      providerUsed: 'firecrawl',
      calls: fc.calls,
      sources: fc.sources,
      discoveredUrls: fc.discoveredUrls,
      pricingTiers: fc.pricingTiers,
      combinedText: fc.combinedText,
      botWallSkippedUrls: [],
      usedDirectWebFallback: false,
    };
  }
  if (!params.zeroKeyFallbackEnabled) {
    return {
      providerUsed: null,
      calls: 0,
      sources: [],
      discoveredUrls: [params.safeTargetUrl],
      pricingTiers: [],
      combinedText: '',
      botWallSkippedUrls: [],
      usedDirectWebFallback: false,
    };
  }
  const fb = await runDirectWebMacroFallback({
    targetUrl: params.safeTargetUrl,
    fetchImpl: params.fetchImpl,
  });
  return {
    providerUsed: null,
    calls: fb.calls,
    sources: fb.sources,
    discoveredUrls: fb.discoveredUrls,
    pricingTiers: fb.pricingTiers,
    combinedText: fb.combinedText,
    botWallSkippedUrls: fb.botWallSkippedUrls,
    usedDirectWebFallback: fb.sources.length > 0,
  };
}

export async function runByokDeepResearchInWorkerRam(
  params: {
    readonly ownerId: string;
    readonly request: DeepResearchRequestV1;
    readonly fallbackBrandName?: string;
    readonly fallbackTargetUrl?: string;
  },
  deps?: ByokDeepResearchDeps,
): Promise<DeepResearchDossierV1> {
  const lookupKey = deps?.lookupKey ?? lookupUserApiKey;
  const fetchImpl = deps?.fetchImpl ?? globalThis.fetch;
  const nowIso = (deps?.nowIso ?? (() => new Date().toISOString()))();

  const rawTargetUrl = params.request.targetUrl || params.fallbackTargetUrl || 'https://example.com';
  const targetUrlValid = isSafePublicResearchTargetUrl(rawTargetUrl);
  const safeTargetUrl = targetUrlValid ? rawTargetUrl : 'https://example.com';
  const hostBrand = new URL(safeTargetUrl).hostname.replace(/^www\./, '').split('.')[0] || 'SaaS';
  const brandName = params.request.brandName || params.fallbackBrandName || hostBrand;

  const [fcLookup, scLookup, monidLookup] = await Promise.all([
    lookupKey(params.ownerId, 'firecrawl'),
    lookupKey(params.ownerId, 'scrapecreators'),
    lookupKey(params.ownerId, 'monid'),
  ]);

  const providersUsed: ('firecrawl' | 'scrapecreators' | 'monid')[] = [];
  const zeroKeyFallbackEnabled = params.request.enableZeroKeyWebFallback !== false;
  const fcKey = fcLookup.status === 'FOUND' ? fcLookup.key.trim() : '';
  const scKey = scLookup.status === 'FOUND' ? scLookup.key.trim() : '';
  const monidKey = monidLookup.status === 'FOUND' ? monidLookup.key.trim() : '';

  const webMacro = await runWebMacroStage({
    targetUrlValid,
    safeTargetUrl,
    zeroKeyFallbackEnabled,
    fcKey,
    fetchImpl,
  });
  if (webMacro.providerUsed) providersUsed.push(webMacro.providerUsed);

  let macroPassCalls = webMacro.calls;
  let microPassCalls = 0;
  const verbatimSources: VerbatimWebSourceItem[] = [...webMacro.sources];
  const discoveredUrls = webMacro.discoveredUrls;
  const pricingTiers = webMacro.pricingTiers;
  const combinedWebText = webMacro.combinedText;

  let monidBudgetGuard: MonidBudgetGuardSummary = {
    maxSpendCents: params.request.maxMonidSpendCents,
    maxPerCallUsd: params.request.maxMonidPerCallUsd,
    spentCents: 0,
    discoverCalled: false,
    inspectCalled: false,
    runCalled: false,
    blockedByPriceCap: false,
    reason: 'Monid.ai BYOK key not configured; used deterministic 10-country scorecard ($0.00).',
  };

  if (monidKey) {
    providersUsed.push('monid');
    const monid = await runMonidMacroPass({
      apiKey: monidKey,
      brandName,
      maxSpendCents: params.request.maxMonidSpendCents,
      maxPerCallUsd: params.request.maxMonidPerCallUsd,
      fetchImpl,
    });
    macroPassCalls += monid.calls;
    monidBudgetGuard = monid.guard;
    verbatimSources.push(...monid.sources);
  }

  const affiliateEconomicsAndTos = parseAffiliateEconomicsFromText(combinedWebText);
  const { scorecard, recommendedCountry } = scoreTenCountriesDeterministically({
    requestedCountry: params.request.targetCountry,
    hasUsdOnlyCheckout: !/vnd|eur|gbp/i.test(combinedWebText),
  });
  const nativeSearchQueries = buildNativeQueriesForCountry(brandName, recommendedCountry);

  let creatorRefs: NativeCreatorVideoRef[] = [];
  let outliers: OutlierViralAutopsyItem[] = [];
  let buyerPains: RawBuyerPainItem[] = [];
  let competitorAds: CompetitorLongRunningAdItem[] = [];
  let usedPublicRedditFallback = false;

  if (scKey) {
    providersUsed.push('scrapecreators');
    const sc = await runScrapeCreatorsMicroPass({
      apiKey: scKey,
      brandName,
      countryCode: recommendedCountry.countryCode,
      nativeQuery: nativeSearchQueries[0]?.nativeQuery ?? brandName,
      fetchImpl,
    });
    microPassCalls += sc.calls;
    creatorRefs = sc.creatorRefs;
    outliers = sc.outliers;
    buyerPains = sc.buyerPains;
    competitorAds = sc.competitorAds;
  } else if (zeroKeyFallbackEnabled) {
    microPassCalls += 1;
    buyerPains = await runPublicRedditMicroFallback({ brandName, fetchImpl });
    usedPublicRedditFallback = buyerPains.length > 0;
  }

  const strategy = buildStrategySectionsForDossier({
    brandName,
    targetUrl: safeTargetUrl,
    country: recommendedCountry,
    competitors: params.request.competitors ?? [],
    nicheTags: params.request.nicheTags ?? ['b2b-saas'],
    hasLiveUiFlow: discoveredUrls.length > 0,
    nowIso,
  });

  const citations = buildDeepResearchCitations({
    verbatimSources,
    affiliateEconomicsAndTos,
    safeTargetUrl,
    providersUsed,
    buyerPainsCount: buyerPains.length,
  });

  return {
    schema: DEEP_RESEARCH_DOSSIER_SCHEMA,
    generatedAtIso: nowIso,
    productTruth: {
      brandName,
      targetUrl: safeTargetUrl,
      summary:
        verbatimSources[0]?.verbatimExcerpt ||
        `Public product evaluation target for ${brandName} (${safeTargetUrl}).`,
      pricingTiers: pricingTiers.length > 0 ? pricingTiers : ['Verify live pricing on official /pricing page'],
      differentiatorsVsCompetitors:
        (params.request.competitors ?? []).length > 0
          ? [`Direct workflow comparison against ${(params.request.competitors ?? []).join(', ')}`]
          : ['Verify concrete workflow speed advantage on live screencast'],
    },
    affiliateEconomicsAndTos,
    liveTrialFlow: {
      verifiedInteractiveUrls: discoveredUrls.slice(0, 4),
      recommendedScreencastSteps: [
        'Scroll hero & core value proposition (16:9 chapter 1)',
        'Capture live pricing tiers & trial terms (16:9 chapter 2)',
        'Highlight primary interactive workflow view (16:9 chapter 3)',
        'Verify partner/FAQ proof without login walls (16:9 chapter 4)',
      ],
    },
    verbatimWebSources: verbatimSources,
    visualFramingReferences: {
      framingLessons: [
        'Use moving live SaaS screencasts with clean typography — never static text slides.',
        'Keep top/bottom safe zones free of clutter; reference competitor framing only without copying assets.',
      ],
      referenceOnlyNeverEmbed: true,
    },
    geoScorecard10Countries: scorecard,
    recommendedTargetCountry: recommendedCountry.countryCode,
    nativeSearchQueries,
    nativeCreatorVideoRefs: creatorRefs,
    culturalPlaybook: strategy.culturalPlaybook,
    outlierViralAutopsy5: outliers.slice(0, 5),
    rawBuyerPains: buyerPains,
    competitorLongRunningAds5: competitorAds.slice(0, 5),
    targetBuyerAndKeywords: strategy.targetBuyerAndKeywords,
    fourHookVariants: strategy.fourHookVariants,
    truthfulnessGuard: strategy.truthfulnessGuard,
    channelDensityRank: strategy.channelDensityRank,
    videoFormatDecision: strategy.videoFormatDecision,
    executionAndReviewSchedule: strategy.executionAndReviewSchedule,
    conversionBridgeStrategy: strategy.conversionBridgeStrategy,
    assignedKolProfile: strategy.assignedKolProfile,
    nativeTrioScriptVerdict: strategy.nativeTrioScriptVerdict,
    disclosureAndCleanPixelPolicy: strategy.disclosureAndCleanPixelPolicy,
    finalAlignmentChecklist: strategy.finalAlignmentChecklist,
    providersUsed,
    twoPassSummary: {
      macroPassCalls,
      microPassCalls,
      monidBudgetGuard,
    },
    citations,
    extensions: {
      zeroKeyWebFallbackUsed: webMacro.usedDirectWebFallback || usedPublicRedditFallback,
      botWallSkippedUrls: webMacro.botWallSkippedUrls,
    },
  };
}
