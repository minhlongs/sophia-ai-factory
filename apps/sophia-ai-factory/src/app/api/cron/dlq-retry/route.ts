/**
 * POST /api/cron/dlq-retry
 *
 * DLQ retry cron: re-processes stale DLQ entries after manual/automated trigger.
 * Auth via CRON_SECRET (Bearer, x-cron-secret header, or ?token= query param).
 *
 * Batch size limited to BATCH_SIZE to keep request under Worker timeout.
 * Each entry is checked for max retries (MAX_RETRIES) — exhausted entries are
 * resolved as dead (resolved=1, resolved_at set).
 *
 * @module app/api/cron/dlq-retry
 */

import { NextRequest, NextResponse } from 'next/server'
import { verifyCronAuth } from '@/seed/security/cron-auth'
import { logger } from '@/seed/utils/logger-utility'
import { getDb } from '@/land/billing/nowpayments-ipn-db'
import { processNowPaymentsIpn } from '@/land/billing/nowpayments-ipn-handlers'
import { getStaleDlqEntries, resolveDlqEntry, type D1LikeClient } from '@/land/billing/nowpayments-ipn-dead-letter'

export const dynamic = 'force-dynamic'

const BATCH_SIZE = 10
const MAX_RETRIES = 3
const STALE_HOURS = 1 // entries older than 1 hour are "stale"

export async function GET(request: NextRequest): Promise<NextResponse> {
  return handler(request)
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  return handler(request)
}

async function processStaleDlqEntry(
  db: D1LikeClient,
  entry: { event_id: string; retry_count: number; payload: unknown },
): Promise<'retried' | 'skipped' | 'dead' | 'noop'> {
  if (entry.retry_count >= MAX_RETRIES) {
    try {
      await resolveDlqEntry(db, entry.event_id)
      logger.warn('[DLQ Retry] Entry exhausted — marked resolved', {
        event_id: entry.event_id,
        retry_count: entry.retry_count,
      })
      return 'dead'
    } catch (e) {
      logger.error('[DLQ Retry] Failed to resolve exhausted entry', {
        event_id: entry.event_id,
        error: String(e),
      })
      return 'noop'
    }
  }

  try {
    const payload = typeof entry.payload === 'string'
      ? JSON.parse(entry.payload)
      : entry.payload
    const result = await processNowPaymentsIpn(payload)
    if (result.success) {
      logger.info('[DLQ Retry] Entry reprocessed successfully', {
        event_id: entry.event_id,
        result: result.message,
      })
      return 'retried'
    }
    logger.warn('[DLQ Retry] Entry reprocessed but returned failure', {
      event_id: entry.event_id,
      reason: result.message,
    })
    return 'skipped'
  } catch (e) {
    logger.error('[DLQ Retry] Reprocess failed', {
      event_id: entry.event_id,
      error: String(e),
    })
    return 'skipped'
  }
}

async function handler(request: NextRequest): Promise<NextResponse> {
  const authError = verifyCronAuth(request)
  if (authError) return authError

  const db = getDb() as unknown as D1LikeClient

  try {
    const staleEntries = await getStaleDlqEntries(db, STALE_HOURS, BATCH_SIZE)
    if (staleEntries.length === 0) {
      logger.debug('[DLQ Retry] No stale entries found')
      return NextResponse.json({ ok: true, retried: 0, skipped: 0, dead: 0 })
    }

    const counts = { retried: 0, skipped: 0, dead: 0 }
    for (const entry of staleEntries) {
      const outcome = await processStaleDlqEntry(db, entry)
      if (outcome !== 'noop') counts[outcome]++
    }

    return NextResponse.json({ ok: true, ...counts, total: staleEntries.length })
  } catch (err) {
    logger.error('[DLQ Retry] Cron failed', { error: String(err) })
    return NextResponse.json({ ok: false, reason: 'DLQ retry cron error' }, { status: 500 })
  }
}
