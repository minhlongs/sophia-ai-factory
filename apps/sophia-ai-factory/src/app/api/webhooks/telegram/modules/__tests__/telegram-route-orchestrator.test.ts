import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextResponse } from 'next/server';
import type { TelegramUpdate } from '../telegram-types';

const mockSendTelegramMessage = vi.hoisted(() => vi.fn());
const mockIsAllowed = vi.hoisted(() => vi.fn());
const mockRequestPairing = vi.hoisted(() => vi.fn());
const mockConsumePairingToken = vi.hoisted(() => vi.fn());
const mockHandleLeadGreeting = vi.hoisted(() => vi.fn());
const mockWithMiddleware = vi.hoisted(() => vi.fn());
const mockGetDbOrDeadLetter = vi.hoisted(() => vi.fn());
const mockHandleAdminPairing = vi.hoisted(() => vi.fn());
const mockDispatchTelegramCommand = vi.hoisted(() => vi.fn());

vi.mock('@/tree/telegram/telegram-client', () => ({
  sendTelegramMessage: mockSendTelegramMessage,
}));

vi.mock('@/tree/telegram/pairing', () => ({
  isAllowed: mockIsAllowed,
  requestPairing: mockRequestPairing,
}));

vi.mock('@/tree/telegram/pairing-token-service', () => ({
  consumePairingToken: mockConsumePairingToken,
}));

vi.mock('@/land/telegram-sales/qualification-service', () => ({
  handleLeadGreeting: mockHandleLeadGreeting,
}));

vi.mock('@/tree/telegram/telegram-command-handlers', () => ({
  withMiddleware: mockWithMiddleware,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('../telegram-dead-letter', () => ({
  getDbOrDeadLetter: mockGetDbOrDeadLetter,
}));

vi.mock('../telegram-admin-pairing', () => ({
  handleAdminPairing: mockHandleAdminPairing,
}));

vi.mock('../telegram-command-dispatcher', () => ({
  dispatchTelegramCommand: mockDispatchTelegramCommand,
}));

import { processTelegramMessage } from '../telegram-route-orchestrator';

function makeUpdate(text: string, chatId: number | string = 1001, firstName = 'Minh'): TelegramUpdate {
  return {
    message: {
      chat: { id: chatId, first_name: firstName },
      from: { username: 'minh_user' },
      text,
    },
  };
}

describe('processTelegramMessage', () => {
  const upsertMock = vi.fn().mockResolvedValue({ error: null });
  const fakeDb = {
    from: vi.fn(() => ({ upsert: upsertMock })),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSendTelegramMessage.mockResolvedValue(undefined);
    mockGetDbOrDeadLetter.mockResolvedValue(fakeDb);
    mockIsAllowed.mockResolvedValue(true);
    mockHandleAdminPairing.mockResolvedValue(null);
    mockWithMiddleware.mockImplementation(async (_chatId: string, fn: () => Promise<void>) => {
      await fn();
    });
  });

  it('returns ok immediately for non-text or missing-chat updates', async () => {
    const res1 = await processTelegramMessage({});
    expect(res1.status).toBe(200);
    const res2 = await processTelegramMessage({
      message: { chat: { id: '' }, text: 'hi' },
    });
    expect(res2.status).toBe(200);
    expect(mockDispatchTelegramCommand).not.toHaveBeenCalled();
  });

  it('delegates admin pairing commands when sender is admin', async () => {
    mockHandleAdminPairing.mockResolvedValueOnce(NextResponse.json({ ok: true, admin: true }));
    const res = await processTelegramMessage(makeUpdate('/pair_list', 999), '999');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, admin: true });
  });

  it('handles 32-char hex web pairing token: DB unavailable, invalid token, and valid token', async () => {
    const token = 'a'.repeat(32);

    mockGetDbOrDeadLetter.mockResolvedValueOnce(null);
    expect((await processTelegramMessage(makeUpdate(`/start ${token}`))).status).toBe(503);

    mockGetDbOrDeadLetter.mockResolvedValueOnce(fakeDb);
    mockConsumePairingToken.mockResolvedValueOnce(null);
    expect((await processTelegramMessage(makeUpdate(`/start ${token}`))).status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('1001', expect.stringContaining('invalid or expired'));

    mockGetDbOrDeadLetter.mockResolvedValueOnce(fakeDb).mockResolvedValueOnce(null);
    mockConsumePairingToken.mockResolvedValueOnce({ userId: 'u-1' });
    expect((await processTelegramMessage(makeUpdate(`/start ${token}`))).status).toBe(503);

    mockGetDbOrDeadLetter.mockResolvedValueOnce(fakeDb).mockResolvedValueOnce(fakeDb);
    mockConsumePairingToken.mockResolvedValueOnce({ userId: 'u-1' });
    expect((await processTelegramMessage(makeUpdate(`/start ${token}`))).status).toBe(200);
    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('1001', expect.stringContaining('Linked!'));
  });

  it('routes sales deep links, sales commands, and unpaired /start to lead greeting', async () => {
    mockIsAllowed.mockResolvedValue(false);

    await processTelegramMessage(makeUpdate('/start vid_123'));
    expect(mockHandleLeadGreeting).toHaveBeenCalledWith('1001', 'Minh', 'vid_123', 'minh_user');

    await processTelegramMessage(makeUpdate('/demo'));
    expect(mockHandleLeadGreeting).toHaveBeenCalledWith('1001', 'Minh', 'demo', 'minh_user');

    await processTelegramMessage(makeUpdate('/start'));
    expect(mockHandleLeadGreeting).toHaveBeenCalledWith('1001', 'Minh', null, 'minh_user');
  });

  it('requests pairing for unpaired non-public command and returns 503 if DB is down', async () => {
    mockIsAllowed.mockResolvedValueOnce(false);
    mockRequestPairing.mockResolvedValueOnce({ code: 'PAIR99' });
    const res = await processTelegramMessage(makeUpdate('/campaign'));
    expect(res.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('1001', expect.stringContaining('PAIR99'));

    mockGetDbOrDeadLetter.mockResolvedValueOnce(null);
    const dbDownRes = await processTelegramMessage(makeUpdate('/campaign'));
    expect(dbDownRes.status).toBe(503);
  });

  it('allows public commands for unpaired users and dispatches paired user commands', async () => {
    mockIsAllowed.mockResolvedValueOnce(false);
    const pubRes = await processTelegramMessage(makeUpdate('/help'));
    expect(pubRes.status).toBe(200);
    expect(mockDispatchTelegramCommand).toHaveBeenCalledWith('1001', '/help');

    mockIsAllowed.mockResolvedValueOnce(true);
    const pairedRes = await processTelegramMessage(makeUpdate('/status'));
    expect(pairedRes.status).toBe(200);
    expect(mockDispatchTelegramCommand).toHaveBeenCalledWith('1001', '/status');
  });
});
