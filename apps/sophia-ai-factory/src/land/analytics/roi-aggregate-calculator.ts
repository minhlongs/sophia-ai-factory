/**
 * Aggregate ROI Calculator Helper for Analytics
 *
 * Calculates aggregate ROI metrics across all active licenses for a user.
 */

import { createServerClient } from '@/seed/db/client';
import {
  extractLicenseCost,
  sumUsageCredits,
  formatRoiMetrics,
  type ROIMetrics,
  type RaasLicenseRoiRow,
  type UsageEventCreditRow,
} from './roi-projection';

/**
 * Calculate aggregate ROI across all licenses for a user
 *
 * @param userId - User ID to calculate aggregate ROI for
 * @param valuePerCredit - Value per credit in USD (default: 0.01)
 * @param calculateSingleLicenseRoi - Single-license ROI calculator callback
 */
export async function computeUserAggregateRoi(
  userId: string,
  valuePerCredit: number,
  calculateSingleLicenseRoi: (licenseNonce: string, valuePerCredit: number) => Promise<ROIMetrics>,
): Promise<ROIMetrics> {
  const safeUserId = userId.trim();
  if (!safeUserId) {
    return {
      projectedAnnual: 0,
      actualYTD: 0,
      paybackMonths: 0,
      costPerUsage: 0,
      roiPercent: 0,
      licenseCost: 0,
      totalCredits: 0,
    };
  }

  const safeValuePerCredit =
    Number.isFinite(valuePerCredit) && valuePerCredit > 0 ? valuePerCredit : 0.01;
  const db = createServerClient();

  const { data: rawLicenses } = await db
    .from('raas_licenses')
    .select('nonce, tier, created_at, metadata')
    .eq('created_by', safeUserId)
    .eq('is_revoked', false);
  const licenses = rawLicenses as RaasLicenseRoiRow[] | null;

  if (!licenses || licenses.length === 0) {
    return {
      projectedAnnual: 0,
      actualYTD: 0,
      paybackMonths: 0,
      costPerUsage: 0,
      roiPercent: 0,
      licenseCost: 0,
      totalCredits: 0,
    };
  }

  const validLicenses = licenses.filter(
    (l): l is RaasLicenseRoiRow & { nonce: string } => typeof l.nonce === 'string' && l.nonce.trim().length > 0,
  );
  if (validLicenses.length === 0) {
    return {
      projectedAnnual: 0,
      actualYTD: 0,
      paybackMonths: 0,
      costPerUsage: 0,
      roiPercent: 0,
      licenseCost: 0,
      totalCredits: 0,
    };
  }

  const perLicenseMetrics = await Promise.all(
    validLicenses.map((license) => calculateSingleLicenseRoi(license.nonce, safeValuePerCredit)),
  );

  let totalProjectedAnnualCents = 0;
  let totalActualYTDCents = 0;
  let totalCostCents = 0;

  for (let i = 0; i < validLicenses.length; i += 1) {
    const metrics = perLicenseMetrics[i]!;
    totalProjectedAnnualCents += Math.round(
      (Number.isFinite(metrics.projectedAnnual) ? metrics.projectedAnnual : 0) * 100,
    );
    totalActualYTDCents += Math.round(
      (Number.isFinite(metrics.actualYTD) ? metrics.actualYTD : 0) * 100,
    );
    totalCostCents += Math.round(extractLicenseCost(validLicenses[i]!.metadata) * 100);
  }

  const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 86400;
  const nonces = validLicenses.map((l) => l.nonce);

  const { data: rawAggUsageEvents } = await db
    .from('usage_events')
    .select('credits_used')
    .in('license_nonce', nonces)
    .gte('created_at', thirtyDaysAgo);
  const totalCreditsUsed = sumUsageCredits(rawAggUsageEvents as UsageEventCreditRow[] | null);

  return formatRoiMetrics({
    projectedAnnual: totalProjectedAnnualCents / 100,
    actualYTD: totalActualYTDCents / 100,
    licenseCost: totalCostCents / 100,
    totalCreditsUsed,
  });
}
