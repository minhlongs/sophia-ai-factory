import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockGetDb,
  mockAcquireTerminalIpnLock,
  mockAcquireIpnLock,
  mockHasNowPaymentsRefundBarrier,
  mockRecordNowPaymentsRefundBarrier,
  mockMarkTerminalIpnProcessed,
  mockReleaseTerminalIpnLock,
  mockDispatchPaymentStatus,
  mockHandleIpnDlq,
} = vi.hoisted(() => ({
  mockGetDb: vi.fn(),
  mockAcquireTerminalIpnLock: vi.fn(),
  mockAcquireIpnLock: vi.fn(),
  mockHasNowPaymentsRefundBarrier: vi.fn(),
  mockRecordNowPaymentsRefundBarrier: vi.fn(),
  mockMarkTerminalIpnProcessed: vi.fn(),
  mockReleaseTerminalIpnLock: vi.fn(),
  mockDispatchPaymentStatus: vi.fn(),
  mockHandleIpnDlq: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/seed/r2/bucket-ops', () => ({
  writeDeadLetterToR2: vi.fn(),
  generateDeadLetterKey: vi.fn(() => 'dlq-key'),
}));

vi.mock('../nowpayments-ipn-db', () => ({
  getDb: mockGetDb,
}));

vi.mock('../ipn-handlers/lock-manager', () => ({
  acquireTerminalIpnLock: mockAcquireTerminalIpnLock,
  acquireIpnLock: mockAcquireIpnLock,
  hasNowPaymentsRefundBarrier: mockHasNowPaymentsRefundBarrier,
  recordNowPaymentsRefundBarrier: mockRecordNowPaymentsRefundBarrier,
  markTerminalIpnProcessed: mockMarkTerminalIpnProcessed,
  releaseTerminalIpnLock: mockReleaseTerminalIpnLock,
}));

vi.mock('../ipn-handlers/status-dispatcher', () => ({
  dispatchPaymentStatus: mockDispatchPaymentStatus,
  mapNonAcquiredLockResponse: vi.fn((status: string) => ({ success: false, message: status })),
}));

vi.mock('../ipn-handlers/dlq-handler', () => ({
  handleIpnDlq: mockHandleIpnDlq,
}));

import { processNowPaymentsIpn } from '../ipn-handlers/dispatcher';

describe('processNowPaymentsIpn — terminal lock release & rejected finished side-effects', () => {
  const mockRun = vi.fn();
  const mockPrepare = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockRun.mockResolvedValue({ meta: { changes: 1 } });
    mockPrepare.mockReturnValue({ bind: () => ({ run: mockRun }) });
    mockGetDb.mockReturnValue({ prepare: mockPrepare });
    mockAcquireTerminalIpnLock.mockResolvedValue({ status: 'acquired' });
    mockHasNowPaymentsRefundBarrier.mockResolvedValue(false);
    mockReleaseTerminalIpnLock.mockResolvedValue(undefined);
    mockMarkTerminalIpnProcessed.mockResolvedValue(undefined);
  });

  it('releases nowpayments_terminal lock immediately when acquireIpnLock throws', async () => {
    mockAcquireIpnLock.mockRejectedValue(new Error('D1 transient network error'));

    const result = await processNowPaymentsIpn({
      payment_id: 'pay-lock-1',
      payment_status: 'finished',
      price_amount: 199,
      price_currency: 'usd',
      order_id: 'sophia_user1_123',
    });

    expect(result).toEqual({ success: false, message: 'D1 transient network error' });
    expect(mockReleaseTerminalIpnLock).toHaveBeenCalledWith(expect.anything(), 'pay-lock-1');
    // Must not delete unacquired event lock or route to DLQ
    expect(mockPrepare).not.toHaveBeenCalledWith(expect.stringContaining('DELETE FROM payment_events'));
    expect(mockHandleIpnDlq).not.toHaveBeenCalled();
  });

  it('sets shouldRunPostPaymentSideEffects: false when finished IPN is rejected by dispatcher', async () => {
    mockAcquireIpnLock.mockResolvedValue({ status: 'acquired' });
    mockDispatchPaymentStatus.mockResolvedValue(false);

    const result = await processNowPaymentsIpn({
      payment_id: 'pay-rejected-1',
      payment_status: 'finished',
      price_amount: 1,
      price_currency: 'eur',
      order_id: 'sophia_user1_123',
    });

    expect(result).toEqual({
      success: true,
      message: 'Processed finished',
      shouldRunPostPaymentSideEffects: false,
    });
    expect(mockMarkTerminalIpnProcessed).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ payment_id: 'pay-rejected-1' }),
      'finished',
    );
  });
});
