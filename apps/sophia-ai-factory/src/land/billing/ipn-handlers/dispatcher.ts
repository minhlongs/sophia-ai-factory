/**
 * NOWPayments IPN main processor
 * @module land/billing/ipn-handlers/dispatcher
 */

import { logger } from '@/seed/utils/logger-utility';
import { writeDeadLetterToR2, generateDeadLetterKey } from '@/seed/r2/bucket-ops';
import { getDb } from '../nowpayments-ipn-db';
import {
  acquireIpnLock,
  acquireTerminalIpnLock,
  hasNowPaymentsRefundBarrier,
  markTerminalIpnProcessed,
  recordNowPaymentsRefundBarrier,
  releaseTerminalIpnLock,
} from './lock-manager';
import { handleIpnDlq } from './dlq-handler';
import { isPermanentFailure } from './error-classification';
import { dispatchPaymentStatus, mapNonAcquiredLockResponse } from './status-dispatcher';
import type { NowPaymentsIpnPayload } from './types';

type IpnDispatchResult = {
  success: boolean;
  message: string;
  shouldRunPostPaymentSideEffects?: boolean;
};

type DbClient = NonNullable<ReturnType<typeof getDb>>;
type TerminalStatus = 'finished' | 'refunded';

async function acquireTerminalGuard(
  db: DbClient,
  ipn: NowPaymentsIpnPayload,
  now: string,
): Promise<{ ok: true } | { ok: false; response: IpnDispatchResult }> {
  const { payment_id, payment_status } = ipn;
  const terminalLock = await acquireTerminalIpnLock(db, ipn, now);
  if (terminalLock.status !== 'acquired') {
    return { ok: false, response: mapNonAcquiredLockResponse(terminalLock.status) };
  }

  try {
    if (payment_status === 'refunded') {
      await recordNowPaymentsRefundBarrier(db, payment_id);
      return { ok: true };
    }
    if (await hasNowPaymentsRefundBarrier(db, payment_id)) {
      await markTerminalIpnProcessed(db, ipn, 'refunded');
      return {
        ok: false,
        response: {
          success: true,
          message: 'Ignored finished event after refund',
          shouldRunPostPaymentSideEffects: false,
        },
      };
    }
    return { ok: true };
  } catch (error) {
    await releaseTerminalIpnLock(db, payment_id);
    const err = error instanceof Error ? error : new Error(String(error));
    logger.error('[NOWPayments] Terminal payment guard failed', err, { payment_id, payment_status });
    return { ok: false, response: { success: false, message: 'Terminal payment guard failed' } };
  }
}

async function releaseEventLockBestEffort(
  db: DbClient,
  eventId: string,
  paymentId: NowPaymentsIpnPayload['payment_id'],
): Promise<void> {
  try {
    await db.prepare('DELETE FROM payment_events WHERE event_id = ?1').bind(eventId).run();
  } catch (delErr) {
    logger.warn('[NOWPayments] Failed to release lock on failure', { payment_id: paymentId, error: String(delErr) });
  }
}

async function releaseTerminalLockBestEffort(
  db: DbClient,
  paymentId: NowPaymentsIpnPayload['payment_id'],
): Promise<void> {
  try {
    await releaseTerminalIpnLock(db, paymentId);
  } catch (releaseErr) {
    logger.warn('[NOWPayments] Failed to release terminal lock on failure', { payment_id: paymentId, error: String(releaseErr) });
  }
}

async function handleIpnProcessingError(
  db: DbClient,
  eventId: string,
  ipn: NowPaymentsIpnPayload,
  error: unknown,
  eventLockAcquired: boolean,
  terminalLockAcquired: boolean,
): Promise<IpnDispatchResult> {
  const { payment_id, payment_status } = ipn;
  const err = error instanceof Error ? error : new Error(String(error));
  logger.error('[NOWPayments] IPN processing failed', err, { payment_id, payment_status });

  if (eventLockAcquired) {
    if (isPermanentFailure(err)) {
      if (terminalLockAcquired) await releaseTerminalIpnLock(db, payment_id);
      return handleIpnDlq(db, eventId, ipn, err);
    }
    await releaseEventLockBestEffort(db, eventId, payment_id);
  }

  if (terminalLockAcquired) {
    await releaseTerminalLockBestEffort(db, payment_id);
  }

  return { success: false, message: err.message };
}

async function finalizeNonAcquiredEventLock(
  db: DbClient,
  ipn: NowPaymentsIpnPayload,
  lockStatus: Exclude<Awaited<ReturnType<typeof acquireIpnLock>>['status'], 'acquired'>,
  terminalStatus: TerminalStatus | null,
): Promise<IpnDispatchResult> {
  if (terminalStatus) {
    if (lockStatus === 'already_processed') {
      await markTerminalIpnProcessed(db, ipn, terminalStatus);
    } else {
      await releaseTerminalIpnLock(db, ipn.payment_id);
    }
  }
  return mapNonAcquiredLockResponse(lockStatus);
}

export async function processNowPaymentsIpn(
  ipn: NowPaymentsIpnPayload,
): Promise<IpnDispatchResult> {
  const { payment_id, payment_status } = ipn;
  const eventId = `nowpayments_${payment_id}_${payment_status}`;
  const db = getDb();

  if (!db) {
    await writeDeadLetterToR2(generateDeadLetterKey('nowpayments-ipn', eventId), {
      webhookType: 'nowpayments-ipn',
      operation: 'processNowPaymentsIpn',
      timestamp: new Date().toISOString(),
      payload: ipn,
      error: 'D1 binding unavailable at function entry',
    });
    logger.error('[NOWPayments IPN Handler] D1 binding unavailable — dead-letter written', { eventId, payment_id, payment_status });
    return { success: false, message: 'Database temporarily unavailable' };
  }

  const now = new Date().toISOString();
  const terminalStatus: TerminalStatus | null =
    payment_status === 'finished' || payment_status === 'refunded' ? payment_status : null;
  let terminalLockAcquired = false;

  if (terminalStatus) {
    const guard = await acquireTerminalGuard(db, ipn, now);
    if (!guard.ok) return guard.response;
    terminalLockAcquired = true;
  }

  let eventLockAcquired = false;
  try {
    const lock = await acquireIpnLock(db, eventId, ipn, now);
    if (lock.status !== 'acquired') {
      return await finalizeNonAcquiredEventLock(db, ipn, lock.status, terminalLockAcquired ? terminalStatus : null);
    }
    eventLockAcquired = true;

    const shouldRunPostPaymentSideEffects = await dispatchPaymentStatus(db, ipn);
    await db
      .prepare('UPDATE payment_events SET processed = 1 WHERE event_id = ?1')
      .bind(eventId)
      .run();
    if (terminalLockAcquired && terminalStatus) await markTerminalIpnProcessed(db, ipn, terminalStatus);
    return {
      success: true,
      message: `Processed ${payment_status}`,
      ...(payment_status === 'finished' && !shouldRunPostPaymentSideEffects
        ? { shouldRunPostPaymentSideEffects: false }
        : {}),
    };
  } catch (error) {
    return handleIpnProcessingError(db, eventId, ipn, error, eventLockAcquired, terminalLockAcquired);
  }
}
