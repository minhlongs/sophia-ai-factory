import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  handleStart,
  handleHelp,
  handleEmail,
  handleUnknown,
} from '@/tree/telegram/telegram-bot-account-handlers';
import { UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE } from '@/tree/telegram/handlers/email-handler';
import { sendTelegramMessage } from '@/tree/telegram/telegram-client';
import { createServerClient, getD1 } from '@/seed/db/client';

vi.mock('@/tree/telegram/telegram-client', () => ({
  sendTelegramMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
  getD1: vi.fn(),
}));

describe('telegram-bot-account-handlers', () => {
  const chatId = 'chat-98765';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('handleEmail', () => {
    it('returns the disabled pairing message and performs zero DB mutations', async () => {
      await handleEmail(chatId, 'victim@example.com');

      expect(sendTelegramMessage).toHaveBeenCalledTimes(1);
      expect(sendTelegramMessage).toHaveBeenCalledWith(
        chatId,
        UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE,
      );
      expect(createServerClient).not.toHaveBeenCalled();
      expect(getD1).not.toHaveBeenCalled();
    });

    it('returns the disabled pairing message even when email is empty', async () => {
      await handleEmail(chatId, '');

      expect(sendTelegramMessage).toHaveBeenCalledTimes(1);
      expect(sendTelegramMessage).toHaveBeenCalledWith(
        chatId,
        UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE,
      );
      expect(createServerClient).not.toHaveBeenCalled();
      expect(getD1).not.toHaveBeenCalled();
    });
  });

  describe('handleStart', () => {
    it('sends welcome message directing users to pair via /start <token>', async () => {
      await handleStart(chatId);

      expect(sendTelegramMessage).toHaveBeenCalledTimes(1);
      expect(sendTelegramMessage).toHaveBeenCalledWith(
        chatId,
        expect.stringContaining('/start <token>'),
      );
      expect(sendTelegramMessage).toHaveBeenCalledWith(
        chatId,
        expect.stringContaining('Dashboard → Settings → Telegram'),
      );
      expect(createServerClient).not.toHaveBeenCalled();
    });
  });

  describe('handleHelp', () => {
    it('sends help message listing /start <token> without legacy /email command', async () => {
      await handleHelp(chatId);

      expect(sendTelegramMessage).toHaveBeenCalledTimes(1);
      const sentMessage = vi.mocked(sendTelegramMessage).mock.calls[0]?.[1] ?? '';
      expect(sentMessage).toContain('/start <token>');
      expect(sentMessage).not.toContain('/email');
      expect(createServerClient).not.toHaveBeenCalled();
    });
  });

  describe('handleUnknown', () => {
    it('sends unknown command guidance', async () => {
      await handleUnknown(chatId);

      expect(sendTelegramMessage).toHaveBeenCalledTimes(1);
      expect(sendTelegramMessage).toHaveBeenCalledWith(
        chatId,
        expect.stringContaining('/help'),
      );
    });
  });
});
