/**
 * Email + Telegram delivery helpers for weekly digest
 * Uses Cloudflare Email Service (native [[send_email]] binding).
 * @module api/cron/weekly-signals-digest/weekly-digest-delivery
 */

import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker'
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind'
import { getD1Sync } from '@/seed/db/client'
import { isCloudflareEmailConfigured, sendCloudflareEmail } from '@/seed/email/cloudflare-email-client'

const SERVICE_NAME_EMAIL = 'cloudflare-email-digest'
const SERVICE_NAME_TELEGRAM = 'telegram-bot'

export async function sendEmail(summary: string): Promise<void> {
  const founderEmail = process.env.FOUNDER_EMAIL
  const configured = await isCloudflareEmailConfigured()
  if (!configured || !founderEmail) {
    logger.warn('[digest] Cloudflare Email Service or FOUNDER_EMAIL not configured — skipping email')
    return
  }

  if (!shouldAllowRequest(SERVICE_NAME_EMAIL)) {
    throw new Error(`[${SERVICE_NAME_EMAIL}] Circuit breaker open`)
  }

  const weekStr = new Date().toISOString().slice(0, 10)
  try {
    const res = await sendCloudflareEmail({
      from: 'Sophia Digest <digest@sophia-ai-factory.agencyos-openclaw.workers.dev>',
      to: [founderEmail],
      subject: `[Sophia] Weekly Signals Digest — ${weekStr} / Báo Cáo Tín Hiệu Tuần`,
      text: summary,
    })
    if (!res.success) {
      recordFailure(SERVICE_NAME_EMAIL, FailureKind.SERVER_ERROR)
      logger.warn('[digest] Cloudflare Email send failed', { error: res.error })
      return
    }
    recordSuccess(SERVICE_NAME_EMAIL)
  } catch (err) {
    if (err instanceof Error && err.message.includes('Circuit breaker open')) throw err
    const kind = classifyError(err)
    recordFailure(SERVICE_NAME_EMAIL, kind)
    logger.warn('[digest] Cloudflare Email failed', { error: getErrorMessage(err) })
  }
}

export async function sendTelegram(summary: string): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatId = process.env.TELEGRAM_FOUNDER_CHAT_ID
  if (!botToken || !chatId) return

  if (!shouldAllowRequest(SERVICE_NAME_TELEGRAM)) {
    throw new Error(`[${SERVICE_NAME_TELEGRAM}] Circuit breaker open`)
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: `📊 *Weekly Signals Digest*\n\n${summary.slice(0, 3800)}`, parse_mode: 'Markdown' }),
    })
    if (!res.ok) {
      const kind = classifyHttpStatus(res.status)
      recordFailure(SERVICE_NAME_TELEGRAM, kind)
    } else {
      recordSuccess(SERVICE_NAME_TELEGRAM)
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Circuit breaker open')) throw err
    const kind = classifyError(err)
    recordFailure(SERVICE_NAME_TELEGRAM, kind)
    logger.warn('[digest] Telegram send failed', { error: getErrorMessage(err) })
  }
}

export function getD1(): D1Database | null {
  try {
    return getD1Sync()
  } catch {
    return null
  }
}
