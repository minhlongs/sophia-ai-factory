/**
 * Send "One-Time Bundle Ready" email via Cloudflare Email Service.
 * Idempotent: checks billing_events before sending to avoid duplicates.
 *
 * @module land/billing/email/send-one-time-bundle-ready-email
 */

import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import { createServerClient } from '@/seed/db/client'
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client'
import {
  buildOneTimeBundleReadyEmail,
  type OneTimeBundleReadyContext,
} from './templates/one-time-bundle-ready'

const EMAIL_TYPE = 'one_time_bundle_ready'

/** Check if this email was already sent for this purchase. */
async function isAlreadySent(purchaseId: string): Promise<boolean> {
  const db = createServerClient()
  const { data } = await db
    .from('billing_events')
    .select('id')
    .eq('email_template', EMAIL_TYPE)
    .eq('user_id', purchaseId)
    .single()
  return data !== null
}

/**
 * Send bundle-ready email and log delivery.
 * Idempotent via billing_events check.
 */
export async function sendOneTimeBundleReadyEmail(
  ctx: OneTimeBundleReadyContext,
): Promise<{ success: boolean; emailId?: string; error?: string }> {
  // Idempotency guard — don't re-send for same purchase
  const alreadySent = await isAlreadySent(ctx.purchaseId)
  if (alreadySent) {
    logger.info('[OneTimeBundleEmail] Already sent for purchase, skipping', {
      purchaseId: ctx.purchaseId,
    })
    return { success: true }
  }

  const { subject, text, html } = buildOneTimeBundleReadyEmail(ctx)
  const configured = await isCloudflareEmailConfigured()

  try {
    let emailId: string | undefined
    if (!configured) {
      logger.info('[OneTimeBundleEmail] Cloudflare Email Service not configured — logged only', {
        to: ctx.userEmail,
        subject,
      })
    } else {
      const res = await sendCloudflareEmail({
        from: 'Sophia AI <billing@sophia-ai-factory.agencyos-openclaw.workers.dev>',
        to: ctx.userEmail,
        subject,
        text,
        html,
      })

      if (!res.success) {
        throw new Error(`Cloudflare Email error: ${res.error ?? 'Unknown error'}`)
      }

      emailId = res.messageId
      logger.info('[OneTimeBundleEmail] Sent', { to: ctx.userEmail, emailId })
    }

    // Log to billing_events (using purchaseId as user_id for idempotency key)
    const db = createServerClient()
    await db.from('billing_events').insert({
      user_id: ctx.purchaseId,
      license_nonce: ctx.purchaseId.slice(0, 16),
      event_type: EMAIL_TYPE,
      event_category: 'notification',
      event_data: { purchase_id: ctx.purchaseId, credits_remaining: ctx.creditsRemaining },
      email_sent: true,
      email_template: EMAIL_TYPE,
      email_recipient: ctx.userEmail,
      email_sent_at: new Date().toISOString(),
      processed: true,
      processed_at: new Date().toISOString(),
    })

    return { success: true, emailId }
  } catch (err) {
    logger.error('[OneTimeBundleEmail] Failed to send', err instanceof Error ? err : undefined, {
      to: ctx.userEmail,
    })
    return { success: false, error: getErrorMessage(err) }
  }
}
