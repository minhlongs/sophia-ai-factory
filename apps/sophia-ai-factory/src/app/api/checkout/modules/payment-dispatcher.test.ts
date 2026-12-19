import { describe, it, expect, vi, beforeEach } from 'vitest';
import { dispatchPaymentMethod } from './payment-dispatcher';

vi.mock('@/tree/clients/nowpayments-client', () => ({
  createCheckout: vi.fn().mockResolvedValue({ invoiceUrl: 'https://nowpayments.io/invoice/123' }),
}));

vi.mock('@/land/orders/pending-order-repo', () => ({
  writeOrder: vi.fn().mockResolvedValue({ id: 'ord-123' }),
}));

vi.mock('./payment-dispatcher-providers', () => ({
  dispatchPayOsMethod: vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 })),
}));

describe('payment-dispatcher (strict offline/cash rejection)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects offline payment method with structured 400 error', async () => {
    const res = await dispatchPaymentMethod({
      paymentMethod: 'offline',
      tier: 'BASIC',
      userId: 'user-1',
      period: 'monthly',
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toMatchObject({
      code: 'OFFLINE_PAYMENT_DISABLED',
      error: expect.stringContaining('NOWPayments'),
    });
  });

  it('rejects cash payment method with structured 400 error', async () => {
    const res = await dispatchPaymentMethod({
      paymentMethod: 'cash',
      tier: 'PREMIUM',
      userId: 'user-2',
      period: 'yearly',
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toMatchObject({
      code: 'OFFLINE_PAYMENT_DISABLED',
      error: expect.stringContaining('NOWPayments'),
    });
  });

  it('keeps NOWPayments checkout flow intact and returns invoice URL', async () => {
    const res = await dispatchPaymentMethod({
      paymentMethod: 'nowpayments',
      tier: 'PREMIUM',
      userId: 'user-3',
      period: 'monthly',
      finalAmountCents: 9900,
      customerEmail: 'ceo@brand.test',
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      url: 'https://nowpayments.io/invoice/123',
      discountedPriceCents: 9900,
    });
  });
});
