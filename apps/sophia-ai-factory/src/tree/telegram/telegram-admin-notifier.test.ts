import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  sendTelegramMessage: vi.fn(),
  loggerWarn: vi.fn(),
  loggerInfo: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('./telegram-client', () => ({
  sendTelegramMessage: mocks.sendTelegramMessage,
  sendTelegramMessageWithKeyboard: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { warn: mocks.loggerWarn, info: mocks.loggerInfo, error: mocks.loggerError },
}));

import { notifyAdminOtpLockout } from './telegram-admin-notifier';

describe('notifyAdminOtpLockout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '');
    vi.stubEnv('TELEGRAM_FOUNDER_CHAT_ID', '');
    mocks.sendTelegramMessage.mockResolvedValue({ ok: true });
  });

  afterEach(() => vi.unstubAllEnvs());

  it('skips sending when neither admin nor founder chat ID is configured', async () => {
    await notifyAdminOtpLockout({ userId: 'u-1', failedAttempts: 10, lockedUntilIso: '2026-12-16T13:00:00.000Z' });
    expect(mocks.sendTelegramMessage).not.toHaveBeenCalled();
    expect(mocks.loggerWarn).toHaveBeenCalledTimes(1);
  });

  it('sends Markdown lockout alert to TELEGRAM_ADMIN_CHAT_ID with maskedEmail and falls back to TELEGRAM_FOUNDER_CHAT_ID', async () => {
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '111222');
    await notifyAdminOtpLockout({
      userId: 'admin-1',
      maskedEmail: 'fo***@mekongmind.com',
      failedAttempts: 10,
      lockedUntilIso: '2026-12-16T13:00:00.000Z',
    });
    expect(mocks.sendTelegramMessage).toHaveBeenCalledWith('111222', expect.stringContaining('fo***@mekongmind.com'));
    expect(String(mocks.sendTelegramMessage.mock.calls[0]?.[1])).not.toMatch(/<\/?(b|code)>/);

    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '');
    vi.stubEnv('TELEGRAM_FOUNDER_CHAT_ID', '333444');
    await notifyAdminOtpLockout({ userId: 'admin-2', failedAttempts: 10, lockedUntilIso: '2026-12-16T13:00:00.000Z' });
    expect(mocks.sendTelegramMessage).toHaveBeenLastCalledWith('333444', expect.stringContaining('User ID: `admin-2`'));
  });

  it('logs and swallows errors when sendTelegramMessage rejects', async () => {
    vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', '111222');
    mocks.sendTelegramMessage.mockRejectedValueOnce(new Error('Telegram 502')).mockRejectedValueOnce('network down');
    await expect(
      notifyAdminOtpLockout({ userId: 'admin-1', failedAttempts: 10, lockedUntilIso: '2026-12-16T13:00:00.000Z' }),
    ).resolves.toBeUndefined();
    await expect(
      notifyAdminOtpLockout({ userId: 'admin-1', failedAttempts: 10, lockedUntilIso: '2026-12-16T13:00:00.000Z' }),
    ).resolves.toBeUndefined();
    expect(mocks.loggerError).toHaveBeenCalledTimes(2);
  });
});
