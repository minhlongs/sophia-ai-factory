/**
 * @module forest/dashboard/metrics/affiliate-metrics-aggregator
 * Affiliate commission metrics aggregations.
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type { DashboardResult, AffiliateStats } from './types';

/**
 * Fetch top affiliate partners by commission
 */
export async function fetchTopAffiliates(
  userId: string,
  limit: number = 5
): Promise<DashboardResult<AffiliateStats[]>> {
  try {
    const db = createServerClient();

    const result = await db
      .from('affiliate_partners')
      .select('id, partner_code, tier, total_earnings_cents, total_conversions')
      .eq('user_id', userId)
      .order('total_earnings_cents', { ascending: false })
      .limit(limit);

    if (result.error) {
      logger.warn('[dashboard] Failed to fetch affiliate partners', { error: result.error });
      return { ok: false, error: 'Failed to load affiliate data' };
    }
    if (!result.data) {
      return { ok: true, data: [] };
    }

    const affiliates = (
      result.data as Array<{
        id: string;
        partner_code: string;
        tier?: string | null;
        total_earnings_cents: number;
        total_conversions: number;
      }>
    ).map((aff) => ({
      id: aff.id,
      name: aff.partner_code,
      initials: aff.partner_code.slice(0, 2).toUpperCase(),
      avatar: null,
      stats: `${aff.total_conversions || 0} conversions`,
      commission: `+$${((aff.total_earnings_cents || 0) / 100).toFixed(2)}`,
    }));

    return { ok: true, data: affiliates };
  } catch (error) {
    logger.warn('[dashboard] Could not fetch affiliates', toError(error));
    return { ok: false, error: 'Failed to load affiliate data' };
  }
}
