/**
 * Zero-Key Live SaaS UI Screenshot Harvester (Microlink SSRF-Locked).
 *
 * Captures an authentic rendered screenshot of JS-hydrated SaaS landing pages
 * (e.g. elevenlabs.io, cursor.com, linear.app) with zero paid API keys via
 * `https://api.microlink.io/`, strictly guarded by `assertSafePublicHttpsUrl`
 * on both the input `productUrl` and the returned screenshot CDN URL.
 *
 * Layer: land/factory/url-to-revenue
 * @module land/factory/url-to-revenue/zero-key-ui-screenshot
 */

import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';

export type ZeroKeyScreenshotViewport = 'mobile_9x16' | 'desktop_16x9';

export interface FetchZeroKeyScreenshotParams {
  readonly productUrl: string;
  readonly viewport?: ZeroKeyScreenshotViewport;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetchRejectRedirects;
}

const MICROLINK_API_ORIGIN = 'https://api.microlink.io/';
const DEFAULT_SCREENSHOT_TIMEOUT_MS = 12_000;

interface ViewportSpec {
  readonly width: string;
  readonly height: string;
  readonly deviceScaleFactor: string;
  readonly isMobile: string;
}

const VIEWPORT_SPECS: Readonly<Record<ZeroKeyScreenshotViewport, ViewportSpec>> = {
  mobile_9x16: {
    width: '430',
    height: '932',
    deviceScaleFactor: '2',
    isMobile: 'true',
  },
  desktop_16x9: {
    width: '1280',
    height: '720',
    deviceScaleFactor: '2',
    isMobile: 'false',
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractMicrolinkScreenshotUrl(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  if (payload.status !== 'success') return null;
  const data = payload.data;
  if (!isRecord(data)) return null;
  const screenshot = data.screenshot;
  if (!isRecord(screenshot)) return null;
  const rawUrl = screenshot.url;
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;

  try {
    return assertSafePublicHttpsUrl(rawUrl.trim()).toString();
  } catch {
    return null;
  }
}

/**
 * Fetches a live rendered SaaS UI screenshot URL via Microlink with zero paid API keys.
 * Returns `null` gracefully on SSRF rejection, rate-limit, timeout, or malformed responses
 * so proof-card extraction never fails.
 */
export async function fetchZeroKeyLiveSaasScreenshotUrl(
  params: FetchZeroKeyScreenshotParams,
): Promise<string | null> {
  let safeProductUrl: URL;
  try {
    safeProductUrl = assertSafePublicHttpsUrl(params.productUrl);
  } catch {
    return null;
  }

  const viewport: ZeroKeyScreenshotViewport = params.viewport ?? 'mobile_9x16';
  const spec = VIEWPORT_SPECS[viewport];
  const timeoutMs =
    typeof params.timeoutMs === 'number' &&
    Number.isFinite(params.timeoutMs) &&
    params.timeoutMs > 0
      ? params.timeoutMs
      : DEFAULT_SCREENSHOT_TIMEOUT_MS;

  const endpoint = new URL(MICROLINK_API_ORIGIN);
  endpoint.searchParams.set('url', safeProductUrl.toString());
  endpoint.searchParams.set('screenshot', 'true');
  endpoint.searchParams.set('meta', 'false');
  endpoint.searchParams.set('viewport.width', spec.width);
  endpoint.searchParams.set('viewport.height', spec.height);
  endpoint.searchParams.set('viewport.deviceScaleFactor', spec.deviceScaleFactor);
  endpoint.searchParams.set('viewport.isMobile', spec.isMobile);

  const safeEndpoint = assertSafePublicHttpsUrl(endpoint.toString()).toString();
  const fetchFn = params.fetchImpl ?? fetchRejectRedirects;

  try {
    const response = await fetchFn(safeEndpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'SophiaAIFactory-ProofCard/1.0',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }

    const payload: unknown = await response.json();
    return extractMicrolinkScreenshotUrl(payload);
  } catch {
    return null;
  }
}
