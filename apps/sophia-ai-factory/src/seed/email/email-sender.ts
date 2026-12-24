/**
 * Seed Email Sender Registry & Interface
 *
 * Provides a decoupling interface for the seed layer (e.g. Better Auth)
 * to send transactional emails without directly importing upper layers
 * (@/tree/email/sender).
 *
 * Upper layers (tree) register the concrete email sender at startup or import time.
 * If no sender is registered, logs a warning and falls back safely.
 *
 * @module seed/email/email-sender
 */

import { logger } from '@/seed/utils/logger-utility';
import { sendCloudflareEmail } from '@/seed/email/cloudflare-email-client';

export interface SeedEmailParams {
  to: string;
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
}

export type SeedEmailSender = (params: SeedEmailParams) => Promise<{ success: boolean; messageId?: string; error?: string }>;

let globalEmailSender: SeedEmailSender | null = null;

/**
 * Register the concrete email sender implementation (called from tree layer).
 * Pass null to clear registration (e.g. in unit tests).
 */
export function registerEmailSender(sender: SeedEmailSender | null): void {
  globalEmailSender = sender;
}

/**
 * Send an email through the registered sender.
 * On cold isolates where no tree-layer sender has registered yet, falls back
 * directly to the seed-layer Cloudflare Email Service client instead of
 * silently dropping the email.
 */
export async function sendSeedEmail(params: SeedEmailParams): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (globalEmailSender) {
    try {
      return await globalEmailSender(params);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.error('[seed/email] Failed to send email via registered sender', {
        to: params.to,
        subject: params.subject,
        error: msg,
      });
      return { success: false, error: msg };
    }
  }

  try {
    const result = await sendCloudflareEmail({
      to: params.to,
      from: params.from,
      subject: params.subject,
      html: params.html,
      replyTo: params.replyTo,
    });
    if (!result.success) {
      logger.warn('[seed/email] Fallback Cloudflare email send failed', {
        to: params.to,
        subject: params.subject,
        error: result.error,
        provider: result.provider,
      });
    }
    return {
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error('[seed/email] Failed to send email via Cloudflare fallback', {
      to: params.to,
      subject: params.subject,
      error: msg,
    });
    return { success: false, error: msg };
  }
}
