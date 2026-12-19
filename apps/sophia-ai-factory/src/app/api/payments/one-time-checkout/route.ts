/**
 * POST /api/payments/one-time-checkout
 *
 * Creates a NOWPayments invoice URL for one-time bundle purchase.
 *
 * P0.5: Backend dedupe guard — if user already has a pending purchase
 * for the same SKU created in the last 30 minutes, return the EXISTING
 * invoice URL instead of creating a new one. Prevents double-invoice on
 * rapid re-clicks or page refresh.
 *
 * @module app/api/payments/one-time-checkout
 */

import { NextRequest, NextResponse } from 'next/server';
import { withRateLimit } from '@/forest/middleware/rate-limit-wrapper';
import { oneTimeCheckoutSchema } from './one-time-checkout-helpers';

export { oneTimeCheckoutSchema };

export const POST = withRateLimit(async function POST(_request: NextRequest) {
  return NextResponse.json(
    {
      code: 'ONE_TIME_CHECKOUT_DISABLED',
      error:
        'One-time SKU checkout is temporarily paused to prevent dynamic invoice fulfillment gaps. Please purchase a subscription plan via /api/checkout.',
    },
    { status: 503 },
  );
}, { addHeaders: true, config: { intervalMs: 60000, maxRequests: 10 } });
