/**
 * Reconciliation alert — sends email to support@ when orphan purchases detected.
 * Uses Cloudflare Email Service (native [[send_email]] binding).
 * Falls back to logger.error if Cloudflare Email Service is not configured.
 *
 * @module land/monitoring/reconcile-alert
 */

import { logger } from '@/seed/utils/logger-utility'
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client'
import type { ReconcileResult } from './reconcile-query'

const SUPPORT_EMAIL = 'support@mekongmind.com'
const FROM_EMAIL = 'Sophia AI <ops@sophia-ai-factory.agencyos-openclaw.workers.dev>'

function buildAlertEmail(result: ReconcileResult): { subject: string; text: string; html: string } {
  const subject = `[ALERT] ${result.orphanCount} orphan purchase(s) detected — fulfillment drift`

  const rows = result.orphans
    .map((o) => `  - ${o.id.slice(0, 12)}… | SKU: ${o.sku}`)
    .join('\n')

  const text = [
    `Fulfillment Reconciliation Alert`,
    ``,
    `Orphan purchases (paid but no completed video): ${result.orphanCount}`,
    `Total paid in window: ${result.paidCount}`,
    `Delivered: ${result.deliveredCount}`,
    `Permanent failures: ${result.permanentFailCount}`,
    ``,
    `Orphan purchase IDs:`,
    rows,
    ``,
    `Action required: investigate orphan purchases and re-trigger fulfillment if needed.`,
  ].join('\n')

  const htmlRows = result.orphans
    .map((o) => `<tr><td>${o.id.slice(0, 12)}…</td><td>${o.sku}</td></tr>`)
    .join('')

  const html = `
<h2 style="color:#dc2626">Fulfillment Reconciliation Alert</h2>
<p><strong>Orphan purchases (paid, no video):</strong> ${result.orphanCount}</p>
<table border="1" cellpadding="6" style="border-collapse:collapse;font-family:monospace">
  <thead><tr><th>Purchase ID</th><th>SKU</th></tr></thead>
  <tbody>${htmlRows}</tbody>
</table>
<p>Total paid in window: ${result.paidCount} | Delivered: ${result.deliveredCount} | Permanent failures: ${result.permanentFailCount}</p>
<p>Action required: investigate and re-trigger fulfillment if needed.</p>
`

  return { subject, text, html }
}

/**
 * Send reconciliation alert email to support.
 * Non-throwing — falls back to structured error log if Cloudflare Email Service unavailable.
 */
export async function sendReconcileAlert(result: ReconcileResult): Promise<void> {
  const configured = await isCloudflareEmailConfigured()
  const { subject, text, html } = buildAlertEmail(result)

  if (!configured) {
    logger.error('[ReconcileAlert] Cloudflare Email Service not configured — alert email not sent', undefined, {
      orphanCount: result.orphanCount,
      subject,
    })
    return
  }

  const res = await sendCloudflareEmail({
    from: FROM_EMAIL,
    to: SUPPORT_EMAIL,
    subject,
    text,
    html,
  })

  if (!res.success) {
    logger.error('[ReconcileAlert] Cloudflare Email error', undefined, {
      orphanCount: result.orphanCount,
      emailError: res.error,
    })
    return
  }

  logger.info('[ReconcileAlert] Alert sent to support', { to: SUPPORT_EMAIL, orphanCount: result.orphanCount })
}
