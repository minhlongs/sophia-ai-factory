/**
 * Performance Event Aggregator for D1
 * Layer: tree (domain-specific reusable)
 *
 * @module tree/performance/scoring/event-aggregator
 */

import { getD1 } from '@/seed/db/client';
import { createLogger } from '@/seed/utils/logger-utility';
import { PerformanceError } from '../errors';
import type { PerformanceMetrics } from './types';
import {
  buildAssetMetrics,
  type PerformanceEventRow,
} from './asset-metrics-builder';

const logger = createLogger('tree/performance/event-aggregator');

export type { PerformanceEventRow };

const DEFAULT_AGGREGATION_LIMIT = 2000;
const MAX_AGGREGATION_LIMIT = 5000;

export interface AggregationOptions {
  assetId?: string;
  workspaceId: string;
  channel?: string;
  windowStart: number;
  windowEnd: number;
  /** Bounded row scan limit [1, 5000], default 2000. */
  limit?: number;
}

export async function aggregateMetricsFromEvents(
  opts: AggregationOptions,
): Promise<PerformanceMetrics[]> {
  const workspaceId = opts.workspaceId?.trim();
  if (!workspaceId) {
    throw new PerformanceError('INVALID_INPUT', 'workspaceId is required');
  }
  if (
    !Number.isFinite(opts.windowStart) ||
    !Number.isFinite(opts.windowEnd) ||
    opts.windowStart > opts.windowEnd
  ) {
    throw new PerformanceError('INVALID_INPUT', 'windowStart must be <= windowEnd');
  }

  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const rawLimit = opts.limit ?? DEFAULT_AGGREGATION_LIMIT;
  const safeLimit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_AGGREGATION_LIMIT, Math.floor(rawLimit)))
    : DEFAULT_AGGREGATION_LIMIT;

  const conditions = ['workspace_id = ?1', 'recorded_at >= ?2', 'recorded_at <= ?3'];
  const params: unknown[] = [workspaceId, opts.windowStart, opts.windowEnd];
  let idx = 4;

  if (opts.assetId) {
    conditions.push(`asset_id = ?${idx}`);
    params.push(opts.assetId);
    idx++;
  }
  if (opts.channel) {
    conditions.push(`channel = ?${idx}`);
    params.push(opts.channel);
    idx++;
  }

  const limitParam = `?${idx}`;
  params.push(safeLimit);

  const where = conditions.join(' AND ');

  const result = await db
    .prepare(
      `SELECT
         asset_id,
         channel,
         event_type,
         count,
         metrics_json,
         recorded_at
       FROM performance_events
       WHERE ${where}
       ORDER BY recorded_at DESC
       LIMIT ${limitParam}`,
    )
    .bind(...params)
    .all<PerformanceEventRow>();

  const rows = result.results ?? [];
  if (rows.length === 0) {
    return [];
  }
  if (rows.length === safeLimit) {
    logger.warn('PERFORMANCE_EVENTS_AGGREGATION_TRUNCATED', {
      workspaceId,
      limit: safeLimit,
    });
  }

  // Restore chronological ASC order after prioritizing the most recent rows
  const orderedRows = [...rows].reverse();
  const byAssetChannel = new Map<string, PerformanceEventRow[]>();

  for (const row of orderedRows) {
    const key = `${row.asset_id}|${row.channel ?? 'unknown'}`;
    if (!byAssetChannel.has(key)) byAssetChannel.set(key, []);
    byAssetChannel.get(key)!.push(row);
  }

  const metricsList: PerformanceMetrics[] = [];

  for (const [key, assetRows] of byAssetChannel) {
    metricsList.push(buildAssetMetrics(key, assetRows, workspaceId));
  }

  return metricsList;
}
