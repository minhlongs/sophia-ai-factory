/**
 * PerformanceEvent D1 query helpers.
 * Layer: tree (domain-specific reusable)
 *
 * @module tree/performance/performance-event-queries
 */

import { getD1 } from '@/seed/db/client';
import type { PerformanceEvent } from '@/seed/types/creative-domain';
import { PerformanceError } from './errors';
import {
  performanceRowToDomain as rowToDomain,
  type PerformanceEventRow,
} from './performance-event-mappers';

const DEFAULT_EVENTS_LIMIT = 500;
const MAX_EVENTS_LIMIT = 1000;
const MAX_EVENTS_OFFSET = 100_000;

export async function getPerformanceEvents(
  workspaceId: string,
  opts?: {
    projectId?: string;
    channel?: string;
    dateRange?: { from: number; to: number };
    limit?: number;
    offset?: number;
  },
): Promise<PerformanceEvent[]> {
  const trimmedWorkspaceId = workspaceId?.trim();
  if (!trimmedWorkspaceId) {
    throw new PerformanceError('INVALID_INPUT', 'workspaceId is required');
  }
  if (
    opts?.dateRange &&
    (!Number.isFinite(opts.dateRange.from) ||
      !Number.isFinite(opts.dateRange.to) ||
      opts.dateRange.from > opts.dateRange.to)
  ) {
    throw new PerformanceError('INVALID_INPUT', 'dateRange.from must be <= dateRange.to');
  }

  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const rawLimit = opts?.limit ?? DEFAULT_EVENTS_LIMIT;
  const rawOffset = opts?.offset ?? 0;
  const safeLimit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(MAX_EVENTS_LIMIT, Math.floor(rawLimit)))
    : DEFAULT_EVENTS_LIMIT;
  const safeOffset = Number.isFinite(rawOffset)
    ? Math.max(0, Math.min(MAX_EVENTS_OFFSET, Math.floor(rawOffset)))
    : 0;

  const conditions = ['workspace_id = ?1'];
  const params: unknown[] = [trimmedWorkspaceId];
  let idx = 2;

  if (opts?.projectId) {
    conditions.push(`project_id = ?${idx}`);
    params.push(opts.projectId);
    idx++;
  }
  if (opts?.channel) {
    conditions.push(`channel = ?${idx}`);
    params.push(opts.channel);
    idx++;
  }
  if (opts?.dateRange) {
    conditions.push(`recorded_at >= ?${idx}`);
    params.push(opts.dateRange.from);
    idx++;
    conditions.push(`recorded_at <= ?${idx}`);
    params.push(opts.dateRange.to);
    idx++;
  }

  const limitParam = `?${idx}`;
  params.push(safeLimit);
  idx++;
  const offsetParam = `?${idx}`;
  params.push(safeOffset);

  const where = conditions.join(' AND ');
  const result = await db
    .prepare(
      `SELECT * FROM performance_events WHERE ${where} ORDER BY recorded_at DESC LIMIT ${limitParam} OFFSET ${offsetParam}`,
    )
    .bind(...params)
    .all<PerformanceEventRow>();

  return (result.results ?? []).map(rowToDomain);
}
