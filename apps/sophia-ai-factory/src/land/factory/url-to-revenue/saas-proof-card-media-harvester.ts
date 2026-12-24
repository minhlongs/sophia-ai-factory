/**
 * Tier-1 Automatic SaaS Demo `<video>` & Feature UI Image Harvester.
 * Layer: land/factory/url-to-revenue
 * @module land/factory/url-to-revenue/saas-proof-card-media-harvester
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';

const MAX_DEMO_VIDEO_URLS = 2;
const MAX_FEATURE_IMAGE_URLS = 3;
const MIN_FEATURE_IMAGE_DIMENSION_PX = 200;
const BLOCKED_EMBED_HOSTS = [
  'youtube.com', 'youtu.be', 'youtube-nocookie.com', 'vimeo.com', 'player.vimeo.com',
  'wistia.com', 'fast.wistia.com', 'loom.com', 'tiktok.com', 'dailymotion.com',
] as const;
const EXCLUDED_IMAGE_URL_PATTERNS =
  /(?:\.(?:svg|ico|gif)(?:$|\?)|(?:^|[/_.-])(?:favicon|logo|avatar|icon|badge|pixel|tracker|tracking|analytics|sprite|spinner|loader|emoji|flag|star)(?:$|[/_.-])|1x1)/i;
const VIDEO_EXT_RE = /\.(?:mp4|webm)$/i;
const VALID_VIDEO_MIME_RE = /^video\/(?:mp4|webm)\b/i;

function decodeBasicAttrEntities(raw: string): string {
  return raw.replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").trim();
}

function readTagAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(`(?:^|\\s)${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const match = re.exec(tag);
  const raw = match?.[1] ?? match?.[2] ?? match?.[3];
  return raw ? decodeBasicAttrEntities(raw) : null;
}

function isBlockedThirdPartyEmbedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return BLOCKED_EMBED_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

function resolveSafeHttpsCandidate(rawSrc: string | null, baseUrl: URL): URL | null {
  if (!rawSrc) return null;
  const trimmed = rawSrc.trim();
  if (!trimmed || /^(?:data|blob|javascript|mailto):/i.test(trimmed)) return null;
  try {
    const resolved = new URL(trimmed, baseUrl).toString();
    return assertSafePublicHttpsUrl(resolved);
  } catch {
    return null;
  }
}

function isAcceptableFeatureImageUrl(safeUrl: URL): boolean {
  return !EXCLUDED_IMAGE_URL_PATTERNS.test(safeUrl.pathname + safeUrl.search);
}

/**
 * Picks the highest-resolution safe HTTPS image URL from a `srcset` attribute
 * (preferring the largest width descriptor such as `1600w` / `1200w`, then density `2x`).
 */
export function pickHighestResSrcsetUrl(srcset: string | null, baseUrl: URL): URL | null {
  if (!srcset) return null;
  const entries = srcset.split(/(?<=\s\d+(?:\.\d+)?[wx]),\s*|,\s+/);
  let bestUrl: URL | null = null;
  let bestScore = -1;

  for (const entry of entries) {
    const tokens = entry.trim().split(/\s+/);
    const rawCandidate = tokens[0];
    if (!rawCandidate) continue;
    const safeUrl = resolveSafeHttpsCandidate(rawCandidate, baseUrl);
    if (!safeUrl || !isAcceptableFeatureImageUrl(safeUrl)) continue;

    const descriptor = tokens[1] ?? '';
    const widthMatch = /^(\d+)w$/i.exec(descriptor);
    const densityMatch = /^(\d+(?:\.\d+)?)x$/i.exec(descriptor);
    const score = widthMatch ? Number.parseInt(widthMatch[1], 10) : densityMatch ? Math.round(Number.parseFloat(densityMatch[1]) * 400) : 1;

    if (score > bestScore) {
      bestScore = score;
      bestUrl = safeUrl;
    }
  }

  return bestUrl;
}

/**
 * Extracts up to 2 vendor-embedded public HTTPS `.mp4`/`.webm` demo video URLs
 * from `<video>` and `<source>` elements in raw SaaS landing HTML.
 */
export function extractDemoVideoUrls(rawHtml: string, baseUrl: URL): readonly string[] {
  const tags = rawHtml.match(/<(?:video|source)\b[^>]*>/gi);
  if (!tags) return [];

  const urls: string[] = [];
  const seen = new Set<string>();

  for (const tag of tags) {
    if (urls.length >= MAX_DEMO_VIDEO_URLS) break;
    const rawSrc = readTagAttr(tag, 'src');
    const mimeType = readTagAttr(tag, 'type') ?? '';
    const safeUrl = resolveSafeHttpsCandidate(rawSrc, baseUrl);
    if (!safeUrl) continue;
    if (isBlockedThirdPartyEmbedHost(safeUrl.hostname)) continue;

    const hasVideoExt = VIDEO_EXT_RE.test(safeUrl.pathname);
    const hasVideoMime = VALID_VIDEO_MIME_RE.test(mimeType);
    if (!hasVideoExt && !hasVideoMime) continue;

    const canonical = safeUrl.toString();
    if (!seen.has(canonical)) {
      seen.add(canonical);
      urls.push(canonical);
    }
  }

  return urls;
}

function isTooSmallExplicitDimension(tag: string): boolean {
  const rawW = readTagAttr(tag, 'width');
  const rawH = readTagAttr(tag, 'height');
  const w = rawW ? Number.parseInt(rawW, 10) : Number.NaN;
  const h = rawH ? Number.parseInt(rawH, 10) : Number.NaN;
  if (Number.isFinite(w) && w > 0 && w < MIN_FEATURE_IMAGE_DIMENSION_PX) return true;
  if (Number.isFinite(h) && h > 0 && h < MIN_FEATURE_IMAGE_DIMENSION_PX) return true;
  return false;
}

function pushUniqueImage(urls: string[], seen: Set<string>, safeUrl: URL | null): void {
  if (!safeUrl || urls.length >= MAX_FEATURE_IMAGE_URLS) return;
  if (!isAcceptableFeatureImageUrl(safeUrl)) return;
  const canonical = safeUrl.toString();
  if (!seen.has(canonical)) {
    seen.add(canonical);
    urls.push(canonical);
  }
}

function extractFeatureCandidateFromMediaTag(tag: string, baseUrl: URL): URL | null {
  if (/^<source\b/i.test(tag)) {
    const mimeType = (readTagAttr(tag, 'type') ?? '').toLowerCase();
    if (mimeType.startsWith('video/') || mimeType.startsWith('audio/') || mimeType === 'image/svg+xml') {
      return null;
    }
    return pickHighestResSrcsetUrl(readTagAttr(tag, 'srcset') ?? readTagAttr(tag, 'data-srcset'), baseUrl);
  }
  if (isTooSmallExplicitDimension(tag)) return null;
  const alt = (readTagAttr(tag, 'alt') ?? '').toLowerCase();
  if (/\b(?:logo|avatar|icon|favicon|badge)\b/.test(alt)) return null;

  return (
    pickHighestResSrcsetUrl(readTagAttr(tag, 'srcset') ?? readTagAttr(tag, 'data-srcset'), baseUrl) ??
    resolveSafeHttpsCandidate(readTagAttr(tag, 'data-src'), baseUrl) ??
    resolveSafeHttpsCandidate(readTagAttr(tag, 'src'), baseUrl)
  );
}

function extractBestPictureImage(pictureHtml: string, baseUrl: URL): URL | null {
  for (const tag of pictureHtml.match(/<(?:source|img)\b[^>]*>/gi) ?? []) {
    const candidate = extractFeatureCandidateFromMediaTag(tag, baseUrl);
    if (candidate) return candidate;
  }
  return null;
}

function collectTwitterMetaImages(rawHtml: string, baseUrl: URL, urls: string[], seen: Set<string>): void {
  const metaTags = rawHtml.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    if (urls.length >= MAX_FEATURE_IMAGE_URLS) break;
    const key = (readTagAttr(tag, 'name') ?? readTagAttr(tag, 'property') ?? '').toLowerCase();
    if (key !== 'twitter:image' && key !== 'twitter:image:src') continue;
    pushUniqueImage(urls, seen, resolveSafeHttpsCandidate(readTagAttr(tag, 'content'), baseUrl));
  }
}

/**
 * Extracts up to 3 public HTTPS product UI feature image URLs from `<picture><source srcset>`,
 * `<img>` (`srcset`, `data-srcset`, `data-src`, `src`), and `<meta name="twitter:image">`,
 * filtering out icons, avatars, trackers, tiny pixels, and SVGs.
 */
export function extractFeatureImageUrls(rawHtml: string, baseUrl: URL): readonly string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  const tokens = rawHtml.match(/<picture\b[^>]*>[\s\S]*?<\/picture>|<(?:source|img)\b[^>]*>/gi) ?? [];
  for (const token of tokens) {
    if (urls.length >= MAX_FEATURE_IMAGE_URLS) break;
    const candidate = /^<picture\b/i.test(token)
      ? extractBestPictureImage(token, baseUrl)
      : extractFeatureCandidateFromMediaTag(token, baseUrl);
    pushUniqueImage(urls, seen, candidate);
  }

  if (urls.length < MAX_FEATURE_IMAGE_URLS) {
    collectTwitterMetaImages(rawHtml, baseUrl, urls, seen);
  }

  return urls;
}
