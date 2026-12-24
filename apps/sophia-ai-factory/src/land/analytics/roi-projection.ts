/**
 * ROI Metrics Types, Cost Extraction, and Projection Arithmetic
 * @module land/analytics/roi-projection
 */

export interface RaasLicenseRoiRow {
  tier: string;
  created_at: number;
  metadata: Record<string, unknown> | null;
  nonce?: string;
}

export interface UsageEventCreditRow {
  credits_used: number | null;
  created_at?: number;
}

/**
 * ROI Metrics result
 */
export interface ROIMetrics {
  projectedAnnual: number;
  actualYTD: number;
  paybackMonths: number;
  costPerUsage: number;
  roiPercent: number;      // ROI percentage: (projectedAnnual - licenseCost) / licenseCost * 100
  licenseCost: number;      // Original license cost
  totalCredits: number;     // Total credits used
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function safeNonNegativeFinite(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return normalizeZero(value);
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return normalizeZero(Math.round(value * factor) / factor);
}

export function extractLicenseCost(metadata: Record<string, unknown> | null): number {
  const typed = metadata as { amount_usd?: { amount?: number }; price?: number } | null;
  const amount = safeNonNegativeFinite(typed?.amount_usd?.amount);
  if (amount > 0) return roundTo(amount, 2);
  return roundTo(safeNonNegativeFinite(typed?.price), 2);
}

export function sumUsageCredits(events: UsageEventCreditRow[] | null): number {
  if (!events || events.length === 0) return 0;
  return events.reduce((sum, e) => sum + safeNonNegativeFinite(e.credits_used), 0);
}

export function formatRoiMetrics(params: {
  projectedAnnual: number;
  actualYTD: number;
  licenseCost: number;
  totalCreditsUsed: number;
}): ROIMetrics {
  const projectedAnnual = safeNonNegativeFinite(params.projectedAnnual);
  const actualYTD = safeNonNegativeFinite(params.actualYTD);
  const licenseCost = safeNonNegativeFinite(params.licenseCost);
  const totalCreditsUsed = safeNonNegativeFinite(params.totalCreditsUsed);

  const costPerUsage = totalCreditsUsed > 0 ? licenseCost / totalCreditsUsed : 0;
  const roiPercent =
    licenseCost > 0 ? ((projectedAnnual - licenseCost) / licenseCost) * 100 : 0;
  const paybackMonths =
    licenseCost > 0 && projectedAnnual > 0
      ? Math.max(1, Math.ceil(licenseCost / (projectedAnnual / 12)))
      : 0;

  return {
    projectedAnnual: roundTo(projectedAnnual, 2),
    actualYTD: roundTo(actualYTD, 2),
    paybackMonths: Number.isFinite(paybackMonths) ? paybackMonths : 0,
    costPerUsage: roundTo(costPerUsage, 4),
    roiPercent: roundTo(roiPercent, 2),
    licenseCost: roundTo(licenseCost, 2),
    totalCredits: roundTo(totalCreditsUsed, 2),
  };
}
