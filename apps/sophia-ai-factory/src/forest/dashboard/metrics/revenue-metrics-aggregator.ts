/**
 * @module forest/dashboard/metrics/revenue-metrics-aggregator
 * Revenue, transaction, and affiliate commission metrics aggregations.
 */

import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import type {
  DashboardResult,
  RevenueDataPoint,
  DashboardTimeframe,
} from './types';

export { fetchTopAffiliates } from './affiliate-metrics-aggregator';

const DAY_MS = 86_400_000;

function getTimeframeWindowMs(timeframe?: DashboardTimeframe): number {
  switch (timeframe) {
    case 'week':
      return 7 * DAY_MS;
    case 'quarter':
      return 90 * DAY_MS;
    case 'year':
      return 365 * DAY_MS;
    case 'month':
    default:
      return 30 * DAY_MS;
  }
}

interface CommerceTransactionRow {
  id: string;
  created_at: number;
  amount_cents: number;
  status: string;
  product_name: string | null;
  buyer_name: string | null;
  buyer_email: string | null;
}

interface DailyRevenueRow {
  period: string;
  revenue_cents: number;
}

/**
 * Fetch recent payment transactions from canonical commerce_orders.
 */
export async function fetchRecentTransactions(
  workspaceId: string,
  limit: number = 10
): Promise<DashboardResult<{ id: string; date: string; customer: string; amount: string; status: string }[]>> {
  try {
    const db = await getD1();
    if (!db) {
      logger.warn('[dashboard] D1 unavailable when fetching transactions');
      return { ok: false, error: 'Failed to load transactions' };
    }

    const result = await db
      .prepare(
        `SELECT
          co.id,
          co.created_at,
          co.amount_cents,
          co.status,
          cp.name AS product_name,
          u.name AS buyer_name,
          u.email AS buyer_email
        FROM commerce_orders co
        LEFT JOIN commerce_products cp ON cp.id = co.product_id
        LEFT JOIN "user" u ON u.id = co.buyer_user_id
        WHERE co.workspace_id = ?1
        ORDER BY co.created_at DESC
        LIMIT ?2`
      )
      .bind(workspaceId, limit)
      .all<CommerceTransactionRow>();

    const rows = result.results ?? [];

    const transactions = rows.map((row) => ({
      id: row.id,
      date: new Date(row.created_at).toISOString(),
      customer: row.buyer_name || row.buyer_email || row.product_name || 'Order',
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
 * Fetch real revenue data points for the dashboard chart from canonical commerce_orders.
 */
export async function fetchRevenueData(
  workspaceId: string,
  timeframe?: DashboardTimeframe
): Promise<DashboardResult<RevenueDataPoint[]>> {
  try {
    const db = await getD1();
    if (!db) {
      logger.warn('[dashboard] D1 unavailable when fetching revenue data');
      return { ok: false, error: 'Failed to load revenue data' };
    }

    const sinceMs = Date.now() - getTimeframeWindowMs(timeframe);

    const result = await db
      .prepare(
        `SELECT
          strftime('%Y-%m-%d', CAST(co.created_at / 1000 AS INTEGER), 'unixepoch') AS period,
          COALESCE(SUM(co.amount_cents), 0) AS revenue_cents
        FROM commerce_orders co
        WHERE co.workspace_id = ?1
          AND co.status IN ('paid', 'fulfilled')
          AND co.created_at >= ?2
        GROUP BY period
        ORDER BY period ASC`
      )
      .bind(workspaceId, sinceMs)
      .all<DailyRevenueRow>();

    const rows = result.results ?? [];
    if (rows.length === 0) {
      return { ok: true, data: [] };
    }

    const maxRevenue = Math.max(
      ...rows.map((row) => (row.revenue_cents || 0) / 100),
      1
    );

    const points: RevenueDataPoint[] = rows.map((row) => {
      const revenue = (row.revenue_cents || 0) / 100;
      return {
        label: row.period,
        period: row.period,
        revenue,
        percentage: Math.round((revenue / maxRevenue) * 100),
      };
    });

    return { ok: true, data: points };
  } catch (error) {
    logger.warn('[dashboard] Could not fetch revenue data', toError(error));
    return { ok: false, error: 'Failed to load revenue data' };
  }
}
