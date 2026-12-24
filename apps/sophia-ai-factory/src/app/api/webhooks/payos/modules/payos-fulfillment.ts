import { getD1Raw } from '@/seed/db/client';
import { recordAudit } from '@/seed/db/audit/audit-log';
import { track } from '@/tree/signals/track';
import { D1Events } from '@/tree/signals/d1-event-types';
import { safelyRecordAffiliateCommission } from '@/tree/affiliates/affiliate-attribution';
import { logger } from '@/seed/utils/logger-utility';
import type { Tier } from '@/seed/types';
import type { PendingOrder } from '@/land/orders/pending-order-types';
import type { DbClient } from './payos-idempotency';
import { resolvePayOsInitialMcuGrant } from './payos-subscription';
import { dispatchPayOsNotificationsAndTags } from './payos-fulfillment-notifications';
export { dispatchPayOsNotificationsAndTags } from './payos-fulfillment-notifications';

export interface PayOsFulfillmentParams {
  db: DbClient;
  userId: string;
  tier: Tier;
  order: PendingOrder;
  paymentLinkId: number | string;
  amount: number;
  orgId: string;
  periodEnd: string;
  isLifetime: boolean;
}

interface RawPreparedDb {
  prepare?: (sql: string) => {
    bind: (...args: unknown[]) => { run?: () => Promise<{ meta?: { changes?: number } }> };
  };
}

async function provisionInitialMcuCredits(params: PayOsFulfillmentParams): Promise<void> {
  const { db, userId, tier, order, paymentLinkId, amount } = params;
  const mcuGrant = resolvePayOsInitialMcuGrant(tier, order.period);
  if (mcuGrant <= 0) return;

  const rawDb = db.unwrap() as RawPreparedDb;
  if (typeof rawDb?.prepare !== 'function') return;

  try {
    const nowSec = Math.floor(Date.now() / 1000);
    const paymentRef = `payos_order_${order.order_id}`;
    const txStmt = rawDb
      .prepare(
        `INSERT INTO mcu_transactions (user_id, delta, reason, metadata, payment_reference)
         VALUES (?1, ?2, 'PAYOS_SUBSCRIPTION_ACTIVATION', ?3, ?4)
         ON CONFLICT(payment_reference) WHERE payment_reference IS NOT NULL DO NOTHING`,
      )
      .bind(
        userId,
        mcuGrant,
        JSON.stringify({ orderId: order.order_id, tier, period: order.period ?? 'monthly', amountVnd: amount }),
        paymentRef,
      );
    const txRes = typeof txStmt.run === 'function' ? await txStmt.run() : { meta: { changes: 0 } };
    if (txRes?.meta?.changes !== 1) return;

    const balStmt = rawDb
      .prepare(
        `INSERT INTO user_mcu_balance (user_id, credits_remaining, credits_total_purchased, updated_at)
         VALUES (?1, ?2, ?2, ?3)
         ON CONFLICT(user_id) DO UPDATE SET
           credits_remaining = credits_remaining + excluded.credits_remaining,
           credits_total_purchased = credits_total_purchased + excluded.credits_total_purchased,
           updated_at = excluded.updated_at`,
      )
      .bind(userId, mcuGrant, nowSec);
    if (typeof balStmt.run === 'function') {
      await balStmt.run();
    }
  } catch (mcuErr) {
    logger.warn('[PayOS Webhook] Initial MCU provisioning skipped (non-fatal)', {
      paymentLinkId,
      userId,
      error: String(mcuErr),
    });
  }
}

async function recordPayOsAffiliateAttribution(params: PayOsFulfillmentParams): Promise<void> {
  const { userId, order, paymentLinkId, amount } = params;
  try {
    const d1 = await getD1Raw();
    const usdAmountCents =
      typeof order.amount_usd_cents === 'number' && order.amount_usd_cents > 0
        ? Math.round(order.amount_usd_cents)
        : Math.round((amount / 25_000) * 100);
    await safelyRecordAffiliateCommission(
      {
        provider: 'payos',
        paymentId: String(paymentLinkId),
        orderId: order.order_id,
        customerId: userId,
        grossAmountCents: usdAmountCents,
        currency: 'USD',
      },
      d1,
    );
  } catch (affErr) {
    logger.warn('[PayOS Webhook] Affiliate attribution failed (non-fatal)', {
      paymentLinkId,
      error: String(affErr),
    });
  }
}

export async function processPayOsPostFulfillment(params: PayOsFulfillmentParams): Promise<void> {
  const { userId, tier, paymentLinkId, amount, orgId, periodEnd, isLifetime } = params;

  await provisionInitialMcuCredits(params);
  await recordPayOsAffiliateAttribution(params);

  try {
    const d1 = await getD1Raw();
    await recordAudit(d1, {
      tableName: 'subscriptions',
      rowId: orgId,
      action: 'update',
      actorId: userId,
      after: {
        tier,
        plan: tier.toLowerCase(),
        status: 'active',
        periodEnd,
        paymentId: `payos_${paymentLinkId}`,
        provider: 'payos',
        amountVnd: amount,
      },
    });
  } catch {
    /* non-fatal */
  }

  track(
    D1Events.PAYMENT_SUCCESS,
    'webhook',
    {
      provider: 'payos',
      payment_link_id: paymentLinkId,
      amount_vnd: amount,
      tier,
    },
    userId,
  );
  track(
    D1Events.TIER_CONVERSION,
    userId,
    {
      to_tier: tier,
      provider: 'payos',
      amount_vnd: amount,
    },
    userId,
  );

  logger.info('[PayOS Webhook] Tier activated', { userId, tier, orgId, isLifetime, periodEnd });

  await dispatchPayOsNotificationsAndTags(params);
}
