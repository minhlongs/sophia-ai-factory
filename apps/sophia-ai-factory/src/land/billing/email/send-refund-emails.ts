/**
 * Send refund lifecycle emails via Cloudflare Email Service.
 * Falls back to no-op if Cloudflare Email Service is not configured.
 *
 * @module land/billing/email/send-refund-emails
 */

import { logger } from '@/seed/utils/logger-utility'
import { getErrorMessage } from '@/seed/utils/to-error'
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client'
import {
  buildRefundReceivedEmail,
  buildRefundApprovedEmail,
  buildRefundRejectedEmail,
  buildRefundCompletedEmail,
  type RefundEmailCtx,
} from './templates/refund-emails'

const SUPPORT_FROM = 'Sophia AI <support@mekongmind.com>'

async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text: string,
  tag: string,
): Promise<void> {
  const configured = await isCloudflareEmailConfigured()
  if (!configured) {
    logger.info('[RefundEmail] Cloudflare Email Service not configured — skipping', { to, tag })
    return
  }
  try {
    const res = await sendCloudflareEmail({ from: SUPPORT_FROM, to, subject, html, text })
    if (!res.success) {
      throw new Error(res.error ?? 'Cloudflare Email send failed')
    }
    logger.info('[RefundEmail] Sent', { to, tag, messageId: res.messageId })
  } catch (err) {
    logger.error('[RefundEmail] Failed', err instanceof Error ? err : undefined, { to, tag })
    throw new Error(getErrorMessage(err))
  }
}

export async function sendRefundReceivedEmail(ctx: RefundEmailCtx): Promise<void> {
  const { subject, text, html } = buildRefundReceivedEmail(ctx)
  await sendEmail(ctx.userEmail, subject, html, text, 'refund_received')

  // Also notify support
  const adminEmail = process.env.SUPPORT_EMAIL ?? 'support@mekongmind.com'
  const adminCtx = { ...ctx, locale: 'en' }
  const admin = buildRefundReceivedEmail(adminCtx)
  const adminSubject = `[REFUND REQUEST] ${ctx.purchaseId} — ${ctx.userEmail}`
  await sendEmail(adminEmail, adminSubject, admin.html, admin.text, 'refund_received_admin').catch(() => null)
}

export async function sendRefundApprovedEmail(ctx: RefundEmailCtx): Promise<void> {
  const { subject, text, html } = buildRefundApprovedEmail(ctx)
  await sendEmail(ctx.userEmail, subject, html, text, 'refund_approved')
}

export async function sendRefundRejectedEmail(ctx: RefundEmailCtx): Promise<void> {
  const { subject, text, html } = buildRefundRejectedEmail(ctx)
  await sendEmail(ctx.userEmail, subject, html, text, 'refund_rejected')
}

export async function sendRefundCompletedEmail(ctx: RefundEmailCtx): Promise<void> {
  const { subject, text, html } = buildRefundCompletedEmail(ctx)
  await sendEmail(ctx.userEmail, subject, html, text, 'refund_completed')
}
