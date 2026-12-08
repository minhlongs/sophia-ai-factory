/**
 * Affiliate Ledger Submodule: Offers Query & Authentic Catalog.
 * Layer: tree (domain reusable; imports from @/seed)
 *
 * @module tree/affiliates/ledger/offers-query
 */

import type { D1Database } from '@cloudflare/workers-types';
import { logger } from '@/seed/utils/logger-utility';
import type { AffiliateOffer, AffiliateOfferRow } from '@/seed/types/affiliate';
import affiliateData from '@/seed/data/affiliate-programs.json';
import { resolveD1 } from './db-resolver';
import type { AffiliateOffersQueryOptions } from './types';
import { mapRawProgramToOffer, mapRowToOffer } from './offer-mappers';

type RawProgramSeed = Parameters<typeof mapRawProgramToOffer>[0];

const SORT_ORDER_SQL: Record<string, string> = {
  conversion: 'ORDER BY conversion_rate_pct DESC',
  commission: 'ORDER BY commission_rate_pct DESC',
  quality: 'ORDER BY quality_score DESC',
  epc: 'ORDER BY epc DESC',
};

const SORT_COMPARATORS: Record<string, (a: AffiliateOffer, b: AffiliateOffer) => number> = {
  conversion: (a, b) => b.conversionRatePct - a.conversionRatePct,
  commission: (a, b) => b.commissionRatePct - a.commissionRatePct,
  quality: (a, b) => b.qualityScore - a.qualityScore,
  epc: (a, b) => b.epc - a.epc,
};

async function queryOffersFromD1(
  d1: D1Database,
  options: AffiliateOffersQueryOptions,
  limit: number,
  offset: number,
): Promise<{ offers: AffiliateOffer[]; total: number } | null> {
  try {
    let query = `SELECT * FROM affiliate_offers WHERE status = 'active'`;
    const binds: unknown[] = [];

    if (options.category && options.category !== 'all') {
      query += ` AND LOWER(category) = LOWER(?)`;
      binds.push(options.category);
    }

    if (options.payoutModel && options.payoutModel !== 'all') {
      query += ` AND LOWER(payout_model) = LOWER(?)`;
      binds.push(options.payoutModel);
    }

    if (options.search && options.search.trim()) {
      query += ` AND (LOWER(program_name) LIKE ? OR LOWER(commission_terms) LIKE ?)`;
      const wildcard = `%${options.search.trim().toLowerCase()}%`;
      binds.push(wildcard, wildcard);
    }

    const sortKey = options.sortBy ?? 'epc';
    const orderClause = Object.hasOwn(SORT_ORDER_SQL, sortKey) ? SORT_ORDER_SQL[sortKey] : SORT_ORDER_SQL.epc;
    query += ` ${orderClause} LIMIT ? OFFSET ?`;
    binds.push(limit, offset);

    const rows = await d1.prepare(query).bind(...binds).all<AffiliateOfferRow>();
    if (rows.results && rows.results.length > 0) {
      const offers = rows.results.map(mapRowToOffer);
      return { offers, total: offers.length };
    }
  } catch (err) {
    logger.warn('[AffiliateLedgerService] Failed querying affiliate_offers from D1, using authentic fallback', {
      error: String(err),
    });
  }
  return null;
}

function queryOffersFromSeed(
  options: AffiliateOffersQueryOptions,
  limit: number,
  offset: number,
): { offers: AffiliateOffer[]; total: number } {
  const rawPrograms = (affiliateData.programs || []) as RawProgramSeed[];
  let filtered = rawPrograms.map(mapRawProgramToOffer);

  if (options.category && options.category !== 'all') {
    const cat = options.category.toLowerCase();
    filtered = filtered.filter((p) => p.category.toLowerCase() === cat);
  }

  if (options.payoutModel && options.payoutModel !== 'all') {
    const model = options.payoutModel.toLowerCase();
    filtered = filtered.filter((p) => p.payoutModel.toLowerCase() === model);
  }

  if (options.search && options.search.trim()) {
    const q = options.search.trim().toLowerCase();
    filtered = filtered.filter((p) => p.programName.toLowerCase().includes(q) || p.commissionTerms.toLowerCase().includes(q));
  }

  const sortKey = options.sortBy ?? 'epc';
  const comparator = Object.hasOwn(SORT_COMPARATORS, sortKey) ? SORT_COMPARATORS[sortKey] : SORT_COMPARATORS.epc;
  filtered.sort(comparator);

  return { offers: filtered.slice(offset, offset + limit), total: filtered.length };
}

/**
 * Queries active affiliate offers supporting live search, category, and payout model filters.
 * Returns authentic programs directly from D1 or authentic JSON seed fallback.
 */
export async function getAffiliateOffers(
  options: AffiliateOffersQueryOptions = {},
  customD1?: D1Database
): Promise<{ offers: AffiliateOffer[]; total: number }> {
  const d1 = await resolveD1(customD1);
  const limit = options.limit ?? 50;
  const offset = options.offset ?? 0;

  if (d1) {
    const d1Result = await queryOffersFromD1(d1, options, limit, offset);
    if (d1Result) return d1Result;
  }

  return queryOffersFromSeed(options, limit, offset);
}
