/**
 * Video generation polling loop for generate-campaign Inngest function
 * @module inngest/functions/generate-campaign-video-poller
 */

import { checkVideoGenerationStatus } from '@/seed/ai/video-generator'
import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import { CampaignStatus, type Tier } from '@/seed/types'

function isTransientError(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  const msg = err.message.toLowerCase()
  return msg.includes('network') || msg.includes('503') || msg.includes('timeout') || msg.includes('econnreset')
}

type PollStatus = Awaited<ReturnType<typeof checkVideoGenerationStatus>>

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function fetchStatusWithTransientRetry(
  videoJobId: string,
  tier: Tier,
  campaignId: string,
  attempt: number,
  pollIntervalMs: number,
): Promise<{ ok: true; status: PollStatus } | { ok: false; retryable: boolean; error: unknown }> {
  try {
    return { ok: true, status: await checkVideoGenerationStatus(videoJobId, tier) }
  } catch (err) {
    if (!isTransientError(err)) {
      return { ok: false, retryable: false, error: err }
    }
    logger.warn(`[poll-video-status] Transient error on attempt ${attempt}, retrying once`, { campaignId })
    await delay(pollIntervalMs)
    try {
      return { ok: true, status: await checkVideoGenerationStatus(videoJobId, tier) }
    } catch (retryErr) {
      logger.error(`[poll-video-status] Retry also failed`, retryErr instanceof Error ? retryErr : undefined, { campaignId })
      await delay(pollIntervalMs)
      return { ok: false, retryable: true, error: retryErr }
    }
  }
}

export async function pollVideoStatus(
  videoJobId: string,
  tier: Tier,
  campaignId: string,
  callbacks: {
    onUpdate: (status: CampaignStatus, progress: number, data?: Record<string, unknown>) => Promise<void>
    onNotify: (msg: string) => Promise<void>
    topic: string
  }
): Promise<{ video_url: string; thumbnail_url: string }> {
  const { onUpdate, onNotify, topic } = callbacks
  const maxAttempts = 120
  const pollIntervalMs = 5000

  for (let attempts = 0; attempts < maxAttempts; attempts++) {
    const polled = await fetchStatusWithTransientRetry(videoJobId, tier, campaignId, attempts, pollIntervalMs)
    if (!polled.ok) {
      if (polled.retryable) continue
      const errMsg = getErrorMessage(polled.error)
      logger.error(`[poll-video-status] Permanent error`, polled.error instanceof Error ? polled.error : undefined, { campaignId })
      await onUpdate('failed', 70, { error_message: errMsg })
      await onNotify(`❌ **Sophia AI**: Video generation failed for "${topic}". Error: ${errMsg}`)
      throw new Error(errMsg)
    }

    const { status } = polled
    if (status.status === 'completed' && status.output) return status.output
    if (status.status === 'failed') {
      const errMsg = status.error || 'Video generation failed'
      logger.error(`[poll-video-status] HeyGen reported failure`, { campaignId, error: errMsg })
      await onUpdate('failed', 70, { error_message: errMsg })
      await onNotify(`❌ **Sophia AI**: Video generation failed for "${topic}". Error: ${errMsg}`)
      throw new Error(errMsg)
    }

    await delay(pollIntervalMs)
  }

  logger.warn(`[poll-video-status] Timed out after ${maxAttempts} attempts`, { campaignId })
  await onUpdate('video_timeout' as CampaignStatus, 70, { error_message: 'Video generation timed out after 10 minutes' })
  await onNotify(`⏱️ **Sophia AI**: Video generation for "${topic}" timed out. Please retry or contact support.`)
  throw new Error('Video generation timed out after 10 minutes')
}
