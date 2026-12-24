import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TelegramUpdate } from '../telegram-types';

const mockSendTelegramMessage = vi.hoisted(() => vi.fn());
const mockApprovePairing = vi.hoisted(() => vi.fn());
const mockListPaired = vi.hoisted(() => vi.fn());
const mockRevokePairing = vi.hoisted(() => vi.fn());
const mockGetDbOrDeadLetter = vi.hoisted(() => vi.fn());

vi.mock('@/tree/telegram/telegram-client', () => ({
  sendTelegramMessage: mockSendTelegramMessage,
}));

vi.mock('@/tree/telegram/pairing', () => ({
  approvePairing: mockApprovePairing,
  listPaired: mockListPaired,
  revokePairing: mockRevokePairing,
}));

vi.mock('../telegram-dead-letter', () => ({
  getDbOrDeadLetter: mockGetDbOrDeadLetter,
}));

import { handleAdminPairing } from '../telegram-admin-pairing';

describe('handleAdminPairing', () => {
  const fakeDb = {} as unknown as Awaited<ReturnType<typeof mockGetDbOrDeadLetter>>;
  const update: TelegramUpdate = {};

  beforeEach(() => {
    vi.clearAllMocks();
    mockSendTelegramMessage.mockResolvedValue(undefined);
    mockGetDbOrDeadLetter.mockResolvedValue(fakeDb);
  });

  it('returns null for non-pairing admin text', async () => {
    const res = await handleAdminPairing('admin-1', '/status', update);
    expect(res).toBeNull();
  });

  it('handles /pair_approve usage, DB unavailable, not found, and success', async () => {
    const usageRes = await handleAdminPairing('admin-1', '/pair_approve', update);
    expect(usageRes?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('admin-1', expect.stringContaining('Usage:'));

    mockGetDbOrDeadLetter.mockResolvedValueOnce(null);
    const dbDownRes = await handleAdminPairing('admin-1', '/pair_approve ABC123', update);
    expect(dbDownRes?.status).toBe(503);

    mockApprovePairing.mockResolvedValueOnce(null);
    const expiredRes = await handleAdminPairing('admin-1', '/pair_approve ABC123', update);
    expect(expiredRes?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('admin-1', 'Code not found or expired.');

    mockApprovePairing.mockResolvedValueOnce({ chatId: 'user-99' });
    const okRes = await handleAdminPairing('admin-1', '/pair_approve GOOD1', update);
    expect(okRes?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('user-99', expect.stringContaining('approved'));
  });

  it('handles /pair_list DB unavailable, empty list, and populated list', async () => {
    mockGetDbOrDeadLetter.mockResolvedValueOnce(null);
    expect((await handleAdminPairing('admin-1', '/pair_list', update))?.status).toBe(503);

    mockListPaired.mockResolvedValueOnce([]);
    expect((await handleAdminPairing('admin-1', '/pair_list', update))?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('admin-1', 'No paired chats.');

    mockListPaired.mockResolvedValueOnce([
      { chat_id: 'c1', first_name: 'Alice', paired_at: '2026-12-01T10:00:00Z' },
      { chat_id: 'c2', first_name: null, paired_at: '2026-12-02T10:00:00Z' },
    ]);
    expect((await handleAdminPairing('admin-1', '/pair_list', update))?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith(
      'admin-1',
      expect.stringContaining('Paired chats:'),
    );
  });

  it('handles /pair_revoke usage, DB unavailable, removed, and not found', async () => {
    expect((await handleAdminPairing('admin-1', '/pair_revoke', update))?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('admin-1', expect.stringContaining('Usage:'));

    mockGetDbOrDeadLetter.mockResolvedValueOnce(null);
    expect((await handleAdminPairing('admin-1', '/pair_revoke c1', update))?.status).toBe(503);

    mockRevokePairing.mockResolvedValueOnce(true);
    expect((await handleAdminPairing('admin-1', '/pair_revoke c1', update))?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('admin-1', 'Revoked `c1`.');

    mockRevokePairing.mockResolvedValueOnce(false);
    expect((await handleAdminPairing('admin-1', '/pair_revoke c2', update))?.status).toBe(200);
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('admin-1', 'Chat `c2` not found.');
  });
});
