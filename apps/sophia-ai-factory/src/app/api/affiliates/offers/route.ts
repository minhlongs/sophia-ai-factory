/**
 * GET /api/affiliates/offers
 *
 * Returns active affiliate programs supporting category, payout model, and text filters.
 * Backed by D1 affiliate_offers with fallback to verified authentic catalog.
 * Cached in bounded isolate RAM (60s TTL, max 256 entries) — zero Cloudflare KV writes.
 *
 * @module app/api/affiliates/offers
 */

import { NextRequest, NextResponse } from 'next/server';
import { IsolateTtlCache } from '@/seed/finops/isolate-ttl-cache';
import { getAffiliateOffers } from '@/tree/affiliates/affiliate-ledger-service';
import { logger } from '@/seed/utils/logger-utility';

const OFFERS_CACHE_TTL_MS = 60_000;
const offersMemoryCache = new IsolateTtlCache<Record<string, unknown>>(256, OFFERS_CACHE_TTL_MS);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') ?? undefined;
    const payoutModel = searchParams.get('payoutModel') ?? undefined;
    const search = searchParams.get('search') ?? undefined;
    const sortBy = (searchParams.get('sortBy') as 'epc' | 'conversion' | 'commission' | 'quality') ?? undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 50;
    const offset = searchParams.get('offset') ? parseInt(searchParams.get('offset')!, 10) : 0;

    const cacheKey = `affiliate:offers:${category || 'all'}:${payoutModel || 'all'}:${search || ''}:${sortBy || 'epc'}:${limit}:${offset}`;
    const cached = offersMemoryCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        success: true,
        cached: true,
        ...cached,
      });
    }

    const result = await getAffiliateOffers({
      category,
      payoutModel,
      search,
      sortBy,
      limit,
      offset,
    });

    offersMemoryCache.set(cacheKey, {
      offers: result.offers,
      total: result.total,
    });

    return NextResponse.json({
      success: true,
      offers: result.offers,
      total: result.total,
    });
  } catch (err) {
    logger.error('[AffiliateOffersRoute] Error querying offers', { error: String(err) });
    return NextResponse.json(
      { success: false, error: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
