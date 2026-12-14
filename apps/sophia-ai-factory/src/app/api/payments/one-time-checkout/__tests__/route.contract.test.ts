/**
 * Contract tests for /api/payments/one-time-checkout — NOWPayments one-time invoice schema.
 * Schema imported from route — skuId enum reflects live ONE_TIME_SKUS catalog.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { z } from 'zod';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUserFromHeaders: vi.fn(),
  createOneTimeCheckout: vi.fn(),
  createOneTimeInvoiceUrl: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (request: NextRequest) => Promise<Response>) => handler,
}));
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: mocks.getCurrentUserFromHeaders,
}));
vi.mock('@/tree/clients/nowpayments-client', () => ({
  createOneTimeCheckout: mocks.createOneTimeCheckout,
  createOneTimeInvoiceUrl: mocks.createOneTimeInvoiceUrl,
}));
vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              gte: () => ({
                order: () => ({
                  limit: () => ({
                    maybeSingle: mocks.maybeSingle,
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    }),
  }),
}));

import { oneTimeCheckoutSchema, POST } from '../route';

type CheckoutInput = z.infer<typeof oneTimeCheckoutSchema>;

const CSRF = 'test-csrf-token-one-time';
const csrfHeaders = { 'x-csrf-token': CSRF, cookie: `csrf-token=${CSRF}` };

describe('contract: api/payments/one-time-checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUserFromHeaders.mockResolvedValue(null);
    mocks.maybeSingle.mockResolvedValue({ data: null });
    mocks.createOneTimeCheckout.mockResolvedValue({
      invoiceUrl: 'https://nowpayments.io/payment?iid=test',
    });
  });

  it('returns 503 ONE_TIME_CHECKOUT_DISABLED while one-time checkout is temporarily paused', async () => {
    const response = await POST(
      new NextRequest('https://example.test/api/payments/one-time-checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...csrfHeaders },
        body: JSON.stringify({ skuId: 'STARTER_BUNDLE' }),
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: 'ONE_TIME_CHECKOUT_DISABLED' });
    expect(mocks.createOneTimeCheckout).not.toHaveBeenCalled();
  });

  describe('oneTimeCheckoutSchema', () => {
    const validMinimal: CheckoutInput = { skuId: 'STARTER_BUNDLE' };

    it('parses minimal valid body with only skuId', () => {
      const result = oneTimeCheckoutSchema.parse(validMinimal);
      expect(result.skuId).toBe('STARTER_BUNDLE');
      expect(result.customerEmail).toBeUndefined();
    });

    it('parses customerEmail and strips caller-supplied userId', () => {
      const result = oneTimeCheckoutSchema.parse({
        skuId: 'STARTER_BUNDLE',
        userId: 'user_abc',
        customerEmail: 'buyer@example.com',
      });
      expect(result.customerEmail).toBe('buyer@example.com');
      expect('userId' in result).toBe(false);
    });

    it('rejects unknown skuId — issues[0].path = ["skuId"]', () => {
      const result = oneTimeCheckoutSchema.safeParse({ skuId: 'UNKNOWN_BUNDLE' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('skuId');
      }
    });

    it('rejects malformed customerEmail — issues[0].path = ["customerEmail"]', () => {
      const result = oneTimeCheckoutSchema.safeParse({
        skuId: 'STARTER_BUNDLE',
        customerEmail: 'not-an-email',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('customerEmail');
      }
    });

    it('rejects missing skuId entirely', () => {
      const result = oneTimeCheckoutSchema.safeParse({ userId: 'user_x' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('skuId');
      }
    });

    it('inferred type matches expected shape (compile-time assertion)', () => {
      const body: CheckoutInput = validMinimal;
      expect(body.skuId).toBeDefined();
    });
  });
});
