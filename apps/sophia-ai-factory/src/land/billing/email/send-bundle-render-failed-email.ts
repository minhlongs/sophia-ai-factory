/**
 * Send "Bundle Render Failed" email via Cloudflare Email Service.
 * Idempotent: checks billing_events before sending to avoid duplicates.
 *
 * @module land/billing/email/send-bundle-render-failed-email
 */

import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import { createServerClient } from '@/seed/db/client'
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client'
import { buildBundleRenderFailedEmail } from './templates/bundle-render-failed'

const EMAIL_TYPE = 'bundle_render_failed'

/** Check if this failure email was already sent for this purchase. */
async function isAlreadySent(purchaseId: string): Promise<boolean> {
  const db = createServerClient()
  const { data } = await db
    .from('billing_events')
    .select('id')
    .eq('email_template', EMAIL_TYPE)
    .eq('license_nonce', purchaseId.slice(0, 16))
    .single()
  return data !== null
}

export interface SendBundleRenderFailedInput {
  userEmail?: string
  userId: string
  purchaseId: string
  locale?: string
}

/**
 * Send bundle-render-failed email and log delivery.
 * Idempotent via billing_events check.
 * Requires userEmail to send; falls back to logger-only if missing.
 */
export async function sendBundleRenderFailedEmail(
  ctx: SendBundleRenderFailedInput,
): Promise<{ success: boolean; error?: string }> {
  const alreadySent = await isAlreadySent(ctx.purchaseId)
  if (alreadySent) {
    logger.info('[BundleRenderFailedEmail] Already sent for purchase, skipping', {
      purchaseId: ctx.purchaseId,
    })
    return { success: true }
  }

  const { subject, text, html } = buildBundleRenderFailedEmail(ctx)
  const configured = await isCloudflareEmailConfigured()
  const toEmail = ctx.userEmail

  try {
    if (!toEmail) {
      logger.warn('[BundleRenderFailedEmail] No email address — logging only', {
        purchaseId: ctx.purchaseId,
      })
    } else if (!configured) {
      logger.warn('[BundleRenderFailedEmail] Cloudflare Email Service not configured — logging only', {
        to: toEmail,
        subject,
        purchaseId: ctx.purchaseId,
      })
    } else {
      const res = await sendCloudflareEmail({
        from: 'Sophia AI <billing@sophia-ai-factory.agencyos-openclaw.workers.dev>',
        to: toEmail,
        subject,
        text,
        html,
      })

      if (!res.success) {
        throw new Error(`Cloudflare Email error: ${res.error ?? 'Unknown error'}`)
      }

      logger.info('[BundleRenderFailedEmail] Sent', { to: toEmail, emailId: res.messageId })
    }

    // Audit log (always, even if email skipped due to missing address)
    const db = createServerClient()
    await db.from('billing_events').insert({
      user_id: ctx.userId,
      license_nonce: ctx.purchaseId.slice(0, 16),
      event_type: EMAIL_TYPE,
      event_category: 'notification',
      event_data: { purchase_id: ctx.purchaseId },
      email_sent: !!toEmail && configured,
      email_template: EMAIL_TYPE,
      email_recipient: toEmail ?? null,
      email_sent_at: new Date().toISOString(),
      processed: true,
      processed_at: new Date().toISOString(),
    })

    return { success: true }
  } catch (err) {
    logger.error('[BundleRenderFailedEmail] Failed to send', err instanceof Error ? err : undefined, {
      purchaseId: ctx.purchaseId,
    })
    return { success: false, error: getErrorMessage(err) }
  }
}
