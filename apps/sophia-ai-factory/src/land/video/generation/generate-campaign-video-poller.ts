/**
 * Video generation polling loop for generate-campaign Inngest function
 * @module inngest/functions/generate-campaign-video-poller
 */

import { checkVideoGenerationStatus } from '@/seed/ai/video-generator'
import { ServiceFactory } from '@/land/services/factory'
import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import { CampaignStatus, type Tier } from '@/seed/types'

function isTransientError(err: unknown): boolean {
  if (!(err instanceof Error)) return false
  const msg = err.message.toLowerCase()
  return msg.includes('network') || msg.includes('503') || msg.includes('timeout') || msg.includes('econnreset')
}

type PollStatus = Awaited<ReturnType<typeof checkVideoGenerationStatus>>
type VideoServiceGetter = Parameters<typeof checkVideoGenerationStatus>[3]
export type CampaignSleepFn = (label: string, ms: number) => Promise<void>
export type CampaignRunStepFn = <T>(label: string, fn: () => Promise<T>) => Promise<T>

function defaultDelay(_label: string, ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

async function defaultRunStep<T>(_label: string, fn: () => Promise<T>): Promise<T> {
  return fn()
}

async function fetchStatusWithTransientRetry(
  videoJobId: string,
  tier: Tier,
  campaignId: string,
  attempt: number,
  pollIntervalMs: number,
  userId: string | undefined,
  getVideoService: NonNullable<VideoServiceGetter>,
  sleep: CampaignSleepFn,
  runStep: CampaignRunStepFn,
): Promise<{ ok: true; status: PollStatus } | { ok: false; retryable: boolean; error: unknown }> {
  try {
    const status = await runStep(`poll-video-check-${attempt}`, () =>
      checkVideoGenerationStatus(videoJobId, tier, userId, getVideoService),
    )
    return { ok: true, status }
  } catch (err) {
    if (!isTransientError(err)) {
      return { ok: false, retryable: false, error: err }
    }
    logger.warn(`[poll-video-status] Transient error on attempt ${attempt}, retrying once`, { campaignId })
    await sleep(`poll-video-retry-wait-${attempt}`, pollIntervalMs)
    try {
      const status = await runStep(`poll-video-retry-${attempt}`, () =>
        checkVideoGenerationStatus(videoJobId, tier, userId, getVideoService),
      )
      return { ok: true, status }
    } catch (retryErr) {
      logger.error(`[poll-video-status] Retry also failed`, retryErr instanceof Error ? retryErr : undefined, { campaignId })
      await sleep(`poll-video-retry-cooldown-${attempt}`, pollIntervalMs)
      return { ok: false, retryable: true, error: retryErr }
    }
  }
}

export interface PollVideoStatusCallbacks {
  onUpdate: (status: CampaignStatus, progress: number, data?: Record<string, unknown>) => Promise<void>
  onNotify: (msg: string) => Promise<void>
  topic: string
  /** Customer user ID for strict BYOK video service resolution (F07). */
  userId?: string
  /** Optional video service factory override (defaults to ServiceFactory.getVideoService). */
  getVideoService?: VideoServiceGetter
  /** Optional durable sleep (Inngest step.sleep) — replaces setTimeout inside Inngest. */
  sleep?: CampaignSleepFn
  /** Optional durable step runner (Inngest step.run) for each poll attempt. */
  runStep?: CampaignRunStepFn
}

export async function pollVideoStatus(
  videoJobId: string,
  tier: Tier,
  campaignId: string,
  callbacks: PollVideoStatusCallbacks,
): Promise<{ video_url: string; thumbnail_url: string }> {
  const {
    onUpdate,
    onNotify,
    topic,
    userId,
    getVideoService = (uid?: string) => ServiceFactory.getVideoService(uid),
    sleep = defaultDelay,
    runStep = defaultRunStep,
  } = callbacks
  const maxAttempts = 120
  const pollIntervalMs = 5000

  for (let attempts = 0; attempts < maxAttempts; attempts++) {
    const polled = await fetchStatusWithTransientRetry(
      videoJobId,
      tier,
      campaignId,
      attempts,
      pollIntervalMs,
      userId,
      getVideoService,
      sleep,
      runStep,
    )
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

    await sleep(`poll-video-wait-${attempts}`, pollIntervalMs)
  }

  logger.warn(`[poll-video-status] Timed out after ${maxAttempts} attempts`, { campaignId })
  await onUpdate('video_timeout' as CampaignStatus, 70, { error_message: 'Video generation timed out after 10 minutes' })
  await onNotify(`⏱️ **Sophia AI**: Video generation for "${topic}" timed out. Please retry or contact support.`)
  throw new Error('Video generation timed out after 10 minutes')
}
