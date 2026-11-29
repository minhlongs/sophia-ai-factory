/**
 * @module forest/dashboard/metrics/revenue-metrics-aggregator
 * Revenue, transaction, and affiliate commission metrics aggregations.
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type {
  DashboardResult,
  RevenueDataPoint,
  DashboardTimeframe,
} from './types';

export { fetchTopAffiliates } from './affiliate-metrics-aggregator';

/**
 * Fetch recent payment transactions
 */
export async function fetchRecentTransactions(
  userId: string,
  limit: number = 10
): Promise<DashboardResult<{ id: string; date: string; customer: string; amount: string; status: string }[]>> {
  try {
    const db = createServerClient();

    const result = await db
      .from('orders')
      .select('id, created_at, amount_cents, status, plan_tier')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (result.error) {
      logger.warn('[dashboard] Failed to fetch orders', { error: result.error });
      return { ok: false, error: 'Failed to load transactions' };
    }
    if (!result.data) {
      return { ok: true, data: [] };
    }

    const rows = result.data as Array<{
      id: string;
      created_at: string;
      amount_cents: number;
      status: string;
      plan_tier?: string | null;
    }>;

    const transactions = rows.map(row => ({
      id: row.id,
      date: row.created_at,
      customer: row.plan_tier || 'Subscription',
      amount: `$${((row.amount_cents || 0) / 100).toFixed(2)}`,
      status: row.status,
    }));

    return { ok: true, data: transactions };
  } catch (error) {
    logger.warn('[dashboard] Could not fetch transactions', toError(error));
    return { ok: false, error: 'Failed to load transactions' };
  }
}

/**
 * Fetch real revenue data points for the dashboard chart.
 */
export async function fetchRevenueData(
  userId: string,
  _timeframe?: DashboardTimeframe
): Promise<DashboardResult<RevenueDataPoint[]>> {
  try {
    const db = createServerClient();

    const result = await db
      .from('orders')
      .select('created_at, amount_cents, status')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (result.error) {
      logger.warn('[dashboard] Failed to fetch revenue orders', { error: result.error });
      return { ok: false, error: 'Failed to load revenue data' };
    }
    if (!result.data || result.data.length === 0) {
      return { ok: true, data: [] };
    }

    const rows = result.data as Array<{
      created_at: string;
      amount_cents: number;
      status: string;
    }>;

    const revenueMap = new Map<string, number>();
    for (const row of rows) {
      const label = new Date(row.created_at).toLocaleDateString('en-US', {
        weekday: 'short',
      });
      revenueMap.set(label, (revenueMap.get(label) || 0) + (row.amount_cents || 0) / 100);
    }

    const maxRevenue = Math.max(...Array.from(revenueMap.values()), 1);

    const points: RevenueDataPoint[] = Array.from(revenueMap.entries()).map(
      ([label, revenue]) => ({
        label,
        revenue,
        percentage: Math.round((revenue / maxRevenue) * 100),
      })
    );

    return { ok: true, data: points };
  } catch (error) {
    logger.warn('[dashboard] Could not fetch revenue data', toError(error));
    return { ok: true, data: [] };
  }
}
