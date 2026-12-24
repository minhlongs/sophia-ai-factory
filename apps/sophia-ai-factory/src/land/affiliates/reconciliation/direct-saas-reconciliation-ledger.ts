/**
 * Zero-Payout Direct-SaaS $ Reconciliation & Variance Ledger
 *
 * Pure, deterministic reconciliation engine for external direct-brand SaaS
 * affiliate programs. Sophia NEVER executes payouts, holds escrow, or applies
 * a 10% holdback (`payoutHandledBySophia: false`, `platformFeeCents: 0`).
 * Users self-withdraw 100% directly on each SaaS vendor's partner portal.
 *
 * Financial safety invariants:
 * - Never fabricates per-network `verifiedSelfWithdrawableCents` via pro-rata
 *   ratios when only aggregate summary totals exist (fails closed to pending).
 * - Never sums or formats mixed currencies under a single currency label.
 *
 * Layer: land/affiliates/reconciliation (Business Workflow)
 * @module land/affiliates/reconciliation/direct-saas-reconciliation-ledger
 */

import type { DomainBReconciliationSummary } from './workspace-domain-b-reconciliation';

export const DIRECT_BRAND_SAAS_SOURCES: ReadonlySet<string> = new Set([
  'direct',
  'in_house',
  'firstpromoter',
  'rewardful',
  'tolt',
  'promotekit',
]);

export const INTERMEDIARY_MIDDLEMAN_SOURCES: ReadonlySet<string> = new Set([
  'partnerstack',
  'impact',
  'impact_radius',
  'dub',
  'cj',
  'cj_affiliate',
  'shareasale',
  'awin',
  'clickbank',
  'rakuten',
  'digistore24',
  'jvzoo',
  'warriorplus',
  'accesstrade',
  'partnerize',
]);

export type DirectSaasVarianceAlert =
  | 'matched'
  | 'vendor_underreported'
  | 'pending_sync';

export interface DirectSaasExpectedBrandInput {
  brandSlug: string;
  brandName: string;
  partnerPortalUrl: string;
  trackedClicks: number;
  expectedConversions: number;
  expectedCommissionCents: number;
  currency?: string;
}

export interface DirectSaasReconciliationParams {
  summary?: DomainBReconciliationSummary;
  expectedByBrand?: ReadonlyArray<DirectSaasExpectedBrandInput>;
}

export interface DirectSaasReconciliationRow {
  sourceKey: string;
  brandName: string;
  partnerPortalUrl: string | null;
  currency: string;
  /** False when this source mixes multiple unconverted currencies. */
  amountsAvailable: boolean;
  trackedClicks: number;
  expectedConversions: number;
  recordedTransactionsCount: number;
  expectedCommissionCents: number;
  reportedEffectiveCents: number;
  /** Awaiting SaaS vendor refund window — NOT held by Sophia. */
  pendingVendorClearanceCents: number;
  /** Cleared on SaaS vendor portal — user self-withdraws 100% directly on vendor portal. */
  verifiedSelfWithdrawableCents: number;
  /** Self-recorded or S2S-confirmed receipt already withdrawn on vendor portal. */
  alreadyWithdrawnOnVendorCents: number;
  /** Reversed commissions + partial refund clawback adjustments. */
  refundClawbackCents: number;
  /** reportedEffectiveCents - expectedCommissionCents. */
  varianceCents: number;
  varianceAlert: DirectSaasVarianceAlert;
  isDirectBrandSaas: boolean;
  /** Flags legacy intermediary middleman rows so users can migrate to direct brand portals. */
  isBlockedIntermediaryLegacy: boolean;
  /** Compile-time invariant: Sophia NEVER executes affiliate payouts. */
  payoutHandledBySophia: false;
}

export interface DirectSaasReconciliationTotals {
  expectedCommissionCents: number;
  reportedEffectiveCents: number;
  pendingVendorClearanceCents: number;
  verifiedSelfWithdrawableCents: number;
  alreadyWithdrawnOnVendorCents: number;
  refundClawbackCents: number;
  varianceCents: number;
}

export interface DirectSaasReconciliationReport {
  /** Compile-time invariant: Sophia NEVER executes affiliate payouts. */
  payoutHandledBySophia: false;
  platformFeeCents: 0;
  rows: DirectSaasReconciliationRow[];
  directBrandRows: DirectSaasReconciliationRow[];
  blockedIntermediaryRows: DirectSaasReconciliationRow[];
  totals: DirectSaasReconciliationTotals;
  hasBlockedIntermediaryLegacy: boolean;
  hasVendorUnderreportedVariance: boolean;
  totalsAvailable: boolean;
  currencies: string[];
}

interface NetworkBucket {
  grossCents: number;
  commissionCents: number;
  paidCents: number;
  count: number;
  currencies: string[];
  mixedCurrencies: boolean;
}

const EMPTY_TOTALS: DirectSaasReconciliationTotals = {
  expectedCommissionCents: 0,
  reportedEffectiveCents: 0,
  pendingVendorClearanceCents: 0,
  verifiedSelfWithdrawableCents: 0,
  alreadyWithdrawnOnVendorCents: 0,
  refundClawbackCents: 0,
  varianceCents: 0,
};

function normalizeSourceKey(raw: string): string {
  return raw.trim().toLowerCase();
}

function sanitizePortalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function formatSourceDisplayName(sourceKey: string): string {
  return sourceKey
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function resolveVarianceAlert(params: {
  expectedCommissionCents: number;
  reportedEffectiveCents: number;
  pendingVendorClearanceCents: number;
  recordedTransactionsCount: number;
}): DirectSaasVarianceAlert {
  const {
    expectedCommissionCents,
    reportedEffectiveCents,
    pendingVendorClearanceCents,
    recordedTransactionsCount,
  } = params;

  if (expectedCommissionCents <= 0 || reportedEffectiveCents >= expectedCommissionCents) {
    return 'matched';
  }
  if (
    recordedTransactionsCount === 0 &&
    reportedEffectiveCents === 0 &&
    pendingVendorClearanceCents === 0
  ) {
    return 'pending_sync';
  }
  if (reportedEffectiveCents + pendingVendorClearanceCents >= expectedCommissionCents) {
    return 'pending_sync';
  }
  return 'vendor_underreported';
}

function mergeNetworkBuckets(summary?: DomainBReconciliationSummary): Map<string, NetworkBucket> {
  const map = new Map<string, NetworkBucket>();
  for (const [rawKey, stats] of Object.entries(summary?.byNetwork ?? {})) {
    const key = normalizeSourceKey(rawKey);
    if (!key) continue;
    const prev = map.get(key);
    const nextCurrencies = (stats.currencies ?? []).map((c) => c.toUpperCase());
    if (!prev) {
      const unique = Array.from(new Set(nextCurrencies)).sort();
      map.set(key, {
        grossCents: stats.grossCents,
        commissionCents: stats.commissionCents,
        paidCents: stats.paidCents,
        count: stats.count,
        currencies: unique,
        mixedCurrencies: Boolean(stats.mixedCurrencies) || unique.length > 1,
      });
    } else {
      const mergedCurrencies = Array.from(new Set([...prev.currencies, ...nextCurrencies])).sort();
      map.set(key, {
        grossCents: prev.grossCents + stats.grossCents,
        commissionCents: prev.commissionCents + stats.commissionCents,
        paidCents: prev.paidCents + stats.paidCents,
        count: prev.count + stats.count,
        currencies: mergedCurrencies,
        mixedCurrencies:
          prev.mixedCurrencies || Boolean(stats.mixedCurrencies) || mergedCurrencies.length > 1,
      });
    }
  }
  return map;
}

function computeNetworkAmounts(params: {
  networkStats: NetworkBucket;
  summary?: DomainBReconciliationSummary;
  isSingleNetworkSummary: boolean;
}): {
  pendingVendorClearanceCents: number;
  verifiedSelfWithdrawableCents: number;
  alreadyWithdrawnOnVendorCents: number;
  refundClawbackCents: number;
  reportedEffectiveCents: number;
} {
  const { networkStats, summary, isSingleNetworkSummary } = params;
  const alreadyWithdrawnOnVendorCents = Math.max(0, networkStats.paidCents);
  const unpaidCents = Math.max(0, networkStats.commissionCents - alreadyWithdrawnOnVendorCents);

  if (isSingleNetworkSummary && summary) {
    const pendingVendorClearanceCents = Math.max(0, summary.pendingCents);
    const verifiedSelfWithdrawableCents = Math.max(0, unpaidCents - pendingVendorClearanceCents);
    return {
      pendingVendorClearanceCents,
      verifiedSelfWithdrawableCents,
      alreadyWithdrawnOnVendorCents,
      refundClawbackCents: Math.max(0, summary.reversedCents),
      reportedEffectiveCents: networkStats.commissionCents - pendingVendorClearanceCents,
    };
  }

  // Multi-network single-currency with zero pending anywhere: all unpaid is cleared.
  if (summary && summary.totalsAvailable !== false && summary.pendingCents === 0) {
    return {
      pendingVendorClearanceCents: 0,
      verifiedSelfWithdrawableCents: unpaidCents,
      alreadyWithdrawnOnVendorCents,
      refundClawbackCents: 0,
      reportedEffectiveCents: networkStats.commissionCents,
    };
  }

  // Fail closed: when per-network pending vs approved split is unavailable
  // (multi-network mixed-status or multi-currency summary), never fabricate
  // verifiedSelfWithdrawableCents; classify unpaid as pending vendor clearance.
  return {
    pendingVendorClearanceCents: unpaidCents,
    verifiedSelfWithdrawableCents: 0,
    alreadyWithdrawnOnVendorCents,
    refundClawbackCents: 0,
    reportedEffectiveCents: networkStats.commissionCents - unpaidCents,
  };
}

export function computeDirectSaasReconciliationRows(
  params: DirectSaasReconciliationParams = {},
): DirectSaasReconciliationReport {
  const { summary, expectedByBrand = [] } = params;
  const expectedMap = new Map<string, DirectSaasExpectedBrandInput>();

  for (const item of expectedByBrand) {
    const key = normalizeSourceKey(item.brandSlug);
    if (key) expectedMap.set(key, item);
  }

  const networkMap = mergeNetworkBuckets(summary);
  const allKeys = Array.from(new Set([...expectedMap.keys(), ...networkMap.keys()])).sort();
  const isSingleNetworkSummary = networkMap.size === 1 && summary?.totalsAvailable !== false;
  const currencySet = new Set<string>(
    (summary?.currencies ?? []).map((c) => c.toUpperCase()),
  );

  const rows: DirectSaasReconciliationRow[] = allKeys.map((sourceKey) => {
    const expected = expectedMap.get(sourceKey);
    const networkStats = networkMap.get(sourceKey);
    const isBlockedIntermediaryLegacy = INTERMEDIARY_MIDDLEMAN_SOURCES.has(sourceKey);
    const isDirectBrandSaas =
      DIRECT_BRAND_SAAS_SOURCES.has(sourceKey) ||
      (!isBlockedIntermediaryLegacy && expected !== undefined);

    for (const curr of networkStats?.currencies ?? []) {
      currencySet.add(curr);
    }
    if (expected?.currency) {
      currencySet.add(expected.currency.toUpperCase());
    }

    const rowMixed = Boolean(networkStats?.mixedCurrencies);
    const rowCurrency = rowMixed
      ? 'MIXED'
      : (
          expected?.currency ??
          networkStats?.currencies[0] ??
          summary?.currencies?.[0] ??
          'USD'
        ).toUpperCase();
    if (!rowMixed) currencySet.add(rowCurrency);

    const expectedCommissionCents = Math.max(0, expected?.expectedCommissionCents ?? 0);
    const trackedClicks = Math.max(0, expected?.trackedClicks ?? 0);
    const expectedConversions = Math.max(0, expected?.expectedConversions ?? 0);
    const recordedTransactionsCount = Math.max(0, networkStats?.count ?? 0);

    if (rowMixed) {
      return {
        sourceKey,
        brandName: expected?.brandName?.trim() || formatSourceDisplayName(sourceKey),
        partnerPortalUrl: sanitizePortalUrl(expected?.partnerPortalUrl),
        currency: 'MIXED',
        amountsAvailable: false,
        trackedClicks,
        expectedConversions,
        recordedTransactionsCount,
        expectedCommissionCents: 0,
        reportedEffectiveCents: 0,
        pendingVendorClearanceCents: 0,
        verifiedSelfWithdrawableCents: 0,
        alreadyWithdrawnOnVendorCents: 0,
        refundClawbackCents: 0,
        varianceCents: 0,
        varianceAlert: 'pending_sync',
        isDirectBrandSaas,
        isBlockedIntermediaryLegacy,
        payoutHandledBySophia: false as const,
      };
    }

    const amounts = networkStats
      ? computeNetworkAmounts({ networkStats, summary, isSingleNetworkSummary })
      : {
          pendingVendorClearanceCents: 0,
          verifiedSelfWithdrawableCents: 0,
          alreadyWithdrawnOnVendorCents: 0,
          refundClawbackCents: 0,
          reportedEffectiveCents: 0,
        };

    const varianceCents = amounts.reportedEffectiveCents - expectedCommissionCents;
    const varianceAlert = resolveVarianceAlert({
      expectedCommissionCents,
      reportedEffectiveCents: amounts.reportedEffectiveCents,
      pendingVendorClearanceCents: amounts.pendingVendorClearanceCents,
      recordedTransactionsCount,
    });

    return {
      sourceKey,
      brandName: expected?.brandName?.trim() || formatSourceDisplayName(sourceKey),
      partnerPortalUrl: sanitizePortalUrl(expected?.partnerPortalUrl),
      currency: rowCurrency,
      amountsAvailable: true,
      trackedClicks,
      expectedConversions,
      recordedTransactionsCount,
      expectedCommissionCents,
      reportedEffectiveCents: amounts.reportedEffectiveCents,
      pendingVendorClearanceCents: amounts.pendingVendorClearanceCents,
      verifiedSelfWithdrawableCents: amounts.verifiedSelfWithdrawableCents,
      alreadyWithdrawnOnVendorCents: amounts.alreadyWithdrawnOnVendorCents,
      refundClawbackCents: amounts.refundClawbackCents,
      varianceCents,
      varianceAlert,
      isDirectBrandSaas,
      isBlockedIntermediaryLegacy,
      payoutHandledBySophia: false as const,
    };
  });

  const totalsAvailable =
    (summary?.totalsAvailable ?? true) &&
    currencySet.size <= 1 &&
    rows.every((row) => row.amountsAvailable);

  const totals: DirectSaasReconciliationTotals = totalsAvailable
    ? rows.reduce<DirectSaasReconciliationTotals>(
        (acc, row) => ({
          expectedCommissionCents: acc.expectedCommissionCents + row.expectedCommissionCents,
          reportedEffectiveCents: acc.reportedEffectiveCents + row.reportedEffectiveCents,
          pendingVendorClearanceCents:
            acc.pendingVendorClearanceCents + row.pendingVendorClearanceCents,
          verifiedSelfWithdrawableCents:
            acc.verifiedSelfWithdrawableCents + row.verifiedSelfWithdrawableCents,
          alreadyWithdrawnOnVendorCents:
            acc.alreadyWithdrawnOnVendorCents + row.alreadyWithdrawnOnVendorCents,
          refundClawbackCents: acc.refundClawbackCents + row.refundClawbackCents,
          varianceCents: acc.varianceCents + row.varianceCents,
        }),
        { ...EMPTY_TOTALS },
      )
    : { ...EMPTY_TOTALS };

  const directBrandRows = rows.filter((row) => row.isDirectBrandSaas);
  const blockedIntermediaryRows = rows.filter((row) => row.isBlockedIntermediaryLegacy);

  return {
    payoutHandledBySophia: false as const,
    platformFeeCents: 0 as const,
    rows,
    directBrandRows,
    blockedIntermediaryRows,
    totals,
    hasBlockedIntermediaryLegacy: blockedIntermediaryRows.length > 0,
    hasVendorUnderreportedVariance: rows.some(
      (row) => row.varianceAlert === 'vendor_underreported',
    ),
    totalsAvailable,
    currencies: [...currencySet].sort(),
  };
}
