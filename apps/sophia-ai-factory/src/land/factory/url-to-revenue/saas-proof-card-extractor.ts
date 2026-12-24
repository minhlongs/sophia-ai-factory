/**
 * Clean-Room SSRF-Guarded SaaS Proof Card Extractor.
 *
 * Fetches a public HTTPS SaaS product page via `assertSafePublicHttpsUrl` +
 * `fetchRejectRedirects`, strips non-content chrome (`<script>`, `<style>`,
 * `<nav>`, `<footer>`), and returns a structured Proof Card + compact Markdown
 * snippet (< 8KB) ready for BYOK LLM script synthesis.
 *
 * Pure TypeScript, zero third-party/AGPLv3 dependencies.
 * Layer: land/factory/url-to-revenue
 * @module land/factory/url-to-revenue/saas-proof-card-extractor
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import { sanitizeUntrustedResearchInput } from '@/seed/security/indirect-prompt-guard';
import {
  extractDemoVideoUrls,
  extractFeatureImageUrls,
} from './saas-proof-card-media-harvester';
import { fetchZeroKeyLiveSaasScreenshotUrl } from './zero-key-ui-screenshot';

export interface SaasProofCard {
  readonly url: string;
  readonly title: string;
  readonly pricingSignals: readonly string[];
  readonly demoActionSteps: readonly [string, string, string];
  readonly markdownSnippet: string;
  readonly extractedAtIso: string;
  readonly ogImageUrl?: string;
  readonly demoVideoUrls?: readonly string[];
  readonly featureImageUrls?: readonly string[];
  readonly liveScreenshotUrl?: string;
}

export interface ExtractSaasProofCardOptions {
  readonly fetchImpl?: typeof fetchRejectRedirects;
  readonly timeoutMs?: number;
  readonly maxHtmlBytes?: number;
  readonly enableLiveScreenshotFallback?: boolean;
  readonly screenshotFetchImpl?: typeof fetchRejectRedirects;
  readonly screenshotTimeoutMs?: number;
}

const MAX_MARKDOWN_BYTES = 8 * 1024;
const DEFAULT_MAX_HTML_BYTES = 512 * 1024;
const DEFAULT_TIMEOUT_MS = 10_000;

const HTML_ENTITY_MAP: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/gi, (match) => {
      return HTML_ENTITY_MAP[match.toLowerCase()] ?? match;
    })
    .replace(/&#(\d+);/g, (_m, code) => {
      const num = Number(code);
      return Number.isFinite(num) && num >= 32 && num <= 126 ? String.fromCharCode(num) : ' ';
    });
}

function collapseWhitespace(input: string): string {
  return input.replace(/[ \t\r\f\v]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function stripChromeAndScripts(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|nav|footer|iframe|template)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
}

function extractTitle(cleanedHtml: string, fallbackHost: string): string {
  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(cleanedHtml);
  if (titleMatch?.[1]) {
    const text = collapseWhitespace(decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, ' ')));
    if (text) return text.slice(0, 140);
  }
  const h1Match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(cleanedHtml);
  if (h1Match?.[1]) {
    const text = collapseWhitespace(decodeHtmlEntities(h1Match[1].replace(/<[^>]+>/g, ' ')));
    if (text) return text.slice(0, 140);
  }
  return fallbackHost;
}

function htmlToCleanMarkdown(cleanedHtml: string): string {
  const withStructure = cleanedHtml
    .replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<(p|div|section|article|br|tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const lines = decodeHtmlEntities(withStructure)
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0);

  return lines.join('\n');
}

const VALUATION_STAT_RE =
  /\$\s?\d+(?:\.\d+)?\s*(?:[BMK]\b|billion\b|million\b|thousand\b)/i;

function appendPricingMatch(
  raw: string,
  seen: Set<string>,
  signals: string[],
): boolean {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (VALUATION_STAT_RE.test(cleaned)) return false;
  const key = cleaned.toLowerCase();
  if (seen.has(key)) return false;
  seen.add(key);
  signals.push(cleaned);
  return signals.length >= 6;
}

function extractPricingSignals(plainMarkdown: string): string[] {
  const signals: string[] = [];
  const seen = new Set<string>();
  const priceLineRe =
    /(?:\b(?:starting\s+at|from|plans?\s+at)\s+\$\s?\d[\d,]*(?:\.\d{1,2})?(?![\d.,]*(?:\s*[BMK]\b|\s*(?:billion|million|thousand)\b))(?:\s*(?:\/\s*(?:mo|month|yr|year|seat|user|wk|week)|per\s+(?:month|year|seat|user|week))\b)?|\$\s?\d[\d,]*(?:\.\d{1,2})?(?![\d.,]*(?:\s*[BMK]\b|\s*(?:billion|million|thousand)\b))(?:\s*\/\s*(?:mo|month|yr|year|seat|user|wk|week)\b|\s+per\s+(?:month|year|seat|user|week)\b)|\bfree\s+(?:plan|tier|trial)\b|\b\d{1,2}-day\s+free\s+trial\b|\benterprise\s+pricing\b)/gi;

  for (const line of plainMarkdown.split('\n')) {
    if (signals.length >= 6) break;
    const matches = line.match(priceLineRe);
    if (!matches) continue;
    for (const raw of matches) {
      if (appendPricingMatch(raw, seen, signals)) break;
    }
  }
  return signals;
}

function extractDemoActionSteps(
  plainMarkdown: string,
  title: string,
): readonly [string, string, string] {
  const candidates: string[] = [];
  const seen = new Set<string>();

  for (const line of plainMarkdown.split('\n')) {
    const clean = line.replace(/^#{1,3}\s+|^-\s+/, '').trim();
    if (clean.length < 12 || clean.length > 120) continue;
    if (/^(?:home|login|sign in|privacy|terms|cookie)/i.test(clean)) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    if (line.startsWith('## ') || line.startsWith('### ') || line.startsWith('- ')) {
      seen.add(key);
      candidates.push(clean);
      if (candidates.length >= 3) break;
    }
  }

  const fallbacks: readonly [string, string, string] = [
    `Open ${title} dashboard and show the core workspace setup.`,
    `Walk through one live input-to-output workflow with real results.`,
    `Compare plan pricing and highlight the verified partner link.`,
  ];

  return [
    candidates[0] ?? fallbacks[0],
    candidates[1] ?? fallbacks[1],
    candidates[2] ?? fallbacks[2],
  ];
}

function truncateUtf8Bytes(input: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  if (encoder.encode(input).byteLength < maxBytes) {
    return input;
  }
  // Leave room for ellipsis while staying strictly under maxBytes
  const targetBytes = Math.max(0, maxBytes - 4);
  let low = 0;
  let high = input.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (encoder.encode(input.slice(0, mid)).byteLength <= targetBytes) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return `${input.slice(0, low).trimEnd()}...`;
}

function extractMetaTagAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const match = re.exec(tag);
  const raw = match?.[1] ?? match?.[2] ?? match?.[3];
  return raw ? decodeHtmlEntities(raw).trim() : null;
}

const OG_IMAGE_META_KEYS = new Set([
  'og:image',
  'og:image:secure_url',
  'twitter:image',
  'twitter:image:src',
]);

function extractOgImageUrl(rawHtml: string, baseUrl: URL): string | undefined {
  const metaTags = rawHtml.match(/<meta\b[^>]*>/gi);
  if (!metaTags) return undefined;

  let fallbackTwitterUrl: string | undefined;
  for (const tag of metaTags) {
    const key = (extractMetaTagAttr(tag, 'property') ?? extractMetaTagAttr(tag, 'name') ?? '').toLowerCase();
    if (!OG_IMAGE_META_KEYS.has(key)) continue;
    const content = extractMetaTagAttr(tag, 'content');
    if (!content) continue;
    try {
      const resolved = new URL(content, baseUrl).toString();
      const safe = assertSafePublicHttpsUrl(resolved).toString();
      if (key.startsWith('og:image')) {
        return safe;
      }
      if (!fallbackTwitterUrl) {
        fallbackTwitterUrl = safe;
      }
    } catch {
      // Ignore unsafe, private, or non-HTTPS meta image URLs
    }
  }
  return fallbackTwitterUrl;
}

/**
 * Pure HTML-to-SaaS-Proof-Card parser (no network I/O).
 */
export function extractSaasProofCardFromHtml(
  safeUrl: string,
  html: string,
  extractedAtIso: string = new Date().toISOString(),
): SaasProofCard {
  const parsedUrl = assertSafePublicHttpsUrl(safeUrl);
  const ogImageUrl = extractOgImageUrl(html, parsedUrl);
  const demoVideoUrls = extractDemoVideoUrls(html, parsedUrl);
  const featureImageUrls = extractFeatureImageUrls(html, parsedUrl);
  const cleanedHtml = stripChromeAndScripts(html);
  const title = sanitizeUntrustedResearchInput(
    extractTitle(cleanedHtml, parsedUrl.hostname),
    200,
  ).cleanText;
  const rawMarkdown = htmlToCleanMarkdown(cleanedHtml);
  const pricingSignals = extractPricingSignals(rawMarkdown);
  const rawSteps = extractDemoActionSteps(rawMarkdown, title);
  const demoActionSteps: readonly [string, string, string] = [
    sanitizeUntrustedResearchInput(rawSteps[0], 200).cleanText,
    sanitizeUntrustedResearchInput(rawSteps[1], 200).cleanText,
    sanitizeUntrustedResearchInput(rawSteps[2], 200).cleanText,
  ];

  const headerLines = [
    `# ${title}`,
    `Source: ${parsedUrl.toString()}`,
    pricingSignals.length > 0 ? `Pricing Signals: ${pricingSignals.join(' | ')}` : '',
    '',
    rawMarkdown,
  ]
    .filter((line, idx) => idx >= 3 || line.length > 0)
    .join('\n');

  const sanitizedMarkdown = sanitizeUntrustedResearchInput(
    headerLines,
    MAX_MARKDOWN_BYTES,
  ).cleanText;
  const markdownSnippet = truncateUtf8Bytes(sanitizedMarkdown, MAX_MARKDOWN_BYTES);

  return {
    url: parsedUrl.toString(),
    title,
    pricingSignals,
    demoActionSteps,
    markdownSnippet,
    extractedAtIso,
    ...(ogImageUrl ? { ogImageUrl } : {}),
    ...(demoVideoUrls.length > 0 ? { demoVideoUrls } : {}),
    ...(featureImageUrls.length > 0 ? { featureImageUrls } : {}),
  };
}

/**
 * Fetches a public HTTPS SaaS URL with SSRF & redirect protection and extracts
 * a structured Proof Card + <8KB Markdown snippet.
 */
async function readBoundedResponseText(response: Response, maxHtmlBytes: number): Promise<string> {
  if (!response.body) {
    const rawText = await response.text();
    return rawText.length > maxHtmlBytes ? rawText.slice(0, maxHtmlBytes) : rawText;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  const chunks: string[] = [];
  try {
    while (totalBytes < maxHtmlBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      const remaining = maxHtmlBytes - totalBytes;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(decoder.decode(slice, { stream: true }));
      totalBytes += slice.byteLength;
      if (totalBytes >= maxHtmlBytes) {
        await reader.cancel().catch(() => undefined);
        break;
      }
    }
    chunks.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }
  return chunks.join('');
}

export async function extractSaasProofCard(
  rawUrl: string,
  options: ExtractSaasProofCardOptions = {},
): Promise<SaasProofCard> {
  const safeUrl = assertSafePublicHttpsUrl(rawUrl);
  const fetchFn = options.fetchImpl ?? fetchRejectRedirects;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxHtmlBytes = options.maxHtmlBytes ?? DEFAULT_MAX_HTML_BYTES;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let boundedHtml: string;
  try {
    const response = await fetchFn(safeUrl.toString(), {
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5',
        'User-Agent': 'SophiaAIFactory-ProofCard/1.0',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error(`PROOF_CARD_FETCH_FAILED: HTTP ${response.status}`);
    }

    boundedHtml = await readBoundedResponseText(response, maxHtmlBytes);
  } finally {
    clearTimeout(timer);
  }

  const card = extractSaasProofCardFromHtml(safeUrl.toString(), boundedHtml);

  const shouldEnrichLiveScreenshot =
    options.enableLiveScreenshotFallback ??
    (options.fetchImpl === undefined || options.screenshotFetchImpl !== undefined);

  if (
    shouldEnrichLiveScreenshot &&
    (!card.featureImageUrls || card.featureImageUrls.length === 0)
  ) {
    const liveScreenshotUrl = await fetchZeroKeyLiveSaasScreenshotUrl({
      productUrl: safeUrl.toString(),
      timeoutMs: options.screenshotTimeoutMs,
      fetchImpl: options.screenshotFetchImpl ?? options.fetchImpl ?? fetchRejectRedirects,
    });
    if (liveScreenshotUrl) {
      return {
        ...card,
        liveScreenshotUrl,
        featureImageUrls: [liveScreenshotUrl],
      };
    }
  }

  return card;
}
