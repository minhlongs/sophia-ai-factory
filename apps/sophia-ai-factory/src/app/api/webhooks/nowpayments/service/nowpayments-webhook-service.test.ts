import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  mockProcessNowPaymentsIpn,
  mockGetNowPaymentsIpnSecret,
  mockReadAndLimitRequestBody,
  mockVerifyAndParseIpnPayload,
  mockRouteCommerceIpn,
  mockProcessTopupIfApplicable,
  mockHandlePostPaymentSideEffects,
  mockTrack,
} = vi.hoisted(() => ({
  mockProcessNowPaymentsIpn: vi.fn(),
  mockGetNowPaymentsIpnSecret: vi.fn(),
  mockReadAndLimitRequestBody: vi.fn(),
  mockVerifyAndParseIpnPayload: vi.fn(),
  mockRouteCommerceIpn: vi.fn(),
  mockProcessTopupIfApplicable: vi.fn(),
  mockHandlePostPaymentSideEffects: vi.fn(),
  mockTrack: vi.fn(),
}));

vi.mock('@/land/billing/nowpayments-ipn-handlers', () => ({
  processNowPaymentsIpn: mockProcessNowPaymentsIpn,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/tree/signals/track', () => ({
  track: mockTrack,
}));

vi.mock('@/tree/signals/d1-event-types', () => ({
  D1Events: { PAYMENT_FAILED: 'payment_failed' },
}));

vi.mock('./signature-verifier', () => ({
  getNowPaymentsIpnSecret: mockGetNowPaymentsIpnSecret,
  readAndLimitRequestBody: mockReadAndLimitRequestBody,
  verifyAndParseIpnPayload: mockVerifyAndParseIpnPayload,
}));

vi.mock('./payment-processor', () => ({
  routeCommerceIpn: mockRouteCommerceIpn,
  processTopupIfApplicable: mockProcessTopupIfApplicable,
  handlePostPaymentSideEffects: mockHandlePostPaymentSideEffects,
}));

import { handleNowPaymentsPost } from './nowpayments-webhook-service';

describe('handleNowPaymentsPost — post-payment side effects suppression', () => {
  const sampleIpn = {
    payment_id: 'pay-svc-1',
    payment_status: 'finished' as const,
    price_amount: 199,
    price_currency: 'usd',
    order_id: 'sophia_user1_123',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetNowPaymentsIpnSecret.mockReturnValue('secret');
    mockReadAndLimitRequestBody.mockResolvedValue({ success: true, rawBody: '{}' });
    mockVerifyAndParseIpnPayload.mockResolvedValue({ success: true, ipn: sampleIpn });
    mockProcessTopupIfApplicable.mockResolvedValue(null);
    mockRouteCommerceIpn.mockResolvedValue(null);
    mockHandlePostPaymentSideEffects.mockResolvedValue(undefined);
  });

  it('does NOT fire handlePostPaymentSideEffects when finished IPN is rejected (shouldRunPostPaymentSideEffects: false)', async () => {
    mockProcessNowPaymentsIpn.mockResolvedValue({
      success: true,
      message: 'Processed finished',
      shouldRunPostPaymentSideEffects: false,
    });

    const req = new NextRequest('http://localhost/api/webhooks/nowpayments', {
      method: 'POST',
      headers: { 'x-nowpayments-sig': 'valid-sig' },
      body: '{}',
    });

    const res = await handleNowPaymentsPost(req);

    expect(res.status).toBe(200);
    expect(mockHandlePostPaymentSideEffects).not.toHaveBeenCalled();
  });

  it('fires handlePostPaymentSideEffects when finished IPN is accepted', async () => {
    mockProcessNowPaymentsIpn.mockResolvedValue({
      success: true,
      message: 'Processed finished',
    });

    const req = new NextRequest('http://localhost/api/webhooks/nowpayments', {
      method: 'POST',
      headers: { 'x-nowpayments-sig': 'valid-sig' },
      body: '{}',
    });

    const res = await handleNowPaymentsPost(req);

    expect(res.status).toBe(200);
    expect(mockHandlePostPaymentSideEffects).toHaveBeenCalledWith(sampleIpn);
  });
});
