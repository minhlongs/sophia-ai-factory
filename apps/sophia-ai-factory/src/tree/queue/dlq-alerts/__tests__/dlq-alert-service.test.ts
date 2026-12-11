import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DlqAlertPayload } from '@/seed/types/video-render-queue';
import { dispatchDlqAlert } from '../dlq-alert-service';

function makePayload(overrides: Partial<DlqAlertPayload> = {}): DlqAlertPayload {
  return {
    jobId: 'job_dlq_1',
    orgId: 'org_1',
    tier: 'PRO',
    lane: 'priority',
    provider: 'runpod',
    retryCount: 3,
    maxRetries: 3,
    dlqReason: 'MAX_RETRIES_EXCEEDED',
    errorMessage: 'GPU worker OOM',
    failedAt: 1700000000,
    ...overrides,
  };
}

describe('dispatchDlqAlert', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;
    delete process.env.BETTER_STACK_INCIDENT_WEBHOOK_URL;
    delete process.env.INCIDENT_WEBHOOK_URL;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('falls back to logger when neither Telegram nor webhook is configured', async () => {
    const result = await dispatchDlqAlert(makePayload());

    expect(result.telegramSent).toBe(false);
    expect(result.webhookSent).toBe(false);
    expect(result.loggedFallback).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('sends both Telegram and webhook alerts successfully', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: vi.fn().mockResolvedValue('ok'),
    }) as unknown as typeof fetch;

    const result = await dispatchDlqAlert(makePayload(), {
      telegramBotToken: 'bot_token',
      telegramChatId: 'chat_123',
      incidentWebhookUrl: 'https://hooks.example.com/incident',
    });

    expect(result.telegramSent).toBe(true);
    expect(result.webhookSent).toBe(true);
    expect(result.loggedFallback).toBe(false);
    expect(result.errors).toEqual([]);
  });

  it('records HTTP errors and falls back to logger when both fail with non-OK status', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: vi.fn().mockResolvedValue('Bad Gateway'),
    }) as unknown as typeof fetch;

    const result = await dispatchDlqAlert(makePayload(), {
      telegramBotToken: 'bot_token',
      telegramChatId: 'chat_123',
      incidentWebhookUrl: 'https://hooks.example.com/incident',
    });

    expect(result.telegramSent).toBe(false);
    expect(result.webhookSent).toBe(false);
    expect(result.loggedFallback).toBe(true);
    expect(result.errors).toEqual([
      'Telegram HTTP 502: Bad Gateway',
      'Webhook HTTP 502: Bad Gateway',
    ]);
  });

  it('catches fetch exceptions for both Telegram and webhook', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('network down')) as unknown as typeof fetch;

    const result = await dispatchDlqAlert(makePayload(), {
      telegramBotToken: 'bot_token',
      telegramChatId: 'chat_123',
      incidentWebhookUrl: 'https://hooks.example.com/incident',
    });

    expect(result.telegramSent).toBe(false);
    expect(result.webhookSent).toBe(false);
    expect(result.loggedFallback).toBe(true);
    expect(result.errors).toEqual([
      'Telegram exception: network down',
      'Webhook exception: network down',
    ]);
  });
});
