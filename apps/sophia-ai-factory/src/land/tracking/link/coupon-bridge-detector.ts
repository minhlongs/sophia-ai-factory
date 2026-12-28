/**
 * Coupon-Lock Micro-Bridge Detector
 *
 * Identifies mobile social in-app WebViews (TikTok, Instagram, Facebook, WeChat, LINE)
 * or explicit `?bridge=1` requests where a vanity coupon parameter is present on the
 * destination URL, so `/api/track/[id]` can render a <4KB Coupon-Lock Micro-Bridge
 * instead of a raw 302 redirect.
 *
 * Layer: land/tracking
 */

import { isPreviewOrCrawlerBot } from './click-ops';

const COUPON_PARAM_KEYS = new Set([
  'coupon',
  'promo',
  'code',
  'discount',
  'vanity_coupon',
]);

const SAFE_COUPON_RE = /^[A-Za-z0-9_-]{2,32}$/;

const SOCIAL_WEBVIEW_UA_RE =
  /(TikTok|BytedanceWebview|Musical\.ly|Instagram|FBAN|FBAV|MicroMessenger|Line\/)/i;

export interface CouponMicroBridgeDecision {
  readonly shouldRenderBridge: boolean;
  readonly coupon: string | null;
  readonly locale?: 'vi' | 'en';
}

export function extractCouponFromDestinationUrl(destinationUrl: string): string | null {
  try {
    const parsed = new URL(destinationUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    for (const [key, value] of parsed.searchParams.entries()) {
      if (!COUPON_PARAM_KEYS.has(key.toLowerCase())) continue;
      const trimmed = value.trim();
      if (SAFE_COUPON_RE.test(trimmed)) {
        return trimmed;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function resolveCouponMicroBridgeDecision(
  request: Request,
  destinationUrl: string,
): CouponMicroBridgeDecision {
  let directParam: string | null = null;
  let bridgeParam: string | null = null;
  let modeParam: string | null = null;

  try {
    const parsedReqUrl = new URL(request.url);
    directParam = parsedReqUrl.searchParams.get('direct');
    bridgeParam = parsedReqUrl.searchParams.get('bridge');
    modeParam = parsedReqUrl.searchParams.get('mode');
  } catch {
    // Ignore malformed request URL and fall back to header-based detection.
  }

  if (directParam === '1' || bridgeParam === '0') {
    return { shouldRenderBridge: false, coupon: null };
  }

  const userAgent = request.headers.get('user-agent') ?? '';
  if (isPreviewOrCrawlerBot(userAgent)) {
    return { shouldRenderBridge: false, coupon: null };
  }

  const coupon =
    extractCouponFromDestinationUrl(destinationUrl) ??
    extractCouponFromDestinationUrl(request.url);
  if (!coupon) {
    return { shouldRenderBridge: false, coupon: null };
  }

  const forceBridge = bridgeParam === '1' || modeParam === 'coupon_micro_bridge';
  if (!forceBridge && !SOCIAL_WEBVIEW_UA_RE.test(userAgent)) {
    return { shouldRenderBridge: false, coupon: null };
  }

  const acceptLanguage = request.headers.get('accept-language') ?? '';
  const locale: 'vi' | 'en' = /^vi\b/i.test(acceptLanguage) ? 'vi' : 'en';

  return {
    shouldRenderBridge: true,
    coupon,
    locale,
  };
}
