import { getCommittedPayOsPilotReceipt } from '@/land/payments/payos-gateway/payos-pilot-receipt';
import { OPTION_A_PILOT_CONTRACT } from '@/seed/config/tiers/option-a-pilot-contract';
import { getD1Raw } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import type { PayOsFulfillmentParams } from './payos-fulfillment';

function resolvePayOsBillingPeriod(
  isLifetime: boolean,
  orderPeriod: string | null | undefined,
): 'lifetime' | 'yearly' | 'pilot_14d' | 'monthly' {
  if (isLifetime) return 'lifetime';
  if (orderPeriod === 'yearly') return 'yearly';
  if (orderPeriod === 'pilot_14d') return 'pilot_14d';
  return 'monthly';
}

function resolvePayOsReceiptUsd(order: PayOsFulfillmentParams['order'], amountVnd: number): number {
  if (order.period === 'pilot_14d') return OPTION_A_PILOT_CONTRACT.priceUsd;
  if (typeof order.amount_usd_cents === 'number' && order.amount_usd_cents > 0) {
    return Math.round(order.amount_usd_cents) / 100;
  }
  return Math.round(amountVnd / 25000);
}

async function sendPayOsReceiptNotification(params: PayOsFulfillmentParams): Promise<void> {
  const { db, userId, tier, order, paymentLinkId, amount, isLifetime } = params;
  const orderId = order.order_id;
  try {
    const { sendReceiptEmail } = await import('@/land/billing/email/receipt-email-sender');
    const { data: userRow } = await db
      .from('user')
      .select('name,email')
      .eq('id', userId)
      .maybeSingle();
    const userEmail = (userRow as { name?: string; email?: string } | null)?.email;
    const userName = (userRow as { name?: string; email?: string } | null)?.name;

    const pilotReceipt =
      order.period === 'pilot_14d'
        ? await getCommittedPayOsPilotReceipt(db.unwrap(), 'webhook', orderId, userId, `payos_${paymentLinkId}`)
        : null;

    if (!userEmail || (order.period === 'pilot_14d' && !pilotReceipt)) return;

    await sendReceiptEmail({
      email: userEmail,
      userName: userName ?? undefined,
      tier,
      period: resolvePayOsBillingPeriod(isLifetime, order.period),
      amountUsd: resolvePayOsReceiptUsd(order, amount),
      paymentId: `payos_${paymentLinkId}`,
      paymentMethod: 'payos',
      ...(pilotReceipt ?? {}),
      orderId,
      locale: 'vi',
    });
  } catch (receiptErr) {
    logger.warn('[PayOS Webhook] Receipt email failed (non-fatal)', { error: String(receiptErr) });
  }
}

async function tagPayOsSubaccount(order: PayOsFulfillmentParams['order']): Promise<void> {
  const orderSubaccountId = (order as unknown as Record<string, unknown>)?.subaccount_id as string | undefined;
  if (!orderSubaccountId) return;
  try {
    const d1 = await getD1Raw().catch(() => null);
    if (d1) {
      await d1
        .prepare(`UPDATE client_subaccounts SET updated_at = datetime('now') WHERE id = ?1`)
        .bind(orderSubaccountId)
        .run()
        .catch(() => {});
    }
    logger.info('[PayOS Webhook] Tagged client subaccount', {
      subaccountId: orderSubaccountId,
      orderId: order.order_id,
    });
  } catch (subaccountErr) {
    logger.warn('[PayOS Webhook] Subaccount tagging failed (non-fatal)', {
      error: String(subaccountErr),
    });
  }
}

async function notifyFounderPayOsPayment(params: PayOsFulfillmentParams): Promise<void> {
  const { db, userId, tier, order, paymentLinkId, amount } = params;
  const orderId = order.order_id;
  try {
    const { notifyFounderPaymentSuccess } = await import('@/tree/telegram/telegram-admin-notifier');
    const { data: userRow } = await db
      .from('user')
      .select('name,email')
      .eq('id', userId)
      .maybeSingle();
    const userName = (userRow as { name?: string; email?: string } | null)?.name ?? `User ${userId}`;
    const userEmail = (userRow as { name?: string; email?: string } | null)?.email;

    const d1 = await getD1Raw().catch(() => null);
    const countRes = d1
      ? await d1
          .prepare(
            `SELECT COUNT(*) as cnt FROM payment_events WHERE event_type = 'payos.payment_success' AND processed = 1`,
          )
          .first<{ cnt: number }>()
          .catch(() => null)
      : null;

    await notifyFounderPaymentSuccess({
      customerName: userName,
      email: userEmail,
      tier,
      amountUsd: Math.round(amount / 25000),
      amountVnd: amount,
      provider: 'payos',
      promoCode: order.promo_code ?? undefined,
      paymentId: `payos_${paymentLinkId}`,
      orderId,
      customerIndex: countRes?.cnt ?? 1,
    });

    const tgMatch = orderId.includes('sophia_tg_') ? orderId.match(/sophia_tg_([^_]+)_/) : null;
    if (tgMatch) {
      const { markLeadPaid } = await import('@/land/telegram-sales/telegram-lead-repo');
      await markLeadPaid(tgMatch[1], orderId).catch(() => {});
    }
  } catch (notifyErr) {
    logger.warn('[PayOS Webhook] Founder notification failed (non-fatal)', {
      error: String(notifyErr),
    });
  }
}

export async function dispatchPayOsNotificationsAndTags(
  params: PayOsFulfillmentParams,
): Promise<void> {
  await sendPayOsReceiptNotification(params);
  await tagPayOsSubaccount(params.order);
  await notifyFounderPayOsPayment(params);
}
