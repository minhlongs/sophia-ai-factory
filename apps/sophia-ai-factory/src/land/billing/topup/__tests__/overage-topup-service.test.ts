import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processTopupIpn } from '../overage-topup-service';
import type { TopupIpnPayload } from '../types';

const mockRun = vi.fn();
const mockBind = vi.fn(() => ({ run: mockRun }));
const mockPrepare = vi.fn(() => ({ bind: mockBind }));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(() => ({
    prepare: mockPrepare,
  })),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

const mockAcquireTopupEventLock = vi.fn();
vi.mock('../overage-topup-helpers', () => ({
  acquireTopupEventLock: (...args: unknown[]) => mockAcquireTopupEventLock(...args),
}));

const mockExecuteLockedTopupFulfillment = vi.fn();
vi.mock('../overage-topup-fulfillment', () => ({
  executeLockedTopupFulfillment: (...args: unknown[]) => mockExecuteLockedTopupFulfillment(...args),
}));

const mockAcquireTerminalIpnLock = vi.fn();
const mockHasNowPaymentsRefundBarrier = vi.fn();
const mockMarkTerminalIpnProcessed = vi.fn();
const mockRecordNowPaymentsRefundBarrier = vi.fn();
const mockReleaseTerminalIpnLock = vi.fn();

vi.mock('../../ipn-handlers/terminal-lock-manager', () => ({
  acquireTerminalIpnLock: (...args: unknown[]) => mockAcquireTerminalIpnLock(...args),
  hasNowPaymentsRefundBarrier: (...args: unknown[]) => mockHasNowPaymentsRefundBarrier(...args),
  markTerminalIpnProcessed: (...args: unknown[]) => mockMarkTerminalIpnProcessed(...args),
  recordNowPaymentsRefundBarrier: (...args: unknown[]) => mockRecordNowPaymentsRefundBarrier(...args),
  releaseTerminalIpnLock: (...args: unknown[]) => mockReleaseTerminalIpnLock(...args),
}));

const mockMapNonAcquiredLockResponse = vi.fn();
vi.mock('../../ipn-handlers/status-dispatcher', () => ({
  mapNonAcquiredLockResponse: (...args: unknown[]) => mockMapNonAcquiredLockResponse(...args),
}));

function makeIpn(overrides: Partial<TopupIpnPayload> = {}): TopupIpnPayload {
  return {
    payment_id: 'pay-123',
    payment_status: 'finished',
    order_id: 'topup_user1_100',
    price_amount: 10,
    price_currency: 'usd',
    actually_paid: 10,
    ...overrides,
  };
}

describe('overage-topup-service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRun.mockResolvedValue({ success: true });
  });

  it('rejects orders without topup_ prefix', async () => {
    const res = await processTopupIpn(makeIpn({ order_id: 'sub_123' }));
    expect(res).toEqual({ success: false, message: 'Not a top-up order' });
  });

  it('processes a finished topup IPN on the happy path', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockResolvedValue(false);
    mockAcquireTopupEventLock.mockResolvedValue({ acquired: true });
    mockExecuteLockedTopupFulfillment.mockResolvedValue({ success: true, message: 'Granted' });

    const res = await processTopupIpn(makeIpn());
    expect(res).toEqual({ success: true, message: 'Granted' });
    expect(mockExecuteLockedTopupFulfillment).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ payment_id: 'pay-123' }),
      'topup_pay-123_finished',
      'finished',
    );
  });

  it('returns mapped response when terminal lock is not acquired', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'already_processed' });
    mockMapNonAcquiredLockResponse.mockReturnValue({ success: true, message: 'Already processed' });

    const res = await processTopupIpn(makeIpn());
    expect(res).toEqual({ success: true, message: 'Already processed' });
    expect(mockAcquireTopupEventLock).not.toHaveBeenCalled();
  });

  it('ignores finished event when refund barrier exists', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockResolvedValue(true);

    const res = await processTopupIpn(makeIpn({ payment_status: 'finished' }));
    expect(res).toEqual({ success: true, message: 'Ignored finished event after refund' });
    expect(mockMarkTerminalIpnProcessed).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'refunded');
  });

  it('records refund barrier for refunded terminal status', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockRecordNowPaymentsRefundBarrier.mockResolvedValue(undefined);
    mockAcquireTopupEventLock.mockResolvedValue({ acquired: true });
    mockExecuteLockedTopupFulfillment.mockResolvedValue({ success: true, message: 'Refunded' });

    const res = await processTopupIpn(makeIpn({ payment_status: 'refunded' }));
    expect(res).toEqual({ success: true, message: 'Refunded' });
    expect(mockRecordNowPaymentsRefundBarrier).toHaveBeenCalledWith(expect.anything(), 'pay-123');
  });

  it('releases terminal lock when terminal guard throws', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockRejectedValue(new Error('barrier db error'));

    const res = await processTopupIpn(makeIpn());
    expect(res).toEqual({ success: false, message: 'barrier db error' });
    expect(mockReleaseTerminalIpnLock).toHaveBeenCalledWith(expect.anything(), 'pay-123');
  });

  it('handles non-Error throw in terminal guard', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockRejectedValue('boom');

    const res = await processTopupIpn(makeIpn());
    expect(res).toEqual({ success: false, message: 'Terminal payment guard failed' });
  });

  it('finalizes non-acquired event lock with Already processed vs other messages', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockResolvedValue(false);
    mockAcquireTopupEventLock.mockResolvedValueOnce({
      acquired: false,
      response: { success: true, message: 'Already processed' },
    });

    const res1 = await processTopupIpn(makeIpn());
    expect(res1).toEqual({ success: true, message: 'Already processed' });
    expect(mockMarkTerminalIpnProcessed).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'finished');

    mockAcquireTopupEventLock.mockResolvedValueOnce({
      acquired: false,
      response: { success: false, message: 'In progress' },
    });
    const res2 = await processTopupIpn(makeIpn());
    expect(res2).toEqual({ success: false, message: 'In progress' });
    expect(mockReleaseTerminalIpnLock).toHaveBeenCalledWith(expect.anything(), 'pay-123');
  });

  it('releases terminal lock when acquireTopupEventLock throws', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockResolvedValue(false);
    mockAcquireTopupEventLock.mockRejectedValueOnce(new Error('lock err'));

    const res1 = await processTopupIpn(makeIpn());
    expect(res1).toEqual({ success: false, message: 'lock err' });
    expect(mockReleaseTerminalIpnLock).toHaveBeenCalledWith(expect.anything(), 'pay-123');

    mockAcquireTopupEventLock.mockRejectedValueOnce('raw');
    const res2 = await processTopupIpn(makeIpn({ payment_status: 'confirming' }));
    expect(res2).toEqual({ success: false, message: 'Database query failure' });
  });

  it('releases locks best-effort when fulfillment throws (including when cleanup throws)', async () => {
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockResolvedValue(false);
    mockAcquireTopupEventLock.mockResolvedValue({ acquired: true });
    mockExecuteLockedTopupFulfillment.mockRejectedValueOnce(new Error('fulfill fail'));
    mockRun.mockRejectedValueOnce(new Error('delete lock failed'));
    mockReleaseTerminalIpnLock.mockRejectedValueOnce(new Error('release terminal failed'));

    const res1 = await processTopupIpn(makeIpn());
    expect(res1).toEqual({ success: false, message: 'fulfill fail' });

    // Non-terminal status failure path
    mockExecuteLockedTopupFulfillment.mockRejectedValueOnce('non-error fail');
    const res2 = await processTopupIpn(makeIpn({ payment_status: 'waiting' }));
    expect(res2).toEqual({ success: false, message: 'Processing failed' });
  });
});
