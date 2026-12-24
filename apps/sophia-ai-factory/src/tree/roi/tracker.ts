/**
 * ROI Tracker — Phase 4: Creative Learning Loop
 *
 * Computes revenue / generation-cost ratio per content unit (mission or asset).
 * Layer: tree (domain-specific reusable)
 */

import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { PerformanceError } from '@/tree/performance/errors';

export { getWorkspaceROI, getTopROIChannels } from './roi-queries';

export interface ROIRecord {
  id?: string;
  workspaceId: string;
  entityType: 'mission' | 'asset' | 'campaign';
  entityId: string;
  revenueCents: number;
  costCents: number;
  roi: number; // (revenue - cost) / cost * 100, or 100 / -100 / 0 if cost=0
  channel?: string;
  recordedAt: number;
}

export interface ROIRecordInput extends Omit<ROIRecord, 'roi' | 'id'> {
  clawbackCents?: number;
  /** Optional deterministic idempotency key; prevents duplicate rows on retry via INSERT OR IGNORE. */
  idempotencyKey?: string;
}

export interface ROIAggregate {
  workspaceId: string;
  channel?: string;
  totalRevenueCents: number;
  totalCostCents: number;
  roi: number;
  unitCount: number;
  avgRevenuePerUnit: number;
  avgCostPerUnit: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function sanitizeIdempotencyKey(key: string): string {
  return key.trim().replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 120);
}

/**
 * Coerce a numeric cent value to a finite integer.
 * Non-finite inputs (NaN, Infinity, -Infinity) fail closed to 0.
 */
export function sanitizeCents(value: number, allowNegative = false): number {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value);
  if (!allowNegative && rounded < 0) return 0;
  return normalizeZero(rounded);
}

/**
 * Deterministic ROI percentage from integer cents.
 * Guards against division-by-zero, negative cost, and NaN/Infinity leakage.
 */
export function computeRoiPercent(revenueCents: number, costCents: number): number {
  const safeRevenue = sanitizeCents(revenueCents, true);
  const safeCost = sanitizeCents(costCents, false);

  if (safeCost > 0) {
    const raw = ((safeRevenue - safeCost) / safeCost) * 100;
    if (!Number.isFinite(raw)) return 0;
    return normalizeZero(Math.round(raw * 100) / 100);
  }

  if (safeRevenue > 0) return 100;
  if (safeRevenue < 0) return -100;
  return 0;
}

export async function recordROI(record: ROIRecordInput): Promise<ROIRecord> {
  const workspaceId = record.workspaceId.trim();
  const entityId = record.entityId.trim();
  if (!workspaceId || !entityId) {
    throw new PerformanceError('INSERT_FAILED', 'workspaceId and entityId are required');
  }

  const db = await getD1();
  if (!db) throw new PerformanceError('D1_UNAVAILABLE', 'D1 not available');

  const grossRevenueCents = sanitizeCents(record.revenueCents, true);
  const clawbackCents = sanitizeCents(record.clawbackCents ?? 0, false);
  const netRevenueCents = normalizeZero(grossRevenueCents - clawbackCents);
  const safeCostCents = sanitizeCents(record.costCents, false);
  const safeRecordedAt =
    Number.isFinite(record.recordedAt) && record.recordedAt > 0
      ? Math.trunc(record.recordedAt)
      : Date.now();
  const channel = record.channel?.trim() || undefined;

  const roi = computeRoiPercent(netRevenueCents, safeCostCents);

  const normalizedKey = record.idempotencyKey ? sanitizeIdempotencyKey(record.idempotencyKey) : '';
  const id = normalizedKey ? `roi_${normalizedKey}` : `roi_${crypto.randomUUID()}`;
  const insertVerb = normalizedKey ? 'INSERT OR IGNORE INTO' : 'INSERT INTO';

  const roiRecord: ROIRecord = {
    id,
    workspaceId,
    entityType: record.entityType,
    entityId,
    revenueCents: netRevenueCents,
    costCents: safeCostCents,
    roi,
    channel,
    recordedAt: safeRecordedAt,
  };

  await db
    .prepare(
      `${insertVerb} roi_records (id, workspace_id, entity_type, entity_id, revenue_cents, cost_cents, roi, channel, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      workspaceId,
      record.entityType,
      entityId,
      netRevenueCents,
      safeCostCents,
      roi,
      channel ?? null,
      safeRecordedAt,
    )
    .run();

  logger.info('[roi-tracker] recorded', { workspaceId, entityId, roi });
  return roiRecord;
}
