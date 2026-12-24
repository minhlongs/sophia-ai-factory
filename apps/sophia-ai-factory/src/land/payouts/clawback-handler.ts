/**
 * Clawback Handler — negative-adjustment ledger row pattern
 *
 * Inserts a NEW row with commission_cents = -original.commission_cents.
 * Never silently drops; always succeeds in writing the negative row.
 * Net payout = SUM(positive rows) + SUM(clawback rows) where clawback has negative cents.
 *
 * @module payouts/clawback-handler
 */

import { getD1 } from '@/seed/db/client'
import { logger } from '@/seed/utils/logger-utility'

export type ClawbackResult =
  | { success: true; previousStatus: string; clawbackRowId: string }
  | { success: false; reason: string }

export interface ClawbackOptions {
  /** Optional tenant scope: when provided, cross-tenant clawbacks fail closed. */
  tenantId?: string
  /** Statutory clawback window in days (default: 14). Set to 0 to disable window check. */
  enforceWindowDays?: number
  /** Deterministic current epoch timestamp in seconds (for testing). */
  nowSeconds?: number
}

const DEFAULT_CLAWBACK_WINDOW_DAYS = 14
const SECONDS_PER_DAY = 86_400

interface OriginalLedgerRow {
  id: string
  status: string
  tenant_id: string
  affiliate_id: string
  offer_id: string
  commission_cents: number
  withheld_cents: number
  created_at?: number | null
}

function normalizeEpochSeconds(ts: number): number {
  return ts > 1_000_000_000_000 ? Math.floor(ts / 1000) : Math.floor(ts)
}

/**
 * Handle refund/clawback for a conversion event.
 *
 * For already-paid rows: inserts a negative-adjustment 'clawback' status row.
 * For pending/payable rows: inserts a negative row (net zeroes out before payout).
 * Enforces the 14-day clawback window when `created_at` is present on the ledger row,
 * tenant isolation when `options.tenantId` is provided, and atomic idempotency.
 * Never throws: returns `{ success: false, reason }` on any failure.
 */
export async function handleClawback(
  conversionEventId: string,
  reason: string,
  options?: ClawbackOptions,
): Promise<ClawbackResult> {
  try {
    const _db = await getD1()
    if (!_db) {
      return { success: false, reason: 'D1 database binding not available' }
    }
    const db = _db
    const now = options?.nowSeconds ?? Math.floor(Date.now() / 1000)
    const scopedTenantId = options?.tenantId?.trim() || null

    const original = scopedTenantId
      ? await db
          .prepare(
            `SELECT id, status, tenant_id, affiliate_id, offer_id,
                    commission_cents, withheld_cents, created_at
             FROM commission_ledger
             WHERE conversion_event_id = ? AND tenant_id = ?
               AND (parent_conversion_id IS NULL OR parent_conversion_id = '')
             ORDER BY created_at ASC
             LIMIT 1`,
          )
          .bind(conversionEventId, scopedTenantId)
          .first<OriginalLedgerRow>()
      : await db
          .prepare(
            `SELECT id, status, tenant_id, affiliate_id, offer_id,
                    commission_cents, withheld_cents, created_at
             FROM commission_ledger
             WHERE conversion_event_id = ? AND (parent_conversion_id IS NULL OR parent_conversion_id = '')
             ORDER BY created_at ASC
             LIMIT 1`,
          )
          .bind(conversionEventId)
          .first<OriginalLedgerRow>()

    if (!original) {
      return { success: false, reason: 'Ledger row not found for conversion_event_id' }
    }

    // Check if clawback row already exists BEFORE window check (preserves late replay idempotency).
    const existing = await db
      .prepare(
        `SELECT id FROM commission_ledger
         WHERE parent_conversion_id = ? AND status = 'clawback'`,
      )
      .bind(original.id)
      .first<{ id: string }>()

    if (existing) {
      return { success: true, previousStatus: original.status, clawbackRowId: existing.id }
    }

    // Enforce 14-day clawback window when created_at is recorded on the ledger row
    const windowDays = options?.enforceWindowDays ?? DEFAULT_CLAWBACK_WINDOW_DAYS
    if (
      windowDays > 0 &&
      typeof original.created_at === 'number' &&
      Number.isFinite(original.created_at)
    ) {
      const createdAtSec = normalizeEpochSeconds(original.created_at)
      const ageSeconds = now - createdAtSec
      if (ageSeconds > windowDays * SECONDS_PER_DAY) {
        return {
          success: false,
          reason: `Clawback window expired (exceeds ${windowDays} days)`,
        }
      }
    }

    // Deterministic clawback ID + atomic INSERT OR IGNORE to prevent concurrent duplicate rows.
    const clawbackId = `clbk_${original.id}`

    const insertRes = await db
      .prepare(
        `INSERT OR IGNORE INTO commission_ledger
         (id, tenant_id, affiliate_id, conversion_event_id, offer_id,
          gross_cents, commission_pct, commission_cents, withheld_cents,
          parent_conversion_id, status, payable_at, clawback_reason,
          created_at, updated_at)
         VALUES (?,?,?,?,?,0,0,?,0,?,'clawback',?,?,?,?)`,
      )
      .bind(
        clawbackId,
        original.tenant_id,
        original.affiliate_id,
        `${conversionEventId}_clawback`,
        original.offer_id,
        -original.commission_cents,  // negative to zero out net
        original.id,                 // parent_conversion_id
        now,                         // immediately payable (or subtracted from next batch)
        reason,
        now,
        now,
      )
      .run()

    if ((insertRes.meta?.changes ?? 0) === 0) {
      const raced = await db
        .prepare(
          `SELECT id FROM commission_ledger
           WHERE parent_conversion_id = ? AND status = 'clawback' LIMIT 1`,
        )
        .bind(original.id)
        .first<{ id: string }>()
      return {
        success: true,
        previousStatus: original.status,
        clawbackRowId: raced?.id ?? clawbackId,
      }
    }

    // If tenant net goes negative after clawback, warn ops.
    const netRow = await db
      .prepare(
        `SELECT SUM(commission_cents - withheld_cents) AS net_cents
         FROM commission_ledger
         WHERE tenant_id = ? AND affiliate_id = ? AND status IN ('payable','clawback')`,
      )
      .bind(original.tenant_id, original.affiliate_id)
      .first<{ net_cents: number | null }>()

    const netCents = netRow?.net_cents ?? 0
    if (netCents < 0) {
      logger.warn('[Clawback] Affiliate net balance went negative after clawback', {
        affiliateId: original.affiliate_id,
        tenantId: original.tenant_id,
        netCents,
        clawbackId,
      })
    }

    return { success: true, previousStatus: original.status, clawbackRowId: clawbackId }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    logger.error('[Clawback] Failed to process clawback', { conversionEventId, error: msg })
    return { success: false, reason: msg }
  }
}
