/**
 * Bundle generating email helpers for idempotency and audit logging
 * @module land/billing/email/bundle-generating-email-helpers
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { getErrorMessage } from '@/seed/utils/to-error';
import {
  EMAIL_TYPE,
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from './resend-client';
import { buildBundleGeneratingEmail, type BundleGeneratingContext } from './templates/bundle-generating';

async function isAlreadySent(purchaseId: string): Promise<boolean> {
  const db = createServerClient();
  const { data } = await db
    .from('billing_events')
    .select('id')
    .eq('email_template', EMAIL_TYPE)
    .eq('license_nonce', purchaseId.slice(0, 16))
    .single();
  return data !== null;
}

export interface SendBundleGeneratingInput {
  userEmail: string;
  userId: string;
  purchaseId: string;
  sku: string;
  skuLabel: string;
  creditsTotal: number;
  locale?: string;
}

export async function sendBundleGeneratingEmail(
  ctx: SendBundleGeneratingInput,
): Promise<{ success: boolean; alreadySent?: boolean; error?: string }> {
  // Guard against duplicate sends
  const alreadySent = await isAlreadySent(ctx.purchaseId);
  if (alreadySent) {
    logger.info('[BundleGeneratingEmail] Already sent, skipping', { purchaseId: ctx.purchaseId });
    return { success: true, alreadySent: true };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://sophia-ai-factory.agencyos-openclaw.workers.dev';
  const locale = ctx.locale?.startsWith('vi') ? ('vi' as const) : ('en' as const);
  const statusPageUrl = `${appUrl}/${locale}/dashboard/orders`;

  const templateCtx: BundleGeneratingContext = {
    userEmail: ctx.userEmail,
    userId: ctx.userId,
    purchaseId: ctx.purchaseId,
    skuLabel: ctx.skuLabel,
    creditsTotal: ctx.creditsTotal,
    etaMinutes: 10,
    statusPageUrl,
    locale,
  };

  const { subject, text, html } = buildBundleGeneratingEmail(templateCtx);
  const configured = await isCloudflareEmailConfigured();

  try {
    if (!configured) {
      logger.warn('[BundleGeneratingEmail] Cloudflare Email Service not configured — logging only', {
        to: ctx.userEmail,
        purchaseId: ctx.purchaseId,
      });
    } else {
      const res = await sendCloudflareEmail({
        from: 'Sophia AI <billing@sophia-ai-factory.agencyos-openclaw.workers.dev>',
        to: ctx.userEmail,
        subject,
        text,
        html,
      });

      if (!res.success) {
        throw new Error(`Cloudflare Email error: ${res.error ?? 'Unknown error'}`);
      }

      logger.info('[BundleGeneratingEmail] Sent', { to: ctx.userEmail, emailId: res.messageId });
    }

    // Audit log (always, even when Cloudflare Email Service not configured)
    const db = createServerClient();
    await db.from('billing_events').insert({
      user_id: ctx.userId,
      license_nonce: ctx.purchaseId.slice(0, 16),
      event_type: EMAIL_TYPE,
      event_category: 'notification',
      event_data: { purchase_id: ctx.purchaseId, sku: ctx.sku },
      email_sent: configured,
      email_template: EMAIL_TYPE,
      email_recipient: ctx.userEmail,
      email_sent_at: new Date().toISOString(),
      processed: true,
      processed_at: new Date().toISOString(),
    });

    return { success: true };
  } catch (err) {
    logger.error('[BundleGeneratingEmail] Failed', err instanceof Error ? err : undefined, {
      to: ctx.userEmail,
      purchaseId: ctx.purchaseId,
    });
    return { success: false, error: getErrorMessage(err) };
  }
}
