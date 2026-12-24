/**
 * Affiliate Short-Link Redirect Handler
 *
 * GET /api/r/[code] — validates short code, logs click, 302-redirects to merchant URL.
 * Public endpoint — no auth required.
 * In isolated Pilot mode (`PILOT_INVITE_ONLY=true` / `SOPHIA_PILOT_MODE=true`),
 * resolves strictly against `pilot_affiliate_links` without touching legacy production tables.
 *
 * @module app/api/r/[code]/route
 */

import { NextRequest } from 'next/server';
import { isValidShortCode } from '@/land/affiliate-shortlink/short-code-generator';
import { logClick } from '@/land/affiliate-shortlink/click-logger';
import { createServerClient, getD1 } from '@/seed/db/client';
import { evaluateAsnClickFraud } from '@/seed/security/asn-click-fraud-shield';
import { isPreviewOrCrawlerBot } from '@/seed/security/bot-user-agent';
import { encodeTamperEvidentSubId } from '@/seed/affiliate/subid-watermark-encoder';
import {
  isPilotRuntimeEnabled,
  resolvePilotRefererOrigin,
} from '@/seed/pilot/pilot-access-policy';
import { resolveAndRecordPilotShortlinkClick } from '@/tree/first-value/pilot-commercial-repo';
import { checkRateLimit } from '@/tree/telegram/sql-rate-limiter';
import {
  HOMEPAGE_URL,
  getSubIdParam,
  scheduleEdgeWrite,
  tryResolveOfferEngineRedirect,
  type AffiliateOfferRow,
} from './redirect-helpers';

async function handlePilotShortlinkRedirect(params: {
  d1: D1Database | undefined;
  code: string;
  ip: string | null;
  country: string | null;
  referer: string | null;
  userAgent: string | null;
}): Promise<Response> {
  if (!params.d1) {
    return Response.redirect(resolvePilotRefererOrigin(process.env), 302);
  }
  const pilotRedirect = await resolveAndRecordPilotShortlinkClick(params.d1, {
    code: params.code,
    ip: params.ip,
    country: params.country,
    referer: params.referer,
    userAgent: params.userAgent,
  });
  if (pilotRedirect) {
    return Response.redirect(pilotRedirect.redirectUrl, 302);
  }
  return new Response('Shortlink not found', {
    status: 404,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

function buildWatermarkedAffiliateUrl(
  offer: AffiliateOfferRow,
  code: string,
  clickId: string,
): URL | null {
  const fallbackTid = clickId.replace(/-/g, '').slice(0, 24);
  const hmacSecret = process.env.SUBID_HMAC_SECRET || process.env.BETTER_AUTH_SECRET || '';
  const sanitizeSeg = (v: string | null | undefined, fb: string) =>
    (v || fb).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || fb;
  const tid = hmacSecret
    ? encodeTamperEvidentSubId(
        {
          campaignId: sanitizeSeg(offer.campaign_id, 'cmp'),
          creatorId: sanitizeSeg(offer.user_id, 'usr'),
          variantId: sanitizeSeg(code, fallbackTid.slice(0, 12)),
        },
        hmacSecret,
      )
    : fallbackTid;
  const subParam = getSubIdParam(offer.network || 'clickbank');

  try {
    const affiliateUrl = new URL(offer.affiliate_link);
    if (affiliateUrl.protocol !== 'https:' && affiliateUrl.protocol !== 'http:') {
      return null;
    }
    affiliateUrl.searchParams.set(subParam, tid);
    return affiliateUrl;
  } catch {
    return null;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> | { code: string } },
) {
  const resolvedParams = params instanceof Promise ? await params : params;
  const code = String(resolvedParams.code ?? '').trim().toLowerCase();
  const isPilot = isPilotRuntimeEnabled(process.env);

  if (!isValidShortCode(code)) {
    if (isPilot) {
      return new Response('Invalid shortlink code', {
        status: 404,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    return Response.redirect(HOMEPAGE_URL, 302);
  }

  const rawForwarded = request.headers.get('x-forwarded-for');
  const ip =
    request.headers.get('cf-connecting-ip')?.trim() ||
    rawForwarded?.split(',')[0]?.trim() ||
    null;
  const country = request.headers.get('cf-ipcountry');
  const userAgent = request.headers.get('user-agent');
  const referer = request.headers.get('referer');

  const rawDb = (globalThis as unknown as { __env?: Record<string, unknown> }).__env;
  const d1 = (rawDb?.DB as D1Database | undefined) ?? ((await getD1()) ?? undefined);

  const rateLimit = await checkRateLimit(`r:${ip ?? 'unknown'}`, 100, 60);
  if (!rateLimit.allowed) {
    return Response.redirect(isPilot ? resolvePilotRefererOrigin(process.env) : HOMEPAGE_URL, 302);
  }

  if (isPilot) {
    return handlePilotShortlinkRedirect({ d1, code, ip, country, referer, userAgent });
  }

  if (d1) {
    const engineRedirect = await tryResolveOfferEngineRedirect({
      d1,
      code,
      ip,
      country,
      userAgent,
      referer,
    });
    if (engineRedirect) {
      return engineRedirect;
    }
  }

  const db = createServerClient();
  const { data, error } = await db
    .from('affiliate_offers_selected')
    .select('campaign_id, user_id, offer_id, affiliate_link, network')
    .eq('short_code', code)
    .single();

  const offer = data as AffiliateOfferRow | null;
  if (error || !offer) {
    return Response.redirect(HOMEPAGE_URL, 302);
  }

  const clickId = crypto.randomUUID();
  const affiliateUrl = buildWatermarkedAffiliateUrl(offer, code, clickId);
  if (!affiliateUrl) {
    return Response.redirect(HOMEPAGE_URL, 302);
  }

  const cfAsn = (request as unknown as { cf?: { asn?: number } }).cf?.asn;
  const asnFraud = evaluateAsnClickFraud(cfAsn);

  if (!isPreviewOrCrawlerBot(userAgent) && !asnFraud.suspicious) {
    await scheduleEdgeWrite(
      logClick({
        clickId,
        campaignId: offer.campaign_id,
        userId: offer.user_id,
        offerId: offer.offer_id,
        shortCode: code,
        ip,
        userAgent,
        referer,
        country,
      }),
    );
  }

  return Response.redirect(affiliateUrl.toString(), 302);
}
