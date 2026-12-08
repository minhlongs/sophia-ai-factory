/**
 * Closed-Loop Attribution Engine
 *
 * Resolves referral touchpoints, links conversion webhooks to attribution tokens,
 * and triggers background Inngest ledger reconciliation without layer violations.
 *
 * Layer: land (affiliates domain workflow)
 * @module land/affiliates/closed-loop-attribution-engine
 */

import { inngest } from '@/seed/inngest/client';
import { recordAtomicCommission } from './atomic-commission-recorder';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import {
  resolveAttributionTouchpoint,
  type TouchpointResolutionInput,
  type TouchpointResolutionResult,
} from './closed-loop-touchpoint-resolver';

export {
  resolveAttributionTouchpoint,
  type TouchpointResolutionInput,
  type TouchpointResolutionResult,
};

export interface ClosedLoopConversionInput {
  paymentProvider: 'nowpayments' | 'payos' | 'manual';
  paymentId: string;
  orderId?: string;
  customerUserId: string;
  grossAmountCents: number;
  attributionToken?: string;
  directPartnerCode?: string;
  subId?: string;
  tenantId?: string;
}

export async function processClosedLoopConversion(
  input: ClosedLoopConversionInput
): Promise<{ success: boolean; commissionCents?: number; alreadyRecorded?: boolean; error?: string }> {
  try {
    if (!Number.isSafeInteger(input.grossAmountCents) || input.grossAmountCents <= 0) {
      return { success: false, error: 'grossAmountCents must be a positive integer' };
    }

    const touchpoint = await resolveAttributionTouchpoint({
      attributionToken: input.attributionToken,
      partnerCode: input.directPartnerCode,
      subId: input.subId,
      userId: input.customerUserId,
      tenantId: input.tenantId,
    });

    if (!touchpoint.attributed || !touchpoint.partnerCode) {
      logger.info('[closed-loop-attribution] Conversion has no attributed partner', { paymentId: input.paymentId });
      return { success: true, commissionCents: 0 };
    }

    const recResult = await recordAtomicCommission({
      paymentProvider: input.paymentProvider,
      paymentId: input.paymentId,
      orderId: input.orderId,
      customerUserId: input.customerUserId,
      grossAmountCents: input.grossAmountCents,
      partnerCode: touchpoint.partnerCode,
      subId: input.subId,
      tenantId: input.tenantId,
    });

    if (!recResult.success) {
      return { success: false, error: recResult.error };
    }

    // Do not re-emit Inngest conversion events on idempotent duplicate replays
    if (recResult.alreadyRecorded) {
      return { success: true, commissionCents: recResult.commissionCents, alreadyRecorded: true };
    }

    // Dispatch background event via Inngest client
    await inngest.send({
      name: 'affiliate/conversion.recorded',
      data: {
        partnerCode: touchpoint.partnerCode,
        commissionCents: recResult.commissionCents ?? 0,
        paymentId: input.paymentId,
        orderId: input.orderId,
        customerUserId: input.customerUserId,
      },
    }).catch((err) => {
      logger.warn('[closed-loop-attribution] Inngest event dispatch failed', { error: toError(err).message });
    });

    return { success: true, commissionCents: recResult.commissionCents, alreadyRecorded: false };
  } catch (err) {
    const error = toError(err);
    logger.error('[closed-loop-attribution] Error processing conversion', { error: error.message });
    return { success: false, error: error.message };
  }
}
