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
} from '@/tree/affiliate/bridge/bridge-page-builder';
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

/**
 * Trusted server-side paid-traffic policy lookup keyed by productId.
 * Always defaults fail-closed (`paidTrafficAllowed: false`) so client query
 * parameters can never bypass partner brand-bidding ToS rules.
 */
function resolveServerVendorPolicy(_productId: string): {
  paidTrafficAllowed: boolean;
  blockedCountries: readonly string[];
} {
  return {
    paidTrafficAllowed: false,
    blockedCountries: [],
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

  const isSaas = productId.toLowerCase().startsWith('saas');
  const isCrypto = productId.toLowerCase().startsWith('crypto');

  if (!isSaas && !isCrypto) {
    notFound();
  }

  const requestHeaders = await headers();
  const niche = isCrypto ? 'crypto' : 'saas';

  const request = {
    headers: requestHeaders,
  } as unknown as NextRequest;

  const destinationBase = getAffiliateRoute(request, niche);

  const clickId = crypto.randomUUID();
  const rawIp =
    requestHeaders.get('cf-connecting-ip') ??
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    null;
  const userAgent = requestHeaders.get('user-agent');
  const referrer = requestHeaders.get('referer');
  const country = requestHeaders.get('cf-ipcountry') || 'VN';
  const acceptLanguage = requestHeaders.get('accept-language');
  const vendorPolicy = resolveServerVendorPolicy(productId);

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
  });

  return <BridgeClientView data={bridgeData} />;
}
