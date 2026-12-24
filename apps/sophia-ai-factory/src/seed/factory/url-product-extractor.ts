import { getDefaultPublicOrigin } from '@/seed/domain';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
/**
 * URL Product Extractor — Workers-safe HTML metadata extractor.
 *
 * Fetches a URL and extracts product info using regex on raw HTML.
 * No external deps required (no cheerio/htmlparser2 — CF Workers safe).
 */

const MAX_REDIRECTS = 3;

export interface ProductInfo {
  title: string;
  description: string;
  imageUrl: string;
  price: string;
  canonical: string;
}

/**
 * Extract a meta tag content value from raw HTML string.
 */
function extractMeta(html: string, property: string): string {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["\']${escaped}["\'][^>]+content=["\']([^"\']*)["\']`,
    'i',
  );
  const m = html.match(re);
  if (m) return m[1];

  // Try reversed attribute order
  const re2 = new RegExp(
    `<meta[^>]+content=["\']([^"\']*)["\'][^>]+(?:property|name)=["\']${escaped}["\']`,
    'i',
  );
  const m2 = html.match(re2);
  return m2 ? m2[1] : '';
}

function extractTitle(html: string): string {
  const ogTitle = extractMeta(html, 'og:title');
  if (ogTitle) return ogTitle;
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return m ? m[1].trim() : '';
}

function extractPrice(html: string): string {
  const jsonLdMatch = html.match(/<script[^>]+type=["\']application\/ld\+json["\'][^>]*>([\s\S]*?)<\/script>/i);
  if (jsonLdMatch) {
    try {
      const data = JSON.parse(jsonLdMatch[1]) as Record<string, unknown>;
      const offer = (data['offers'] as Record<string, string> | undefined);
      if (offer?.price) return `${offer.price} ${offer.priceCurrency ?? ''}`.trim();
    } catch { /* ignore parse errors */ }
  }
  return (
    extractMeta(html, 'product:price:amount') ||
    extractMeta(html, 'og:price:amount') ||
    extractMeta(html, 'twitter:data1')
  );
}

const MAX_BYTES = 100_000;

async function fetchWithSafeRedirects(initialUrl: string): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = assertSafePublicHttpsUrl(initialUrl).toString();
  const headers = {
    'User-Agent': `Mozilla/5.0 (compatible; SophiaBot/1.0; +${getDefaultPublicOrigin()})`,
    Accept: 'text/html',
  };

  for (let hops = 0; hops <= MAX_REDIRECTS; hops++) {
    const response = await fetch(currentUrl, {
      headers,
      signal: AbortSignal.timeout(10_000),
      redirect: 'manual',
    });

    if (response.status < 300 || response.status >= 400) {
      return { response, finalUrl: currentUrl };
    }

    response.body?.cancel().catch(() => {});
    if (hops === MAX_REDIRECTS) {
      throw new Error(`Too many redirects fetching product URL (max ${MAX_REDIRECTS})`);
    }
    const location = response.headers.get('location');
    if (!location) {
      throw new Error(`HTTP ${response.status} redirect missing Location header`);
    }
    currentUrl = assertSafePublicHttpsUrl(new URL(location, currentUrl).toString()).toString();
  }

  throw new Error(`Too many redirects fetching product URL (max ${MAX_REDIRECTS})`);
}

async function readResponseHtml(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      totalBytes += value.length;
      if (totalBytes >= MAX_BYTES) break;
    }
    reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(merged);
}

/**
 * Extract product info from a public HTTPS URL.
 * Validates the initial URL and every redirect target against SSRF.
 */
export async function extractProductInfo(url: string): Promise<ProductInfo> {
  const { response, finalUrl } = await fetchWithSafeRedirects(url);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching product URL`);
  }

  const html = await readResponseHtml(response);

  return {
    title: extractTitle(html),
    description: extractMeta(html, 'og:description') || extractMeta(html, 'description'),
    imageUrl: extractMeta(html, 'og:image') || extractMeta(html, 'twitter:image'),
    price: extractPrice(html),
    canonical: extractMeta(html, 'og:url') || finalUrl,
  };
}
