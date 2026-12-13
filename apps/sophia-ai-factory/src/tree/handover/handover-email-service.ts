/**
 * Handover welcome email service.
 * Uses Cloudflare Email Service (native [[send_email]] binding) to send the magic link + onboarding doc.
 * Delegates template rendering to @/tree/email (unified registry).
 * @module tree/handover/handover-email-service
 */

import { logger } from '@/seed/utils/logger-utility';
import {
  isCloudflareEmailConfigured,
  sendCloudflareEmail,
} from '@/seed/email/cloudflare-email-client';
import { renderEmail } from '@/tree/email';
import { SENDER_FROM } from '@/tree/email/templates/shared-layout';
import {
  buildPromoWelcomeEmailContent,
  type AutoWelcomeEmailInput,
  type TierUpgradeEmailInput,
  type WelcomeEmailInput,
  type PromoWelcomeEmailInput,
} from './handover-promo-email-builder';

export type {
  AutoWelcomeEmailInput,
  TierUpgradeEmailInput,
  WelcomeEmailInput,
  PromoWelcomeEmailInput,
};

/** Send welcome email with magic link to new customer (admin-wizard variant). */
export async function sendWelcomeEmail(input: WelcomeEmailInput): Promise<{
  success: boolean;
  emailId?: string;
  error?: string;
}> {
  const configured = await isCloudflareEmailConfigured();

  if (!configured) {
    logger.info('[HandoverEmail] Cloudflare Email Service not configured — logging email only', { to: input.toEmail });
    return { success: true, emailId: 'logged-only' };
  }

  try {
    const { html, text, subject } = renderEmail('welcome-magic-link', {
      ownerFullName: input.ownerFullName,
      tier: input.tier,
      magicLinkUrl: input.magicLinkUrl,
      locale: input.locale,
      agencyName: input.agencyName,
    });
    const result = await sendCloudflareEmail({
      from: SENDER_FROM,
      to: [input.toEmail],
      subject,
      html,
      text,
    });
    if (!result.success) {
      logger.error('[HandoverEmail] Cloudflare Email error', undefined, { error: result.error });
      return { success: false, error: result.error ?? 'Email send failed' };
    }
    logger.info('[HandoverEmail] Welcome email sent', { emailId: result.messageId, to: input.toEmail });
    return { success: true, emailId: result.messageId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[HandoverEmail] Send failed', err instanceof Error ? err : undefined);
    return { success: false, error: msg };
  }
}

/** Send auto-payment welcome email (purchase-confirmed framing, not admin-wizard framing). */
export async function sendAutoHandoverWelcomeEmail(input: AutoWelcomeEmailInput): Promise<{
  success: boolean;
  emailId?: string;
  error?: string;
}> {
  const configured = await isCloudflareEmailConfigured();
  if (!configured) {
    logger.info('[HandoverEmail] Auto welcome — Cloudflare Email Service not configured', { to: input.toEmail });
    return { success: false, error: 'Cloudflare Email Service not configured' };
  }
  try {
    const { html, text, subject } = renderEmail('welcome-magic-link', {
      ownerFullName: input.ownerFullName,
      tier: input.tier,
      magicLinkUrl: input.magicLinkUrl,
      locale: input.locale,
    });
    const result = await sendCloudflareEmail({
      from: SENDER_FROM,
      to: [input.toEmail],
      subject,
      html,
      text,
    });
    if (!result.success) {
      logger.warn('[HandoverEmail] Auto welcome send failed', { to: input.toEmail, error: result.error });
      return { success: false, error: result.error ?? 'Email send failed' };
    }
    logger.info('[HandoverEmail] Auto welcome sent', { emailId: result.messageId, to: input.toEmail });
    return { success: true, emailId: result.messageId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn('[HandoverEmail] Auto welcome send failed', { to: input.toEmail, error: msg });
    return { success: false, error: msg };
  }
}

/** Send tier-upgrade notification to existing customer. */
export async function sendTierUpgradeEmail(input: TierUpgradeEmailInput): Promise<void> {
  const configured = await isCloudflareEmailConfigured();
  if (!configured) {
    logger.info('[HandoverEmail] Tier upgrade — Cloudflare Email Service not configured', { to: input.toEmail });
    return;
  }
  try {
    const { html, text, subject } = renderEmail('tier-upgrade', {
      ownerFullName: input.ownerFullName,
      newTier: input.newTier,
      locale: input.locale,
    });
    const result = await sendCloudflareEmail({
      from: SENDER_FROM,
      to: [input.toEmail],
      subject,
      html,
      text,
    });
    if (!result.success) {
      logger.warn('[HandoverEmail] Tier upgrade send failed', { to: input.toEmail, error: result.error });
      return;
    }
    logger.info('[HandoverEmail] Tier upgrade email sent', { emailId: result.messageId, to: input.toEmail });
  } catch (err) {
    logger.warn('[HandoverEmail] Tier upgrade send failed', { to: input.toEmail, error: err instanceof Error ? err.message : String(err) });
  }
}

/** Send promo code welcome email with discount/trial confirmation. */
export async function sendPromoCodeWelcomeEmail(input: PromoWelcomeEmailInput): Promise<void> {
  const configured = await isCloudflareEmailConfigured();
  if (!configured) {
    logger.info('[HandoverEmail] Promo welcome — Cloudflare Email Service not configured', { to: input.toEmail });
    return;
  }

  const { subject, html } = buildPromoWelcomeEmailContent(input);

  try {
    const result = await sendCloudflareEmail({
      from: SENDER_FROM,
      to: [input.toEmail],
      subject,
      html,
    });
    if (!result.success) {
      logger.warn('[HandoverEmail] Promo welcome send failed', { to: input.toEmail, error: result.error });
      return;
    }
    logger.info('[HandoverEmail] Promo welcome sent', { emailId: result.messageId, to: input.toEmail });
  } catch (err) {
    logger.warn('[HandoverEmail] Promo welcome send failed', { to: input.toEmail, error: err instanceof Error ? err.message : String(err) });
  }
}
