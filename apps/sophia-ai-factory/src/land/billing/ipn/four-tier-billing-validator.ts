/**
 * 4-Tier SaaS Billing Consolidation Validator (NOWPayments Primary + PayOS VN Backup)
 *
 * Enforces:
 * - Canonical 4-tier uppercase enum: BASIC | PREMIUM | ENTERPRISE | MASTER
 * - Allowed providers only: nowpayments (status: finished, USD/USDT) and payos (status: paid, VND)
 * - Trusted server-side expectedVndAmount (never sourced from untrusted webhook payload)
 * - Exact amount/currency validation against UNIFIED_TIERS & canonical replay guard
 *
 * Layer: land (Business domain workflows)
 * @module land/billing/ipn/four-tier-billing-validator
 */

import { z } from 'zod';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import { success, failure, type Result } from '@/seed/types/result';
import type { Tier } from '@/seed/types';
import { checkCryptoPaidAmount } from '../ipn-amount-check';
import { UNDERPAYMENT_THRESHOLD } from '../nowpayments-ipn-underpaid';

const CANONICAL_TIERS = ['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER'] as const;
const USD_PRICE_TOLERANCE = 0.01;

const baseFields = {
  paymentId: z.string().trim().min(1),
  userId: z.string().trim().min(1),
  tier: z.enum(CANONICAL_TIERS),
  billingPeriod: z.enum(['monthly', 'yearly', 'lifetime']),
  priceAmount: z.number().finite().positive(),
  priceCurrency: z.string().trim().min(1),
};

export const FourTierActivationSchema = z.discriminatedUnion('provider', [
  z.object({
    ...baseFields,
    provider: z.literal('nowpayments'),
    status: z.literal('finished'),
    payAmount: z.number().finite().positive(),
    actuallyPaid: z.number().finite().nonnegative(),
    payCurrency: z.string().trim().min(1).optional(),
  }),
  z.object({
    ...baseFields,
    provider: z.literal('payos'),
    status: z.literal('paid'),
  }),
]);

export type FourTierActivationInput = z.infer<typeof FourTierActivationSchema>;

export interface ActivationValidationOptions {
  /** Set of already-processed idempotency event IDs for replay protection. */
  processedEventIds?: ReadonlySet<string>;
  /** Server-authoritative VND order amount (required for PayOS; never read from webhook). */
  expectedVndAmount?: number;
}

export interface ValidatedTierActivation {
  provider: 'nowpayments' | 'payos';
  eventId: string;
  userId: string;
  tier: Tier;
  billingPeriod: 'monthly' | 'yearly' | 'lifetime';
  expectedUsd: number;
  isLifetime: boolean;
}

export interface BillingValidationError {
  code:
    | 'INVALID_PAYLOAD'
    | 'UNSUPPORTED_PROVIDER'
    | 'CURRENCY_MISMATCH'
    | 'AMOUNT_MISMATCH'
    | 'CRYPTO_UNDERPAID'
    | 'LIFETIME_PERIOD_MISMATCH'
    | 'REPLAY_DETECTED';
  message: string;
}

/** Build a deterministic, provider-scoped idempotency event ID. */
export function buildBillingIdempotencyKey(
  provider: 'nowpayments' | 'payos',
  paymentId: string,
  status: 'finished' | 'paid',
): string {
  return `${provider}_${paymentId.trim()}_${status}`;
}

/** Resolve canonical USD price for a 4-tier SaaS plan from UNIFIED_TIERS. */
export function getExpectedTierPriceUsd(
  tier: Tier,
  billingPeriod: 'monthly' | 'yearly' | 'lifetime',
): number {
  const spec = UNIFIED_TIERS[tier];
  if (
    billingPeriod === 'yearly' &&
    spec.billingType !== 'lifetime' &&
    spec.yearlyPrice !== undefined &&
    spec.yearlyPrice > 0
  ) {
    return spec.yearlyPrice;
  }
  return spec.price;
}

function validateNowPaymentsSettlement(
  input: Extract<FourTierActivationInput, { provider: 'nowpayments' }>,
  expectedUsd: number,
): BillingValidationError | null {
  const currency = input.priceCurrency.toUpperCase();
  if (currency !== 'USD') {
    return { code: 'CURRENCY_MISMATCH', message: `NOWPayments price_currency must be USD, received ${currency}` };
  }
  if (Math.abs(input.priceAmount - expectedUsd) > expectedUsd * USD_PRICE_TOLERANCE) {
    return { code: 'AMOUNT_MISMATCH', message: `Expected $${expectedUsd} USD for ${input.tier} (${input.billingPeriod}), received $${input.priceAmount}` };
  }
  const cryptoCheck = checkCryptoPaidAmount(input.actuallyPaid, input.payAmount, UNDERPAYMENT_THRESHOLD);
  if (cryptoCheck.status !== 'sufficient') {
    return { code: 'CRYPTO_UNDERPAID', message: `NOWPayments crypto settlement check failed: ${cryptoCheck.status}` };
  }
  return null;
}

function validatePayOsSettlement(
  input: Extract<FourTierActivationInput, { provider: 'payos' }>,
  expectedVndAmount: number | undefined,
): BillingValidationError | null {
  const currency = input.priceCurrency.toUpperCase();
  if (currency !== 'VND') {
    return { code: 'CURRENCY_MISMATCH', message: `PayOS VN backup requires VND currency, received ${currency}` };
  }
  if (expectedVndAmount === undefined || !Number.isFinite(expectedVndAmount) || expectedVndAmount <= 0) {
    return { code: 'AMOUNT_MISMATCH', message: 'PayOS activation requires a positive server-authoritative expectedVndAmount' };
  }
  if (Math.round(input.priceAmount) !== Math.round(expectedVndAmount)) {
    return { code: 'AMOUNT_MISMATCH', message: `PayOS VND amount ${input.priceAmount} does not match expected ${expectedVndAmount}` };
  }
  return null;
}

/**
 * Validate a 4-tier SaaS activation event for NOWPayments (USDT/USD) or PayOS (VND),
 * including strict currency, exact amount, underpayment, and replay protection.
 */
export function validateFourTierActivation(
  rawInput: unknown,
  options?: ActivationValidationOptions,
): Result<ValidatedTierActivation, BillingValidationError> {
  const parsed = FourTierActivationSchema.safeParse(rawInput);
  if (!parsed.success) {
    const providerIssue = parsed.error.issues.find((i) => i.path[0] === 'provider');
    if (providerIssue) {
      return failure({
        code: 'UNSUPPORTED_PROVIDER',
        message: 'Only nowpayments (primary) and payos (VN backup) are allowed for Sophia billing',
      });
    }
    return failure({
      code: 'INVALID_PAYLOAD',
      message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
  }

  const input = parsed.data;
  const isLifetimeTier = UNIFIED_TIERS[input.tier].billingType === 'lifetime';
  if (isLifetimeTier !== (input.billingPeriod === 'lifetime')) {
    return failure({
      code: 'LIFETIME_PERIOD_MISMATCH',
      message: `Tier ${input.tier} billingPeriod mismatch: received ${input.billingPeriod}`,
    });
  }

  const eventId = buildBillingIdempotencyKey(input.provider, input.paymentId, input.status);
  if (options?.processedEventIds?.has(eventId)) {
    return failure({ code: 'REPLAY_DETECTED', message: `Duplicate billing event ${eventId} already processed` });
  }

  const expectedUsd = getExpectedTierPriceUsd(input.tier, input.billingPeriod);
  const settlementError =
    input.provider === 'nowpayments'
      ? validateNowPaymentsSettlement(input, expectedUsd)
      : validatePayOsSettlement(input, options?.expectedVndAmount);

  if (settlementError) return failure(settlementError);

  return success({
    provider: input.provider,
    eventId,
    userId: input.userId,
    tier: input.tier,
    billingPeriod: input.billingPeriod,
    expectedUsd,
    isLifetime: isLifetimeTier,
  });
}
