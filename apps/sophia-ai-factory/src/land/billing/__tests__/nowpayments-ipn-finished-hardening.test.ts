import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockGetTierByInvoiceId,
  mockLookupInvoice,
  mockGetOrderById,
  mockGetD1,
  mockGetDb,
  mockResolveOrgId,
  mockActivateSubscriptionForOrg,
  mockRunPostActivationWorkflow,
  mockInsertPurchase,
  mockMarkPaid,
  mockRunOneTimePostPaymentEffects,
  mockMarkUnderpaid,
} = vi.hoisted(() => ({
  mockGetTierByInvoiceId: vi.fn(),
  mockLookupInvoice: vi.fn(),
  mockGetOrderById: vi.fn(),
  mockGetD1: vi.fn(),
  mockGetDb: vi.fn(),
  mockResolveOrgId: vi.fn(),
  mockActivateSubscriptionForOrg: vi.fn(),
  mockRunPostActivationWorkflow: vi.fn(),
  mockInsertPurchase: vi.fn(),
  mockMarkPaid: vi.fn(),
  mockRunOneTimePostPaymentEffects: vi.fn(),
  mockMarkUnderpaid: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@/tree/clients/nowpayments-client', () => ({
  getTierByInvoiceId: mockGetTierByInvoiceId,
  lookupInvoice: mockLookupInvoice,
  NOWPAYMENTS_TIERS: {
    BASIC: { tier: 'BASIC', price: 199, yearlyPrice: 1990 },
    PREMIUM: { tier: 'PREMIUM', price: 399, yearlyPrice: 3990 },
  },
}));

vi.mock('@/land/orders/pending-order-repo', () => ({
  getOrderById: mockGetOrderById,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
  createServerClient: mockGetDb,
}));

vi.mock('../nowpayments-ipn-db', () => ({
  getDb: mockGetDb,
  parseUserIdFromOrderId: (orderId: string) => {
    const parts = orderId.split('_');
    return parts.length >= 3 && parts[0] === 'sophia' ? parts[1] : null;
  },
}));

vi.mock('@/seed/auth/workspace-access', () => ({
  resolveOrgId: mockResolveOrgId,
}));

vi.mock('../nowpayments-subscription-activate', () => ({
  activateSubscriptionForOrg: mockActivateSubscriptionForOrg,
}));

vi.mock('../nowpayments-post-purchase', () => ({
  runPostActivationWorkflow: mockRunPostActivationWorkflow,
}));

vi.mock('@/seed/db/repositories/user-purchases-repo', () => ({
  insertPurchase: mockInsertPurchase,
  markPaid: mockMarkPaid,
  markRefunded: vi.fn(),
  getByPaymentId: vi.fn(),
}));

vi.mock('../ipn/one-time-post-payment-effects', () => ({
  runOneTimePostPaymentEffects: mockRunOneTimePostPaymentEffects,
}));

vi.mock('../nowpayments-ipn-underpaid', () => ({
  UNDERPAYMENT_THRESHOLD: 0.99,
  markUnderpaid: mockMarkUnderpaid,
}));

import { handleFinished } from '../nowpayments-ipn-finished';
import { handleOneTimeFinished } from '../ipn/nowpayments-ipn-service';
import { dispatchFinished } from '../nowpayments-ipn-dispatch';
import type { NowPaymentsIpnPayload } from '../nowpayments-ipn-handlers';

function makeIpn(overrides: Partial<NowPaymentsIpnPayload> = {}): NowPaymentsIpnPayload {
  return {
    payment_id: 'pay-hardening-1',
    payment_status: 'finished',
    invoice_id: 'dyn-inv-1',
    order_id: 'sophia_user1_1700000000',
    price_amount: 199,
    price_currency: 'usd',
    pay_amount: 199,
    pay_currency: 'USDTTRC20',
    actually_paid: 199,
    ...overrides,
  };
}

function makePendingOrder(overrides: Record<string, unknown> = {}) {
  return {
    order_id: 'sophia_user1_1700000000',
    user_id: 'user1',
    tier: 'BASIC',
    period: 'monthly',
    payment_method: 'nowpayments',
    amount_usd_cents: 19900,
    status: 'pending',
    ...overrides,
  };
}

describe('handleFinished — pending_orders binding & fail-closed pricing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetD1.mockResolvedValue({});
    mockGetDb.mockReturnValue({ from: vi.fn(() => ({ insert: vi.fn() })) });
    mockResolveOrgId.mockResolvedValue('org-1');
    mockActivateSubscriptionForOrg.mockResolvedValue(undefined);
    mockRunPostActivationWorkflow.mockResolvedValue(undefined);
  });

  it('activates and returns success(true) for valid pending_orders fallback', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder());

    const result = await handleFinished(makeIpn());

    expect(result).toEqual({ ok: true, value: true });
    expect(mockActivateSubscriptionForOrg).toHaveBeenCalledTimes(1);
  });

  it('rejects and returns success(false) when pending_orders payment_method is not nowpayments', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder({ payment_method: 'payos' }));

    const result = await handleFinished(makeIpn());

    expect(result).toEqual({ ok: true, value: false });
    expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
  });

  it.each(['completed', 'expired', 'failed'] as const)(
    'rejects and returns success(false) when pending_orders status is %s',
    async (status) => {
      mockGetTierByInvoiceId.mockReturnValue(null);
      mockGetOrderById.mockResolvedValue(makePendingOrder({ status }));

      const result = await handleFinished(makeIpn());

      expect(result).toEqual({ ok: true, value: false });
      expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
    },
  );

  it('rejects and returns success(false) when pending_orders user_id mismatches order_id user', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder({ user_id: 'other-user' }));

    const result = await handleFinished(makeIpn());

    expect(result).toEqual({ ok: true, value: false });
    expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
  });

  it('fails closed and returns success(false) when expectedPrice is undefined', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(
      makePendingOrder({ tier: 'UNKNOWN_TIER', amount_usd_cents: 0 }),
    );

    const result = await handleFinished(makeIpn());

    expect(result).toEqual({ ok: true, value: false });
    expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
  });

  it('fails closed and returns success(false) when ipn.price_amount is missing', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder());

    const result = await handleFinished(makeIpn({ price_amount: undefined as unknown as number }));

    expect(result).toEqual({ ok: true, value: false });
    expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
  });

  it('rejects non-USD price_currency and returns success(false)', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder());

    const result = await handleFinished(makeIpn({ price_currency: 'eur' }));

    expect(result).toEqual({ ok: true, value: false });
    expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
  });

  it('rejects underpaid crypto amount and returns success(false)', async () => {
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder());

    const result = await handleFinished(makeIpn({ actually_paid: 100 }));

    expect(result).toEqual({ ok: true, value: false });
    expect(mockActivateSubscriptionForOrg).not.toHaveBeenCalled();
  });
});

describe('dispatchFinished — returns false on rejected finished IPNs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetD1.mockResolvedValue({});
    mockGetDb.mockReturnValue({ from: vi.fn(() => ({ insert: vi.fn() })) });
    mockResolveOrgId.mockResolvedValue('org-1');
  });

  it('returns false when invoice_id is unknown and order_id is missing', async () => {
    mockLookupInvoice.mockReturnValue(null);

    const dispatched = await dispatchFinished(
      makeIpn({ invoice_id: 'unknown-inv', order_id: undefined }),
    );

    expect(dispatched).toBe(false);
  });

  it('returns false when dynamic subscription IPN is rejected', async () => {
    mockLookupInvoice.mockReturnValue(null);
    mockGetTierByInvoiceId.mockReturnValue(null);
    mockGetOrderById.mockResolvedValue(makePendingOrder({ payment_method: 'payos' }));

    const dispatched = await dispatchFinished(makeIpn());

    expect(dispatched).toBe(false);
  });

  it('returns false when one-time IPN fails currency/amount verification', async () => {
    const sku = {
      id: 'STARTER_BUNDLE' as const,
      label_vi: 'Gói Khởi Đầu',
      label_en: 'Starter Bundle',
      priceUsd: 49,
      credits: 10,
      ttlMonths: 3,
      invoiceId: 'one-time-inv',
    };
    mockLookupInvoice.mockReturnValue({ kind: 'one_time', sku });

    const dispatched = await dispatchFinished(
      makeIpn({ invoice_id: 'one-time-inv', price_amount: 49, price_currency: 'EUR', pay_amount: 49, actually_paid: 49 }),
    );

    expect(dispatched).toBe(false);
    expect(mockInsertPurchase).not.toHaveBeenCalled();
  });

  it('returns true when one-time IPN succeeds', async () => {
    const sku = {
      id: 'STARTER_BUNDLE' as const,
      label_vi: 'Gói Khởi Đầu',
      label_en: 'Starter Bundle',
      priceUsd: 49,
      credits: 10,
      ttlMonths: 3,
      invoiceId: 'one-time-inv',
    };
    mockInsertPurchase.mockResolvedValue('purch-1');
    mockMarkPaid.mockResolvedValue(undefined);
    mockRunOneTimePostPaymentEffects.mockResolvedValue(undefined);

    const res = await handleOneTimeFinished(
      makeIpn({ invoice_id: 'one-time-inv', price_amount: 49, price_currency: 'usd', pay_amount: 49, actually_paid: 49 }),
      sku,
    );

    expect(res).toEqual({ ok: true, value: true });
  });
});
