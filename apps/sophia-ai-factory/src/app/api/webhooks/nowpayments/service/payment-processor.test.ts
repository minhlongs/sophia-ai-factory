import { beforeEach, describe, expect, it, vi } from 'vitest';

const { processTopupIpnMock, confirmCommercePaymentMock } = vi.hoisted(() => ({
  processTopupIpnMock: vi.fn(),
  confirmCommercePaymentMock: vi.fn(),
}));

vi.mock('@/land/billing/overage-topup', () => ({ processTopupIpn: processTopupIpnMock }));
vi.mock('@/land/commerce/commerce-payment', () => ({ confirmCommercePayment: confirmCommercePaymentMock }));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { processTopupIfApplicable, routeCommerceIpn } from './payment-processor';

describe('processTopupIfApplicable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    processTopupIpnMock.mockResolvedValue({ success: true, message: 'Top-up processed' });
  });

  it('forwards invoice and crypto amount fields to the top-up verifier', async () => {
    const ipn = {
      payment_id: 'payment-1',
      payment_status: 'finished' as const,
      price_amount: 1,
      price_currency: 'USD',
      pay_amount: 15,
      pay_currency: 'TRX',
      actually_paid: 15,
      order_id: 'topup_user1_123',
      invoice_id: 'invoice-1',
    };

    const response = await processTopupIfApplicable(ipn);

    expect(response?.status).toBe(200);
    expect(processTopupIpnMock).toHaveBeenCalledWith(ipn);
  });
});

describe('routeCommerceIpn', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('forwards priceCurrency, priceAmount, payAmount, and actuallyPaid to confirmCommercePayment', async () => {
    confirmCommercePaymentMock.mockResolvedValue({
      ok: true,
      value: { orderId: 'ord-1', status: 'paid', markedPaid: true, enqueued: true },
    });

    const response = await routeCommerceIpn({
      payment_id: 'pay-comm-1',
      payment_status: 'finished',
      order_id: 'ord-1',
      price_amount: 49,
      price_currency: 'USD',
      pay_amount: 49,
      pay_currency: 'USDTTRC20',
      actually_paid: 49,
    });

    expect(response?.status).toBe(200);
    expect(confirmCommercePaymentMock).toHaveBeenCalledWith({
      orderId: 'ord-1',
      paymentId: 'pay-comm-1',
      paymentStatus: 'finished',
      priceAmount: 49,
      priceCurrency: 'USD',
      payAmount: 49,
      actuallyPaid: 49,
      paidAmount: 49,
      paidCurrency: 'USDTTRC20',
    });
  });

  it('returns null on ORDER_NOT_FOUND so non-commerce orders fall through', async () => {
    confirmCommercePaymentMock.mockResolvedValue({
      ok: false,
      error: { code: 'ORDER_NOT_FOUND', message: 'not found' },
    });

    const response = await routeCommerceIpn({
      payment_id: 'pay-sub-1',
      payment_status: 'finished',
      order_id: 'sophia_user1_123',
      price_amount: 199,
      price_currency: 'USD',
    });

    expect(response).toBeNull();
  });

  it.each(['CURRENCY_MISMATCH', 'AMOUNT_MISMATCH', 'UNDERPAID'] as const)(
    'returns 500 when commerce verification rejects with %s',
    async (code) => {
      confirmCommercePaymentMock.mockResolvedValue({
        ok: false,
        error: { code, message: `Rejected: ${code}` },
      });

      const response = await routeCommerceIpn({
        payment_id: 'pay-comm-bad',
        payment_status: 'finished',
        order_id: 'ord-bad',
        price_amount: 1,
        price_currency: 'EUR',
        pay_amount: 10,
        actually_paid: 1,
      });

      expect(response?.status).toBe(500);
    },
  );
});
