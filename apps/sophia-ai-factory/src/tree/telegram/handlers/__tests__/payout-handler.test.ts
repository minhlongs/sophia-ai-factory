import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  getD1: vi.fn(),
}));

vi.mock('@/tree/telegram/handlers/utils', () => ({ sendMessage: mocks.sendMessage }));
vi.mock('@/seed/db/client', () => ({ getD1: mocks.getD1 }));

import { handlePayout } from '../payout-handler';

function makeDb() {
  return {
    prepare: vi.fn().mockImplementation((sql: string) => ({
      bind: vi.fn().mockReturnValue({
        first: vi.fn().mockResolvedValue(
          sql.includes('telegram_paired_chats')
            ? { paired_by: 'user_1' }
            : sql.includes('creator_profiles')
              ? { total_earnings_cents: 10000, total_paid_cents: 2000 }
              : { locked_cents: 1000 },
        ),
      }),
    })),
  };
}

describe('telegram handlePayout', () => {
  const originalFlag = process.env.FEATURE_PAYOS;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getD1.mockResolvedValue(makeDb());
  });

  afterEach(() => {
    if (originalFlag === undefined) delete process.env.FEATURE_PAYOS;
    else process.env.FEATURE_PAYOS = originalFlag;
  });

  it('sends USDT-only settlement copy when VN rails are on standby', async () => {
    process.env.FEATURE_PAYOS = 'false';

    await handlePayout('chat_1');

    expect(mocks.sendMessage).toHaveBeenCalledTimes(1);
    const message = String(mocks.sendMessage.mock.calls[0][1]);
    expect(message).toContain('USDT TRC20 / ERC20* (NOWPayments)');
    expect(message).toContain('Phương thức: USDT (NOWPayments)');
    expect(message).not.toContain('VietQR');
  });

  it('includes VietQR settlement copy when VN rails are enabled', async () => {
    process.env.FEATURE_PAYOS = 'true';

    await handlePayout('chat_1');

    const message = String(mocks.sendMessage.mock.calls[0][1]);
    expect(message).toContain('VietQR Instant 24/7');
    expect(message).toContain('Phương thức: VietQR hoặc USDT');
  });

  it('reports database unavailability without querying', async () => {
    mocks.getD1.mockResolvedValue(null);

    await handlePayout('chat_1');

    expect(mocks.sendMessage).toHaveBeenCalledWith(
      'chat_1',
      expect.stringContaining('Database connection temporarily unavailable'),
    );
  });

  it('reports a friendly failure when metrics lookup throws', async () => {
    mocks.getD1.mockResolvedValue({
      prepare: vi.fn().mockImplementation(() => {
        throw new Error('db exploded');
      }),
    });

    await handlePayout('chat_1');

    expect(mocks.sendMessage).toHaveBeenCalledWith(
      'chat_1',
      expect.stringContaining('Failed to retrieve payout metrics'),
    );
  });
});
