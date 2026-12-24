/**
 * HeyGen Webhook Handler
 * Layer: land/webhooks/heygen
 */

import { NextRequest, NextResponse } from 'next/server'
import { logger } from '@/seed/utils/logger-utility'
import { createServerClient } from '@/seed/db/client'
import { verifyWebhook } from '@/land/webhooks/signature'
import { resolveHeyGenWebhookSecret } from '@/land/webhooks/heygen-webhook-secret-resolver'
import { checkWebhookRateLimit } from '@/seed/security/webhook-rate-limiter'
import { resolveVideoId, type HeyGenWebhookPayload } from './types'
import { processHeyGenPayload } from './event-processor'

async function checkTerminalWebhookDedup(heygenJobId: string): Promise<NextResponse | null> {
  const fiveMinAgoIso = new Date(Date.now() - 300_000).toISOString()
  try {
    const db = createServerClient()
    const { data: recent, error: dedupError } = (await db
      .from('videos')
      .select('id, status, updated_at')
      .eq('heygen_job_id', heygenJobId)
      .in('status', ['completed', 'failed', 'failed_permanent'])
      .gte('updated_at', fiveMinAgoIso)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()) as {
      data: { id: string; status: string; updated_at: string } | null
      error?: unknown
    }

    if (dedupError) {
      logger.error('[heygen-webhook] Dedup query returned error — failing closed', undefined, {
        heygenJobId,
        error: String(dedupError),
      })
      return NextResponse.json({ error: 'dedup_unavailable' }, { status: 503 })
    }

    if (recent) {
      logger.info('[heygen-webhook] Dedup — terminal event already processed', {
        heygenJobId,
        status: recent.status,
        lastUpdated: recent.updated_at,
      })
      return NextResponse.json({ ok: true, deduped: true })
    }
    return null
  } catch (err) {
    logger.error(
      '[heygen-webhook] Dedup check threw — failing closed',
      err instanceof Error ? err : undefined,
      { heygenJobId },
    )
    return NextResponse.json({ error: 'dedup_unavailable' }, { status: 503 })
  }
}

export async function handleHeyGenWebhook(req: NextRequest): Promise<NextResponse> {
  const rawBody = await req.text()

  let payload: HeyGenWebhookPayload
  try {
    payload = JSON.parse(rawBody) as HeyGenWebhookPayload
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const heygenJobId = resolveVideoId(payload)
  const rateLimitKey = `${clientIp}:${heygenJobId ?? 'no-job-id'}`

  if (!checkWebhookRateLimit(rateLimitKey)) {
    return NextResponse.json(
      { error: 'rate_limit_exceeded' },
      {
        status: 429,
        headers: { 'Retry-After': '60' },
      },
    )
  }

  const { secret, ownerUserId, isUserScoped } = await resolveHeyGenWebhookSecret(heygenJobId)

  if (isUserScoped && !ownerUserId) {
    logger.warn('[heygen-webhook] User-scoped secret but no owner resolved — refusing update', { heygenJobId })
    return NextResponse.json({ ok: true, ignored: 'no_owner' })
  }

  if (!secret) {
    logger.warn('[heygen-webhook] No webhook secret configured — cron-poll fallback active', {
      heygenJobId,
    })
    return NextResponse.json({ ok: true, mode: 'cron-poll-fallback' })
  }

  const sig =
    req.headers.get('signature') ??
    req.headers.get('x-heygen-signature') ??
    req.headers.get('heygen-signature') ??
    req.headers.get('x-signature') ??
    ''

  if (!sig) {
    return NextResponse.json({ error: 'missing_signature' }, { status: 401 })
  }

  const valid = await verifyWebhook(rawBody, sig, secret, { toleranceSec: 300, acceptLegacy: false })
  if (!valid) {
    logger.warn('[heygen-webhook] Invalid signature', { heygenJobId })
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 })
  }

  // F08 & F27: Dedup strictly on terminal statuses (so fast <5m completions from 'processing'
  // are never dropped), standardize on ISO updated_at, and fail closed (503) on DB dedup errors.
  if (heygenJobId) {
    const dedupResponse = await checkTerminalWebhookDedup(heygenJobId)
    if (dedupResponse) return dedupResponse
  }

  return processHeyGenPayload(payload, heygenJobId, ownerUserId)
}
