/**
 * @module forest/dashboard/metrics/affiliate-metrics-aggregator
 * Affiliate commission metrics aggregations.
 */

import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type { DashboardResult, AffiliateStats } from './types';

interface AffiliateAggregateRow {
  id: string;
  partner_code: string;
  tier: string | null;
  total_conversions: number;
  total_commission_cents: number;
}

/**
 * Fetch top affiliate partners by commission from canonical commission_ledger + affiliate_partners.
 */
export async function fetchTopAffiliates(
  workspaceId: string,
  limit: number = 5
): Promise<DashboardResult<AffiliateStats[]>> {
  try {
    const db = await getD1();
    if (!db) {
      logger.warn('[dashboard] D1 unavailable when fetching affiliates');
      return { ok: false, error: 'Failed to load affiliate data' };
    }

    const result = await db
      .prepare(
        `SELECT
          ap.id,
          ap.partner_code,
          ap.tier,
          COUNT(cl.id) AS total_conversions,
          COALESCE(SUM(cl.commission_cents), 0) AS total_commission_cents
        FROM commission_ledger cl
        INNER JOIN affiliate_partners ap ON ap.id = cl.affiliate_id
        WHERE cl.tenant_id = ?1
          AND cl.status IN ('pending', 'payable', 'paying', 'paid')
        GROUP BY ap.id, ap.partner_code, ap.tier
        ORDER BY total_commission_cents DESC
        LIMIT ?2`
      )
      .bind(workspaceId, limit)
      .all<AffiliateAggregateRow>();

    const rows = result.results ?? [];

    const affiliates: AffiliateStats[] = rows.map((aff) => ({
      id: aff.id,
      name: aff.partner_code,
      initials: aff.partner_code.slice(0, 2).toUpperCase(),
      avatar: null,
      stats: `${aff.total_conversions || 0} conversions`,
      commission: `+$${((aff.total_commission_cents || 0) / 100).toFixed(2)}`,
    }));

    return { ok: true, data: affiliates };
  } catch (error) {
    logger.warn('[dashboard] Could not fetch affiliates', toError(error));
    return { ok: false, error: 'Failed to load affiliate data' };
  }
}
