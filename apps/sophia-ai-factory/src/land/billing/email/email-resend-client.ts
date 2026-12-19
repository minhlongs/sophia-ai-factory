/**
 * Billing Email Sender (Cloudflare Email Service)
 *
 * Replaces legacy Resend SDK with native Cloudflare Email Service (`[[send_email]]` binding).
 *
 * @module land/billing/email/email-resend-client
 */

import { logger } from '@/seed/utils/logger-utility';
import { toError, getErrorMessage } from '@/seed/utils/to-error';
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client';
import { buildHtmlTemplate, buildTextTemplate, getEmailSubject } from './email-template-builder';
import { logEmailDelivery } from './email-tracking-service';
import type { EmailTemplateType, BillingEmailContext } from './types';

/** @deprecated Legacy Resend SDK removed; emails now use Cloudflare Email Service. */
export function getResendClient(): null {
  return null;
}

/**
 * Send billing email via Cloudflare Email Service
 */
export async function sendBillingEmail(
  type: EmailTemplateType,
  context: BillingEmailContext,
): Promise<{ success: boolean; emailId?: string; error?: string }> {
  const configured = await isCloudflareEmailConfigured();
  const language = context.language || 'en';

  const subject = getEmailSubject(type, context, language);
  const text = buildTextTemplate(type, context, language);
  const html = buildHtmlTemplate(type, context, language);

  try {
    if (!configured) {
      if (process.env.NODE_ENV === 'production') {
        logger.error(
          '[BillingEmail] Cloudflare Email Service not configured in production',
          new Error('email_not_configured'),
          { type, userId: context.userId, subject },
        );
        await logEmailDelivery(context, type, subject, false);
        return { success: false, error: 'email_not_configured' };
      }

      logger.info('[BillingEmail] Cloudflare Email Service not configured — email logged only', {
        type,
        to: context.userEmail,
        subject,
      });

      await logEmailDelivery(context, type, subject, true);
      return { success: true };
    }

    const res = await sendCloudflareEmail({
      to: context.userEmail,
      subject,
      text,
      html,
    });

    if (!res.success) {
      throw new Error(`Cloudflare Email error: ${res.error ?? 'Unknown error'}`);
    }

    logger.info('[BillingEmail] Email sent via Cloudflare Email Service', {
      type,
      to: context.userEmail,
      emailId: res.messageId,
    });

    await logEmailDelivery(context, type, subject, true, res.messageId);

    return { success: true, emailId: res.messageId };
  } catch (error) {
    logger.error('[BillingEmail] Failed to send email', toError(error), {
      type,
      to: context.userEmail,
    });

    await logEmailDelivery(context, type, subject, false);

    return {
      success: false,
      error: getErrorMessage(error),
    };
  }
}
