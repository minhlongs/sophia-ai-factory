/**
 * High-Converting Edge Bridge Page Route
 *
 * Edge SSR App Router page for TikTok/Shorts/Reels bio-links.
 * Features Geo-Routing, real-time attribution, countdown timers,
 * vanity coupon codes, and teaser previews.
 *
 * Layer: app/[locale]/bridge/[productId]
 */

import React from 'react';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import type { NextRequest } from 'next/server';
import { getAffiliateRoute } from '@/land/affiliates/routing/geo-router';
import { recordClick } from '@/land/affiliates/click-recorder';
import { classifyInboundAffiliateClick } from '@/tree/affiliate/bot-and-tos-classifier';
import {
  buildBridgeDestinationUrl,
  buildBridgePageData,
  resolveZaiCatalogDeal,
} from '@/tree/affiliate/bridge/bridge-page-builder';
import type { ZaiRadarDeal } from '@/tree/affiliate/zai-radar';
import { BridgeClientView } from './BridgeClientView';

interface BridgePageProps {
  params: Promise<{ locale: string; productId: string }>;
  searchParams?: Promise<{
    ref?: string | string[];
    code?: string | string[];
    gclid?: string | string[];
    fbclid?: string | string[];
    msclkid?: string | string[];
    ttclid?: string | string[];
    gbraid?: string | string[];
    wbraid?: string | string[];
    utm_medium?: string | string[];
  }>;
}

interface DealWithOptionalPaidTrafficPolicy extends ZaiRadarDeal {
  readonly paidTrafficAllowed?: boolean;
  readonly blockedCountries?: readonly string[];
}

/**
 * Trusted server-side paid-traffic policy lookup keyed by productId / catalog deal.
 * Always defaults fail-closed (`paidTrafficAllowed: false`) unless explicitly
 * permitted by the matched deal record so client query parameters can never
 * bypass partner brand-bidding ToS rules.
 */
function resolveServerVendorPolicy(
  productId: string,
  matchedDeal?: ZaiRadarDeal | null,
): {
  paidTrafficAllowed: boolean;
  blockedCountries: readonly string[];
} {
  const deal = (matchedDeal ?? resolveZaiCatalogDeal(productId)) as
    | DealWithOptionalPaidTrafficPolicy
    | null;
  if (!deal) {
    return {
      paidTrafficAllowed: false,
      blockedCountries: [],
    };
  }
  return {
    paidTrafficAllowed: deal.paidTrafficAllowed === true,
    blockedCountries: Array.isArray(deal.blockedCountries) ? deal.blockedCountries : [],
  };
}

function firstParam(value?: string | string[]): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}

export default async function BridgeRoute({ params, searchParams }: BridgePageProps) {
  const { locale, productId } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const rawCreatorRef = firstParam(resolvedSearch?.ref) ?? firstParam(resolvedSearch?.code);

  const matchedDeal = resolveZaiCatalogDeal(productId);
  const isSaas = productId.toLowerCase().startsWith('saas') || matchedDeal !== null;
  const isCrypto = !matchedDeal && productId.toLowerCase().startsWith('crypto');

  if (!isSaas && !isCrypto) {
    notFound();
  }

  const requestHeaders = await headers();
  const niche = isCrypto ? 'crypto' : 'saas';

  const request = {
    headers: requestHeaders,
  } as unknown as NextRequest;

  const destinationBase = matchedDeal?.productUrl || getAffiliateRoute(request, niche);

  const clickId = crypto.randomUUID();
  const rawIp =
    requestHeaders.get('cf-connecting-ip') ??
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    null;
  const userAgent = requestHeaders.get('user-agent');
  const referrer = requestHeaders.get('referer');
  const country = requestHeaders.get('cf-ipcountry') || 'VN';
  const acceptLanguage = requestHeaders.get('accept-language');
  const vendorPolicy = resolveServerVendorPolicy(productId, matchedDeal);

  const clickVerdict = classifyInboundAffiliateClick({
    method: requestHeaders.get('x-http-method') ?? 'GET',
    userAgent,
    acceptLanguage,
    headers: {
      via: requestHeaders.get('via'),
      'x-icloud-private-relay': requestHeaders.get('x-icloud-private-relay'),
      'cf-warp': requestHeaders.get('cf-warp'),
      'x-cloudflare-warp': requestHeaders.get('x-cloudflare-warp'),
      forwarded: requestHeaders.get('forwarded'),
    },
    searchParams: resolvedSearch,
    countryCode: country,
    vendorPolicy,
  });

  // Short-circuit D1 writes for preview/bot crawlers & fail-closed Paid-Traffic ToS blocks
  if (clickVerdict.shouldRecordD1Click) {
    await recordClick({
      clickId,
      tenantId: 'default',
      linkId: productId,
      offerId: productId,
      ip: rawIp,
      userAgent,
      referrer,
      country,
    });
  }

  // Never attach ref/sub_id when Paid-Traffic Brand-Bidding ToS Guard blocks affiliate params
  const finalDestinationUrl = clickVerdict.allowAffiliateParams
    ? buildBridgeDestinationUrl(destinationBase, clickId, rawCreatorRef)
    : destinationBase;

  const bridgeData = buildBridgePageData({
    productId,
    locale,
    country,
    destinationUrl: finalDestinationUrl,
    brandName: matchedDeal?.brandName,
    recommendedVanityCoupon: matchedDeal?.recommendedVanityCoupon,
  });

  return <BridgeClientView data={bridgeData} />;
}
