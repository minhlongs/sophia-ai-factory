/**
 * Wilson Score Variant Ranker & Dual S2S Renewal/Coupon Attribution Engine
 *
 * Pure zero-I/O tree-layer module.
 * Clean-room MIT-inspired implementation (attributed to `YuriCrystal/relay` concepts):
 *  - Exact Wilson score lower-bound (z = 1.96) ranking so solid volume (`18/40`)
 *    outranks noisy small-sample spikes (`1/1`).
 *  - Deterministic cookie-less sticky A/B bucket assignment via FNV-1a 32-bit hash.
 *  - Multi-period SaaS recurring renewal idempotency `(provider, externalEventId)`
 *    plus dual attribution (`clickId` primary -> normalized `couponCode` fallback).
 *
 * Layer: tree/affiliate (Domain Logic — zero I/O)
 * @module tree/affiliate/wilson-ranker
 */

export interface HookVariantStats {
  variantId: string;
  clicks: number;
  conversions: number;
}

export interface RankedHookVariant<T extends HookVariantStats = HookVariantStats> {
  variant: T;
  wilsonLowerBound: number;
  conversionRate: number;
}

export type S2sConversionEventType = 'initial_sale' | 'renewal' | 'upgrade';

export interface DualS2sConversionEvent {
  provider: string;
  externalEventId: string;
  eventType: S2sConversionEventType;
  clickId?: string | null;
  couponCode?: string | null;
  amountCents: number;
}

export interface DualS2sLedgerSnapshot {
  /** Existing `(provider:externalEventId)` keys already recorded in the ledger. */
  existingIdempotencyKeys: ReadonlySet<string>;
  /** Known click IDs mapped to their owning affiliate ID. */
  affiliateByClickId: ReadonlyMap<string, string>;
  /** Normalized UPPERCASE coupon codes mapped to their owning affiliate ID. */
  affiliateByCouponCode: ReadonlyMap<string, string>;
}

export interface DualS2sReconciliationResult {
  accepted: boolean;
  status:
    | 'recorded_initial_sale'
    | 'recorded_renewal'
    | 'recorded_upgrade'
    | 'duplicate_event_rejected'
    | 'invalid_event_rejected'
    | 'unattributed_event';
  idempotencyKey: string;
  attributionSource: 'click_id' | 'coupon_code' | 'none';
  attributedAffiliateId: string | null;
  resolvedClickId: string | null;
  matchedCouponCode: string | null;
}

/**
 * Computes the lower bound of the Wilson score confidence interval.
 * Defaults to z = 1.96 (95% confidence).
 */
export function computeWilsonLowerBound(
  conversions: number,
  clicks: number,
  z = 1.96,
): number {
  if (!Number.isFinite(clicks) || clicks <= 0) return 0;
  if (!Number.isFinite(conversions) || conversions <= 0) return 0;
  const safeZ = Number.isFinite(z) && z > 0 ? z : 1.96;
  const clampedConversions = Math.min(conversions, clicks);
  const p = clampedConversions / clicks;
  const z2 = safeZ * safeZ;
  const denominator = 1 + z2 / clicks;
  const center = p + z2 / (2 * clicks);
  const margin = safeZ * Math.sqrt((p * (1 - p) + z2 / (4 * clicks)) / clicks);
  return Math.max(0, (center - margin) / denominator);
}

/**
 * Ranks hook or bridge variants by Wilson score lower bound descending.
 * Deterministic tie-breaker: higher conversions, then lexicographical variantId.
 */
export function rankHookVariantsByWilsonScore<T extends HookVariantStats>(
  variants: readonly T[],
  z = 1.96,
): RankedHookVariant<T>[] {
  return variants
    .map((variant) => {
      const safeClicks = Number.isFinite(variant.clicks) && variant.clicks > 0 ? variant.clicks : 0;
      const safeConversions =
        Number.isFinite(variant.conversions) && variant.conversions > 0
          ? Math.min(variant.conversions, safeClicks)
          : 0;
      return {
        variant,
        wilsonLowerBound: computeWilsonLowerBound(safeConversions, safeClicks, z),
        conversionRate: safeClicks > 0 ? safeConversions / safeClicks : 0,
      };
    })
    .sort((a, b) => {
      if (b.wilsonLowerBound !== a.wilsonLowerBound) {
        return b.wilsonLowerBound - a.wilsonLowerBound;
      }
      if (b.variant.conversions !== a.variant.conversions) {
        return b.variant.conversions - a.variant.conversions;
      }
      return a.variant.variantId.localeCompare(b.variant.variantId);
    });
}

/**
 * Computes a deterministic cookie-less sticky A/B bucket in `[0, bucketCount - 1]`
 * using FNV-1a 32-bit hashing over `salt + ':' + visitorSeed`.
 */
export function computeStickyVariantBucket(
  visitorSeed: string,
  salt: string,
  bucketCount: number,
): number {
  const safeBuckets = Math.floor(bucketCount);
  if (!Number.isFinite(safeBuckets) || safeBuckets <= 1) return 0;
  const input = `${salt}:${visitorSeed}`;
  let hash = 0x811c9dc5; // FNV-1a 32-bit offset basis
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % safeBuckets;
}

/**
 * Reconciles an inbound S2S conversion or recurring SaaS renewal event.
 * - Uses `(provider, externalEventId)` idempotency so month-2+ renewals on the
 *   same `clickId` are recorded while duplicate webhook retries are rejected.
 * - Resolves attribution via `clickId` first, falling back to normalized
 *   `couponCode` for cookie-less / PromoteKit / Rewardful conversions.
 */
export function reconcileDualS2sConversionEvent(
  event: DualS2sConversionEvent,
  ledger: DualS2sLedgerSnapshot,
): DualS2sReconciliationResult {
  const provider = event.provider.trim().toLowerCase();
  const externalEventId = event.externalEventId.trim();
  const idempotencyKey = `${provider}:${externalEventId}`;

  if (!provider || !externalEventId || !Number.isFinite(event.amountCents) || event.amountCents <= 0) {
    return {
      accepted: false,
      status: 'invalid_event_rejected',
      idempotencyKey,
      attributionSource: 'none',
      attributedAffiliateId: null,
      resolvedClickId: null,
      matchedCouponCode: null,
    };
  }

  if (ledger.existingIdempotencyKeys.has(idempotencyKey)) {
    return {
      accepted: false,
      status: 'duplicate_event_rejected',
      idempotencyKey,
      attributionSource: 'none',
      attributedAffiliateId: null,
      resolvedClickId: null,
      matchedCouponCode: null,
    };
  }

  const recordedStatus =
    event.eventType === 'renewal'
      ? 'recorded_renewal'
      : event.eventType === 'upgrade'
        ? 'recorded_upgrade'
        : 'recorded_initial_sale';

  // Primary attribution: clickId
  const normalizedClickId = event.clickId?.trim() ?? '';
  if (normalizedClickId && ledger.affiliateByClickId.has(normalizedClickId)) {
    return {
      accepted: true,
      status: recordedStatus,
      idempotencyKey,
      attributionSource: 'click_id',
      attributedAffiliateId: ledger.affiliateByClickId.get(normalizedClickId) ?? null,
      resolvedClickId: normalizedClickId,
      matchedCouponCode: null,
    };
  }

  // Fallback attribution: normalized couponCode (cookie-less / PromoteKit / Rewardful)
  const normalizedCoupon = event.couponCode?.trim().toUpperCase() ?? '';
  if (normalizedCoupon && ledger.affiliateByCouponCode.has(normalizedCoupon)) {
    return {
      accepted: true,
      status: recordedStatus,
      idempotencyKey,
      attributionSource: 'coupon_code',
      attributedAffiliateId: ledger.affiliateByCouponCode.get(normalizedCoupon) ?? null,
      resolvedClickId: null,
      matchedCouponCode: normalizedCoupon,
    };
  }

  return {
    accepted: false,
    status: 'unattributed_event',
    idempotencyKey,
    attributionSource: 'none',
    attributedAffiliateId: null,
    resolvedClickId: null,
    matchedCouponCode: null,
  };
}
