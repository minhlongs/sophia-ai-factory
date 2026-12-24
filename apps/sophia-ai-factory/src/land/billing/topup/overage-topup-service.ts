/**
 * Overage Top-Up Service
 *
 * Layer: land (Business domain workflows)
 * @module land/billing/topup/overage-topup-service
 */

import { createServerClient } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  type TopupIpnPayload,
  type ProcessTopupResult,
} from './types';
import { acquireTopupEventLock } from './overage-topup-helpers';
import { executeLockedTopupFulfillment } from './overage-topup-fulfillment';
import {
  acquireTerminalIpnLock,
  hasNowPaymentsRefundBarrier,
  markTerminalIpnProcessed,
  recordNowPaymentsRefundBarrier,
  releaseTerminalIpnLock,
} from '../ipn-handlers/terminal-lock-manager';
import { mapNonAcquiredLockResponse } from '../ipn-handlers/status-dispatcher';

async function acquireTerminalTopupGuard(
  db: ReturnType<typeof createServerClient>,
  ipn: TopupIpnPayload,
  now: string,
): Promise<{ ok: true; acquired: true } | { ok: false; response: ProcessTopupResult }> {
  const { payment_id, payment_status } = ipn;
  const terminalLock = await acquireTerminalIpnLock(db, ipn, now);
  if (terminalLock.status !== 'acquired') {
    return { ok: false, response: mapNonAcquiredLockResponse(terminalLock.status) };
  }
  try {
    if (payment_status === 'refunded') {
      await recordNowPaymentsRefundBarrier(db, payment_id);
      return { ok: true, acquired: true };
    }
    if (await hasNowPaymentsRefundBarrier(db, payment_id)) {
      await markTerminalIpnProcessed(db, ipn, 'refunded');
      return { ok: false, response: { success: true, message: 'Ignored finished event after refund' } };
    }
    return { ok: true, acquired: true };
  } catch (error) {
    await releaseTerminalIpnLock(db, payment_id);
    return {
      ok: false,
      response: { success: false, message: error instanceof Error ? error.message : 'Terminal payment guard failed' },
    };
  }
}

async function releaseTopupLocksBestEffort(
  db: ReturnType<typeof createServerClient>,
  eventId: string,
  paymentId: TopupIpnPayload['payment_id'],
  terminalLockAcquired: boolean,
): Promise<void> {
  try {
    await db.prepare('DELETE FROM payment_events WHERE event_id = ?1').bind(eventId).run();
  } catch {
    // Non-fatal — lock release best-effort
  }
  if (!terminalLockAcquired) return;
  try {
    await releaseTerminalIpnLock(db, paymentId);
  } catch {
    // Terminal lock release is best-effort; the refund barrier remains durable.
  }
}

async function finalizeNonAcquiredTopupLock(
  db: ReturnType<typeof createServerClient>,
  ipn: TopupIpnPayload,
  response: ProcessTopupResult,
  terminalStatus: 'finished' | 'refunded' | null,
): Promise<ProcessTopupResult> {
  if (terminalStatus) {
    if (response.message === 'Already processed') {
      await markTerminalIpnProcessed(db, ipn, terminalStatus);
    } else {
      await releaseTerminalIpnLock(db, ipn.payment_id);
    }
  }
  return response;
}

async function tryAcquireTopupEventLock(
  db: ReturnType<typeof createServerClient>,
  eventId: string,
  ipn: TopupIpnPayload,
  now: string,
  terminalStatus: 'finished' | 'refunded' | null,
): Promise<{ ok: true } | { ok: false; response: ProcessTopupResult }> {
  try {
    const lockOutcome = await acquireTopupEventLock(db, eventId, ipn, now);
    if (!lockOutcome.acquired) {
      const response = await finalizeNonAcquiredTopupLock(db, ipn, lockOutcome.response, terminalStatus);
      return { ok: false, response };
    }
    return { ok: true };
  } catch (error) {
    if (terminalStatus) await releaseTerminalIpnLock(db, ipn.payment_id);
    return {
      ok: false,
      response: { success: false, message: error instanceof Error ? error.message : 'Database query failure' },
    };
  }
}

/**
 * Process a top-up IPN (Instant Payment Notification).
 *
 * Atomic lock via INSERT ON CONFLICT DO NOTHING on payment_events table.
 * Verifies payment amount, grants credits, marks overage events billable,
 * and invalidates quota cache.
 */
export async function processTopupIpn(
  ipn: TopupIpnPayload,
): Promise<ProcessTopupResult> {
  const { payment_id, payment_status, order_id } = ipn;

  if (!order_id.startsWith('topup_')) {
    return { success: false, message: 'Not a top-up order' };
  }

  const eventId = `topup_${payment_id}_${payment_status}`;
  const db = createServerClient();
  const now = new Date().toISOString();
  const terminalStatus = payment_status === 'finished' || payment_status === 'refunded'
    ? payment_status
    : null;
  let terminalLockAcquired = false;

  if (terminalStatus) {
    const guard = await acquireTerminalTopupGuard(db, ipn, now);
    if (!guard.ok) return guard.response;
    terminalLockAcquired = true;
  }

  const eventLock = await tryAcquireTopupEventLock(
    db,
    eventId,
    ipn,
    now,
    terminalLockAcquired ? terminalStatus : null,
  );
  if (!eventLock.ok) return eventLock.response;

  try {
    return await executeLockedTopupFulfillment(db, ipn, eventId, terminalStatus);
  } catch (error) {
    logger.error('[OverageTopup] Processing failed', toError(error));
    await releaseTopupLocksBestEffort(db, eventId, payment_id, terminalLockAcquired);
    return { success: false, message: error instanceof Error ? error.message : 'Processing failed' };
  }
}
