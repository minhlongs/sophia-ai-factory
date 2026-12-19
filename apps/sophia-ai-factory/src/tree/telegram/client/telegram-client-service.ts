import { getErrorMessage } from '@/seed/utils/to-error';
import { logger } from '@/seed/utils/logger-utility';
import { getDefaultPublicOrigin } from '@/seed/domain';
import type { InlineKeyboardMarkup } from './types';
import { tryFetchMarkdownV2, postTelegramEndpoint } from './http-transport';
import {
  canDispatchTelegram,
  recordTelegramSuccess,
  recordTelegramFailure,
} from './rate-limiter';

interface TelegramEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  NEXT_PUBLIC_APP_URL?: string;
}

async function resolveTelegramEnv(): Promise<TelegramEnv> {
  let cfEnv: TelegramEnv = {};
  try {
    const mod = await import('@opennextjs/cloudflare');
    const ctx = await mod.getCloudflareContext({ async: true });
    cfEnv = (ctx?.env ?? {}) as TelegramEnv;
  } catch {
    // Local / unit test runtime without Cloudflare context
  }
  return {
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || cfEnv.TELEGRAM_BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET || cfEnv.TELEGRAM_WEBHOOK_SECRET,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || cfEnv.NEXT_PUBLIC_APP_URL,
  };
}

function buildExpectedWebhookUrl(appUrlOverride?: string): string {
  const base = (appUrlOverride || getDefaultPublicOrigin()).replace(/\/+$/, '');
  return `${base}/api/webhooks/telegram`;
}

function sanitizeTelegramError(raw: string, botToken?: string): string {
  let sanitized = raw.replace(/bot[^/\s]+/gi, 'bot[REDACTED]');
  if (botToken) {
    sanitized = sanitized.split(botToken).join('[REDACTED]');
  }
  return sanitized;
}

export async function getExpectedTelegramWebhookUrl(): Promise<string> {
  const env = await resolveTelegramEnv();
  return buildExpectedWebhookUrl(env.NEXT_PUBLIC_APP_URL);
}

export interface TelegramWebhookInfoResult {
  ok: boolean;
  currentUrl: string;
  expectedUrl: string;
  inSync: boolean;
  pendingUpdateCount: number;
  lastErrorMessage?: string;
  description?: string;
}

export async function getTelegramWebhookInfo(): Promise<TelegramWebhookInfoResult> {
  const env = await resolveTelegramEnv();
  const expectedUrl = buildExpectedWebhookUrl(env.NEXT_PUBLIC_APP_URL);
  const botToken = env.TELEGRAM_BOT_TOKEN;

  if (!botToken) {
    return {
      ok: false,
      currentUrl: '',
      expectedUrl,
      inSync: false,
      pendingUpdateCount: 0,
      description: 'Missing TELEGRAM_BOT_TOKEN env var',
    };
  }

  try {
    const response = await postTelegramEndpoint('getWebhookInfo', botToken, {});
    if (!response.ok) {
      const errorBody = await response.text();
      return {
        ok: false,
        currentUrl: '',
        expectedUrl,
        inSync: false,
        pendingUpdateCount: 0,
        description: `Telegram API ${response.status}: ${sanitizeTelegramError(errorBody, botToken)}`,
      };
    }
    const payload = (await response.json()) as {
      ok?: boolean;
      description?: string;
      result?: {
        url?: string;
        pending_update_count?: number;
        last_error_message?: string;
      };
    };
    const currentUrl = payload.result?.url ?? '';
    return {
      ok: Boolean(payload.ok),
      currentUrl,
      expectedUrl,
      inSync: currentUrl === expectedUrl,
      pendingUpdateCount: payload.result?.pending_update_count ?? 0,
      lastErrorMessage: payload.result?.last_error_message,
      description: payload.description,
    };
  } catch (err) {
    return {
      ok: false,
      currentUrl: '',
      expectedUrl,
      inSync: false,
      pendingUpdateCount: 0,
      description: `Network error: ${sanitizeTelegramError(getErrorMessage(err), botToken)}`,
    };
  }
}

export async function setTelegramWebhook() {
  if (!canDispatchTelegram()) {
    return { ok: false, description: 'Circuit breaker open for telegram' };
  }
  const env = await resolveTelegramEnv();
  const botToken = env.TELEGRAM_BOT_TOKEN;
  const appUrl = (env.NEXT_PUBLIC_APP_URL || getDefaultPublicOrigin()).replace(/\/+$/, '');

  if (!botToken || !appUrl) {
    return { ok: false, description: 'Missing TELEGRAM_BOT_TOKEN or NEXT_PUBLIC_APP_URL env vars' };
  }

  const webhookUrl = `${appUrl}/api/webhooks/telegram`;

  try {
    const response = await postTelegramEndpoint('setWebhook', botToken, {
      url: webhookUrl,
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      recordTelegramFailure(new Error(sanitizeTelegramError(errorBody, botToken)));
      return { ok: false, description: `Telegram API ${response.status}: ${sanitizeTelegramError(errorBody, botToken)}` };
    }
    recordTelegramSuccess();
    return response.json();
  } catch (err) {
    recordTelegramFailure(err);
    return { ok: false, description: `Network error: ${sanitizeTelegramError(getErrorMessage(err), botToken)}` };
  }
}

export async function sendTelegramMessageWithKeyboard(
  chatId: string,
  text: string,
  keyboard: InlineKeyboardMarkup,
) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return null;

  try {
    const response = await tryFetchMarkdownV2(botToken, chatId, text, {
      reply_markup: keyboard,
    });

    if (!response.ok) {
      logger.warn('[sendTelegramMessageWithKeyboard] Telegram API non-ok response', {
        status: response.status,
        chatId,
      });
      await response.json().catch(() => {});
      return null;
    }

    return await response.json();
  } catch {
    return null;
  }
}

export async function sendTelegramMessage(chatId: string, text: string) {
  if (!canDispatchTelegram()) {
    return null;
  }
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) {
    return null;
  }

  try {
    const response = await tryFetchMarkdownV2(botToken, chatId, text);

    if (!response.ok) {
      logger.warn('[sendTelegramMessage] Telegram API non-ok response', {
        status: response.status,
        chatId,
      });
      await response.json().catch(() => {});
      recordTelegramFailure(new Error(`HTTP ${response.status}`));
      return null;
    }
    recordTelegramSuccess();
    return await response.json();
  } catch {
    return null;
  }
}
