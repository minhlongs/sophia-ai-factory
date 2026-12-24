/**
 * Shared Campaign ROI, Canonical Clicks & Bounded Pending-Trial Metrics
 *
 * Single source of truth for War-Room Scaler, Hook Vault, Stop-Loss, and
 * Capital Ladder so all readers agree on:
 *  1. Signed net revenue (`SUM(revenue_cents)`, where clawbacks are negative rows).
 *  2. Canonical click counts (`tracking_clicks` primary whenever `tracking_links`
 *     or `source_campaign_id` exists; `affiliate_clicks` legacy fallback ONLY).
 *  3. 21-day bounded window for `status = 'pending'` SaaS trials (14d trial + 7d grace).
 *
 * Layer: tree/roi (reusable domain helper — imports seed/ only)
 * @module tree/roi/campaign-roi-metrics
 */

import type { D1Database } from '@/seed/db/client';

/** 14-day SaaS free trial + 7-day payment clearing grace window. */
export const PENDING_TRIAL_WINDOW_SECONDS = 21 * 86_400;

const D1_BIND_CHUNK_SIZE = 50;
const EPOCH_MS_THRESHOLD = 100_000_000_000;

export interface CanonicalClickQueryOptions {
  readonly cutoffMs?: number;
  readonly legacyUserIds?: readonly string[];
  readonly onLookupError?: (source: 'tracking_clicks' | 'affiliate_clicks', err: unknown) => void;
}

export interface SignedCampaignRoiTotals {
  readonly netRevenueCents: number;
  readonly totalCostCents: number;
  readonly newCustomerConversions: number;
}

interface EntityCountRow {
  readonly entity_id?: string | null;
  readonly count_value?: number | null;
}

interface EntityIdRow {
  readonly entity_id?: string | null;
}

interface SignedRoiRow {
  readonly net_revenue_cents?: number | null;
  readonly total_cost_cents?: number | null;
  readonly new_customer_conversions?: number | null;
}

export function getPendingTrialCutoffEpochSec(nowEpochSec?: number): number {
  const baseSec =
    typeof nowEpochSec === 'number' && Number.isFinite(nowEpochSec)
      ? Math.floor(nowEpochSec)
      : Math.floor(Date.now() / 1000);
  return Math.max(0, baseSec - PENDING_TRIAL_WINDOW_SECONDS);
}

function toSqliteTimestamp(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

function normalizePositiveCount(value: number | null | undefined): number {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.trunc(numeric);
}

function normalizeSignedInt(value: number | null | undefined): number {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric)) return 0;
  const truncated = Math.trunc(numeric);
  return Object.is(truncated, -0) ? 0 : truncated;
}

async function queryTrackingLinksPresenceChunk(
  db: D1Database,
  tenantId: string,
  chunk: readonly string[],
  canonicalCampaigns: Set<string>,
): Promise<void> {
  const placeholders = chunk.map(() => '?').join(', ');
  try {
    const res = await db
      .prepare(
        `SELECT DISTINCT campaign_id AS entity_id
         FROM tracking_links
         WHERE tenant_id = ? AND campaign_id IN (${placeholders})`,
      )
      .bind(tenantId, ...chunk)
      .all<EntityIdRow>();
    for (const row of res.results ?? []) {
      if (typeof row.entity_id === 'string' && row.entity_id.length > 0) {
        canonicalCampaigns.add(row.entity_id);
      }
    }
  } catch {
    // tracking_links absence is reported by the tracking_clicks query below
  }
}

async function queryTrackingClicksChunk(
  db: D1Database,
  tenantId: string,
  chunk: readonly string[],
  isoCutoff: string | undefined,
  counts: Map<string, number>,
  canonicalCampaigns: Set<string>,
  onLookupError?: CanonicalClickQueryOptions['onLookupError'],
): Promise<void> {
  const placeholders = chunk.map(() => '?').join(', ');
  const timeClause = isoCutoff ? ' AND tc.ts >= ?' : '';
  const bindArgs = isoCutoff ? [tenantId, ...chunk, isoCutoff] : [tenantId, ...chunk];

  try {
    let res: { results?: EntityCountRow[] };
    try {
      res = await db
        .prepare(
          `SELECT COALESCE(tc.source_campaign_id, tl.campaign_id) AS entity_id, COUNT(*) AS count_value
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND COALESCE(tc.source_campaign_id, tl.campaign_id) IN (${placeholders})${timeClause}
           GROUP BY COALESCE(tc.source_campaign_id, tl.campaign_id)`,
        )
        .bind(...bindArgs)
        .all<EntityCountRow>();
    } catch {
      res = await db
        .prepare(
          `SELECT tl.campaign_id AS entity_id, COUNT(*) AS count_value
           FROM tracking_clicks tc
           INNER JOIN tracking_links tl ON tl.id = tc.link_id
           WHERE tl.tenant_id = ? AND tl.campaign_id IN (${placeholders})${timeClause}
           GROUP BY tl.campaign_id`,
        )
        .bind(...bindArgs)
        .all<EntityCountRow>();
    }
    for (const row of res.results ?? []) {
      if (typeof row.entity_id === 'string' && row.entity_id.length > 0) {
        counts.set(row.entity_id, normalizePositiveCount(row.count_value));
        canonicalCampaigns.add(row.entity_id);
      }
    }
  } catch (err: unknown) {
    onLookupError?.('tracking_clicks', err);
  }
}

async function queryLegacyAffiliateClicksChunk(
  db: D1Database,
  tenantId: string,
  legacyIds: readonly string[],
  sqliteCutoff: string | undefined,
  legacyUserIds: readonly string[] | undefined,
  counts: Map<string, number>,
  onLookupError?: CanonicalClickQueryOptions['onLookupError'],
): Promise<void> {
  if (legacyIds.length === 0) return;

  const userIds = Array.from(
    new Set([tenantId, ...(legacyUserIds ?? [])].filter((id) => typeof id === 'string' && id.length > 0)),
  );
  if (userIds.length === 0) return;

  const userPlaceholders = userIds.map(() => '?').join(', ');
  const campaignPlaceholders = legacyIds.map(() => '?').join(', ');
  const timeClause = sqliteCutoff ? ' AND created_at >= ?' : '';
  const bindArgs = sqliteCutoff
    ? [...userIds, ...legacyIds, sqliteCutoff]
    : [...userIds, ...legacyIds];

  try {
    const res = await db
      .prepare(
        `SELECT campaign_id AS entity_id, COUNT(*) AS count_value
         FROM affiliate_clicks
         WHERE user_id IN (${userPlaceholders}) AND campaign_id IN (${campaignPlaceholders})${timeClause}
         GROUP BY campaign_id`,
      )
      .bind(...bindArgs)
      .all<EntityCountRow>();
    for (const row of res.results ?? []) {
      if (typeof row.entity_id === 'string' && row.entity_id.length > 0) {
        counts.set(row.entity_id, normalizePositiveCount(row.count_value));
      }
    }
  } catch (err: unknown) {
    onLookupError?.('affiliate_clicks', err);
  }
}

/**
 * Batch canonical click lookup across campaigns for a single tenant.
 * Uses `tracking_clicks` as the sole canonical source whenever the campaign has
 * rows in `tracking_links` (or `tracking_clicks.source_campaign_id`), falling
 * back to `affiliate_clicks` ONLY for legacy campaigns with no tracking links.
 */
export async function queryCanonicalCampaignClicksBatch(
  db: D1Database,
  tenantId: string,
  campaignIds: readonly string[],
  options?: CanonicalClickQueryOptions,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const uniqueIds = Array.from(new Set(campaignIds.filter((id) => id.length > 0)));
  if (!tenantId || uniqueIds.length === 0) return counts;

  const hasCutoff = typeof options?.cutoffMs === 'number' && Number.isFinite(options.cutoffMs);
  const isoCutoff = hasCutoff ? new Date(options.cutoffMs as number).toISOString() : undefined;
  const sqliteCutoff = hasCutoff ? toSqliteTimestamp(options.cutoffMs as number) : undefined;

  for (let i = 0; i < uniqueIds.length; i += D1_BIND_CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + D1_BIND_CHUNK_SIZE);
    const canonicalCampaigns = new Set<string>();

    await queryTrackingLinksPresenceChunk(db, tenantId, chunk, canonicalCampaigns);
    await queryTrackingClicksChunk(
      db,
      tenantId,
      chunk,
      isoCutoff,
      counts,
      canonicalCampaigns,
      options?.onLookupError,
    );

    const legacyIds = chunk.filter((id) => !canonicalCampaigns.has(id));
    await queryLegacyAffiliateClicksChunk(
      db,
      tenantId,
      legacyIds,
      sqliteCutoff,
      options?.legacyUserIds,
      counts,
      options?.onLookupError,
    );
  }

  return counts;
}

export async function queryCanonicalCampaignClicks(
  db: D1Database,
  tenantId: string,
  campaignId: string,
  options?: CanonicalClickQueryOptions,
): Promise<number> {
  if (!tenantId || !campaignId) return 0;
  const counts = await queryCanonicalCampaignClicksBatch(db, tenantId, [campaignId], options);
  return counts.get(campaignId) ?? 0;
}

/**
 * Queries signed lifetime ROI totals for a single campaign from `roi_records`.
 * Clawbacks are stored as negative `revenue_cents` rows by `recordROI()`, so
 * `SUM(revenue_cents)` directly yields clawback-adjusted net revenue.
 */
export async function querySignedCampaignRoiTotals(
  db: D1Database,
  tenantId: string,
  campaignId: string,
): Promise<SignedCampaignRoiTotals> {
  if (!tenantId || !campaignId) {
    return { netRevenueCents: 0, totalCostCents: 0, newCustomerConversions: 0 };
  }

  const row = await db
    .prepare(
      `SELECT
         COALESCE(SUM(revenue_cents), 0) AS net_revenue_cents,
         COALESCE(SUM(cost_cents), 0) AS total_cost_cents,
         COALESCE(SUM(CASE WHEN revenue_cents > 0 AND id NOT LIKE 'roi_renew_%' THEN 1 ELSE 0 END), 0) AS new_customer_conversions
       FROM roi_records
       WHERE workspace_id = ? AND entity_type = 'campaign' AND entity_id = ?`,
    )
    .bind(tenantId, campaignId)
    .first<SignedRoiRow>();

  return {
    netRevenueCents: normalizeSignedInt(row?.net_revenue_cents),
    totalCostCents: normalizePositiveCount(row?.total_cost_cents),
    newCustomerConversions: normalizePositiveCount(row?.new_customer_conversions),
  };
}

function accumulatePendingRows(
  rows: readonly EntityCountRow[] | undefined,
  counts: Map<string, number>,
): void {
  for (const row of rows ?? []) {
    if (typeof row.entity_id === 'string' && row.entity_id.length > 0) {
      const added = normalizePositiveCount(row.count_value);
      counts.set(row.entity_id, (counts.get(row.entity_id) ?? 0) + added);
    }
  }
}

async function queryConversionEventsPendingChunk(
  db: D1Database,
  tenantId: string,
  chunk: readonly string[],
  cutoffSec: number,
  cutoffMs: number,
  counts: Map<string, number>,
  onLookupError?: (source: 'conversion_events' | 'workspace_external_commissions', err: unknown) => void,
): Promise<void> {
  const placeholders = chunk.map(() => '?').join(', ');
  try {
    const res = await db
      .prepare(
        `SELECT campaign_id AS entity_id, COUNT(*) AS count_value
         FROM conversion_events
         WHERE tenant_id = ?
           AND status = 'pending'
           AND campaign_id IN (${placeholders})
           AND ((attributed_at >= ? AND attributed_at < ${EPOCH_MS_THRESHOLD}) OR attributed_at >= ?)
         GROUP BY campaign_id`,
      )
      .bind(tenantId, ...chunk, cutoffSec, cutoffMs)
      .all<EntityCountRow>();
    accumulatePendingRows(res.results, counts);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('attributed_at')) {
      try {
        const fallback = await db
          .prepare(
            `SELECT campaign_id AS entity_id, COUNT(*) AS count_value
             FROM conversion_events
             WHERE tenant_id = ? AND status = 'pending' AND campaign_id IN (${placeholders})
             GROUP BY campaign_id`,
          )
          .bind(tenantId, ...chunk)
          .all<EntityCountRow>();
        accumulatePendingRows(fallback.results, counts);
        return;
      } catch (fallbackErr: unknown) {
        onLookupError?.('conversion_events', fallbackErr);
        return;
      }
    }
    onLookupError?.('conversion_events', err);
  }
}

async function queryExternalCommissionsPendingChunk(
  db: D1Database,
  tenantId: string,
  chunk: readonly string[],
  cutoffSec: number,
  cutoffMs: number,
  counts: Map<string, number>,
  onLookupError?: (source: 'conversion_events' | 'workspace_external_commissions', err: unknown) => void,
): Promise<void> {
  const placeholders = chunk.map(() => '?').join(', ');
  try {
    const res = await db
      .prepare(
        `SELECT campaign_id AS entity_id, COUNT(*) AS count_value
         FROM workspace_external_commissions
         WHERE tenant_id = ?
           AND status = 'pending'
           AND campaign_id IN (${placeholders})
           AND ((occurred_at >= ? AND occurred_at < ${EPOCH_MS_THRESHOLD}) OR occurred_at >= ?)
         GROUP BY campaign_id`,
      )
      .bind(tenantId, ...chunk, cutoffSec, cutoffMs)
      .all<EntityCountRow>();
    accumulatePendingRows(res.results, counts);
  } catch (err: unknown) {
    onLookupError?.('workspace_external_commissions', err);
  }
}

/**
 * Counts `status = 'pending'` trials within the 21-day trial + grace window
 * across `conversion_events` and `workspace_external_commissions`.
 * Stale zombie pending rows older than 21 days are excluded.
 */
export async function queryBoundedPendingTrialsBatch(
  db: D1Database,
  tenantId: string,
  campaignIds: readonly string[],
  nowEpochSec?: number,
  onLookupError?: (source: 'conversion_events' | 'workspace_external_commissions', err: unknown) => void,
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const uniqueIds = Array.from(new Set(campaignIds.filter((id) => id.length > 0)));
  if (!tenantId || uniqueIds.length === 0) return counts;

  const cutoffSec = getPendingTrialCutoffEpochSec(nowEpochSec);
  const cutoffMs = cutoffSec * 1000;

  for (let i = 0; i < uniqueIds.length; i += D1_BIND_CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + D1_BIND_CHUNK_SIZE);
    await queryConversionEventsPendingChunk(db, tenantId, chunk, cutoffSec, cutoffMs, counts, onLookupError);
    await queryExternalCommissionsPendingChunk(db, tenantId, chunk, cutoffSec, cutoffMs, counts, onLookupError);
  }

  return counts;
}

export async function queryBoundedPendingTrialsCount(
  db: D1Database,
  tenantId: string,
  campaignId: string,
  nowEpochSec?: number,
): Promise<number> {
  if (!tenantId || !campaignId) return 0;
  const counts = await queryBoundedPendingTrialsBatch(db, tenantId, [campaignId], nowEpochSec);
  return counts.get(campaignId) ?? 0;
}
