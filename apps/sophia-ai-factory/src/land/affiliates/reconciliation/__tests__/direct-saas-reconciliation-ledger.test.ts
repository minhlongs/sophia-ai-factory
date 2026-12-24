import { describe, it, expect } from 'vitest';
import {
  DIRECT_BRAND_SAAS_SOURCES,
  INTERMEDIARY_MIDDLEMAN_SOURCES,
  computeDirectSaasReconciliationRows,
} from '../direct-saas-reconciliation-ledger';
import { computeDomainBReconciliation } from '../workspace-domain-b-reconciliation';

describe('Zero-Payout Direct-SaaS $ Reconciliation Ledger', () => {
  it('keeps direct brand SaaS sources strictly disjoint from intermediary middleman sources', () => {
    for (const source of DIRECT_BRAND_SAAS_SOURCES) {
      expect(INTERMEDIARY_MIDDLEMAN_SOURCES.has(source)).toBe(false);
    }
    expect(DIRECT_BRAND_SAAS_SOURCES.has('direct')).toBe(true);
    expect(DIRECT_BRAND_SAAS_SOURCES.has('in_house')).toBe(true);
    expect(DIRECT_BRAND_SAAS_SOURCES.has('firstpromoter')).toBe(true);
    expect(DIRECT_BRAND_SAAS_SOURCES.has('rewardful')).toBe(true);
    expect(DIRECT_BRAND_SAAS_SOURCES.has('tolt')).toBe(true);
    expect(DIRECT_BRAND_SAAS_SOURCES.has('promotekit')).toBe(true);

    expect(INTERMEDIARY_MIDDLEMAN_SOURCES.has('partnerstack')).toBe(true);
    expect(INTERMEDIARY_MIDDLEMAN_SOURCES.has('impact')).toBe(true);
    expect(INTERMEDIARY_MIDDLEMAN_SOURCES.has('clickbank')).toBe(true);
    expect(INTERMEDIARY_MIDDLEMAN_SOURCES.has('cj')).toBe(true);
    expect(INTERMEDIARY_MIDDLEMAN_SOURCES.has('awin')).toBe(true);
  });

  it('returns an empty non-custodial report with payoutHandledBySophia=false when called with no data', () => {
    const report = computeDirectSaasReconciliationRows();
    expect(report.payoutHandledBySophia).toBe(false);
    expect(report.platformFeeCents).toBe(0);
    expect(report.rows).toEqual([]);
    expect(report.directBrandRows).toEqual([]);
    expect(report.blockedIntermediaryRows).toEqual([]);
    expect(report.hasBlockedIntermediaryLegacy).toBe(false);
    expect(report.hasVendorUnderreportedVariance).toBe(false);
    expect(report.totalsAvailable).toBe(true);
    expect(report.totals.reportedEffectiveCents).toBe(0);
  });

  it('reconciles single-network direct SaaS ledger with pending, self-withdrawable, withdrawn, and clawback amounts', () => {
    const summary = computeDomainBReconciliation('ws_direct_1', [
      {
        id: 'tx_1',
        tenantId: 'ws_direct_1',
        network: 'firstpromoter',
        externalTxId: 'fp_001',
        grossAmountCents: 10000,
        commissionCents: 3000,
        status: 'pending',
        currency: 'USD',
      },
      {
        id: 'tx_2',
        tenantId: 'ws_direct_1',
        network: 'firstpromoter',
        externalTxId: 'fp_002',
        grossAmountCents: 20000,
        commissionCents: 6000,
        status: 'approved',
        currency: 'USD',
      },
      {
        id: 'tx_3',
        tenantId: 'ws_direct_1',
        network: 'firstpromoter',
        externalTxId: 'fp_003',
        grossAmountCents: 30000,
        commissionCents: 9000,
        status: 'paid_receipt',
        currency: 'USD',
      },
      {
        id: 'tx_4',
        tenantId: 'ws_direct_1',
        network: 'firstpromoter',
        externalTxId: 'fp_004',
        grossAmountCents: 5000,
        commissionCents: 1500,
        status: 'reversed',
        currency: 'USD',
      },
    ]);

    const report = computeDirectSaasReconciliationRows({
      summary,
      expectedByBrand: [
        {
          brandSlug: 'firstpromoter',
          brandName: 'HeyGen Direct (FirstPromoter)',
          partnerPortalUrl: 'https://partners.heygen.com/login',
          trackedClicks: 420,
          expectedConversions: 3,
          expectedCommissionCents: 15000,
          currency: 'USD',
        },
      ],
    });

    expect(report.payoutHandledBySophia).toBe(false);
    expect(report.platformFeeCents).toBe(0);
    expect(report.rows).toHaveLength(1);
    expect(report.directBrandRows).toHaveLength(1);
    expect(report.blockedIntermediaryRows).toHaveLength(0);

    const row = report.rows[0];
    expect(row.sourceKey).toBe('firstpromoter');
    expect(row.brandName).toBe('HeyGen Direct (FirstPromoter)');
    expect(row.partnerPortalUrl).toBe('https://partners.heygen.com/login');
    expect(row.pendingVendorClearanceCents).toBe(3000);
    expect(row.verifiedSelfWithdrawableCents).toBe(6000);
    expect(row.alreadyWithdrawnOnVendorCents).toBe(9000);
    expect(row.refundClawbackCents).toBe(1500);
    expect(row.reportedEffectiveCents).toBe(15000);
    expect(row.varianceCents).toBe(0);
    expect(row.varianceAlert).toBe('matched');
    expect(row.isDirectBrandSaas).toBe(true);
    expect(row.isBlockedIntermediaryLegacy).toBe(false);
    expect(row.payoutHandledBySophia).toBe(false);
  });

  it('detects vendor_underreported vs pending_sync variance alerts accurately', () => {
    const summary = computeDomainBReconciliation('ws_var_1', [
      {
        id: 't1',
        tenantId: 'ws_var_1',
        network: 'tolt',
        externalTxId: 'tolt_1',
        grossAmountCents: 10000,
        commissionCents: 2000,
        status: 'approved',
        currency: 'USD',
      },
      {
        id: 't2',
        tenantId: 'ws_var_1',
        network: 'promotekit',
        externalTxId: 'pk_1',
        grossAmountCents: 10000,
        commissionCents: 4000,
        status: 'pending',
        currency: 'USD',
      },
    ]);

    const report = computeDirectSaasReconciliationRows({
      summary,
      expectedByBrand: [
        {
          brandSlug: 'tolt',
          brandName: 'Tolt SaaS Direct',
          partnerPortalUrl: 'https://app.tolt.io/login',
          trackedClicks: 100,
          expectedConversions: 4,
          expectedCommissionCents: 8000, // reported only 2000 -> underreported
        },
        {
          brandSlug: 'promotekit',
          brandName: 'PromoteKit Direct',
          partnerPortalUrl: 'https://promotekit.com/partners',
          trackedClicks: 80,
          expectedConversions: 2,
          expectedCommissionCents: 3000, // pending covers expected -> pending_sync
        },
        {
          brandSlug: 'direct',
          brandName: 'ElevenLabs Direct',
          partnerPortalUrl: 'https://elevenlabs.io/affiliates',
          trackedClicks: 50,
          expectedConversions: 1,
          expectedCommissionCents: 2500, // nothing synced yet -> pending_sync
        },
      ],
    });

    const toltRow = report.rows.find((r) => r.sourceKey === 'tolt');
    const pkRow = report.rows.find((r) => r.sourceKey === 'promotekit');
    const directRow = report.rows.find((r) => r.sourceKey === 'direct');

    // Fail-closed invariant: multi-network mixed-status summary never fabricates
    // verifiedSelfWithdrawableCents via pro-rata ratio.
    expect(toltRow?.verifiedSelfWithdrawableCents).toBe(0);
    expect(toltRow?.pendingVendorClearanceCents).toBe(2000);
    expect(toltRow?.varianceAlert).toBe('vendor_underreported');
    expect(toltRow?.varianceCents).toBeLessThan(0);
    expect(report.hasVendorUnderreportedVariance).toBe(true);

    expect(pkRow?.verifiedSelfWithdrawableCents).toBe(0);
    expect(pkRow?.pendingVendorClearanceCents).toBe(4000);
    expect(pkRow?.varianceAlert).toBe('pending_sync');
    expect(directRow?.varianceAlert).toBe('pending_sync');
    expect(directRow?.recordedTransactionsCount).toBe(0);
  });

  it('never reclassifies multi-currency pending commissions as withdrawable and blocks mixed-currency single-network sums', () => {
    const summary = computeDomainBReconciliation('ws_mixed_fx', [
      {
        id: 'mfx1',
        tenantId: 'ws_mixed_fx',
        network: 'firstpromoter',
        externalTxId: 'fp_usd',
        grossAmountCents: 10000,
        commissionCents: 3000,
        status: 'pending',
        currency: 'USD',
      },
      {
        id: 'mfx2',
        tenantId: 'ws_mixed_fx',
        network: 'firstpromoter',
        externalTxId: 'fp_eur',
        grossAmountCents: 10000,
        commissionCents: 2000,
        status: 'approved',
        currency: 'EUR',
      },
      {
        id: 'mfx3',
        tenantId: 'ws_mixed_fx',
        network: 'tolt',
        externalTxId: 'tolt_usd',
        grossAmountCents: 10000,
        commissionCents: 4000,
        status: 'pending',
        currency: 'USD',
      },
    ]);

    const report = computeDirectSaasReconciliationRows({ summary });
    const fpRow = report.rows.find((r) => r.sourceKey === 'firstpromoter');
    const toltRow = report.rows.find((r) => r.sourceKey === 'tolt');

    expect(report.totalsAvailable).toBe(false);
    expect(report.currencies).toEqual(['EUR', 'USD']);
    // Single network with mixed currencies must never format unconverted sums
    expect(fpRow?.amountsAvailable).toBe(false);
    expect(fpRow?.currency).toBe('MIXED');
    expect(fpRow?.verifiedSelfWithdrawableCents).toBe(0);
    // Multi-currency pending must stay pending, never reclassified as withdrawable
    expect(toltRow?.amountsAvailable).toBe(true);
    expect(toltRow?.verifiedSelfWithdrawableCents).toBe(0);
    expect(toltRow?.pendingVendorClearanceCents).toBe(4000);
  });

  it('flags legacy intermediary middleman rows while preserving direct SaaS rows', () => {
    const summary = computeDomainBReconciliation('ws_mixed_1', [
      {
        id: 'm1',
        tenantId: 'ws_mixed_1',
        network: 'partnerstack',
        externalTxId: 'ps_1',
        grossAmountCents: 10000,
        commissionCents: 2500,
        status: 'approved',
        currency: 'USD',
      },
      {
        id: 'm2',
        tenantId: 'ws_mixed_1',
        network: 'rewardful',
        externalTxId: 'rw_1',
        grossAmountCents: 20000,
        commissionCents: 6000,
        status: 'paid_receipt',
        currency: 'USD',
      },
    ]);

    const report = computeDirectSaasReconciliationRows({ summary });

    expect(report.hasBlockedIntermediaryLegacy).toBe(true);
    expect(report.blockedIntermediaryRows).toHaveLength(1);
    expect(report.blockedIntermediaryRows[0].sourceKey).toBe('partnerstack');
    expect(report.blockedIntermediaryRows[0].isBlockedIntermediaryLegacy).toBe(true);
    expect(report.blockedIntermediaryRows[0].isDirectBrandSaas).toBe(false);

    expect(report.directBrandRows).toHaveLength(1);
    expect(report.directBrandRows[0].sourceKey).toBe('rewardful');
    expect(report.directBrandRows[0].isDirectBrandSaas).toBe(true);
    expect(report.directBrandRows[0].alreadyWithdrawnOnVendorCents).toBe(6000);
  });

  it('rejects non-HTTPS partnerPortalUrl values and disables single-number totals on multi-currency ledgers', () => {
    const summary = computeDomainBReconciliation('ws_fx_1', [
      {
        id: 'fx1',
        tenantId: 'ws_fx_1',
        network: 'firstpromoter',
        externalTxId: 'f1',
        grossAmountCents: 10000,
        commissionCents: 3000,
        status: 'approved',
        currency: 'USD',
      },
      {
        id: 'fx2',
        tenantId: 'ws_fx_1',
        network: 'tolt',
        externalTxId: 't1',
        grossAmountCents: 10000,
        commissionCents: 2500,
        status: 'approved',
        currency: 'EUR',
      },
    ]);

    const report = computeDirectSaasReconciliationRows({
      summary,
      expectedByBrand: [
        {
          brandSlug: 'firstpromoter',
          brandName: 'Unsafe Portal Test',
          partnerPortalUrl: 'javascript:alert(1)',
          trackedClicks: 10,
          expectedConversions: 1,
          expectedCommissionCents: 3000,
          currency: 'USD',
        },
      ],
    });

    const fpRow = report.rows.find((r) => r.sourceKey === 'firstpromoter');
    expect(fpRow?.partnerPortalUrl).toBeNull();
    expect(report.totalsAvailable).toBe(false);
    expect(report.currencies).toEqual(['EUR', 'USD']);
    expect(report.totals.reportedEffectiveCents).toBe(0);
  });
});
