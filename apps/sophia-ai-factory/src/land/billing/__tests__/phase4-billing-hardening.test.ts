/**
 * Phase 3/4B Regression Suite — 4-Tier SaaS Billing, IPN Hardening, Metering & Dunning
 *
 * Covers:
 * - 4-tier (BASIC, PREMIUM, ENTERPRISE, MASTER) NOWPayments USDT primary & PayOS VN backup activation
 * - Banned provider rejection (Polar, PayPal, Stripe)
 * - Exact amount/currency validation, underpayment & invalid-threshold guards
 * - Replay protection & canonical idempotency keys
 * - IPN payload schema hardening (whitespace, NaN/Infinity, negative actually_paid)
 * - Contract IPN context hardening (currency trimming, non-finite price_amount)
 * - Tenant-scoped usage metering sanitization (negative/NaN credits & limits)
 * - Dunning transition logic hardening (attemptNumber <= 0, invalid grace timestamp)
 *
 * @vitest
 */

import { describe, it, expect } from 'vitest';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import { ipnPayloadSchema } from '../ipn-payload-schema';
import { checkCryptoPaidAmount } from '../ipn-amount-check';
import { findSharedContractBreach } from '../ipn-contract-context';
import { verifyPaymentAmountAndUnderpayment } from '../ipn/ipn-signature-verifier';
import {
  buildBillingIdempotencyKey,
  getExpectedTierPriceUsd,
  validateFourTierActivation,
} from '../ipn/four-tier-billing-validator';
import { calculateOverageAndRemaining } from '../customer-usage-plan';
import { processUsageRow } from '../customer-usage-row-processor';
import {
  DUNNING_TIER_CONFIGS,
  calculateGracePeriodEnd,
  calculateNextRetry,
  determineAccess,
  determineNewState,
} from '../dunning/dunning-transition-logic';
import type { DailyUsageBreakdown } from '../customer-usage-types';
import { buildIpnPayload } from './d1-mock-factory';

describe('4-Tier SaaS Billing Consolidation Validator (NOWPayments + PayOS VN)', () => {
  it('validates all 4 canonical tiers on NOWPayments primary rail with exact USD + USDT settlement', () => {
    const cases = [
      { tier: 'BASIC' as const, billingPeriod: 'monthly' as const, price: UNIFIED_TIERS.BASIC.price },
      { tier: 'PREMIUM' as const, billingPeriod: 'monthly' as const, price: UNIFIED_TIERS.PREMIUM.price },
      { tier: 'ENTERPRISE' as const, billingPeriod: 'yearly' as const, price: UNIFIED_TIERS.ENTERPRISE.yearlyPrice ?? UNIFIED_TIERS.ENTERPRISE.price },
      { tier: 'MASTER' as const, billingPeriod: 'lifetime' as const, price: UNIFIED_TIERS.MASTER.price },
    ];

    for (const c of cases) {
      const result = validateFourTierActivation({
        provider: 'nowpayments',
        paymentId: `np_${c.tier.toLowerCase()}_001`,
        status: 'finished',
        userId: 'user_tenant_a',
        tier: c.tier,
        billingPeriod: c.billingPeriod,
        priceAmount: c.price,
        priceCurrency: 'usd',
        payAmount: c.price,
        actuallyPaid: c.price,
        payCurrency: 'usdttrc20',
      });
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value.tier).toBe(c.tier);
        expect(result.value.isLifetime).toBe(c.tier === 'MASTER');
        expect(result.value.eventId).toBe(`nowpayments_np_${c.tier.toLowerCase()}_001_finished`);
      }
    }
  });

  it('validates PayOS VN optional backup rail with server-authoritative VND amount and ignores untrusted payload amount', () => {
    const result = validateFourTierActivation(
      {
        provider: 'payos',
        paymentId: 'payos_order_88001',
        status: 'paid',
        userId: 'user_vn_tenant',
        tier: 'PREMIUM',
        billingPeriod: 'monthly',
        priceAmount: 1990000,
        priceCurrency: 'VND',
      },
      { expectedVndAmount: 1990000 },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.provider).toBe('payos');
      expect(result.value.eventId).toBe('payos_payos_order_88001_paid');
      expect(result.value.expectedUsd).toBe(getExpectedTierPriceUsd('PREMIUM', 'monthly'));
    }

    // Attacker-supplied expectedVndAmount inside untrusted payload is ignored when server option is absent or differs
    const forged = validateFourTierActivation(
      {
        provider: 'payos',
        paymentId: 'payos_forged_1',
        status: 'paid',
        userId: 'user_attacker',
        tier: 'MASTER',
        billingPeriod: 'lifetime',
        priceAmount: 1,
        priceCurrency: 'VND',
        expectedVndAmount: 1,
      },
      { expectedVndAmount: 125000000 },
    );
    expect(forged.ok).toBe(false);
    if (!forged.ok) expect(forged.error.code).toBe('AMOUNT_MISMATCH');
  });

  it('rejects cross-provider status spoofing and ensures MASTER yearly never returns 0', () => {
    const spoofedNowPayments = validateFourTierActivation({
      provider: 'nowpayments',
      paymentId: 'np_123',
      status: 'paid',
      userId: 'user_1',
      tier: 'BASIC',
      billingPeriod: 'monthly',
      priceAmount: UNIFIED_TIERS.BASIC.price,
      priceCurrency: 'USD',
      payAmount: UNIFIED_TIERS.BASIC.price,
      actuallyPaid: UNIFIED_TIERS.BASIC.price,
    });
    expect(spoofedNowPayments.ok).toBe(false);
    expect(getExpectedTierPriceUsd('MASTER', 'yearly')).toBe(UNIFIED_TIERS.MASTER.price);
  });

  it('rejects banned payment providers (stripe, polar, paypal)', () => {
    for (const banned of ['stripe', 'polar', 'paypal']) {
      const result = validateFourTierActivation({
        provider: banned,
        paymentId: 'pay_banned_1',
        status: 'finished',
        userId: 'user_1',
        tier: 'BASIC',
        billingPeriod: 'monthly',
        priceAmount: UNIFIED_TIERS.BASIC.price,
        priceCurrency: 'USD',
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('UNSUPPORTED_PROVIDER');
      }
    }
  });

  it('enforces replay protection via processedEventIds set', () => {
    const seen = new Set<string>([buildBillingIdempotencyKey('nowpayments', 'np_replay_1', 'finished')]);
    const result = validateFourTierActivation(
      {
        provider: 'nowpayments',
        paymentId: 'np_replay_1',
        status: 'finished',
        userId: 'user_1',
        tier: 'PREMIUM',
        billingPeriod: 'monthly',
        priceAmount: UNIFIED_TIERS.PREMIUM.price,
        priceCurrency: 'USD',
        payAmount: UNIFIED_TIERS.PREMIUM.price,
        actuallyPaid: UNIFIED_TIERS.PREMIUM.price,
      },
      { processedEventIds: seen },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('REPLAY_DETECTED');
    }
  });

  it('rejects currency mismatches, underpayments, and lifetime period mismatches', () => {
    const nonUsd = validateFourTierActivation({
      provider: 'nowpayments',
      paymentId: 'np_eur_1',
      status: 'finished',
      userId: 'user_1',
      tier: 'BASIC',
      billingPeriod: 'monthly',
      priceAmount: UNIFIED_TIERS.BASIC.price,
      priceCurrency: 'EUR',
      payAmount: UNIFIED_TIERS.BASIC.price,
      actuallyPaid: UNIFIED_TIERS.BASIC.price,
    });
    expect(nonUsd.ok).toBe(false);
    if (!nonUsd.ok) expect(nonUsd.error.code).toBe('CURRENCY_MISMATCH');

    const underpaid = validateFourTierActivation({
      provider: 'nowpayments',
      paymentId: 'np_short_1',
      status: 'finished',
      userId: 'user_1',
      tier: 'ENTERPRISE',
      billingPeriod: 'monthly',
      priceAmount: UNIFIED_TIERS.ENTERPRISE.price,
      priceCurrency: 'USD',
      payAmount: 100,
      actuallyPaid: 50,
    });
    expect(underpaid.ok).toBe(false);
    if (!underpaid.ok) expect(underpaid.error.code).toBe('CRYPTO_UNDERPAID');

    const badMaster = validateFourTierActivation({
      provider: 'nowpayments',
      paymentId: 'np_master_monthly',
      status: 'finished',
      userId: 'user_1',
      tier: 'MASTER',
      billingPeriod: 'monthly',
      priceAmount: UNIFIED_TIERS.MASTER.price,
      priceCurrency: 'USD',
      payAmount: UNIFIED_TIERS.MASTER.price,
      actuallyPaid: UNIFIED_TIERS.MASTER.price,
    });
    expect(badMaster.ok).toBe(false);
    if (!badMaster.ok) expect(badMaster.error.code).toBe('LIFETIME_PERIOD_MISMATCH');
  });
});

describe('IPN Schema, Crypto Amount & Contract Context Hardening', () => {
  it('rejects whitespace-only payment_id, non-finite numbers, and negative actually_paid', () => {
    expect(ipnPayloadSchema.safeParse(buildIpnPayload({ payment_id: '   ' })).success).toBe(false);
    expect(ipnPayloadSchema.safeParse(buildIpnPayload({ price_currency: '  ' })).success).toBe(false);
    expect(ipnPayloadSchema.safeParse(buildIpnPayload({ price_amount: Number.POSITIVE_INFINITY })).success).toBe(false);
    expect(ipnPayloadSchema.safeParse(buildIpnPayload({ actually_paid: -0.01 })).success).toBe(false);
  });

  it('returns invalid for out-of-range or NaN crypto threshold', () => {
    expect(checkCryptoPaidAmount(100, 100, 0).status).toBe('invalid');
    expect(checkCryptoPaidAmount(100, 100, 1.5).status).toBe('invalid');
    expect(checkCryptoPaidAmount(100, 100, Number.NaN).status).toBe('invalid');
    expect(checkCryptoPaidAmount(99, 100, 0.99).status).toBe('sufficient');
    expect(checkCryptoPaidAmount(98.9, 100, 0.99).status).toBe('underpaid');
  });

  it('rejects non-finite price_amount and trims price_currency in contract breach check', () => {
    const baseCtx = {
      order: {
        order_id: 'ord_1',
        user_id: 'u_1',
        contract_id: 'c_1',
        invoice_id: 'inv_1',
        amount_usd_cents: 50000,
        provider_payment_id: 'np_inv_1',
        status: 'pending' as const,
        payment_id: null,
      },
      lock: { created_at: '2026-12-01T00:00:00Z' },
      contract: { orgId: 'org_1' } as never,
      invoice: { total_amount_cents: 50000, currency: 'USD', status: 'open' },
    };

    const trimmedUsd = findSharedContractBreach(
      buildIpnPayload({ invoice_id: 'np_inv_1', price_currency: ' usd ', price_amount: 500 }),
      baseCtx,
    );
    expect(trimmedUsd).toBeNull();

    const nanPrice = findSharedContractBreach(
      buildIpnPayload({ invoice_id: 'np_inv_1', price_currency: 'USD', price_amount: Number.NaN }),
      baseCtx,
    );
    expect(nanPrice).toBe('price-amount');
  });
});

describe('Tenant Usage Metering & Dunning Hardening', () => {
  it('clamps negative and NaN usage/limits in calculateOverageAndRemaining', () => {
    const neg = calculateOverageAndRemaining(-50, 100);
    expect(neg.percentUsed).toBe(0);
    expect(neg.remaining.mcuRemaining).toBe(100);
    expect(neg.overage.overageCredits).toBe(0);
    expect(neg.overage.isAccruing).toBe(false);

    const nan = calculateOverageAndRemaining(Number.NaN, 100);
    expect(nan.percentUsed).toBe(0);
    expect(nan.remaining.mcuRemaining).toBe(100);
  });

  it('ignores negative or NaN credits_used and tokens in processUsageRow', () => {
    const seen = new Set<string>();
    const daily: Record<string, DailyUsageBreakdown> = {};
    const getOrCreateDay = (d: string): DailyUsageBreakdown => {
      if (!daily[d]) {
        daily[d] = { date: d, videoMinutes: 0, elevenLabsChars: 0, falAiImages: 0, openRouterTokens: 0, creditsUsed: 0 };
      }
      return daily[d];
    };
    const totals = { videoMinutes: 0, elevenLabsChars: 0, falAiImages: 0, openRouterTokens: 0, totalCredits: 0 };

    processUsageRow(
      { id: '1', service_name: 'openrouter', tokens_input: -500, tokens_output: 100, credits_used: -20, created_at: 1700000000, status_code: 200 },
      seen,
      getOrCreateDay,
      totals,
      1700000000,
    );
    processUsageRow(
      { id: '2', service_name: 'openrouter', tokens_input: 200, tokens_output: 300, credits_used: 5, created_at: 1700000000, status_code: 200 },
      seen,
      getOrCreateDay,
      totals,
      1700000000,
    );

    expect(totals.totalCredits).toBe(5);
    expect(totals.openRouterTokens).toBe(600);
  });

  it('guards dunning grace period and retry schedule against invalid inputs across all 4 tiers', () => {
    for (const tier of ['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER'] as const) {
      const cfg = DUNNING_TIER_CONFIGS[tier];
      expect(cfg.gracePeriodDays).toBeGreaterThan(0);
      expect(cfg.maxRetryAttempts).toBeGreaterThanOrEqual(3);
      const retry = calculateNextRetry(0, cfg);
      expect(Number.isFinite(retry.getTime())).toBe(true);
      expect(determineNewState('current', 1, cfg)).toBe('past_due');
      expect(determineNewState('delinquent', cfg.maxRetryAttempts, cfg)).toBe('suspended');
    }

    expect(calculateGracePeriodEnd('past_due', 'not-a-date', 5)).toBeNull();
    expect(determineAccess('past_due', null).allowed).toBe(false);
    expect(determineAccess('suspended', null).allowed).toBe(false);
    expect(determineAccess('delinquent', null).allowed).toBe(false);
    expect(determineAccess('current', null).allowed).toBe(true);
  });

  it('rejects non-finite or non-positive price amounts in verifyPaymentAmountAndUnderpayment', async () => {
    const sku = { id: 'bundle_1', name: 'Bundle', priceUsd: 29, credits: 10, ttlMonths: 1 } as never;
    const nanRes = await verifyPaymentAmountAndUnderpayment(
      buildIpnPayload({ price_amount: Number.NaN, price_currency: 'usd' }),
      sku,
      'user_1',
    );
    expect(nanRes.ok).toBe(false);

    const zeroRes = await verifyPaymentAmountAndUnderpayment(
      buildIpnPayload({ price_amount: 0, price_currency: 'usd' }),
      sku,
      'user_1',
    );
    expect(zeroRes.ok).toBe(false);
  });
});
