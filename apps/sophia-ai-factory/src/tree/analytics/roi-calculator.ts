/**
 * Video Pipeline Net ROI & Unit Economics Calculator
 * Links rendering costs, BYOK tokens, and conversion revenues.
 * Layer: tree (domain algorithms) | LOC: < 200 | Zero :any
 * @module tree/analytics/roi-calculator
 */

import type { VideoFinancialAttribution } from '@/seed/types/video-analytics-types';

export const BASE_RENDER_COST_PER_MCU_USD = 0.005;

export interface RoiCalculationInput {
  mcuCost: number;
  costPerMcuUsd?: number;
  byokCostUsd?: number;
  additionalAssetCostUsd?: number;
  revenueUsd: number;
  /** Optional verified affiliate commission clawback/reversal in USD (>= 0). */
  clawbackUsd?: number;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function safeNonNegativeFinite(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return normalizeZero(value);
}

function safeFinite(value: number | undefined, fallback = 0): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return normalizeZero(value);
}

function toCents(usd: number): number {
  if (!Number.isFinite(usd)) return 0;
  return normalizeZero(Math.round(usd * 100));
}

function fromCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0;
  return normalizeZero(Math.round(cents) / 100);
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return normalizeZero(Math.round(value * factor) / factor);
}

export function calculateFinancialAttribution(input: RoiCalculationInput): VideoFinancialAttribution {
  const mcuCost = safeNonNegativeFinite(input.mcuCost);
  const mcuUnitCost = safeNonNegativeFinite(input.costPerMcuUsd, BASE_RENDER_COST_PER_MCU_USD);
  const mcuCostUsd = roundTo(mcuCost * mcuUnitCost, 4);
  const byokCost = roundTo(safeNonNegativeFinite(input.byokCostUsd), 4);
  const assetCost = roundTo(safeNonNegativeFinite(input.additionalAssetCostUsd), 4);

  const totalCostCents = toCents(mcuCostUsd + byokCost + assetCost);
  const totalCostUsd = fromCents(totalCostCents);

  const grossRevenueCents = toCents(safeNonNegativeFinite(input.revenueUsd));
  const clawbackCents = toCents(safeNonNegativeFinite(input.clawbackUsd));
  const netRevenueCents = normalizeZero(grossRevenueCents - clawbackCents);
  const revenueUsd = fromCents(netRevenueCents);

  const netMarginCents = normalizeZero(netRevenueCents - totalCostCents);
  const netMarginUsd = fromCents(netMarginCents);

  const roiPercent =
    totalCostCents > 0
      ? roundTo(((netRevenueCents - totalCostCents) / totalCostCents) * 100, 1)
      : netRevenueCents > 0
        ? 1000
        : netRevenueCents < 0
          ? -100
          : 0;

  const roiPerMcu =
    mcuCost > 0
      ? roundTo((revenueUsd - byokCost) / mcuCost, 4)
      : 0;

  return {
    mcuCost,
    mcuCostUsd,
    byokCostUsd: byokCost,
    totalCostUsd,
    revenueUsd,
    netMarginUsd,
    roiPercent,
    roiPerMcu,
  };
}

export function aggregateChannelRoi(attributions: VideoFinancialAttribution[]): {
  totalRevenueUsd: number;
  totalCostUsd: number;
  totalNetMarginUsd: number;
  overallRoiPercent: number;
  avgRoiPerMcu: number;
} {
  if (attributions.length === 0) {
    return {
      totalRevenueUsd: 0,
      totalCostUsd: 0,
      totalNetMarginUsd: 0,
      overallRoiPercent: 0,
      avgRoiPerMcu: 0,
    };
  }

  let totalRevenueCents = 0;
  let totalCostCents = 0;
  let totalMcu = 0;

  for (const attr of attributions) {
    totalRevenueCents += toCents(safeFinite(attr.revenueUsd));
    totalCostCents += toCents(safeNonNegativeFinite(attr.totalCostUsd));
    totalMcu += safeNonNegativeFinite(attr.mcuCost);
  }

  const totalNetMarginCents = normalizeZero(totalRevenueCents - totalCostCents);
  const totalRevenueUsd = fromCents(totalRevenueCents);
  const totalCostUsd = fromCents(totalCostCents);
  const totalNetMarginUsd = fromCents(totalNetMarginCents);

  const overallRoiPercent =
    totalCostCents > 0
      ? roundTo(((totalRevenueCents - totalCostCents) / totalCostCents) * 100, 1)
      : totalRevenueCents > 0
        ? 1000
        : totalRevenueCents < 0
          ? -100
          : 0;

  const avgRoiPerMcu =
    totalMcu > 0
      ? roundTo(totalRevenueUsd / totalMcu, 4)
      : 0;

  return {
    totalRevenueUsd,
    totalCostUsd,
    totalNetMarginUsd,
    overallRoiPercent,
    avgRoiPerMcu,
  };
}
