/**
 * Edge-native Telegram Admin / Founder Notifier Service
 * Sends instant alerts on lead qualification (>= 70 score) and payment completions.
 * Layer: tree (reusable Telegram integration, imports only seed & tree)
 * @module tree/telegram/telegram-admin-notifier
 */

import { logger } from '@/seed/utils/logger-utility';
import type { LeadAlertPayload, PaymentAlertPayload } from '@/seed/types/telegram-sales';
import {
  sendTelegramMessage,
  sendTelegramMessageWithKeyboard,
  type InlineKeyboardMarkup,
} from './telegram-client';
import {
  formatLeadQualifiedAlert,
  formatPaymentSuccessAlert,
} from './telegram-admin-formatters';
import { getDefaultPublicOrigin } from '@/seed/domain';

export { formatLeadQualifiedAlert, formatPaymentSuccessAlert };

function getAdminChatId(): string | null {
  return (
    process.env.TELEGRAM_ADMIN_CHAT_ID ||
    process.env.TELEGRAM_FOUNDER_CHAT_ID ||
    null
  );
}

/**
 * Sends a notification to the founder/admin when a lead is qualified (score >= 70).
 * Safe, non-blocking fire-and-forget.
 */
export async function notifyFounderLeadQualified(lead: LeadAlertPayload): Promise<void> {
  const adminChatId = getAdminChatId();
  if (!adminChatId) {
    logger.warn('[telegram-admin-notifier] Neither TELEGRAM_ADMIN_CHAT_ID nor TELEGRAM_FOUNDER_CHAT_ID configured');
    return;
  }

  if (lead.leadScore < 70) {
    logger.info('[telegram-admin-notifier] Lead score below threshold, skipping alert', {
      chatId: lead.chatId,
      score: lead.leadScore,
    });
    return;
  }

  try {
    const text = formatLeadQualifiedAlert(lead);
    const appUrl = getDefaultPublicOrigin();

    const keyboard: InlineKeyboardMarkup = {
      inline_keyboard: [
        [
          { text: '💬 Nhắn tin khách ngay', url: `tg://user?id=${lead.chatId}` },
          { text: '📊 CRM Analytics', url: `${appUrl}/admin/growth-analytics` },
        ],
      ],
    };

    await sendTelegramMessageWithKeyboard(adminChatId, text, keyboard);
    logger.info('[telegram-admin-notifier] Qualified lead alert sent to admin', {
      adminChatId,
      leadChatId: lead.chatId,
      score: lead.leadScore,
    });
  } catch (err) {
    logger.error('[telegram-admin-notifier] Failed to send qualified lead alert', {
      error: err instanceof Error ? err.message : String(err),
      chatId: lead.chatId,
    });
  }
}

/**
 * Sends a celebration notification to founder/admin on payment completion.
 * Safe, non-blocking fire-and-forget.
 */
export async function notifyFounderPaymentSuccess(payment: PaymentAlertPayload): Promise<void> {
  const adminChatId = getAdminChatId();
  if (!adminChatId) {
    logger.warn('[telegram-admin-notifier] Admin chat ID not configured — payment alert skipped');
    return;
  }

  try {
    const text = formatPaymentSuccessAlert(payment);
    await sendTelegramMessage(adminChatId, text);
    logger.info('[telegram-admin-notifier] Payment alert sent to admin', {
      adminChatId,
      paymentId: payment.paymentId,
      amountUsd: payment.amountUsd,
    });
  } catch (err) {
    logger.error('[telegram-admin-notifier] Failed to send payment alert', {
      error: err instanceof Error ? err.message : String(err),
      paymentId: payment.paymentId,
    });
  }
}

export interface AdminOtpLockoutAlertPayload {
  userId: string;
  maskedEmail?: string;
  failedAttempts: number;
  lockedUntilIso: string;
}

/** Sends a non-blocking alert when an admin account hits the hourly OTP lockout threshold. */
export async function notifyAdminOtpLockout(params: AdminOtpLockoutAlertPayload): Promise<void> {
  const adminChatId = getAdminChatId();
  if (!adminChatId) {
    logger.warn('[telegram-admin-notifier] Admin chat ID not configured — OTP lockout alert skipped');
    return;
  }

  try {
    const targetLine = params.maskedEmail
      ? `Account: \`${params.maskedEmail}\` (\`${params.userId}\`)`
      : `User ID: \`${params.userId}\``;
    const text = [
      '*[SECURITY] Admin OTP Lockout*',
      targetLine,
      `Failed attempts (1h): *${params.failedAttempts}*`,
      `Locked until: \`${params.lockedUntilIso}\``,
      'Action: Review admin access logs if this was unexpected.',
    ].join('\n');

    await sendTelegramMessage(adminChatId, text);
    logger.info('[telegram-admin-notifier] Admin OTP lockout alert sent', {
      adminChatId,
      userId: params.userId,
      failedAttempts: params.failedAttempts,
    });
  } catch (err) {
    logger.error('[telegram-admin-notifier] Failed to send admin OTP lockout alert', {
      error: err instanceof Error ? err.message : String(err),
      userId: params.userId,
    });
  }
}

export interface WarRoomKillPruneAlertPayload {
  tenantId: string;
  campaignId: string;
  reason: string;
  dryRun: boolean;
  persisted: boolean;
}

function escapeTelegramMarkdown(text: string): string {
  return text.replace(/([_*[\]`])/g, '\\$1');
}

/** Sends a fail-safe Telegram alert when War-Room KILL_PRUNE fires (dry-run or live paused_auto). */
export async function notifyWarRoomKillPruneAlert(
  params: WarRoomKillPruneAlertPayload,
): Promise<void> {
  const adminChatId = getAdminChatId();
  if (!adminChatId) {
    logger.warn('[telegram-admin-notifier] Admin chat ID not configured — War-Room KILL_PRUNE alert skipped', {
      tenantId: params.tenantId,
      campaignId: params.campaignId,
      dryRun: params.dryRun,
    });
    return;
  }

  try {
    const modeLabel = params.dryRun ? 'DRY-RUN (no DB mutation)' : 'LIVE (`paused_auto`)';
    const persistedLabel = params.persisted ? '*yes* (`paused_auto`)' : '*no*';
    const safeTenantId = escapeTelegramMarkdown(params.tenantId);
    const safeCampaignId = escapeTelegramMarkdown(params.campaignId);
    const safeReason = escapeTelegramMarkdown(params.reason);
    const text = [
      `*[WAR-ROOM]* \`KILL_PRUNE\` ${modeLabel}`,
      `Tenant: \`${safeTenantId}\``,
      `Campaign: \`${safeCampaignId}\``,
      `Status persisted: ${persistedLabel}`,
      `Reason: ${safeReason}`,
    ].join('\n');

    await sendTelegramMessage(adminChatId, text);
    logger.info('[telegram-admin-notifier] War-Room KILL_PRUNE alert sent', {
      adminChatId,
      tenantId: params.tenantId,
      campaignId: params.campaignId,
      dryRun: params.dryRun,
      persisted: params.persisted,
    });
  } catch (err) {
    logger.warn('[telegram-admin-notifier] Failed to send War-Room KILL_PRUNE alert', {
      error: err instanceof Error ? err.message : String(err),
      tenantId: params.tenantId,
      campaignId: params.campaignId,
      dryRun: params.dryRun,
    });
  }
}

// Aliases for unified naming convention
export const notifyAdminLeadQualified = notifyFounderLeadQualified;
export const notifyAdminPaymentSuccess = notifyFounderPaymentSuccess;
