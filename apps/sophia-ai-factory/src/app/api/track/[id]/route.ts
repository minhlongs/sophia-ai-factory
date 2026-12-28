/**
 * GET / HEAD /api/track/[id] — Edge tracking redirect & catalog gateway
 *
 * Accepts either an 8-char Base62 D1 `tracking_links` ID or a normalized catalog
 * `geoSlug` (`ZAI_VERIFIED_DEALS` / `ZAI_MASTER_347_CATALOG`).
 * Runs bot/preview + Paid-Traffic ToS classification before any D1 write, strips
 * affiliate params when forbidden, and attaches a deterministic sticky A/B bucket
 * header (`X-Sophia-Variant-Bucket`).
 *
 * Returns 410 Gone for inactive links, 404 for unknown links/slugs.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/seed/db/client';
import { CSP_NONCE_HEADER } from '@/seed/security/get-csp-nonce';
import {
  classifyInboundAffiliateClick,
  type VendorPaidTrafficPolicy,
} from '@/tree/affiliate/bot-and-tos-classifier';
import { computeStickyVariantBucket } from '@/tree/affiliate/wilson-ranker';
import { resolveZaiCatalogDeal } from '@/tree/affiliate/bridge/bridge-page-builder';
import {
  CREATOR_AFFILIATE_PARAM_KEYS,
  isValidCreatorAffiliateParamValue,
} from '@/tree/affiliate/tracking-link-d1-bridge';
import type { ZaiRadarDeal } from '@/tree/affiliate/zai-radar';
import { recordClick as recordCatalogClickEvent } from '@/land/affiliates/click-recorder';
import {
  recordClick,
  resolveCouponMicroBridgeDecision,
} from '@/land/tracking/edge-link';
import { renderCouponMicroBridgeHtml } from './coupon-micro-bridge-html';

export const dynamic = 'force-dynamic';

const BASE62_TRACK_ID_RE = /^[A-Za-z0-9]{8}$/;
const CATALOG_GEO_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;

const AFFILIATE_PARAM_KEYS: ReadonlySet<string> = new Set([
  'sub_id',
  'sub_id2',
  'subid',
  'subid1',
  'subid2',
  'fp_sid',
  'ref',
  'via',
  'fpr',
  'ps_partner_key',
  'aff_id',
  'coupon',
  'promo',
  'code',
  'discount',
  'vanity_coupon',
]);

interface DealWithOptionalPaidPolicy extends ZaiRadarDeal {
  readonly paidTrafficAllowed?: boolean;
  readonly blockedCountries?: readonly string[];
}

function extractSearchParamsRecord(
  request: NextRequest,
): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  for (const [key, value] of request.nextUrl.searchParams.entries()) {
    const existing = record[key];
    if (existing === undefined) {
      record[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      record[key] = [existing, value];
    }
  }
  return record;
}

function resolveCatalogVendorPolicy(
  deal: ZaiRadarDeal | null,
): VendorPaidTrafficPolicy {
  const extended = deal as DealWithOptionalPaidPolicy | null;
  if (!extended) {
    return { paidTrafficAllowed: false, blockedCountries: [] };
  }
  return {
    paidTrafficAllowed: extended.paidTrafficAllowed === true,
    blockedCountries: Array.isArray(extended.blockedCountries)
      ? extended.blockedCountries
      : [],
  };
}

function stripAffiliateParams(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (AFFILIATE_PARAM_KEYS.has(key.toLowerCase())) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function deriveVisitorSeed(request: NextRequest): string {
  return (
    request.cookies.get('sophia_vid')?.value ||
    request.nextUrl.searchParams.get('sub_id') ||
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('user-agent') ||
    'anonymous'
  );
}

type ReadOnlyLookupResult =
  | { ok: true; destinationUrl: string }
  | { ok: false; reason: 'inactive' | 'not_found' };

async function lookupTrackingLinkReadOnly(
  linkId: string,
): Promise<ReadOnlyLookupResult> {
  try {
    const db = createServerClient();
    const { data, error } = await db
      .from('tracking_links')
      .select('destination_url,active')
      .eq('id', linkId)
      .single();
    if (error || !data) return { ok: false, reason: 'not_found' };
    const row = data as { destination_url: string; active: number };
    if (!row.active) return { ok: false, reason: 'inactive' };
    const parsed = new URL(row.destination_url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, reason: 'not_found' };
    }
    return { ok: true, destinationUrl: parsed.toString() };
  } catch {
    return { ok: false, reason: 'not_found' };
  }
}

function buildErrorResponse(
  method: 'GET' | 'HEAD',
  error: string,
  status: number,
): NextResponse {
  if (method === 'HEAD') {
    return new NextResponse(null, { status });
  }
  return NextResponse.json({ error }, { status });
}

type DestinationResolution =
  | { ok: true; destinationUrl: string }
  | { ok: false; status: 404 | 410; error: string };

async function resolveBase62DestinationUrl(
  id: string,
  request: NextRequest,
  shouldWriteD1: boolean,
): Promise<{ destinationUrl: string | null; inactive: boolean }> {
  if (shouldWriteD1) {
    try {
      return { destinationUrl: await recordClick(id, request), inactive: false };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { destinationUrl: null, inactive: message === 'Link inactive' };
    }
  }
  const readOnly = await lookupTrackingLinkReadOnly(id);
  if (readOnly.ok) {
    return { destinationUrl: readOnly.destinationUrl, inactive: false };
  }
  return { destinationUrl: null, inactive: readOnly.reason === 'inactive' };
}

async function resolveDestinationUrl(params: {
  id: string;
  request: NextRequest;
  isBase62Id: boolean;
  shouldWriteD1: boolean;
  catalogDeal: ZaiRadarDeal | null;
}): Promise<DestinationResolution> {
  let destinationUrl: string | null = null;
  if (params.isBase62Id) {
    const base62Result = await resolveBase62DestinationUrl(
      params.id,
      params.request,
      params.shouldWriteD1,
    );
    if (base62Result.inactive) {
      return { ok: false, status: 410, error: 'This link is no longer active' };
    }
    destinationUrl = base62Result.destinationUrl;
  }

  if (!destinationUrl && params.catalogDeal) {
    destinationUrl = params.catalogDeal.productUrl || params.catalogDeal.programUrl;
    if (!params.isBase62Id && params.shouldWriteD1 && destinationUrl) {
      try {
        await recordCatalogClickEvent({
          clickId: crypto.randomUUID(),
          tenantId: 'catalog',
          linkId: params.id,
          offerId: params.catalogDeal.slug,
          ip: params.request.headers.get('cf-connecting-ip'),
          userAgent: params.request.headers.get('user-agent'),
          referrer:
            params.request.nextUrl.searchParams.get('sub_id') ||
            params.request.headers.get('referer'),
          country: params.request.headers.get('cf-ipcountry'),
        });
      } catch {
        // Best-effort D1 click recording for catalog fallback slugs; never block redirect.
      }
    }
  }

  if (!destinationUrl) {
    return { ok: false, status: 404, error: 'Link not found' };
  }

  return { ok: true, destinationUrl };
}

function applyAffiliateParamPolicy(
  destinationUrl: string,
  request: NextRequest,
  allowAffiliateParams: boolean,
): string {
  if (!allowAffiliateParams) {
    return stripAffiliateParams(destinationUrl);
  }
  try {
    const parsedDest = new URL(destinationUrl);
    const subId = request.nextUrl.searchParams.get('sub_id')?.trim();
    if (subId && /^[A-Za-z0-9._-]{1,128}$/.test(subId) && !parsedDest.searchParams.has('sub_id')) {
      parsedDest.searchParams.set('sub_id', subId);
    }
    const coupon = request.nextUrl.searchParams.get('coupon')?.trim();
    if (coupon && /^[A-Za-z0-9_-]{2,32}$/.test(coupon) && !parsedDest.searchParams.has('coupon')) {
      parsedDest.searchParams.set('coupon', coupon);
    }
    for (const paramKey of CREATOR_AFFILIATE_PARAM_KEYS) {
      const incoming = request.nextUrl.searchParams.get(paramKey)?.trim();
      if (
        incoming &&
        isValidCreatorAffiliateParamValue(incoming) &&
        !parsedDest.searchParams.has(paramKey)
      ) {
        parsedDest.searchParams.set(paramKey, incoming);
      }
    }
    return parsedDest.toString();
  } catch {
    return destinationUrl;
  }
}

function buildMicroBridgeOrRedirectResponse(
  request: NextRequest,
  method: 'GET' | 'HEAD',
  finalDestinationUrl: string,
  variantBucketHeader: string,
  allowAffiliateParams: boolean,
): NextResponse {
  if (allowAffiliateParams) {
    const bridge = resolveCouponMicroBridgeDecision(request, finalDestinationUrl);
    if (bridge.shouldRenderBridge && bridge.coupon) {
      const headers: Record<string, string> = {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
        'X-Sophia-Variant-Bucket': variantBucketHeader,
      };
      if (method === 'HEAD') {
        return new NextResponse(null, { status: 200, headers });
      }
      const nonce = request.headers.get(CSP_NONCE_HEADER) ?? undefined;
      const html = renderCouponMicroBridgeHtml({
        destinationUrl: finalDestinationUrl,
        coupon: bridge.coupon,
        locale: bridge.locale ?? 'en',
        nonce,
      });
      return new NextResponse(html, { status: 200, headers });
    }
  }

  if (method === 'HEAD') {
    return new NextResponse(null, {
      status: 302,
      headers: {
        location: finalDestinationUrl,
        'X-Sophia-Variant-Bucket': variantBucketHeader,
      },
    });
  }

  const redirectRes = NextResponse.redirect(finalDestinationUrl, { status: 302 });
  redirectRes.headers.set('X-Sophia-Variant-Bucket', variantBucketHeader);
  return redirectRes;
}

async function handleTrackRequest(
  request: NextRequest,
  params: Promise<{ id: string }>,
  method: 'GET' | 'HEAD',
): Promise<NextResponse> {
  const { id } = await params;

  const isBase62Id = typeof id === 'string' && BASE62_TRACK_ID_RE.test(id);
  const isGeoSlug = typeof id === 'string' && CATALOG_GEO_SLUG_RE.test(id);

  if (!isBase62Id && !isGeoSlug) {
    return buildErrorResponse(method, 'Invalid link ID', 400);
  }

  const catalogDeal = isGeoSlug ? resolveZaiCatalogDeal(id) : null;
  const vendorPolicy = resolveCatalogVendorPolicy(catalogDeal);

  const clickVerdict = classifyInboundAffiliateClick({
    method,
    userAgent: request.headers.get('user-agent'),
    acceptLanguage: request.headers.get('accept-language'),
    headers: {
      via: request.headers.get('via'),
      'x-icloud-private-relay': request.headers.get('x-icloud-private-relay'),
      'cf-warp': request.headers.get('cf-warp'),
      'x-cloudflare-warp': request.headers.get('x-cloudflare-warp'),
      forwarded: request.headers.get('forwarded'),
    },
    searchParams: extractSearchParamsRecord(request),
    countryCode: request.headers.get('cf-ipcountry'),
    vendorPolicy,
  });

  const resolved = await resolveDestinationUrl({
    id,
    request,
    isBase62Id,
    shouldWriteD1: method !== 'HEAD' && clickVerdict.shouldRecordD1Click,
    catalogDeal,
  });
  if (!resolved.ok) {
    return buildErrorResponse(method, resolved.error, resolved.status);
  }

  const finalDestinationUrl = applyAffiliateParamPolicy(
    resolved.destinationUrl,
    request,
    clickVerdict.allowAffiliateParams,
  );
  const variantBucket = computeStickyVariantBucket(deriveVisitorSeed(request), id, 3);
  const variantBucketHeader = String(variantBucket);

  return buildMicroBridgeOrRedirectResponse(
    request,
    method,
    finalDestinationUrl,
    variantBucketHeader,
    clickVerdict.allowAffiliateParams,
  );
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  return handleTrackRequest(request, params, 'GET');
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  return handleTrackRequest(request, params, 'HEAD');
}
